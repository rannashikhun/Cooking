/**
 * Draft tips and blog posts ("খসড়া টিপস ও ব্লগ"), the same idea as draft recipes (draftData.ts):
 * the files are in the GitHub repo rannashikhun/cooking, branch "recipe-drafts", next to the recipe drafts:
 *
 *   drafts/tips/index.json        [{ slug, title, category, coverImage, addedAt }]
 *   drafts/tips/<slug>/tip.json   { title, category, summary, content, readTime, coverImage }
 *   drafts/blog/index.json        [{ slug, title, category, coverImage, addedAt }]
 *   drafts/blog/<slug>/post.json  { title, excerpt, content, coverImage, authorName, category, readTime }
 *
 * (docs: admin-app/DRAFT_FORMAT.md). Publishing writes tips/<slug> or blogPosts/<slug> in Firestore,
 * which is what the phone app reads. The slug is the document id, so a draft that was published once
 * is not shown again, and publishing twice can't make two copies.
 */
import { Timestamp, collection, deleteDoc, doc, documentId, getDoc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { fb } from '../firebase';
import { errText } from '../format';
import { shrinkImageUrl } from '../image';
import { DRAFTS_BASE, SLUG_RE } from './draftData';

export type PostKind = 'tip' | 'blog';

export const POST_DIR: Record<PostKind, string> = { tip: 'tips', blog: 'blog' };
const POST_FILE: Record<PostKind, string> = { tip: 'tip.json', blog: 'post.json' };
/** recycleBin ids that remember a dismissed draft. Not 'skip-…' (that is the recipe drafts' range). */
const SKIP: Record<PostKind, string> = { tip: 'skiptip-', blog: 'skipblog-' };
const FOREVER = () => Timestamp.fromDate(new Date('2100-01-01T00:00:00Z'));
/** recycleBin ids of drafts made from a zip file ("জিপ আপলোড"); the whole draft is kept in the one entry. */
const ZIP: Record<PostKind, string> = { tip: 'ztip-', blog: 'zblog-' };

/** Firestore's limits for these documents (mobile/firebase/firestore.rules: isValidTip, isValidBlogPost). */
export const POST_LIMITS = {
  tip: { title: 140, summary: 300, content: 5000 },
  blog: { title: 160, summary: 320, content: 8000 },
  category: 50,
  readTime: 30,
  author: 80,
  image: 340_000,
};

export interface PostDraftRow {
  kind: PostKind;
  slug: string;
  title: string;
  category: string;
  addedAt: string;
  coverUrl: string;
  /** Made from a zip file: kept in the app's own store, not on GitHub. */
  zip?: boolean;
}

/** One draft, opened: what goes into tips/<slug> or blogPosts/<slug>. `summary` is the blog's excerpt. */
export interface PostDraft {
  kind: PostKind;
  slug: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  readTime: string;
  authorName: string;
  /** data: URL, ready for the database ('' when there is none). */
  imageUrl: string;
}

const fileUrl = (base: string, kind: PostKind, slug: string, name: string) =>
  /^https:\/\//.test(name) ? name : `${base}/${POST_DIR[kind]}/${slug}/${name.split('/').map(encodeURIComponent).join('/')}`;

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' } as RequestInit);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub থেকে খসড়া পড়া যায়নি (HTTP ${res.status})।`);
  return res.json();
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const colOf = (kind: PostKind) => (kind === 'tip' ? fb().paths.tips : fb().paths.blogPosts);

/** Slugs of this kind that are already in the database (published), read only for the slugs asked. */
async function existing(kind: PostKind, slugs: string[]): Promise<Set<string>> {
  const { db } = fb();
  const out = new Set<string>();
  for (let i = 0; i < slugs.length; i += 30) {
    const snap = await getDocs(query(collection(db, colOf(kind)), where(documentId(), 'in', slugs.slice(i, i + 30))));
    snap.docs.forEach((d) => out.add(d.id));
  }
  return out;
}

function binRange(p: string) {
  const { db, paths } = fb();
  // The recycleBin list is admin-only. '.' comes right after '-'.
  return getDocs(query(collection(db, paths.recycleBin), where(documentId(), '>=', p), where(documentId(), '<', p.slice(0, -1) + '.')));
}

async function skippedSlugs(kind: PostKind): Promise<Set<string>> {
  const p = SKIP[kind];
  const snap = await binRange(p);
  return new Set(snap.docs.map((d) => d.id.slice(p.length)));
}

function zipEntry(kind: PostKind, data: Record<string, unknown>): { draft: PostDraft; warnings: string[]; addedAt: string } | null {
  try {
    const p = JSON.parse(String(data.payloadJson || '{}')) as { draft?: PostDraft; warnings?: unknown; addedAt?: unknown };
    if (!p.draft || typeof p.draft !== 'object') return null;
    const d = p.draft;
    const s = (v: unknown) => (typeof v === 'string' ? v : '');
    return {
      draft: {
        kind,
        slug: s(d.slug),
        title: s(d.title),
        category: s(d.category),
        summary: s(d.summary),
        content: s(d.content),
        readTime: s(d.readTime),
        authorName: s(d.authorName),
        imageUrl: /^data:image\//.test(s(d.imageUrl)) || /^https:\/\//.test(s(d.imageUrl)) ? s(d.imageUrl) : '',
      },
      warnings: Array.isArray(p.warnings) ? p.warnings.map(String) : [],
      addedAt: s(p.addedAt),
    };
  } catch {
    return null;
  }
}

/** Drafts of this kind made from zip files (admin only). */
async function listZipPostDrafts(kind: PostKind): Promise<PostDraftRow[]> {
  const snap = await binRange(ZIP[kind]);
  const out: PostDraftRow[] = [];
  snap.docs.forEach((doc) => {
    const e = zipEntry(kind, doc.data());
    if (!e || !SLUG_RE.test(e.draft.slug)) return;
    out.push({ kind, slug: e.draft.slug, title: e.draft.title || e.draft.slug, category: e.draft.category, addedAt: e.addedAt, coverUrl: e.draft.imageUrl, zip: true });
  });
  return out;
}

/** A zip draft, ready for the editor. */
export async function loadZipPostDraft(kind: PostKind, slug: string): Promise<{ draft: PostDraft; warnings: string[] }> {
  const { db, paths } = fb();
  const snap = await getDoc(doc(db, paths.recycleBin, ZIP[kind] + slug));
  const e = snap.exists() ? zipEntry(kind, snap.data()) : null;
  if (!e) throw new Error('এই খসড়া আর নেই।');
  return { draft: e.draft, warnings: e.warnings };
}

/** Keeps a tip / blog post read from a zip file as a draft (admin only). The slug must be new. */
export async function saveZipPostDraft(d: PostDraft, warnings: string[]): Promise<void> {
  if (!SLUG_RE.test(d.slug)) throw new Error('খসড়ার নাম (slug) ঠিক নেই।');
  const { db, paths, auth } = fb();
  await setDoc(doc(db, paths.recycleBin, ZIP[d.kind] + d.slug), {
    itemType: d.kind,
    originalId: d.slug,
    title: (d.title || d.slug).slice(0, 160),
    category: d.category.slice(0, 60),
    payloadJson: JSON.stringify({ v: 1, kind: 'zip-post-draft', draft: d, warnings: warnings.slice(0, 30), addedAt: new Date().toISOString() }),
    deletedByUid: auth.currentUser?.uid || '',
    deletedByName: (auth.currentUser?.displayName || 'অ্যাডমিন').slice(0, 100),
    deletedAt: serverTimestamp(),
    expiresAt: FOREVER(),
  });
}

/** Removes a zip draft (after it was published, or when the admin deletes it). */
export async function deleteZipPostDraft(kind: PostKind, slug: string): Promise<void> {
  if (!SLUG_RE.test(slug)) return;
  const { db, paths } = fb();
  await deleteDoc(doc(db, paths.recycleBin, ZIP[kind] + slug));
}

/** Whether a slug is already used: published, a zip draft, or a draft on GitHub that was dismissed or published. */
export async function postSlugTaken(kind: PostKind, slug: string): Promise<boolean> {
  const { db, paths } = fb();
  const [pub, zip, skip] = await Promise.all([
    getDoc(doc(db, colOf(kind), slug)),
    getDoc(doc(db, paths.recycleBin, ZIP[kind] + slug)),
    getDoc(doc(db, paths.recycleBin, SKIP[kind] + slug)).catch(() => null),
  ]);
  return pub.exists() || zip.exists() || !!skip?.exists();
}

/** The draft list of one kind, newest first, minus published and dismissed ones. */
export async function listPostDrafts(kind: PostKind, isAdmin: boolean, base = DRAFTS_BASE): Promise<{ items: PostDraftRow[]; error: string }> {
  let raw: unknown;
  try {
    raw = await getJson(`${base}/${POST_DIR[kind]}/index.json`);
  } catch (e) {
    const zip = isAdmin ? await listZipPostDrafts(kind).catch(() => []) : [];
    return { items: zip, error: errText(e) };
  }
  const arr = Array.isArray(raw) ? raw : [];
  const seen = new Set<string>();
  let items: PostDraftRow[] = [];
  for (const x of arr as Record<string, unknown>[]) {
    const slug = String(x?.slug || '').trim();
    if (!SLUG_RE.test(slug) || seen.has(slug)) continue;
    seen.add(slug);
    const cover = str(x.coverImage, 400);
    items.push({
      kind,
      slug,
      title: str(x.title, 160) || slug,
      category: str(x.category, 60),
      addedAt: typeof x.addedAt === 'string' ? x.addedAt : '',
      coverUrl: cover ? fileUrl(base, kind, slug, cover) : '',
    });
  }
  let error = '';
  try {
    const done = await existing(kind, items.map((d) => d.slug));
    const skipped = isAdmin ? await skippedSlugs(kind).catch(() => new Set<string>()) : new Set<string>();
    items = items.filter((d) => !done.has(d.slug) && !skipped.has(d.slug));
  } catch (e) {
    error = `কোনগুলো আগেই প্রকাশ হয়েছে, তা দেখা যায়নি: ${errText(e)}`;
  }
  if (isAdmin) {
    try {
      items = [...(await listZipPostDrafts(kind)), ...items];
    } catch (e) {
      error = [error, `জিপ থেকে বানানো খসড়া আনা যায়নি: ${errText(e)}`].filter(Boolean).join(' ');
    }
  }
  items.sort((a, b) => (b.addedAt || '').localeCompare(a.addedAt || ''));
  return { items, error };
}

/** Reads tip.json / post.json and its picture. The picture is shrunk to fit the database when needed. */
export async function loadPostDraft(
  kind: PostKind,
  slug: string,
  onStep?: (t: string) => void,
  base = DRAFTS_BASE
): Promise<{ draft: PostDraft; warnings: string[] }> {
  if (!SLUG_RE.test(slug)) throw new Error('খসড়ার নাম (slug) ঠিক নেই।');
  onStep?.('লেখা পড়া হচ্ছে…');
  const r = (await getJson(fileUrl(base, kind, slug, POST_FILE[kind]))) as Record<string, unknown> | null;
  if (!r || typeof r !== 'object') throw new Error(`এই খসড়ার ${POST_FILE[kind]} পাওয়া যায়নি।`);
  const L = POST_LIMITS[kind];
  const warnings: string[] = [];
  const summaryRaw = typeof (kind === 'blog' ? r.excerpt ?? r.summary : r.summary) === 'string' ? String(kind === 'blog' ? r.excerpt ?? r.summary : r.summary).trim() : '';
  const contentRaw = typeof r.content === 'string' ? r.content.replace(/\r\n/g, '\n').trim() : '';
  if (summaryRaw.length > L.summary) warnings.push(`সারাংশ ${L.summary} অক্ষরের বেশি ছিল, কেটে ছোট করা হয়েছে।`);
  if (contentRaw.length > L.content) warnings.push(`লেখা ${L.content} অক্ষরের বেশি ছিল, কেটে ছোট করা হয়েছে।`);
  const draft: PostDraft = {
    kind,
    slug,
    title: str(r.title, L.title),
    category: str(r.category, POST_LIMITS.category),
    summary: summaryRaw.slice(0, L.summary),
    content: contentRaw.slice(0, L.content),
    readTime: str(r.readTime, POST_LIMITS.readTime),
    authorName: kind === 'blog' ? str(r.authorName, POST_LIMITS.author) || 'রান্না শিখুন' : '',
    imageUrl: '',
  };
  const cover = str(r.coverImage ?? r.image, 400);
  if (cover) {
    onStep?.('ছবি আনা হচ্ছে…');
    try {
      draft.imageUrl = await shrinkImageUrl(fileUrl(base, kind, slug, cover), { maxChars: 200_000, maxSide: 1200 });
    } catch (e) {
      warnings.push(`ছবি আনা যায়নি (${e instanceof Error ? e.message : String(e)})।`);
    }
  } else if (kind === 'blog') warnings.push('খসড়ায় ছবি নেই।');
  return { draft, warnings };
}

/** What is wrong with a draft before it can be published ('' when it is fine). */
export function postProblem(d: PostDraft): string {
  const L = POST_LIMITS[d.kind];
  if (d.title.trim().length < 2) return 'শিরোনাম লিখুন।';
  if (d.title.length > L.title) return `শিরোনাম ${L.title} অক্ষরের মধ্যে রাখুন।`;
  if (!d.content.trim()) return 'মূল লেখা খালি।';
  if (d.content.length > L.content) return `মূল লেখা ${L.content} অক্ষরের মধ্যে রাখুন।`;
  if (d.summary.length > L.summary) return `সারাংশ ${L.summary} অক্ষরের মধ্যে রাখুন।`;
  if (d.category.length > POST_LIMITS.category) return `ধরন ${POST_LIMITS.category} অক্ষরের মধ্যে রাখুন।`;
  if (d.readTime.length > POST_LIMITS.readTime) return `পড়ার সময় ${POST_LIMITS.readTime} অক্ষরের মধ্যে রাখুন।`;
  if (d.authorName.length > POST_LIMITS.author) return `লেখকের নাম ${POST_LIMITS.author} অক্ষরের মধ্যে রাখুন।`;
  if (d.imageUrl.length > POST_LIMITS.image) return 'ছবিটা বেশি বড়।';
  return '';
}

/**
 * Publishes a draft in the app: creates tips/<slug> or blogPosts/<slug>, published.
 * A tip's picture is saved only once the database rules take one (the phone app's tips page shows no
 * picture yet; see admin-app/handoff/README-tip-images.md). Until then the tip is published without it.
 */
export async function publishPostDraft(d: PostDraft): Promise<{ withImage: boolean }> {
  const problem = postProblem(d);
  if (problem) throw new Error(problem);
  if (!SLUG_RE.test(d.slug)) throw new Error('খসড়ার নাম (slug) ঠিক নেই।');
  const { db, auth } = fb();
  const ref = doc(db, colOf(d.kind), d.slug);
  if ((await getDoc(ref)).exists()) throw new Error('এটা আগেই অ্যাপে প্রকাশ হয়েছে।');
  const who = {
    createdByUid: auth.currentUser?.uid || '',
    createdByName: (auth.currentUser?.displayName || auth.currentUser?.email || 'অ্যাডমিন').slice(0, 100),
  };
  const common = {
    title: d.title.trim(),
    category: d.category.trim(),
    content: d.content.trim(),
    readTime: d.readTime.trim(),
    isPublished: true,
    ...(who.createdByUid ? who : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (d.kind === 'blog') {
    await setDoc(ref, { ...common, excerpt: d.summary.trim(), imageUrl: d.imageUrl, authorName: d.authorName.trim() || 'রান্না শিখুন' });
    return { withImage: !!d.imageUrl };
  }
  const tip = { ...common, summary: d.summary.trim() };
  if (d.imageUrl) {
    try {
      await setDoc(ref, { ...tip, imageUrl: d.imageUrl });
      return { withImage: true };
    } catch (e) {
      const code = (e as { code?: string })?.code || '';
      if (!code.includes('permission-denied')) throw e;
      // Today's rules take no picture on a tip: publish the text.
    }
  }
  await setDoc(ref, tip);
  return { withImage: false };
}

/** Hides a draft from the list (its files stay on GitHub). Admin only (the recycleBin store is admin-only). */
export async function dismissPostDraft(kind: PostKind, slug: string, title: string): Promise<void> {
  if (!SLUG_RE.test(slug)) return;
  const { db, paths, auth } = fb();
  await setDoc(doc(db, paths.recycleBin, SKIP[kind] + slug), {
    itemType: kind,
    originalId: slug,
    title: (title || slug).slice(0, 160),
    payloadJson: JSON.stringify({ v: 1, kind: 'dismissed-post-draft', type: kind }),
    deletedByUid: auth.currentUser?.uid || '',
    deletedByName: (auth.currentUser?.displayName || 'অ্যাডমিন').slice(0, 100),
    deletedAt: serverTimestamp(),
    expiresAt: FOREVER(),
  });
}
