/**
 * "প্রকাশ করুন" on the drafts page: one draft, the ticked ones, or all of them, straight to the site and the app.
 *
 * Each draft goes the same way the editor + "সাইট ও অ্যাপে পাঠান" would take it, without opening either:
 *   1. read it (a new draft from GitHub, or a recipe that was taken off earlier),
 *   2. check it (the same checks the editor and the post sheet make; a draft that fails is skipped with the reason),
 *   3. save it as a recipe in Firebase (a taken-off recipe goes back under its old id),
 *   4. put it on the blog, published (free: the whole recipe; premium: the teaser), pictures through Google Drive.
 * One draft failing doesn't stop the rest. At the end the app is told once (appConfig/pulse), so open apps fetch
 * the blog in a few seconds, and (when turned on) one push notification goes to the app's users for all the
 * recipes that went live (src/lib/push.ts).
 */
import { blogIdFor, buildPostHtml, findPost, postLabels, postProblems, resolveImages, rsIdFor, savePost, TitleNotRestoredError } from '../blogger';
import { normalizeSlug, slugFromTitle, slugProblem } from '../blogSlug';
import { googleErrorText, googleToken } from '../googleAccess';
import { autoRecipePushOn, notifyNewRecipes, pushErrorText } from '../push';
import { signalApp } from './appPulse';
import { readAppConfig } from './appConfigData';
import { dismissRepoDraft, loadHidden, loadRepoDraft, removeHiddenInto, type DraftItem } from './draftData';
import { checkRecipe, saveRecipe, type RecipeBody, type RecipeCard } from './recipeData';

export type PublishOutcome =
  | { ok: true; title: string; url?: string; warning?: string }
  /** savedId: it became a recipe in Firebase but didn't reach the blog. */
  | { ok: false; title: string; reason: string; savedId?: string };

export interface BulkResult {
  items: PublishOutcome[];
  /** True when open apps were told to look now. */
  appSent: boolean;
  /** The new-recipe notification: what happened, or null when it was off or nothing went live. */
  push: { sent: boolean; text: string } | null;
}

/** What a live recipe needs for the notification. */
interface LiveRecipe {
  id: string;
  title: string;
  imageUrl?: string;
  isPremium?: boolean;
}

/** The English link name for a draft's post: its folder name when that works, else one made from the title. */
function slugFor(d: DraftItem, title: string): string {
  if (d.kind === 'repo') {
    const s = normalizeSlug(d.slug);
    if (s && !slugProblem(s) && !/^r-/.test(s)) return s;
  }
  const t = slugFromTitle(title);
  return t && !slugProblem(t) ? t : '';
}

async function publishOne(d: DraftItem, blogId: string, step: (t: string) => void): Promise<PublishOutcome & { premium: boolean; live?: LiveRecipe }> {
  let card: RecipeCard;
  let body: RecipeBody;
  const title0 = d.title || '(নাম নেই)';
  try {
    if (d.kind === 'repo') ({ card, body } = await loadRepoDraft(d.slug, step));
    else ({ card, body } = await loadHidden(d.id));
  } catch (e) {
    return { ok: false, title: title0, reason: `খোলা যায়নি: ${e instanceof Error ? e.message : String(e)}`, premium: d.isPremium };
  }
  const title = card.title || title0;
  const premium = card.isPremium;
  const problems = [...new Set([...checkRecipe(card, body), ...postProblems(card, body)])];
  if (problems.length) return { ok: false, title, reason: `খুলে ঠিক করতে হবে: ${problems.join(' ')}`, premium };

  // Firebase first, the same as the editor: the blog post carries the recipe's id.
  let id: string;
  try {
    step('রেসিপি সেভ হচ্ছে…');
    if (d.kind === 'repo') {
      id = await saveRecipe({ ...card, id: '' }, body);
      await dismissRepoDraft(d.slug, title, 'imported').catch(() => undefined);
    } else {
      id = await saveRecipe({ ...card, id: d.id }, body, { restore: true, extra: await removeHiddenInto(d.id) });
    }
  } catch (e) {
    return { ok: false, title, reason: `সেভ করা যায়নি: ${e instanceof Error ? e.message : String(e)}`, premium };
  }

  const notOnBlog = (why: string): PublishOutcome & { premium: boolean } => ({
    ok: false,
    title,
    reason: `রেসিপি হিসেবে সেভ হয়েছে, কিন্তু ব্লগে যায়নি (${why})। রেসিপি পাতায় খুলে "সাইট ও অ্যাপে পাঠান" চাপুন।`,
    savedId: id,
    premium,
  });

  const saved = { ...card, id };
  const rsId = rsIdFor(id);
  let existing = null;
  try {
    // A new draft never had a post. A recipe that was taken off may still have one (as a draft) on the blog.
    if (d.kind === 'hidden') {
      step('ব্লগে আগের পোস্ট খোঁজা হচ্ছে…');
      existing = await findPost(blogId, rsId);
    }
  } catch (e) {
    return notOnBlog(googleErrorText(e, 'Blogger API'));
  }
  let images;
  try {
    step('ছবি তৈরি হচ্ছে…');
    images = await resolveImages(saved, body, rsId, '', step);
  } catch (e) {
    return notOnBlog(googleErrorText(e, 'Google Drive API'));
  }
  const live = existing?.status === 'LIVE';
  const slug = live ? '' : slugFor(d, title);
  try {
    step('ব্লগে প্রকাশ হচ্ছে…');
    const res = await savePost({
      blogId,
      rsId,
      existing,
      title: saved.title,
      content: buildPostHtml(saved, body, rsId, images),
      labels: postLabels(saved),
      publish: true,
      slug: slug || undefined,
    });
    if (res.status !== 'LIVE') return notOnBlog(`Blogger পোস্টটি খসড়া হিসেবে রেখেছে`);
    return { ok: true, title, url: res.url, premium, live: { id, title: saved.title, imageUrl: images.cover, isPremium: premium } };
  } catch (e) {
    if (e instanceof TitleNotRestoredError) {
      return {
        ok: true,
        title,
        url: e.post.url,
        warning: `বাংলা নাম বসানো যায়নি, ব্লগে নাম হিসেবে "${slug}" দেখাচ্ছে। রেসিপি পাতা থেকে "সাইট ও অ্যাপে পাঠান" চেপে আবার আপডেট করুন।`,
        premium,
        live: { id, title: saved.title, imageUrl: images.cover, isPremium: premium },
      };
    }
    return notOnBlog(googleErrorText(e, 'Blogger API'));
  }
}

/**
 * Publishes the given drafts one after another. onStep gets "(2/5) title: what is happening" lines.
 * Throws only when the blog can't be reached at all (no Google permission, wrong blog address).
 */
export async function publishDrafts(drafts: DraftItem[], onStep: (t: string) => void, onDone?: (d: DraftItem, r: PublishOutcome) => void): Promise<BulkResult> {
  onStep('Google অনুমতি দেখা হচ্ছে…');
  await googleToken();
  // The notification permission is asked now, before anything is published, not after (it may show Google's page once).
  let pushOff: string | null = null;
  const notify = await autoRecipePushOn();
  if (notify) {
    onStep('নোটিফিকেশনের অনুমতি দেখা হচ্ছে…');
    await googleToken({ need: ['messaging'] }).catch((e) => {
      pushOff = `নোটিফিকেশন যায়নি: ${pushErrorText(e)}`;
    });
  }
  onStep('ব্লগ খোঁজা হচ্ছে…');
  let bloggerUrl = '';
  try {
    bloggerUrl = (await readAppConfig()).bloggerUrl;
  } catch {
    /* fall back below */
  }
  const blogId = await blogIdFor(bloggerUrl || 'https://ranna-shikhun.blogspot.com');

  const items: PublishOutcome[] = [];
  let anyLive = false;
  let anyPremium = false;
  const lives: LiveRecipe[] = [];
  for (let i = 0; i < drafts.length; i++) {
    const d = drafts[i];
    const head = drafts.length > 1 ? `(${i + 1}/${drafts.length}) ` : '';
    const name = d.title || '(নাম নেই)';
    const r = await publishOne(d, blogId, (t) => onStep(`${head}${name}: ${t}`));
    const { premium, live, ...out } = r;
    if (r.ok) anyLive = true;
    if (r.ok && live) lives.push(live);
    // A premium recipe saved in Firebase changes the app's list even when the blog step failed.
    if (premium && (r.ok || r.savedId)) anyPremium = true;
    items.push(out);
    onDone?.(d, out);
  }
  onStep('অ্যাপে খবর পাঠানো হচ্ছে…');
  const appSent = anyLive || anyPremium ? await signalApp({ catalog: anyPremium }) : false;
  let push: BulkResult['push'] = null;
  if (notify && lives.length) {
    if (pushOff) push = { sent: false, text: pushOff };
    else {
      onStep('অ্যাপ ইউজারদের নোটিফিকেশন পাঠানো হচ্ছে…');
      push = await notifyNewRecipes(lives);
    }
  }
  return { items, appSent, push };
}
