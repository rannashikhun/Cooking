/**
 * Home notices with card designs (2026-12-27). A notice keeps the old fields (title, text, tone) so app builds
 * from before this change still show it as a plain card, and adds:
 *   design      which card design (see NOTICE_DESIGNS)
 *   color       the card's colour (see NOTICE_COLORS)
 *   imageUrl    a picture for the picture designs (JPEG data URL or https address)
 *   rich        the text with links and bold: [লেখা](https://…) and **মোটা লেখা**
 *   buttonLabel a button under the text, opening linkType/linkValue (same targets as banners)
 *   endsAt      last day to show it, YYYY-MM-DD in Bangladesh time ('' = no end)
 * `text` is always the plain version of `rich` (links as "লেখা (ঠিকানা)") for the older app builds.
 * The app's side is in admin-app/handoff/NOTICE_DESIGNS.md.
 */
import type { AppLinkType, AppNotice, NoticeTone } from './appConfig';

export type NoticeDesign = 'classic' | 'soft' | 'bold' | 'banner' | 'imageTop' | 'imageSide';
export type NoticeColor = 'green' | 'gold' | 'red' | 'blue' | 'purple' | 'pink' | 'dark';

export const NOTICE_DESIGNS: { key: NoticeDesign; label: string; about: string; image: boolean }[] = [
  { key: 'classic', label: 'সাধারণ', about: 'সাদা কার্ড, পাশে রঙের দাগ', image: false },
  { key: 'soft', label: 'হালকা রঙ', about: 'হালকা রঙের কার্ড, বড় আইকন', image: false },
  { key: 'bold', label: 'গাঢ় রঙ', about: 'গাঢ় রঙের কার্ড, সাদা লেখা', image: false },
  { key: 'banner', label: 'ছবির ব্যানার', about: 'পুরো ছবির ওপর লেখা আর বাটন', image: true },
  { key: 'imageTop', label: 'ওপরে ছবি', about: 'ওপরে ছবি, নিচে লেখা', image: true },
  { key: 'imageSide', label: 'পাশে ছবি', about: 'বাঁ পাশে ছোট ছবি, ডানে লেখা', image: true },
];

/** [main colour, soft background, dark shade] */
export const NOTICE_COLORS: Record<NoticeColor, { label: string; main: string; soft: string; dark: string }> = {
  green: { label: 'সবুজ', main: '#1F7A45', soft: '#E7F4EC', dark: '#145530' },
  gold: { label: 'সোনালি', main: '#C08A1E', soft: '#FDF3DC', dark: '#8A6212' },
  red: { label: 'লাল', main: '#C2382F', soft: '#FDECEA', dark: '#8E231C' },
  blue: { label: 'নীল', main: '#2563EB', soft: '#E8F0FE', dark: '#1D4AB0' },
  purple: { label: 'বেগুনি', main: '#7C3AED', soft: '#F1EAFE', dark: '#5A22B8' },
  pink: { label: 'গোলাপি', main: '#D6336C', soft: '#FDEAF1', dark: '#A21F50' },
  dark: { label: 'কালো', main: '#1F2937', soft: '#EEF0F3', dark: '#0F1620' },
};

export const TONE_COLOR: Record<NoticeTone, NoticeColor> = { info: 'green', offer: 'gold', warning: 'red' };

export const NOTICE_LIMITS = { title: 80, text: 300, rich: 600, button: 30, image: 110_000 };

export const NOTICE_LINK_TYPES: { key: AppLinkType; label: string }[] = [
  { key: 'none', label: 'বাটন নেই' },
  { key: 'url', label: 'ওয়েব লিঙ্ক' },
  { key: 'recipe', label: 'একটা রেসিপি' },
  { key: 'category', label: 'ক্যাটাগরি' },
  { key: 'premium', label: 'প্রিমিয়াম' },
  { key: 'tips', label: 'টিপস' },
  { key: 'blog', label: 'ব্লগ' },
];

export interface RichPart {
  text: string;
  url?: string;
  bold?: boolean;
}

const LINK_RE = /\[([^\]\n]{1,120})\]\((https:\/\/[^\s)]{1,400})\)|\*\*([^*\n]{1,200})\*\*|(https:\/\/[^\s)\]]{3,400})/g;

/** Splits rich text into plain, bold and link parts. Only https links count. */
export function parseRich(src: string): RichPart[] {
  const out: RichPart[] = [];
  let last = 0;
  for (const m of src.matchAll(LINK_RE)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: src.slice(last, at) });
    if (m[1] && m[2]) out.push({ text: m[1], url: m[2] });
    else if (m[3]) out.push({ text: m[3], bold: true });
    else if (m[4]) out.push({ text: m[4], url: m[4] });
    last = at + m[0].length;
  }
  if (last < src.length) out.push({ text: src.slice(last) });
  return out;
}

/** The plain version for app builds that do not know rich text. */
export function plainFromRich(src: string): string {
  return parseRich(src)
    .map((p) => (p.url && p.url !== p.text ? `${p.text} (${p.url})` : p.text))
    .join('')
    .slice(0, NOTICE_LIMITS.text);
}

export const noticeColor = (n: Pick<AppNotice, 'color' | 'tone'>) => NOTICE_COLORS[(n.color as NoticeColor) || TONE_COLOR[n.tone]] || NOTICE_COLORS.green;

export function designOf(n: Pick<AppNotice, 'design'>) {
  return NOTICE_DESIGNS.find((d) => d.key === n.design) || NOTICE_DESIGNS[0];
}

/** Today in Bangladesh time, YYYY-MM-DD. */
export function dhakaToday(now = Date.now()): string {
  return new Date(now + 6 * 3600_000).toISOString().slice(0, 10);
}

export function addDays(days: number, now = Date.now()): string {
  return dhakaToday(now + days * 86_400_000);
}

export const isExpired = (n: Pick<AppNotice, 'endsAt'>, now = Date.now()) => !!n.endsAt && n.endsAt < dhakaToday(now);

/** What stops a notice from being saved (empty list = fine). */
export function noticeProblems(n: AppNotice): string[] {
  const p: string[] = [];
  const d = designOf(n);
  if (!n.title.trim() && !(n.rich || n.text).trim() && !(d.image && n.imageUrl)) p.push('শিরোনাম বা লেখা দিন');
  if (d.image && !n.imageUrl) p.push(`“${d.label}” ডিজাইনে একটা ছবি দিন`);
  if ((n.rich || '').length > NOTICE_LIMITS.rich) p.push('লেখা বেশি লম্বা');
  if (n.linkType && n.linkType !== 'none') {
    if (!(n.buttonLabel || '').trim()) p.push('বাটনের লেখা দিন');
    if (n.linkType === 'url' && !/^https:\/\/\S+\.\S+/.test(n.linkValue || '')) p.push('বাটনের লিঙ্ক https:// দিয়ে শুরু করুন');
    if ((n.linkType === 'recipe' || n.linkType === 'category') && !(n.linkValue || '').trim()) p.push(n.linkType === 'recipe' ? 'বাটনের জন্য রেসিপি বেছে নিন' : 'বাটনের জন্য ক্যাটাগরি বেছে নিন');
  }
  for (const part of parseRich(n.rich || '')) if (part.url && part.url.length > 400) p.push('একটা লিঙ্ক বেশি লম্বা');
  return p;
}

export const SAMPLE_NOTICE: Omit<AppNotice, 'id'> = {
  show: true,
  title: 'ঈদ স্পেশাল রেসিপি',
  text: '',
  rich: 'এই সপ্তাহে প্রতিদিন নতুন রেসিপি। **প্রিমিয়ামে ৩০% ছাড়!** বিস্তারিত [এখানে](https://www.rannashikhun.com)',
  tone: 'offer',
  design: 'classic',
  color: 'gold',
  imageUrl: '',
  buttonLabel: 'এখনই দেখুন',
  linkType: 'premium',
  linkValue: '',
  endsAt: '',
};
