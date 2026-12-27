const BN = '০১২৩৪৫৬৭৮৯';

export const toBn = (val: string | number): string => String(val).replace(/\d/g, (d) => BN[Number(d)]);

export const bnNum = (n: number | null | undefined): string =>
  n === null || n === undefined || !Number.isFinite(n) ? '—' : toBn(Math.round(n).toLocaleString('en-IN'));

export const taka = (n: number | null | undefined): string => (n === null || n === undefined ? '—' : `৳${bnNum(n)}`);

/** Firestore Timestamp / millis / Date → millis. */
export function toMillis(v: unknown): number | null {
  if (!v) return null;
  if (typeof v === 'number') return v;
  if (v instanceof Date) return v.getTime();
  const o = v as { toMillis?: () => number; seconds?: number };
  if (typeof o.toMillis === 'function') return o.toMillis();
  if (typeof o.seconds === 'number') return o.seconds * 1000;
  return null;
}

const MONTHS = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];

/** Date in Bangladesh time, e.g. "২০ ডিসে ২০২৬". */
export function bnDate(v: unknown, withTime = false): string {
  const ms = toMillis(v);
  if (ms === null) return '—';
  const d = new Date(ms + 6 * 3600 * 1000);
  const date = `${toBn(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${toBn(d.getUTCFullYear())}`;
  if (!withTime) return date;
  let h = d.getUTCHours();
  const m = d.getUTCMinutes();
  const ampm = h < 12 ? 'AM' : 'PM';
  h = h % 12 || 12;
  return `${date}, ${toBn(h)}:${toBn(String(m).padStart(2, '0'))} ${ampm}`;
}

/** Day number in Bangladesh time, the same count the app and the rules use. */
export const dhakaDayNum = (now = Date.now()) => Math.floor((now + 6 * 3600 * 1000) / 86_400_000);

/** "YYYY-MM-DD" in Bangladesh time. */
export function dhakaDay(now = Date.now()): string {
  const d = new Date(now + 6 * 3600 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function daysLeft(v: unknown): number | null {
  const ms = toMillis(v);
  if (ms === null) return null;
  return Math.ceil((ms - Date.now()) / 86_400_000);
}

export const TIER_LABEL: Record<string, string> = { basic: 'ফ্রি', standard: 'স্ট্যান্ডার্ড', pro: 'প্রো' };

/** Firestore error → short Bangla message. */
export function errText(e: unknown): string {
  const code = (e as { code?: string })?.code || '';
  if (code.includes('permission-denied')) return 'অনুমতি নেই: ডাটাবেসের নিয়ম এই কাজটি করতে দিচ্ছে না।';
  if (code.includes('unavailable') || code.includes('network')) return 'ইন্টারনেট বা সার্ভারে সমস্যা। একটু পরে আবার চেষ্টা করুন।';
  if (code.includes('resource-exhausted')) return 'আজকের ফ্রি পড়ার সীমা শেষ হয়ে গেছে (Firebase)। বিকেল ২টার পর আবার চেষ্টা করুন।';
  if (code.includes('failed-precondition')) return 'এই খোঁজের জন্য ডাটাবেসে ইনডেক্স দরকার।';
  if (code.includes('not-found')) return 'খুঁজে পাওয়া যায়নি।';
  if (code.includes('invalid-argument')) return 'কিছু তথ্য ঠিক নেই, আবার দেখুন।';
  const msg = (e as { message?: string })?.message;
  return msg && /[\u0980-\u09FF]/.test(msg) ? msg : 'কাজটি করা যায়নি। আবার চেষ্টা করুন।';
}

/** Characters of a stored string → "123 KB". */
export const kbText = (chars: number) => `${toBn(Math.max(1, Math.round(chars / 1024)))} KB`;


/** "এইমাত্র", "৫ মিনিট আগে", "৩ ঘণ্টা আগে", "২ দিন আগে", or the date after a week. */
export function ago(v: unknown, now = Date.now()): string {
  const ms = toMillis(v);
  if (ms === null) return '—';
  const m = Math.floor((now - ms) / 60_000);
  if (m < 1) return 'এইমাত্র';
  if (m < 60) return `${toBn(m)} মিনিট আগে`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${toBn(h)} ঘণ্টা আগে`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${toBn(d)} দিন আগে`;
  return bnDate(ms);
}
