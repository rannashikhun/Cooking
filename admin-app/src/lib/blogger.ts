/**
 * One-button posting of a recipe to the রান্না শিখুন Blogger site, in the fixed format the app reads
 * (docs/BLOGGER_POST_FORMAT.md on the blogger-theme branch, format 1).
 *
 *  - Free recipe: the whole recipe goes on Blogger.
 *  - Premium recipe: the full text stays in Firestore; Blogger gets a teaser (photo, summary, details and a
 *    "পুরো রেসিপি অ্যাপে দেখুন" button to the app).
 *
 * Blogger can't take uploaded pictures through its API, and the admin app keeps pictures inside the database
 * (the free Firebase plan has no Storage). So a picture that lives in the database is first put in the
 * person's Google Drive, in a folder only this app made, with "anyone with the link can view" turned on, and
 * the post links to it. The person is asked before that happens.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RecipeBody, RecipeCard } from './data/recipeData';
import { slugProblem, slugTitle } from './blogSlug';
import { GoogleApiError, googleFetch } from './googleAccess';
import { BLOGSPOT_URL, SITE_URL, canonicalBlogUrl } from './appConfig';

export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.rannashikhun.app';
export const ID_RE = /^[a-z][a-z0-9-]{2,59}$/;
export const PREMIUM_LABEL = 'প্রিমিয়াম';
const API = 'https://www.googleapis.com/blogger/v3';

const META: [keyof RecipeCard, string][] = [
  ['cookTime', 'রান্নার সময়'],
  ['prepTime', 'প্রস্তুতির সময়'],
  ['servings', 'পরিবেশন'],
  ['difficulty', 'কাঠিন্য'],
  ['cuisine', 'ধরন'],
  ['dietType', 'খাবার'],
];

const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const bn = (n: number) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

/** The id the app knows this recipe by. Never changes, because the app keeps favourites and history by it. */
export function rsIdFor(firestoreId: string): string {
  const low = firestoreId.toLowerCase();
  if (ID_RE.test(low)) return low;
  const cleaned = `r-${low.replace(/[^a-z0-9-]/g, '-')}`.slice(0, 60);
  return ID_RE.test(cleaned) ? cleaned : `r-${Date.now().toString(36)}`;
}

export const isHttps = (u: string) => /^https:\/\/[^\s"'<>]+$/.test(u);
export const isDataImage = (u: string) => /^data:image\/[a-z+]+;base64,/i.test(u);

export interface PostImages {
  cover: string;
  /** One per step, '' for no picture. */
  steps: string[];
}

export function buildPostHtml(card: RecipeCard, body: RecipeBody, rsId: string, images: PostImages): string {
  if (!ID_RE.test(rsId)) throw new Error(`রেসিপির আইডি ঠিক নেই (${rsId})।`);
  if (!isHttps(images.cover)) throw new Error('মূল ছবির https লিংক লাগবে।');
  const premium = card.isPremium;
  const out: string[] = [];
  out.push(`<div class="rs-recipe" data-rs-type="recipe" data-rs-format="1" data-rs-id="${rsId}" data-premium="${premium}">`);
  out.push(`  <img class="rs-cover" src="${esc(images.cover)}" alt="${esc(card.title.trim())}" />`);
  out.push(`  <p class="rs-summary">${esc(card.subtitle.trim())}</p>`);
  const meta = META.filter(([k]) => String(card[k] ?? '').trim()).map(
    ([k, label]) => `    <li data-key="${k}"><b>${label}:</b> <span class="rs-v">${esc(String(card[k]).trim())}</span></li>`
  );
  out.push('  <ul class="rs-meta">', ...meta, '  </ul>');
  if (premium) {
    const href = `${PLAY_URL}&referrer=${encodeURIComponent(`utm_source=blogger&utm_content=${rsId}`)}`;
    out.push(
      '  <div class="rs-premium-box">',
      '    <p class="rs-premium-text">এটি একটি প্রিমিয়াম রেসিপি। পুরো উপকরণ আর ধাপগুলো রান্না শিখুন অ্যাপে দেখুন।</p>',
      `    <a class="rs-app-btn" href="${esc(href)}">পুরো রেসিপি অ্যাপে দেখুন</a>`,
      '  </div>'
    );
  } else {
    const ingredients = body.ingredients.map((x) => x.trim()).filter(Boolean).map((i) => `    <li>${esc(i)}</li>`);
    out.push('', '  <h2 class="rs-h" id="rs-ingredients">উপকরণ</h2>', '  <ul class="rs-ingredients">', ...ingredients, '  </ul>');
    out.push('', '  <h2 class="rs-h" id="rs-steps">রান্নার ধাপ</h2>', '  <ol class="rs-steps">');
    const steps = body.steps.map((s, i) => ({ ...s, image: images.steps[i] || '' })).filter((s) => s.text.trim() || s.title.trim());
    steps.forEach((s, i) => {
      const n = i + 1;
      out.push(`    <li class="rs-step" id="rs-step-${n}">`);
      if (s.title.trim()) out.push(`      <h3 class="rs-step-title">${esc(s.title.trim())}</h3>`);
      if (isHttps(s.image)) out.push(`      <img class="rs-step-img" src="${esc(s.image)}" alt="ধাপ ${bn(n)}" />`);
      out.push(`      <p class="rs-step-text">${esc(s.text.trim())}</p>`, '    </li>');
    });
    out.push('  </ol>');
    if (body.chefTip.trim()) {
      out.push('', '  <div class="rs-tip">', '    <h2 class="rs-h">রাঁধুনির টিপস</h2>', `    <p class="rs-tip-text">${esc(body.chefTip.trim())}</p>`, '  </div>');
    }
  }
  out.push('</div>');
  return out.join('\n');
}

export function postLabels(card: RecipeCard): string[] {
  const labels = [card.category.trim()].filter(Boolean);
  if (card.isPremium) labels.push(PREMIUM_LABEL);
  return labels;
}

/** What must be fixed before posting, in Bangla. */
export function postProblems(card: RecipeCard, body: RecipeBody): string[] {
  const p: string[] = [];
  if (card.title.trim().length < 2) p.push('রেসিপির নাম লিখুন।');
  if (!card.subtitle.trim()) p.push('ছোট বর্ণনা লিখুন, ব্লগে এটাই সারাংশ হিসেবে দেখাবে।');
  if (!card.category.trim()) p.push('ক্যাটাগরি বেছে নিন, ব্লগে এটাই লেবেল হবে।');
  if (!card.imageUrl) p.push('মূল ছবি দিন।');
  if (!card.isPremium) {
    if (!body.ingredients.some((x) => x.trim())) p.push('ফ্রি রেসিপির জন্য উপকরণ লিখুন।');
    if (!body.steps.some((s) => s.text.trim())) p.push('ফ্রি রেসিপির জন্য অন্তত একটা ধাপ লিখুন।');
  }
  return p;
}

// ---------- Blogger API ----------

const blogIds = new Map<string, string>();

export async function blogIdFor(bloggerUrl: string): Promise<string> {
  const key = canonicalBlogUrl(bloggerUrl || SITE_URL);
  const hit = blogIds.get(key);
  if (hit) return hit;
  // The site's own domain and its blogspot address are the same blog; Blogger knows the blogspot one for sure.
  const tries = key === SITE_URL ? [key, BLOGSPOT_URL] : [key];
  let last: unknown = null;
  for (const url of tries) {
    try {
      const res = await googleFetch(`${API}/blogs/byurl?url=${encodeURIComponent(url + '/')}&fields=id`);
      const j = (await res.json()) as { id?: string };
      if (j.id) {
        blogIds.set(key, j.id);
        return j.id;
      }
    } catch (e) {
      // Only "not found" tries the next address; a sign-in or permission problem is the real answer.
      if (!(e instanceof GoogleApiError) || e.status !== 404) throw e;
      last = e;
    }
  }
  if (last) throw last;
  throw new Error('এই ঠিকানায় কোনো Blogger ব্লগ পাওয়া যায়নি।');
}

export interface ExistingPost {
  id: string;
  status: 'LIVE' | 'DRAFT' | 'SCHEDULED' | string;
  url?: string;
  title: string;
}

const hintKey = (blogId: string) => `rs-admin-blogger-posts-${blogId}`;

async function readHints(blogId: string): Promise<Record<string, string>> {
  try {
    return JSON.parse((await AsyncStorage.getItem(hintKey(blogId))) || '{}') as Record<string, string>;
  } catch {
    return {};
  }
}
async function writeHint(blogId: string, rsId: string, postId: string) {
  const h = await readHints(blogId);
  h[rsId] = postId;
  await AsyncStorage.setItem(hintKey(blogId), JSON.stringify(h)).catch(() => undefined);
}

const hasId = (content: string | undefined, rsId: string) => !!content && content.includes(`data-rs-id="${rsId}"`);

/** The post for this recipe, published or draft, if one exists. */
export async function findPost(blogId: string, rsId: string): Promise<ExistingPost | null> {
  const hint = (await readHints(blogId))[rsId];
  if (hint) {
    try {
      const res = await googleFetch(`${API}/blogs/${blogId}/posts/${hint}?view=AUTHOR&fields=id,status,url,title,content`);
      const p = (await res.json()) as ExistingPost & { content?: string };
      if (hasId(p.content, rsId)) return { id: p.id, status: p.status, url: p.url, title: p.title };
    } catch {
      /* the post was deleted; look through the list below */
    }
  }
  let page = '';
  for (let i = 0; i < 20; i++) {
    const q = new URLSearchParams({ maxResults: '50', fetchBodies: 'true', view: 'AUTHOR', fields: 'nextPageToken,items(id,status,url,title,content)' });
    for (const s of ['live', 'draft', 'scheduled']) q.append('status', s);
    if (page) q.set('pageToken', page);
    const res = await googleFetch(`${API}/blogs/${blogId}/posts?${q.toString()}`);
    const j = (await res.json()) as { nextPageToken?: string; items?: (ExistingPost & { content?: string })[] };
    const hit = (j.items || []).find((p) => hasId(p.content, rsId));
    if (hit) {
      await writeHint(blogId, rsId, hit.id);
      return { id: hit.id, status: hit.status, url: hit.url, title: hit.title };
    }
    if (!j.nextPageToken) return null;
    page = j.nextPageToken;
  }
  return null;
}

export interface PostResult {
  id: string;
  status: string;
  url?: string;
}

/** The post went up, but the Bangla title couldn't be put back; it still shows the English link name as its title. */
export class TitleNotRestoredError extends Error {
  constructor(public post: PostResult, public cause: unknown) {
    super('পোস্টটি প্রকাশ হয়েছে, কিন্তু বাংলা নাম বসানো যায়নি।');
  }
}

/**
 * Blogger treats many new posts close together as spam and then stops the account from making new posts through
 * apps for a while. So new posts (not edits) are spaced out: at least this long after the previous new post.
 */
const NEW_POST_GAP_MS = 20_000;
let lastNewPostAt = 0;
async function spaceNewPosts() {
  const wait = lastNewPostAt + NEW_POST_GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

/**
 * Create or update the post. publish=false keeps a new post (or an existing draft) as a draft that only the
 * blog's owner can see. An existing published post is updated in place and stays published.
 *
 * Blogger makes the address from the title the first time a post is published and keeps it after that. So when
 * `slug` is given and this call publishes a post that isn't live yet, the post is published under the English
 * title made from the slug (aloo-kachori → "aloo kachori" → /2026/12/aloo-kachori.html), and the real title is
 * put back straight after. A post that is already live keeps its address.
 */
export async function savePost(opts: {
  blogId: string;
  rsId: string;
  existing: ExistingPost | null;
  title: string;
  content: string;
  labels: string[];
  publish: boolean;
  slug?: string;
}): Promise<PostResult> {
  const realTitle = opts.title.trim();
  const useSlug = !!opts.slug && opts.publish && opts.existing?.status !== 'LIVE';
  if (useSlug && slugProblem(opts.slug!)) throw new Error(slugProblem(opts.slug!));
  const firstTitle = useSlug ? slugTitle(opts.slug!) : realTitle;
  const payload = (title: string) => ({ kind: 'blogger#post', title, content: opts.content, labels: opts.labels });
  const json = { 'Content-Type': 'application/json' };
  const put = async (id: string, title: string) => {
    const res = await googleFetch(`${API}/blogs/${opts.blogId}/posts/${id}`, {
      method: 'PUT',
      headers: json,
      body: JSON.stringify({ ...payload(title), id }),
    });
    return (await res.json()) as PostResult;
  };
  let post: PostResult;
  if (opts.existing) {
    post = await put(opts.existing.id, firstTitle);
    if (opts.publish && opts.existing.status === 'DRAFT') {
      const pub = await googleFetch(`${API}/blogs/${opts.blogId}/posts/${opts.existing.id}/publish`, { method: 'POST' });
      post = (await pub.json()) as PostResult;
    }
  } else {
    await spaceNewPosts();
    try {
      const res = await googleFetch(`${API}/blogs/${opts.blogId}/posts/?isDraft=${opts.publish ? 'false' : 'true'}`, {
        method: 'POST',
        headers: json,
        body: JSON.stringify(payload(firstTitle)),
      });
      post = (await res.json()) as PostResult;
    } catch (e) {
      // A 403 here while the same account can still edit posts means Blogger has stopped new posts for it.
      if (e instanceof GoogleApiError && e.status === 403 && !/SERVICE_DISABLED|accessNotConfigured/.test(e.reason)) e.newPostBlocked = true;
      throw e;
    } finally {
      lastNewPostAt = Date.now();
    }
  }
  await writeHint(opts.blogId, opts.rsId, post.id);
  if (firstTitle !== realTitle) {
    // The address is fixed now; put the Bangla title back. One retry, since a short network drop shouldn't
    // leave an English title on the site.
    let lastErr: unknown;
    for (let i = 0; i < 2; i++) {
      try {
        const fixed = await put(post.id, realTitle);
        return { ...fixed, url: fixed.url || post.url };
      } catch (e) {
        lastErr = e;
      }
    }
    throw new TitleNotRestoredError(post, lastErr);
  }
  return post;
}

// ---------- Pictures through Google Drive ----------

const DRIVE = 'https://www.googleapis.com/drive/v3';
const FOLDER_NAME = 'রান্না শিখুন ব্লগের ছবি';
const IMG_MAP_KEY = 'rs-admin-drive-images';

/** A short fingerprint of a picture, so the same picture isn't put in Drive twice. */
function fingerprint(s: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = (h2 * 31 + c) | 0;
  }
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}${s.length.toString(36)}`;
}

async function imageMap(): Promise<Record<string, string>> {
  try {
    return JSON.parse((await AsyncStorage.getItem(IMG_MAP_KEY)) || '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

let folderId: string | null = null;
async function driveFolder(): Promise<string> {
  if (folderId) return folderId;
  // drive.file only sees what this app made, so this finds the folder made earlier or nothing.
  const q = `mimeType='application/vnd.google-apps.folder' and name='${FOLDER_NAME}' and trashed=false`;
  const res = await googleFetch(`${DRIVE}/files?q=${encodeURIComponent(q)}&fields=files(id)&spaces=drive`);
  const j = (await res.json()) as { files?: { id: string }[] };
  if (j.files?.[0]) return (folderId = j.files[0].id);
  const made = await googleFetch(`${DRIVE}/files?fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }),
  });
  return (folderId = ((await made.json()) as { id: string }).id);
}

/** Put a database picture (data: URL) in Drive, viewable by link, and give back a link Blogger can show. */
export async function dataImageToHttps(dataUrl: string, name: string): Promise<string> {
  const m = dataUrl.match(/^data:(image\/[a-z+]+);base64,(.*)$/is);
  if (!m) throw new Error('ছবিটা পড়া যায়নি।');
  const key = fingerprint(dataUrl);
  const known = (await imageMap())[key];
  if (known) return known;
  const parent = await driveFolder();
  const boundary = `rs${Date.now().toString(36)}`;
  const meta = JSON.stringify({ name, mimeType: m[1], parents: [parent] });
  const multipart =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
    `--${boundary}\r\nContent-Type: ${m[1]}\r\nContent-Transfer-Encoding: base64\r\n\r\n${m[2].replace(/\s+/g, '')}\r\n--${boundary}--`;
  const up = await googleFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: multipart,
  });
  const { id } = (await up.json()) as { id: string };
  await googleFetch(`${DRIVE}/files/${id}/permissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'reader', type: 'anyone' }),
  });
  const url = `https://lh3.googleusercontent.com/d/${id}`;
  const map = await imageMap();
  map[key] = url;
  await AsyncStorage.setItem(IMG_MAP_KEY, JSON.stringify(map)).catch(() => undefined);
  return url;
}

/** How many database pictures this post would put in Drive. */
export function picturesToUpload(card: RecipeCard, body: RecipeBody, coverOverride: string): number {
  let n = coverOverride.trim() ? 0 : isDataImage(card.imageUrl) ? 1 : 0;
  if (!card.isPremium) n += body.steps.filter((s) => isDataImage(s.image)).length;
  return n;
}

export async function resolveImages(card: RecipeCard, body: RecipeBody, rsId: string, coverOverride: string, onStep?: (t: string) => void): Promise<PostImages> {
  const one = async (u: string, name: string): Promise<string> => {
    if (!u) return '';
    if (isHttps(u)) return u;
    if (isDataImage(u)) {
      onStep?.(`ছবি রাখা হচ্ছে: ${name}`);
      return dataImageToHttps(u, `${rsId}-${name}`);
    }
    return '';
  };
  const cover = coverOverride.trim() ? coverOverride.trim() : await one(card.imageUrl, 'cover');
  const steps: string[] = [];
  if (!card.isPremium) {
    for (let i = 0; i < body.steps.length; i++) steps.push(await one(body.steps[i].image, `step-${i + 1}`));
  }
  return { cover, steps };
}

// ---------- Taking a post down ----------

/** Turns a published post back into a draft: it leaves the site and the app's feed, and can be published again. */
export async function revertPost(blogId: string, postId: string): Promise<void> {
  await googleFetch(`${API}/blogs/${blogId}/posts/${postId}/revert`, { method: 'POST' });
}

/** Moves a post to Blogger's trash (it can still be brought back from Blogger itself). */
export async function trashPost(blogId: string, postId: string): Promise<void> {
  await googleFetch(`${API}/blogs/${blogId}/posts/${postId}?useTrash=true`, { method: 'DELETE' });
}
