/**
 * Draft recipes ("খসড়া রেসিপি"), from two places:
 *
 *  1. New drafts written by Claude from cooking videos. They are files in the GitHub repo rannashikhun/cooking,
 *     branch "recipe-drafts", folder drafts/ (docs: admin-app/DRAFT_FORMAT.md). The pictures are big, and the
 *     free Firebase plan has no file storage, so the files stay on GitHub and are read over raw.githubusercontent.com.
 *     Nothing is read from the database until the admin opens one; opening shrinks the pictures and fills the editor.
 *
 *  2. Recipes the admin took off the app and the site ("খসড়া করুন"). The whole recipe (card + text + pictures)
 *     moves into the admin-only recycleBin collection, which the current database rules already allow, and the
 *     recipe itself is removed from recipes/. Saving it again puts it back under the same id.
 *
 * A dismissed new draft (deleted, or already made into a recipe) is remembered by a small recycleBin entry,
 * so the list doesn't show it again. Its files stay on GitHub.
 */
import {
  Timestamp,
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import { fb } from '../firebase';
import { errText } from '../format';
import { shrinkImageUrl } from '../image';
import { LIMITS, emptyRecipe, getRecipe, type RecipeBody, type RecipeCard } from './recipeData';

export const DRAFTS_REPO = 'rannashikhun/cooking';
export const DRAFTS_BRANCH = 'recipe-drafts';
export const DRAFTS_BASE = `https://raw.githubusercontent.com/${DRAFTS_REPO}/${DRAFTS_BRANCH}/drafts`;
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/;

const HIDE = 'hide-';
const PART = 'hidc-';
const SKIP = 'skip-';
const PART_CHARS = 300_000; // ≤ ~900 KB even if every character were Bangla (3 bytes); Firestore allows 1 MiB a doc.
const FOREVER = () => Timestamp.fromDate(new Date('2100-01-01T00:00:00Z'));

export interface RepoDraft {
  kind: 'repo';
  slug: string;
  title: string;
  isPremium: boolean;
  addedAt: string;
  coverUrl: string;
}

/** A step picture still to be cut from the video at this time (a zip draft written by an AI that can't cut frames). */
export interface FrameNeed {
  /** Step index (0-based). */
  step: number;
  /** As written in the zip, e.g. "02:15". */
  time: string;
  seconds: number;
}

/** What a draft that came from a zip file ("জিপ আপলোড") keeps besides the recipe itself. */
export interface ZipInfo {
  /** English link name for the blog post ('' = make one from the title). */
  slug: string;
  /** Step pictures still to cut from the video (PC software). */
  frames: FrameNeed[];
  /** Small list picture (data: URL) or ''. */
  thumb: string;
  /** Notes from reading the zip, shown in the editor. */
  warnings: string[];
}

export interface HiddenRecipe {
  kind: 'hidden';
  id: string;
  title: string;
  category: string;
  isPremium: boolean;
  hiddenAt: unknown;
  /** Set when this is a new draft made from a zip file, not a recipe taken off the app. */
  zip?: ZipInfo;
}

export type DraftItem = RepoDraft | HiddenRecipe;

const fileUrl = (slug: string, name: string, base = DRAFTS_BASE) =>
  /^https:\/\//.test(name) ? name : `${base}/${slug}/${name.split('/').map(encodeURIComponent).join('/')}`;

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' } as RequestInit);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub থেকে খসড়া পড়া যায়নি (HTTP ${res.status})।`);
  return res.json();
}

/** New drafts on GitHub, minus dismissed ones and ones whose title is already a recipe. */
async function listRepoDrafts(skipped: Set<string>): Promise<{ items: RepoDraft[]; error: string }> {
  let raw: unknown;
  try {
    raw = await getJson(`${DRAFTS_BASE}/index.json`);
  } catch (e) {
    return { items: [], error: errText(e) };
  }
  const arr = Array.isArray(raw) ? raw : Array.isArray((raw as { drafts?: unknown })?.drafts) ? (raw as { drafts: unknown[] }).drafts : [];
  const seen = new Set<string>();
  let items: RepoDraft[] = [];
  for (const x of arr as Record<string, unknown>[]) {
    const slug = String(x?.slug || '').trim();
    if (!SLUG_RE.test(slug) || seen.has(slug) || skipped.has(slug)) continue;
    seen.add(slug);
    const cover = typeof x.coverImage === 'string' && x.coverImage ? x.coverImage : '';
    items.push({
      kind: 'repo',
      slug,
      title: String(x.title || slug).slice(0, 140),
      isPremium: x.isPremium === true,
      addedAt: typeof x.addedAt === 'string' ? x.addedAt : '',
      coverUrl: cover ? fileUrl(slug, cover) : '',
    });
  }
  // Drop drafts that already became recipes (same title), as the old site did. Reads only the matches.
  const titles = [...new Set(items.map((d) => d.title.trim()).filter(Boolean))];
  const taken = new Set<string>();
  const { db, paths } = fb();
  for (let i = 0; i < titles.length; i += 30) {
    try {
      const snap = await getDocs(query(collection(db, paths.recipes), where('title', 'in', titles.slice(i, i + 30))));
      snap.docs.forEach((d) => taken.add(String(d.get('title') || '').trim()));
    } catch {
      /* can't check: show them all */
    }
  }
  items = items.filter((d) => !taken.has(d.title.trim()));
  items.sort((a, b) => (b.addedAt || '').localeCompare(a.addedAt || ''));
  return { items, error: '' };
}

async function idRange(prefix: string) {
  const { db, paths } = fb();
  // '.' comes right after '-', so this is every id that starts with the prefix.
  const end = prefix.slice(0, -1) + '.';
  return getDocs(query(collection(db, paths.recycleBin), where(documentId(), '>=', prefix), where(documentId(), '<', end)));
}

export async function listDrafts(isAdmin: boolean): Promise<{ items: DraftItem[]; repoError: string; hiddenError: string }> {
  let hidden: HiddenRecipe[] = [];
  let hiddenError = '';
  const skipped = new Set<string>();
  if (isAdmin) {
    try {
      const [h, s] = await Promise.all([idRange(HIDE), idRange(SKIP)]);
      s.docs.forEach((d) => skipped.add(d.id.slice(SKIP.length)));
      hidden = h.docs.map((d) => {
        let meta: Record<string, unknown> = {};
        try {
          meta = JSON.parse(String(d.get('payloadJson') || '{}'));
        } catch {
          /* old or broken entry */
        }
        return {
          kind: 'hidden' as const,
          id: String(d.get('originalId') || d.id.slice(HIDE.length)),
          title: String(d.get('title') || ''),
          category: String(d.get('category') || ''),
          isPremium: meta.isPremium === true,
          hiddenAt: d.get('deletedAt'),
          ...(meta.kind === 'zip-draft' ? { zip: zipInfoOf(meta) } : {}),
        };
      });
      hidden.sort((a, b) => ((b.hiddenAt as Timestamp)?.toMillis?.() || 0) - ((a.hiddenAt as Timestamp)?.toMillis?.() || 0));
    } catch (e) {
      hiddenError = errText(e);
    }
  }
  const repo = await listRepoDrafts(skipped);
  return { items: [...repo.items, ...hidden], repoError: repo.error, hiddenError };
}

// ---------- Opening a new draft from GitHub ----------

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Reads drafts/<slug>/recipe.json and its pictures into the editor's shape. Pictures are shrunk to fit the database. */
export async function loadRepoDraft(
  slug: string,
  onStep?: (t: string) => void,
  base = DRAFTS_BASE
): Promise<{ card: RecipeCard; body: RecipeBody; warnings: string[] }> {
  if (!SLUG_RE.test(slug)) throw new Error('খসড়ার নাম (slug) ঠিক নেই।');
  onStep?.('রেসিপির লেখা পড়া হচ্ছে…');
  const r = (await getJson(`${base}/${slug}/recipe.json`)) as Record<string, any> | null;
  if (!r || typeof r !== 'object') throw new Error('এই খসড়ার recipe.json পাওয়া যায়নি।');
  const warnings: string[] = [];
  const blank = emptyRecipe();
  const card: RecipeCard = {
    ...blank.card,
    title: str(r.title, LIMITS.title),
    subtitle: str(r.subtitle ?? r.summary, LIMITS.subtitle),
    category: str(r.category, 40),
    cookTime: str(r.cookTime, 40),
    prepTime: str(r.prepTime, 40),
    servings: str(r.servings, 30),
    cuisine: str(r.cuisine, 40) || blank.card.cuisine,
    difficulty: ['সহজ', 'মাঝারি', 'কঠিন'].includes(r.difficulty) ? r.difficulty : 'সহজ',
    dietType: r.dietType === 'ভেজ' ? 'ভেজ' : 'নন-ভেজ',
    isPremium: r.isPremium === true,
    isFeatured: false,
  };
  const ingredients = (Array.isArray(r.ingredients) ? r.ingredients : []).map((x: unknown) => str(x, 300)).filter(Boolean).slice(0, LIMITS.list);
  const rawSteps: any[] = Array.isArray(r.steps) ? r.steps : [];
  if (rawSteps.length > LIMITS.list) warnings.push(`ধাপ ${rawSteps.length}টি ছিল, প্রথম ৪০টি নেওয়া হয়েছে।`);
  const steps = rawSteps.slice(0, LIMITS.list).map((s) =>
    typeof s === 'string' ? { title: '', text: s.trim(), image: '' } : { title: str(s?.title, 200), text: str(s?.text, 3000), image: str(s?.image, 400) }
  );
  const chefTip = str(r.chefTip, LIMITS.chefTip);

  const coverName = str(r.coverImage, 400);
  if (coverName) {
    onStep?.('মূল ছবি আনা হচ্ছে…');
    try {
      card.imageUrl = await shrinkImageUrl(fileUrl(slug, coverName, base), { maxChars: LIMITS.cover - 1000, maxSide: 1000 });
    } catch (e) {
      warnings.push(`মূল ছবি আনা যায়নি (${e instanceof Error ? e.message : String(e)})। এডিটরে ছবি বেছে নিন।`);
    }
  } else warnings.push('খসড়ায় মূল ছবি নেই। এডিটরে ছবি বেছে নিন।');

  // Step pictures share the 1 MB text document with the text, so each gets an equal share of what is left.
  const withImg = steps.filter((s) => s.image).length;
  const textSize = JSON.stringify({ ingredients, steps: steps.map((s) => [s.title, s.text]), chefTip }).length;
  const share = withImg ? Math.min(120_000, Math.floor((LIMITS.contentDoc - 40_000 - textSize) / withImg)) : 0;
  let n = 0;
  for (const s of steps) {
    if (!s.image) continue;
    n += 1;
    onStep?.(`ধাপের ছবি আনা হচ্ছে (${n}/${withImg})…`);
    try {
      s.image = await shrinkImageUrl(fileUrl(slug, s.image, base), { maxChars: Math.max(20_000, share), maxSide: 800 });
    } catch (e) {
      warnings.push(`ধাপ ${n}-এর ছবি আনা যায়নি, ছবি ছাড়া রাখা হলো।`);
      s.image = '';
    }
  }
  return { card, body: { ingredients, steps: steps.length ? steps : blank.body.steps, chefTip }, warnings };
}

/** Hides a new draft from the list (its files stay on GitHub). why='imported' after it became a recipe. */
export async function dismissRepoDraft(slug: string, title: string, why: 'deleted' | 'imported'): Promise<void> {
  if (!SLUG_RE.test(slug)) return;
  const { db, paths, auth } = fb();
  const b = writeBatch(db);
  b.set(doc(db, paths.recycleBin, SKIP + slug), {
    itemType: 'recipe',
    originalId: slug,
    title: (title || slug).slice(0, 160),
    payloadJson: JSON.stringify({ v: 1, kind: 'dismissed-draft', why }),
    deletedByUid: auth.currentUser?.uid || '',
    deletedByName: (auth.currentUser?.displayName || 'অ্যাডমিন').slice(0, 100),
    deletedAt: serverTimestamp(),
    expiresAt: FOREVER(),
  });
  await b.commit();
}

// ---------- Taking a recipe off the app and the site, and back ----------

/** Adds a whole recipe (card + text + pictures) to the admin-only store under hide-<id>, split into parts. */
function writeHidden(b: WriteBatch, id: string, card: RecipeCard, body: RecipeBody, extraMeta: Record<string, unknown> = {}) {
  const { db, paths, auth } = fb();
  const json = JSON.stringify({ v: 1, card: { ...card, createdAt: null }, body });
  const parts = Math.max(1, Math.ceil(json.length / PART_CHARS));
  const size = Math.ceil(json.length / parts);
  const who = { deletedByUid: auth.currentUser?.uid || '', deletedByName: (auth.currentUser?.displayName || 'অ্যাডমিন').slice(0, 100) };
  b.set(doc(db, paths.recycleBin, HIDE + id), {
    itemType: 'recipe',
    originalId: id,
    title: (card.title || id).slice(0, 160),
    subtitle: card.subtitle.slice(0, 320),
    category: card.category.slice(0, 60),
    payloadJson: JSON.stringify({ v: 1, kind: 'hidden-recipe', parts, isPremium: card.isPremium, ...extraMeta }),
    ...who,
    deletedAt: serverTimestamp(),
    expiresAt: FOREVER(),
  });
  for (let i = 0; i < parts; i++) {
    b.set(doc(db, paths.recycleBin, `${PART}${id}-${i}`), {
      itemType: 'recipe',
      originalId: id,
      title: `অংশ ${i + 1}/${parts}: ${card.title || id}`.slice(0, 160),
      payloadJson: json.slice(i * size, (i + 1) * size),
      ...who,
      deletedAt: serverTimestamp(),
      expiresAt: FOREVER(),
    });
  }
}

/** Moves a recipe (all of it) into the admin-only store and removes it from recipes/, in one go. */
export async function hideRecipe(id: string): Promise<{ title: string }> {
  const r = await getRecipe(id);
  if (!r) throw new Error('এই রেসিপি আর নেই।');
  const { db, paths } = fb();
  const b = writeBatch(db);
  writeHidden(b, id, r.card, r.body);
  b.delete(doc(db, paths.recipes, id, paths.recipeContent[0], paths.recipeContent[1]));
  b.delete(doc(db, paths.recipes, id));
  await b.commit();
  return { title: r.card.title };
}

function zipInfoOf(meta: Record<string, unknown>): ZipInfo {
  const frames = (Array.isArray(meta.frames) ? meta.frames : [])
    .map((f: any) => ({ step: Number(f?.step), time: String(f?.time || ''), seconds: Number(f?.seconds) }))
    .filter((f) => Number.isInteger(f.step) && f.step >= -1 && Number.isFinite(f.seconds) && f.seconds >= 0);
  return {
    slug: typeof meta.slug === 'string' ? meta.slug : '',
    frames,
    thumb: typeof meta.thumb === 'string' && /^data:image\//.test(meta.thumb) ? meta.thumb : '',
    warnings: Array.isArray(meta.warnings) ? meta.warnings.map(String).slice(0, 30) : [],
  };
}

/**
 * Saves a recipe read from a zip file as a new draft (admin-only store, same place as recipes taken off the app,
 * so opening, saving and one-press publishing work the same). replaceId: an earlier copy of the same zip draft
 * to remove in the same write (after step pictures were cut). Returns the new draft's id.
 */
export async function saveZipDraft(card: RecipeCard, body: RecipeBody, zip: ZipInfo, replaceId = ''): Promise<string> {
  const { db, paths } = fb();
  const id = doc(collection(db, paths.recipes)).id;
  const remove = replaceId ? await removeHiddenInto(replaceId).catch(() => null) : null;
  const b = writeBatch(db);
  writeHidden(b, id, { ...card, id: '', isFeatured: false }, body, {
    kind: 'zip-draft',
    slug: zip.slug,
    frames: zip.frames,
    thumb: zip.thumb,
    warnings: zip.warnings.slice(0, 30),
  });
  if (remove) remove(b);
  await b.commit();
  return id;
}

/** Slugs of the zip drafts in the list now (so a new zip doesn't reuse one). */
export async function zipDraftSlugs(): Promise<Set<string>> {
  const out = new Set<string>();
  const h = await idRange(HIDE);
  h.docs.forEach((d) => {
    try {
      const m = JSON.parse(String(d.get('payloadJson') || '{}'));
      if (m.kind === 'zip-draft' && typeof m.slug === 'string' && m.slug) out.add(m.slug);
    } catch {
      /* skip */
    }
  });
  return out;
}

async function hiddenParts(id: string): Promise<{ parts: number; zip?: ZipInfo }> {
  const { db, paths } = fb();
  const snap = await getDoc(doc(db, paths.recycleBin, HIDE + id));
  if (!snap.exists()) throw new Error('এই খসড়া আর নেই।');
  const meta = JSON.parse(String(snap.get('payloadJson') || '{}')) as Record<string, unknown>;
  return { parts: Math.max(1, Number(meta.parts) || 1), ...(meta.kind === 'zip-draft' ? { zip: zipInfoOf(meta) } : {}) };
}

/** The hidden recipe, ready for the editor (same id, rating and author). */
export async function loadHidden(id: string): Promise<{ card: RecipeCard; body: RecipeBody; zip?: ZipInfo }> {
  const { db, paths } = fb();
  const { parts, zip } = await hiddenParts(id);
  let json = '';
  for (let i = 0; i < parts; i++) {
    const p = await getDoc(doc(db, paths.recycleBin, `${PART}${id}-${i}`));
    if (!p.exists()) throw new Error('খসড়ার একটা অংশ পাওয়া যায়নি, তাই খোলা গেল না।');
    json += String(p.get('payloadJson') || '');
  }
  const data = JSON.parse(json) as { card: RecipeCard; body: RecipeBody };
  return { card: { ...emptyRecipe().card, ...data.card, id }, body: data.body, ...(zip ? { zip } : {}) };
}

/** Adds "remove the hidden copy" to a batch (used when the recipe is saved back, so both happen together). */
export async function removeHiddenInto(id: string): Promise<(b: WriteBatch) => void> {
  const { db, paths } = fb();
  const { parts } = await hiddenParts(id);
  return (b) => {
    b.delete(doc(db, paths.recycleBin, HIDE + id));
    for (let i = 0; i < parts; i++) b.delete(doc(db, paths.recycleBin, `${PART}${id}-${i}`));
  };
}

export async function deleteHidden(id: string): Promise<void> {
  const { db } = fb();
  const add = await removeHiddenInto(id).catch(() => null);
  const b = writeBatch(db);
  if (add) add(b);
  else b.delete(doc(db, fb().paths.recycleBin, HIDE + id));
  await b.commit();
}
