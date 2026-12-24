/**
 * Tips and blog posts on the site (Blogger), next to the app (Firestore tips/ and blogPosts/).
 *
 * Each one becomes a Blogger post with one label, "টিপস" or "ব্লগ", so the site's theme can list them on their
 * own pages and keep them out of the recipe lists. The post body is one <div class="rs-post"> in a fixed shape
 * (see buildSitePostHtml; documented in admin-app/TIPS_BLOG_ON_SITE.md). The phone app's recipe reader skips these
 * posts, because it only reads <div class="rs-recipe">.
 *
 * The post is found again by data-rs-id ("tip-<id>" / "blog-<id>", from the Firestore id, never changes), so a
 * second send updates the same post. The address is made once, from an English link name, as for recipes.
 */
import { blogIdFor, dataImageToHttps, isDataImage, isHttps, revertPost, savePost, trashPost, ID_RE, type ExistingPost, type PostResult } from './blogger';
import { normalizeSlug, slugFromTitle, slugProblem } from './blogSlug';
import { readAppConfig } from './data/appConfigData';
import type { PostRow } from './data/postData';
import type { PostKind } from './data/postDraftData';
import { googleFetch } from './googleAccess';
import { SITE_URL } from './appConfig';

const API = 'https://www.googleapis.com/blogger/v3';

/** The Blogger label of each kind. The site's theme lists posts by these. */
export const SITE_LABEL: Record<PostKind, string> = { tip: 'টিপস', blog: 'ব্লগ' };

const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** The id the post carries on the site: "tip-…" or "blog-…", from the Firestore id. */
export function siteIdFor(kind: PostKind, firestoreId: string): string {
  const id = `${kind}-${firestoreId.toLowerCase().replace(/[^a-z0-9-]/g, '-')}`.replace(/-+/g, '-').replace(/-$/, '').slice(0, 60);
  if (!ID_RE.test(id)) throw new Error(`আইডি ঠিক নেই (${id})।`);
  return id;
}

/** The post body. Text is escaped; paragraphs are split on blank lines, single line breaks kept. */
export function buildSitePostHtml(p: PostRow, siteId: string, coverUrl: string): string {
  const out: string[] = [];
  out.push(`<div class="rs-post" data-rs-type="${p.kind}" data-rs-format="1" data-rs-id="${siteId}">`);
  if (isHttps(coverUrl)) out.push(`  <img class="rs-post-cover" src="${esc(coverUrl)}" alt="${esc(p.title.trim())}" />`);
  if (p.summary.trim()) out.push(`  <p class="rs-post-summary">${esc(p.summary.trim())}</p>`);
  const meta: [string, string, string][] = [
    ['category', 'বিষয়', p.category.trim()],
    ['readTime', 'পড়তে সময়', p.readTime.trim()],
    ['authorName', 'লেখক', p.kind === 'blog' ? p.authorName.trim() || 'রান্না শিখুন' : ''],
  ];
  const li = meta.filter(([, , v]) => v).map(([k, label, v]) => `    <li data-key="${k}"><b>${label}:</b> <span class="rs-v">${esc(v)}</span></li>`);
  if (li.length) out.push('  <ul class="rs-post-meta">', ...li, '  </ul>');
  out.push('  <div class="rs-post-body">');
  for (const para of p.content.trim().split(/\n\s*\n/)) {
    const t = para.trim();
    if (t) out.push(`    <p>${t.split('\n').map((l) => esc(l.trim())).join('<br />')}</p>`);
  }
  out.push('  </div>', '</div>');
  return out.join('\n');
}

let blogIdCache = '';
export async function siteBlogId(): Promise<string> {
  if (blogIdCache) return blogIdCache;
  let url = '';
  try {
    url = (await readAppConfig()).bloggerUrl;
  } catch {
    /* fall back below */
  }
  return (blogIdCache = await blogIdFor(url || SITE_URL));
}

/** Every tip and blog post on the site (published or draft there), by its data-rs-id. */
export async function listSitePosts(blogId: string): Promise<Map<string, ExistingPost>> {
  const map = new Map<string, ExistingPost>();
  for (const label of Object.values(SITE_LABEL)) {
    let page = '';
    for (let i = 0; i < 20; i++) {
      const q = new URLSearchParams({ maxResults: '50', fetchBodies: 'true', view: 'AUTHOR', labels: label, fields: 'nextPageToken,items(id,status,url,title,content)' });
      for (const s of ['live', 'draft', 'scheduled']) q.append('status', s);
      if (page) q.set('pageToken', page);
      const res = await googleFetch(`${API}/blogs/${blogId}/posts?${q.toString()}`);
      const j = (await res.json()) as { nextPageToken?: string; items?: (ExistingPost & { content?: string })[] };
      for (const p of j.items || []) {
        const m = /<div class="rs-post"[^>]*data-rs-id="([a-z0-9-]+)"/.exec(p.content || '');
        if (m && !map.has(m[1])) map.set(m[1], { id: p.id, status: p.status, url: p.url, title: p.title });
      }
      if (!j.nextPageToken) break;
      page = j.nextPageToken;
    }
  }
  return map;
}

/** The English link name: the draft's own name when it is one, else one made from the title. */
function linkName(p: PostRow, hint?: string): string {
  for (const s of [normalizeSlug(hint || ''), slugFromTitle(p.title)]) if (s && !slugProblem(s)) return s;
  return `${p.kind}-${Date.now().toString(36)}`;
}

/**
 * Puts the tip or blog post on the site, published, or updates it there. `existing` from listSitePosts
 * (undefined: look it up here). Throws TitleNotRestoredError like savePost when only the Bangla title is missing.
 */
export async function sendToSite(p: PostRow, opts: { existing?: ExistingPost | null; slugHint?: string; onStep?: (t: string) => void } = {}): Promise<PostResult> {
  if (!p.id) throw new Error('আগে সেভ করুন।');
  const blogId = await siteBlogId();
  const siteId = siteIdFor(p.kind, p.id);
  let existing = opts.existing;
  if (existing === undefined) {
    opts.onStep?.('সাইটে আগের পোস্ট খোঁজা হচ্ছে…');
    existing = (await listSitePosts(blogId)).get(siteId) || null;
  }
  let cover = '';
  if (isHttps(p.imageUrl)) cover = p.imageUrl;
  else if (isDataImage(p.imageUrl)) {
    opts.onStep?.('ছবি রাখা হচ্ছে…');
    cover = await dataImageToHttps(p.imageUrl, `${siteId}-cover`);
  }
  opts.onStep?.('সাইটে প্রকাশ হচ্ছে…');
  const live = existing?.status === 'LIVE';
  return savePost({
    blogId,
    rsId: siteId,
    existing,
    title: p.title.trim(),
    content: buildSitePostHtml(p, siteId, cover),
    labels: [SITE_LABEL[p.kind]],
    publish: true,
    slug: live ? undefined : linkName(p, opts.slugHint),
  });
}

/** Hidden in the app: the site post goes back to a Blogger draft (off the site, can come back). */
export async function hideOnSite(p: PostRow, existing?: ExistingPost | null): Promise<boolean> {
  const blogId = await siteBlogId();
  const post = existing === undefined ? (await listSitePosts(blogId)).get(siteIdFor(p.kind, p.id)) : existing;
  if (!post || post.status !== 'LIVE') return false;
  await revertPost(blogId, post.id);
  return true;
}

/** Deleted in the app: the site post goes to Blogger's trash. */
export async function removeFromSite(p: PostRow, existing?: ExistingPost | null): Promise<boolean> {
  const blogId = await siteBlogId();
  const post = existing === undefined ? (await listSitePosts(blogId)).get(siteIdFor(p.kind, p.id)) : existing;
  if (!post) return false;
  await trashPost(blogId, post.id);
  return true;
}
