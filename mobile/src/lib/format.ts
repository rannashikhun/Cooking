import { SITE_ORIGIN, SITE_URL } from './config';

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

export function toBengaliDigits(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

/** Cooking time for display: a bare number like "৪০" or "40" means minutes, so it reads "৪০ মিনিট". */
export function cookTimeLabel(text?: string | null): string {
  const t = (text || '').trim();
  if (!t) return '';
  if (/^[0-9০-৯]+$/.test(t)) return `${toBengaliDigits(t)} মিনিট`;
  return t;
}

/** Turns a picture value saved by the site into something the app can load. */
export function resolveImageUrl(raw?: string | null): string | undefined {
  const url = (raw || '').trim();
  if (!url) return undefined;
  if (/^(https?:|data:)/i.test(url)) return url;
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('/')) return `${SITE_ORIGIN}${url}`;
  return `${SITE_URL}${url.replace(/^\.?\//, '')}`;
}

/** Steps can start with "[[title]]" (same as the site's utils/stepTitle.ts). */
const STEP_TITLE_RE = /^\s*\[\[([^\]\n]{0,120})\]\]\s*/;

export function splitStepTitle(step: string): { title: string; text: string } {
  const raw = typeof step === 'string' ? step : '';
  const match = raw.match(STEP_TITLE_RE);
  if (!match) return { title: '', text: raw };
  return { title: match[1].trim(), text: raw.slice(match[0].length) };
}

export function timestampToMillis(ts: unknown): number | null {
  if (!ts) return null;
  if (typeof ts === 'number') return ts;
  if (ts instanceof Date) return ts.getTime();
  const t = ts as { toMillis?: () => number; seconds?: number };
  if (typeof t.toMillis === 'function') return t.toMillis();
  if (typeof t.seconds === 'number') return t.seconds * 1000;
  return null;
}

export function formatBengaliDate(ts: unknown): string {
  const ms = timestampToMillis(ts);
  if (!ms) return '';
  const d = new Date(ms);
  const months = [
    'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
    'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
  ];
  return `${toBengaliDigits(d.getDate())} ${months[d.getMonth()]} ${toBengaliDigits(d.getFullYear())}`;
}

export function timeAgo(ts: unknown): string {
  const ms = timestampToMillis(ts);
  if (!ms) return '';
  const diff = Math.max(0, Date.now() - ms) / 1000;
  if (diff < 60) return 'এইমাত্র';
  if (diff < 3600) return `${toBengaliDigits(Math.floor(diff / 60))} মিনিট আগে`;
  if (diff < 86400) return `${toBengaliDigits(Math.floor(diff / 3600))} ঘণ্টা আগে`;
  if (diff < 86400 * 30) return `${toBengaliDigits(Math.floor(diff / 86400))} দিন আগে`;
  return formatBengaliDate(ms);
}

export function friendlyAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'ইমেইল বা মোবাইল নম্বরটি সঠিক নয়।';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'ইমেইল/মোবাইল বা পাসওয়ার্ড মিলছে না।';
    case 'auth/email-already-in-use':
      return 'এই ইমেইল/মোবাইল দিয়ে আগেই একাউন্ট খোলা আছে। লগইন করুন।';
    case 'auth/weak-password':
      return 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।';
    case 'auth/too-many-requests':
      return 'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।';
    case 'auth/requires-recent-login':
      return 'নিরাপত্তার জন্য আবার লগইন করে চেষ্টা করুন।';
    case 'auth/network-request-failed':
      return 'ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না।';
    default:
      return 'কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।';
  }
}
