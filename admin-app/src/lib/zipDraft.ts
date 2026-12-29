/**
 * "জিপ আপলোড": a zip file made by another AI (text + pictures) becomes a draft straight away, never published.
 * Format (owner's request 2026-12-29, written in the রেসিপি-পোস্ট channel; docs: admin-app/ZIP_FORMAT.md):
 *
 *  - The zip's top level holds exactly one of recipe.json (রেসিপি), tip.json (টিপস) or post.json (ব্লগ),
 *    with the same fields as the GitHub drafts (admin-app/DRAFT_FORMAT.md) plus `slug` and, for a recipe, `youtube`.
 *    (A zip of a single folder that holds these is read the same way.)
 *  - Pictures sit in the zip (top level or images/), JPEG, PNG or WebP, named in coverImage / steps[].image.
 *  - A recipe step may give "imageTime": "02:15" instead of "image": the PC software cuts that frame from the video
 *    file the admin picks; the phone keeps the time with the draft so the PC can cut it later.
 *
 * Nothing in the zip is ever run; files other than the JSON and pictures are ignored.
 */
import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File as FsFile } from 'expo-file-system';
import { strFromU8, unzipSync } from 'fflate';
import { normalizeSlug, slugFromTitle, slugProblem } from './blogSlug';
import { imageMimeOf, shrinkDataUrl, shrinkImageBytes, shrinkImageUrl } from './image';
import { LIMITS, emptyRecipe, type Category, type RecipeBody, type RecipeCard } from './data/recipeData';
import type { FrameNeed, ZipInfo } from './data/draftData';
import { POST_LIMITS, type PostDraft, type PostKind } from './data/postDraftData';

/** FrameNeed.step for the recipe's cover picture (thumbnail) instead of a step. */
export const COVER_FRAME = -1;
export const ZIP_MAX_BYTES = 60 * 1024 * 1024;
const ENTRY_MAX = 40 * 1024 * 1024;
const TOTAL_MAX = 250 * 1024 * 1024;
const JSON_FILE: Record<'recipe' | PostKind, string> = { recipe: 'recipe.json', tip: 'tip.json', blog: 'post.json' };

export type ZipKind = 'recipe' | PostKind;

/** A zip with something wrong: the message is shown to the admin as it is, and nothing is saved. */
export class ZipError extends Error {}

export interface ZipContents {
  kind: ZipKind;
  json: Record<string, unknown>;
  /** Pictures by their path inside the zip (lower case, after the shared top folder if any). */
  images: Map<string, { name: string; bytes: Uint8Array }>;
}

/** Lets the admin pick a zip file. null when they cancel. */
export async function pickZip(): Promise<{ name: string; bytes: Uint8Array } | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: Platform.OS === 'web' ? ['.zip', 'application/zip', 'application/x-zip-compressed'] : ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  const name = a.name || 'file.zip';
  if (!/\.zip$/i.test(name) && a.mimeType && !/zip/i.test(a.mimeType)) throw new ZipError(`"${name}" জিপ ফাইল নয়। .zip ফাইল বেছে নিন।`);
  if (a.size && a.size > ZIP_MAX_BYTES) throw new ZipError(`জিপ ফাইলটা অনেক বড় (${Math.round(a.size / 1048576)} MB)। ৬০ MB-এর মধ্যে রাখুন।`);
  let bytes: Uint8Array;
  if (Platform.OS === 'web') {
    if (!a.file) throw new ZipError('ফাইলটা পড়া যায়নি।');
    bytes = new Uint8Array(await a.file.arrayBuffer());
  } else {
    bytes = await new FsFile(a.uri).bytes();
  }
  if (bytes.length > ZIP_MAX_BYTES) throw new ZipError(`জিপ ফাইলটা অনেক বড় (${Math.round(bytes.length / 1048576)} MB)। ৬০ MB-এর মধ্যে রাখুন।`);
  return { name, bytes };
}

const clean = (p: string) => p.replace(/\\/g, '/').replace(/^\.?\/+/, '');
const skipPath = (p: string) => p.endsWith('/') || /(^|\/)(__MACOSX|\.)/.test(p);

/** Opens the zip and finds which kind of draft it is. Throws ZipError with a plain Bangla reason. */
export function readZip(bytes: Uint8Array): ZipContents {
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new ZipError('ফাইলটা জিপ নয়, বা নষ্ট হয়ে আছে।');
  let total = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (f) => {
        const p = clean(f.name);
        if (skipPath(p)) return false;
        const want = /\.json$/i.test(p) || !!imageMimeOf(p);
        if (!want) return false;
        if (f.originalSize > ENTRY_MAX) throw new ZipError(`জিপের "${p}" ফাইলটা অনেক বড়।`);
        total += f.originalSize;
        if (total > TOTAL_MAX) throw new ZipError('জিপের ভেতরের ফাইলগুলো মিলিয়ে অনেক বড়।');
        return true;
      },
    });
  } catch (e) {
    if (e instanceof ZipError) throw e;
    throw new ZipError('জিপ ফাইলটা খোলা গেল না (নষ্ট বা অন্য ধরনের ফাইল)।');
  }
  const entries = Object.entries(files).map(([p, b]) => [clean(p), b] as const);
  // A zip of one folder: read inside that folder.
  let prefix = '';
  const roots = (paths: string[]) => paths.filter((p) => Object.values(JSON_FILE).includes(p.toLowerCase()));
  if (!roots(entries.map(([p]) => p)).length) {
    const tops = new Set(entries.map(([p]) => (p.includes('/') ? p.split('/')[0] : '')));
    if (tops.size === 1 && !tops.has('')) prefix = `${[...tops][0]}/`;
  }
  const inner = entries.filter(([p]) => p.startsWith(prefix)).map(([p, b]) => [p.slice(prefix.length), b] as const);
  const found = (Object.keys(JSON_FILE) as ZipKind[]).filter((k) => inner.some(([p]) => p.toLowerCase() === JSON_FILE[k]));
  if (!found.length) throw new ZipError('জিপের ভেতরে recipe.json, tip.json বা post.json কোনোটাই পাওয়া যায়নি।');
  if (found.length > 1) throw new ZipError(`জিপে একসাথে ${found.map((k) => JSON_FILE[k]).join(' আর ')} আছে। এক জিপে শুধু একটা থাকবে।`);
  const kind = found[0];
  const raw = inner.find(([p]) => p.toLowerCase() === JSON_FILE[kind])![1];
  let json: unknown;
  try {
    json = JSON.parse(strFromU8(raw).replace(/^\uFEFF/, ''));
  } catch {
    throw new ZipError(`${JSON_FILE[kind]} ঠিকমতো লেখা নেই (JSON পড়া যায়নি)।`);
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new ZipError(`${JSON_FILE[kind]} ঠিকমতো লেখা নেই।`);
  const images = new Map<string, { name: string; bytes: Uint8Array }>();
  for (const [p, b] of inner) if (imageMimeOf(p)) images.set(p.toLowerCase(), { name: p, bytes: b });
  return { kind, json: json as Record<string, unknown>, images };
}

/** The picture a JSON field names: as written, or under images/, or (when only one has that name) anywhere. */
function findImage(z: ZipContents, name: string): { name: string; bytes: Uint8Array } | null {
  const n = clean(name).toLowerCase();
  const hit = z.images.get(n) || z.images.get(`images/${n}`);
  if (hit) return hit;
  const base = n.split('/').pop() || n;
  const same = [...z.images.entries()].filter(([p]) => (p.split('/').pop() || p) === base);
  return same.length === 1 ? same[0][1] : null;
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** "02:15", "1:02:15" or 135 → seconds; NaN when it can't be read. */
export function parseTime(v: unknown): number {
  if (typeof v === 'number') return v >= 0 ? v : NaN;
  const t = String(v ?? '').trim();
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  const m = /^(?:(\d{1,2}):)?(\d{1,3}):(\d{1,2}(?:\.\d+)?)$/.exec(t);
  if (!m) return NaN;
  const sec = Number(m[3]);
  if (sec >= 60 || (m[1] && Number(m[2]) >= 60)) return NaN;
  return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + sec;
}

export function youtubeId(url: string): string {
  const m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{11})/.exec(url || '');
  return m ? m[1] : '';
}

/** The category name in the app closest to what the zip says ('' when nothing is close). */
export function closestCategory(name: string, cats: Category[]): string {
  const want = name.trim();
  if (!want || !cats.length) return '';
  const norm = (s: string) => s.replace(/[\s\-_.,।]+/g, '').replace(/রেসিপি$/, '');
  const exact = cats.find((c) => c.name === want);
  if (exact) return exact.name;
  const n = norm(want);
  const same = cats.find((c) => norm(c.name) === n);
  if (same) return same.name;
  const part = cats.filter((c) => n && norm(c.name) && (norm(c.name).includes(n) || n.includes(norm(c.name))));
  return part.length === 1 ? part[0].name : '';
}

/** Picture of a step image or cover: from the zip, or an https:// link. */
async function pictureOf(z: ZipContents, name: string, opts: { maxChars: number; maxSide: number }): Promise<string> {
  if (/^https:\/\//i.test(name)) return shrinkImageUrl(name, opts);
  const f = findImage(z, name);
  if (!f) throw new ZipError(`জিপে "${name}" ছবিটা নেই।`);
  return shrinkImageBytes(f.bytes, imageMimeOf(f.name), opts);
}

export interface RecipeFromZip {
  card: RecipeCard;
  body: RecipeBody;
  zip: ZipInfo;
}

/** The step picture size share, the same as for GitHub drafts: equal shares of what the text leaves in 1 MB. */
export function stepShare(body: RecipeBody, pictures: number): number {
  const textSize = JSON.stringify({ i: body.ingredients, s: body.steps.map((s) => [s.title, s.text]), c: body.chefTip }).length;
  return pictures ? Math.max(20_000, Math.min(120_000, Math.floor((LIMITS.contentDoc - 40_000 - textSize) / pictures))) : 0;
}

/** Reads recipe.json and its pictures into the editor's shape. Step pictures still to be cut are listed in zip.frames. */
export async function recipeFromZip(z: ZipContents, cats: Category[], takenSlugs: Set<string>, onStep?: (t: string) => void): Promise<RecipeFromZip> {
  const r = z.json as Record<string, any>;
  const warnings: string[] = [];
  const title = str(r.title, LIMITS.title);
  if (title.length < 2) throw new ZipError('recipe.json-এ রেসিপির নাম (title) নেই।');
  const rawSteps: unknown[] = Array.isArray(r.steps) ? r.steps : [];
  if (!rawSteps.length) throw new ZipError('recipe.json-এ কোনো ধাপ (steps) নেই।');

  // Check every named picture and every time first, so a broken zip saves nothing.
  const frames: FrameNeed[] = [];
  const steps = rawSteps.slice(0, LIMITS.list).map((s: any, i) => {
    if (typeof s === 'string') return { title: '', text: s.trim(), image: '' };
    const image = str(s?.image, 400);
    if (image && !/^https:\/\//i.test(image) && !findImage(z, image)) throw new ZipError(`ধাপ ${i + 1}-এর ছবি "${image}" জিপে নেই।`);
    if (!image && s?.imageTime !== undefined && s?.imageTime !== '') {
      const sec = parseTime(s.imageTime);
      if (!Number.isFinite(sec)) throw new ZipError(`ধাপ ${i + 1}-এর imageTime "${String(s.imageTime)}" বোঝা যায়নি। mm:ss বা hh:mm:ss লিখুন, যেমন 02:15।`);
      frames.push({ step: i, time: String(s.imageTime).trim(), seconds: sec });
    }
    return { title: str(s?.title, 200), text: str(s?.text, 3000), image };
  });
  if (rawSteps.length > LIMITS.list) warnings.push(`ধাপ ${rawSteps.length}টি ছিল, প্রথম ৪০টি নেওয়া হয়েছে।`);
  const coverName = str(r.coverImage, 400);
  if (coverName && !/^https:\/\//i.test(coverName) && !findImage(z, coverName)) throw new ZipError(`মূল ছবি "${coverName}" জিপে নেই।`);
  // No cover picture but a time: the PC software cuts the thumbnail from the video too (step -1 = the cover).
  if (!coverName && r.coverTime !== undefined && r.coverTime !== '') {
    const sec = parseTime(r.coverTime);
    if (!Number.isFinite(sec)) throw new ZipError(`coverTime "${String(r.coverTime)}" বোঝা যায়নি। mm:ss বা hh:mm:ss লিখুন, যেমন 05:40।`);
    frames.unshift({ step: COVER_FRAME, time: String(r.coverTime).trim(), seconds: sec });
  }

  const blank = emptyRecipe();
  const wantCat = str(r.category, 60);
  const category = closestCategory(wantCat, cats) || wantCat;
  if (wantCat && category !== wantCat) warnings.push(`ক্যাটাগরি "${wantCat}" অ্যাপে নেই, কাছাকাছি "${category}" বসানো হয়েছে।`);
  const card: RecipeCard = {
    ...blank.card,
    title,
    subtitle: str(r.subtitle ?? r.summary, LIMITS.subtitle),
    category,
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
  const body: RecipeBody = { ingredients, steps, chefTip: str(r.chefTip, LIMITS.chefTip) };

  // English link name: the zip's, else one made from the title; a new one if it is already used by another zip draft.
  let slug = normalizeSlug(str(r.slug, 120));
  if (!slug || slugProblem(slug)) slug = slugFromTitle(title);
  if (slug && slugProblem(slug)) slug = '';
  if (slug && takenSlugs.has(slug)) {
    let n = 2;
    while (takenSlugs.has(`${slug}-${n}`)) n += 1;
    warnings.push(`লিংক নাম "${slug}" আগেই আছে, তাই "${slug}-${n}" দেওয়া হয়েছে।`);
    slug = `${slug}-${n}`;
  }

  // Cover: the zip's picture or link, else the YouTube video's thumbnail.
  const yt = youtubeId(str(r.youtube ?? r.youtubeUrl ?? r.video, 300));
  onStep?.('মূল ছবি তৈরি হচ্ছে…');
  const coverOpts = { maxChars: LIMITS.cover - 1000, maxSide: 1000 };
  if (coverName) {
    try {
      card.imageUrl = await pictureOf(z, coverName, coverOpts);
    } catch (e) {
      warnings.push(`মূল ছবি "${coverName}" তৈরি করা যায়নি (${e instanceof Error ? e.message : String(e)})। এডিটরে ছবি বেছে নিন।`);
    }
  } else if (frames.some((f) => f.step === COVER_FRAME)) {
    /* the thumbnail is cut from the video later */
  } else if (yt) {
    for (const q of ['maxresdefault', 'sddefault', 'hqdefault']) {
      try {
        card.imageUrl = await shrinkImageUrl(`https://i.ytimg.com/vi/${yt}/${q}.jpg`, coverOpts);
        break;
      } catch {
        /* try a smaller one */
      }
    }
    if (!card.imageUrl) warnings.push('ইউটিউব থেকে মূল ছবি আনা যায়নি। এডিটরে ছবি বেছে নিন।');
  } else warnings.push('জিপে মূল ছবি নেই। এডিটরে ছবি বেছে নিন।');

  const withImg = steps.filter((s) => s.image).length;
  const share = stepShare(body, withImg + frames.filter((f) => f.step !== COVER_FRAME).length);
  let n = 0;
  for (const s of steps) {
    if (!s.image) continue;
    n += 1;
    onStep?.(`ধাপের ছবি তৈরি হচ্ছে (${n}/${withImg})…`);
    const name = s.image;
    try {
      s.image = await pictureOf(z, name, { maxChars: share, maxSide: 800 });
    } catch {
      s.image = '';
      warnings.push(`"${name}" ছবিটা তৈরি করা যায়নি, ধাপটা ছবি ছাড়া রাখা হলো।`);
    }
  }

  const thumb = await thumbOf(card.imageUrl);
  return { card, body, zip: { slug, frames, thumb, warnings } };
}

/** Reads tip.json / post.json and its picture. takenSlug says whether a slug is already used. */
export async function postFromZip(z: ZipContents, takenSlug: (slug: string) => Promise<boolean>, onStep?: (t: string) => void): Promise<{ draft: PostDraft; warnings: string[] }> {
  const kind = z.kind as PostKind;
  const r = z.json;
  const L = POST_LIMITS[kind];
  const file = JSON_FILE[kind];
  const warnings: string[] = [];
  const title = str(r.title, L.title);
  if (title.length < 2) throw new ZipError(`${file}-এ শিরোনাম (title) নেই।`);
  const contentRaw = typeof r.content === 'string' ? r.content.replace(/\r\n/g, '\n').trim() : '';
  if (!contentRaw) throw new ZipError(`${file}-এ মূল লেখা (content) নেই।`);
  const sumField = kind === 'blog' ? r.excerpt ?? r.summary : r.summary;
  const summaryRaw = typeof sumField === 'string' ? sumField.trim() : '';
  if (summaryRaw.length > L.summary) warnings.push(`সারাংশ ${L.summary} অক্ষরের বেশি ছিল, কেটে ছোট করা হয়েছে।`);
  if (contentRaw.length > L.content) warnings.push(`লেখা ${L.content} অক্ষরের বেশি ছিল, কেটে ছোট করা হয়েছে।`);
  const cover = str(r.coverImage ?? r.image ?? r.thumbnail, 400);
  if (cover && !/^https:\/\//i.test(cover) && !findImage(z, cover)) throw new ZipError(`ছবি "${cover}" জিপে নেই।`);

  // Slug: tip-… / blog-…, new; made from the title when missing, broken or already used.
  const pre = kind === 'tip' ? 'tip-' : 'blog-';
  const fix = (s: string) => {
    const n = normalizeSlug(s);
    const w = n.startsWith(pre) ? n : `${pre}${n}`;
    return w.slice(0, 60).replace(/-+$/, '');
  };
  let slug = fix(str(r.slug, 120));
  if (slug.length <= pre.length + 1 || slugProblem(slug)) slug = fix(slugFromTitle(title) || 'post');
  if (slugProblem(slug)) slug = `${pre}${Date.now().toString(36)}`;
  if (await takenSlug(slug)) {
    const base = slug.slice(0, 55);
    let n = 2;
    while (n < 50 && (await takenSlug(`${base}-${n}`))) n += 1;
    const was = slug;
    slug = n < 50 ? `${base}-${n}` : `${pre}${Date.now().toString(36)}`;
    warnings.push(`লিংক নাম "${was}" আগেই আছে, তাই "${slug}" দেওয়া হয়েছে।`);
  }

  const draft: PostDraft = {
    kind,
    slug,
    title,
    category: str(r.category, POST_LIMITS.category),
    summary: summaryRaw.slice(0, L.summary),
    content: contentRaw.slice(0, L.content),
    readTime: str(r.readTime, POST_LIMITS.readTime),
    authorName: kind === 'blog' ? str(r.authorName, POST_LIMITS.author) || 'রান্না শিখুন' : '',
    imageUrl: '',
  };
  if (cover) {
    onStep?.('ছবি তৈরি হচ্ছে…');
    try {
      draft.imageUrl = await pictureOf(z, cover, { maxChars: 200_000, maxSide: 1200 });
    } catch (e) {
      warnings.push(`ছবি "${cover}" তৈরি করা যায়নি (${e instanceof Error ? e.message : String(e)})।`);
    }
  } else if (kind === 'blog') warnings.push('জিপে ছবি নেই।');
  return { draft, warnings };
}

// ---------- Cutting step pictures from the video (PC software) ----------

/** The PC software (and a browser) can cut frames itself; the phone app can't. */
export const canCutFrames = () => Platform.OS === 'web' && typeof document !== 'undefined';

/**
 * Lets the admin pick the recipe's video file, then takes the full-size frame at each time (JPEG data URLs, null
 * where the time is past the end). null when they cancel. Uses the PC software's own video player, so nothing is installed.
 */
export async function cutFramesFromVideo(seconds: number[], onStep?: (t: string) => void): Promise<(string | null)[] | null> {
  if (!canCutFrames()) throw new Error('ভিডিও থেকে ছবি কাটা যায় শুধু PC সফটওয়্যারে।');
  const res = await DocumentPicker.getDocumentAsync({ type: ['video/*', '.mp4', '.mkv', '.webm', '.mov'], multiple: false });
  if (res.canceled || !res.assets?.length || !res.assets[0].file) return null;
  const url = URL.createObjectURL(res.assets[0].file);
  const video = document.createElement('video');
  video.muted = true;
  video.preload = 'auto';
  video.playsInline = true;
  const once = (ev: string, ms: number) =>
    new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('timeout')), ms);
      const ok = () => {
        clearTimeout(t);
        video.removeEventListener(ev, ok);
        video.removeEventListener('error', bad);
        resolve();
      };
      const bad = () => {
        clearTimeout(t);
        video.removeEventListener(ev, ok);
        video.removeEventListener('error', bad);
        reject(new Error('error'));
      };
      video.addEventListener(ev, ok);
      video.addEventListener('error', bad);
    });
  try {
    onStep?.('ভিডিও খোলা হচ্ছে…');
    const meta = once('loadeddata', 60_000);
    video.src = url;
    try {
      await meta;
    } catch {
      throw new Error('ভিডিওটা খোলা গেল না। MP4 (H.264) বা WebM ভিডিও দিন।');
    }
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) throw new Error('ভিডিওটার ছবি পড়া যাচ্ছে না।');
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('ছবি কাটা গেল না।');
    const out: (string | null)[] = [];
    for (let i = 0; i < seconds.length; i++) {
      const t = seconds[i];
      if (!Number.isFinite(t) || t > video.duration + 0.5) {
        out.push(null);
        continue;
      }
      onStep?.(`ভিডিও থেকে ছবি কাটা হচ্ছে (${i + 1}/${seconds.length})…`);
      const seeked = once('seeked', 30_000);
      video.currentTime = Math.min(Math.max(0, t), Math.max(0, video.duration - 0.05));
      try {
        await seeked;
      } catch {
        out.push(null);
        continue;
      }
      await new Promise((r) => setTimeout(r, 80));
      ctx.drawImage(video, 0, 0, w, h);
      out.push(canvas.toDataURL('image/jpeg', 0.95));
    }
    return out;
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

/**
 * Cuts the draft's missing step pictures from a video the admin picks and puts them into the steps.
 * Returns the frames still missing (times past the video's end), or null when the admin cancelled.
 */
export async function fillFrames(
  card: RecipeCard,
  body: RecipeBody,
  frames: FrameNeed[],
  onStep?: (t: string) => void
): Promise<{ card: RecipeCard; body: RecipeBody; left: FrameNeed[]; thumb?: string } | null> {
  const cut = await cutFramesFromVideo(frames.map((f) => f.seconds), onStep);
  if (!cut) return null;
  const steps = body.steps.map((s) => ({ ...s }));
  let next = card;
  let thumb: string | undefined;
  const have = steps.filter((s) => s.image).length;
  const share = stepShare(body, have + cut.filter((c, i) => c && frames[i].step !== COVER_FRAME).length);
  const left: FrameNeed[] = [];
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const data = cut[i];
    const isCover = f.step === COVER_FRAME;
    if (!data || (!isCover && !steps[f.step])) {
      left.push(f);
      continue;
    }
    onStep?.(`ছবি ছোট করা হচ্ছে (${i + 1}/${frames.length})…`);
    try {
      if (isCover) {
        next = { ...next, imageUrl: await shrinkDataUrl(data, { maxChars: LIMITS.cover - 1000, maxSide: 1000 }) };
        thumb = await thumbOf(next.imageUrl);
      } else steps[f.step].image = await shrinkDataUrl(data, { maxChars: share, maxSide: 800 });
    } catch {
      left.push(f);
    }
  }
  return { card: next, body: { ...body, steps }, left, thumb };
}

/** The small list picture of a zip draft. */
export async function thumbOf(imageUrl: string): Promise<string> {
  return imageUrl ? shrinkDataUrl(imageUrl, { maxChars: 16_000, maxSide: 240 }).catch(() => '') : '';
}

/** "ধাপ ৩ (02:15), ধাপ ৫ (03:40)" in Bangla digits. */
export function framesText(frames: FrameNeed[]): string {
  const bn = (s: string) => s.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
  return frames.map((f) => (f.step === COVER_FRAME ? `থাম্বনেইল (${f.time})` : `ধাপ ${bn(String(f.step + 1))} (${f.time})`)).join(', ');
}
