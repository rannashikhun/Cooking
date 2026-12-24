/**
 * "খসড়া করুন" and "মুছুন" for a recipe, with the blog post handled too:
 *  - খসড়া: the blog post goes back to draft (off the site and the app's feed) and the recipe moves to the
 *    admin-only draft store (off the app's premium list). It can be published again from "খসড়া রেসিপি".
 *  - মুছুন: the blog post goes to Blogger's trash and the recipe is deleted for good.
 * Each asks first.
 */
import { blogIdFor, findPost, revertPost, rsIdFor, trashPost, type ExistingPost } from '../lib/blogger';
import { readAppConfig } from '../lib/data/appConfigData';
import { signalApp } from '../lib/data/appPulse';
import { deleteHidden, dismissRepoDraft, hideRecipe } from '../lib/data/draftData';
import { deleteRecipe } from '../lib/data/recipeData';
import { errText } from '../lib/format';
import { googleErrorText } from '../lib/googleAccess';
import type { UiApi } from '../ui/kit';
import { SITE_URL } from '../lib/appConfig';

interface Target {
  id: string;
  title: string;
  isPremium: boolean;
}

async function blogPost(recipeId: string): Promise<{ blogId: string; post: ExistingPost | null }> {
  const cfg = await readAppConfig().catch(() => null);
  const blogId = await blogIdFor(cfg?.bloggerUrl || SITE_URL);
  return { blogId, post: await findPost(blogId, rsIdFor(recipeId)) };
}

/** Does the blog step; on failure asks whether to go on without it. Returns false to stop. */
async function blogStep(ui: UiApi, run: () => Promise<string>, failTitle: string, failRest: string): Promise<{ go: boolean; note: string }> {
  try {
    return { go: true, note: await run() };
  } catch (e) {
    const ok = await ui.confirm({
      title: failTitle,
      message: `${googleErrorText(e, 'Blogger API')}\n\n${failRest}`,
      ok: 'তবুও করুন',
      danger: true,
    });
    return { go: ok, note: '' };
  }
}

export async function hideFlow(ui: UiApi, r: Target): Promise<boolean> {
  const ok = await ui.confirm({
    title: 'রেসিপিটি খসড়া করবেন?',
    message:
      `"${r.title}" অ্যাপ আর সাইট থেকে সরে যাবে, তবে মুছবে না। "খসড়া রেসিপি" তালিকায় থাকবে, সেখান থেকে খুলে আবার প্রকাশ করা যাবে। ` +
      'ব্লগে এর পোস্ট থাকলে সেটাও খসড়া হয়ে যাবে (এর জন্য ব্লগের Google অ্যাকাউন্টের অনুমতি লাগতে পারে)।',
    ok: 'খসড়া করুন',
  });
  if (!ok) return false;
  const blog = await blogStep(
    ui,
    async () => {
      const { blogId, post } = await blogPost(r.id);
      if (post && post.status !== 'DRAFT') {
        await revertPost(blogId, post.id);
        return 'ব্লগের পোস্ট খসড়া হয়েছে।';
      }
      return post ? 'ব্লগের পোস্ট আগে থেকেই খসড়া।' : '';
    },
    'ব্লগের পোস্ট খসড়া করা যায়নি',
    r.isPremium
      ? 'তবুও খসড়া করলে রেসিপিটি অ্যাপের তালিকা থেকে সরবে, কিন্তু ব্লগে এর টিজার থেকে যাবে।'
      : 'ফ্রি রেসিপি সাইট আর অ্যাপে আসে ব্লগ থেকে, তাই ব্লগের পোস্ট প্রকাশিত থাকলে এটা সেখানে থেকে যাবে। তবুও অ্যাডমিন তালিকায় খসড়া করবেন?'
  );
  if (!blog.go) return false;
  try {
    await hideRecipe(r.id);
  } catch (e) {
    ui.toast(errText(e), 'error');
    return false;
  }
  const sent = await signalApp({ catalog: r.isPremium });
  ui.toast(
    r.isPremium && !sent
      ? `খসড়া করা হলো। ${blog.note} অ্যাপের তালিকা থেকে এখনই সরাতে রেসিপি পাতার "অ্যাপে এখনই পাঠান" চাপুন।`
      : `খসড়া করা হলো। ${blog.note || 'ব্লগে এর পোস্ট ছিল না।'}${sent ? ' খোলা অ্যাপ থেকেও কয়েক সেকেন্ডে সরে যাবে।' : ''}`
  );
  return true;
}

export async function deleteFlow(ui: UiApi, r: Target): Promise<boolean> {
  const ok = await ui.confirm({
    title: 'রেসিপিটি মুছে ফেলবেন?',
    message:
      `"${r.title}" অ্যাপ থেকে স্থায়ীভাবে মুছে যাবে, আর ফেরত আনা যাবে না। ব্লগে এর পোস্ট থাকলে সেটা Blogger-এর ট্র্যাশে যাবে। ` +
      'শুধু সরিয়ে রাখতে চাইলে "খসড়া করুন" ব্যবহার করুন।',
    ok: 'মুছে ফেলুন',
    danger: true,
  });
  if (!ok) return false;
  const blog = await blogStep(
    ui,
    async () => {
      const { blogId, post } = await blogPost(r.id);
      if (!post) return '';
      await trashPost(blogId, post.id);
      return 'ব্লগের পোস্ট ট্র্যাশে গেছে।';
    },
    'ব্লগের পোস্ট সরানো যায়নি',
    'তবুও মুছলে রেসিপিটি অ্যাপের ডাটাবেস থেকে মুছবে, কিন্তু ব্লগের পোস্ট থেকে যাবে। পরে Blogger থেকে হাতে মুছতে হবে।'
  );
  if (!blog.go) return false;
  try {
    await deleteRecipe(r.id);
  } catch (e) {
    ui.toast(errText(e), 'error');
    return false;
  }
  await signalApp({ catalog: r.isPremium });
  ui.toast(`রেসিপি মুছে ফেলা হয়েছে। ${blog.note}`);
  return true;
}

/** Deletes a recipe that was made a draft earlier (and its draft blog post). */
export async function deleteHiddenFlow(ui: UiApi, r: Target): Promise<boolean> {
  const ok = await ui.confirm({
    title: 'খসড়াটি মুছে ফেলবেন?',
    message: `"${r.title}" স্থায়ীভাবে মুছে যাবে, আর ফেরত আনা যাবে না। ব্লগে এর খসড়া পোস্ট থাকলে সেটা Blogger-এর ট্র্যাশে যাবে।`,
    ok: 'মুছে ফেলুন',
    danger: true,
  });
  if (!ok) return false;
  const blog = await blogStep(
    ui,
    async () => {
      const { blogId, post } = await blogPost(r.id);
      if (!post) return '';
      await trashPost(blogId, post.id);
      return 'ব্লগের খসড়া পোস্ট ট্র্যাশে গেছে।';
    },
    'ব্লগের পোস্ট সরানো যায়নি',
    'তবুও মুছলে খসড়াটি মুছবে, কিন্তু ব্লগের খসড়া পোস্ট থেকে যাবে।'
  );
  if (!blog.go) return false;
  try {
    await deleteHidden(r.id);
  } catch (e) {
    ui.toast(errText(e), 'error');
    return false;
  }
  ui.toast(`খসড়া মুছে ফেলা হয়েছে। ${blog.note}`);
  return true;
}

/** Removes a new (GitHub) draft from the list. */
export async function dismissFlow(ui: UiApi, d: { slug: string; title: string }): Promise<boolean> {
  const ok = await ui.confirm({
    title: 'খসড়াটি মুছে ফেলবেন?',
    message: `"${d.title}" খসড়ার তালিকা থেকে সরে যাবে, আর দেখাবে না।`,
    ok: 'মুছে ফেলুন',
    danger: true,
  });
  if (!ok) return false;
  try {
    await dismissRepoDraft(d.slug, d.title, 'deleted');
  } catch (e) {
    ui.toast(errText(e), 'error');
    return false;
  }
  ui.toast('খসড়া মুছে ফেলা হয়েছে');
  return true;
}
