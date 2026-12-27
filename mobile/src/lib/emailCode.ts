/**
 * Email codes (6 digits) in place of Firebase's links, for adding an email to a
 * mobile-number account and for "পাসওয়ার্ড ভুলে গেছেন?" with a number.
 *
 * The codes are sent and checked by a free Google Apps Script web app that runs in
 * the রান্না শিখুন Gmail account (source and setup: mobile/email-code/), so the
 * mail comes from that Gmail address with the name "রান্না শিখুন". The free Spark
 * plan has no server code of its own.
 *
 * Where the web app lives: EMAIL_CODE_URL below, or, so it can be set without a new
 * APK, {"url": "..."} in https://rannashikhun.github.io/Cooking/app-links/email-code.json
 * (public/app-links/email-code.json on main). With neither, the app keeps the old
 * Firebase link emails.
 */
import { auth } from './firebase';
import { localStore } from './localStore';

/** Set here once the web app is deployed (optional; the JSON file works too). */
const EMAIL_CODE_URL = 'https://script.google.com/macros/s/AKfycby09W2wTjyidmkLVavx9tDZRvUj8CzXVpvgGfOHBJglGQq0z8d29pfFNOVClH3Hxsl5rQ/exec';
const LINKS_JSON = 'https://rannashikhun.github.io/Cooking/app-links/email-code.json';
const CACHE_KEY = 'emailCodeUrl';
const URL_RE = /^https:\/\/script\.google(usercontent)?\.com\/[A-Za-z0-9_\-/.]+$/;

let resolved: string | null | undefined;

async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 15000): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctl.signal });
  } finally {
    clearTimeout(t);
  }
}

/** The web app's address, or null when codes are not set up yet. */
export async function getEmailCodeUrl(): Promise<string | null> {
  if (EMAIL_CODE_URL && URL_RE.test(EMAIL_CODE_URL)) return EMAIL_CODE_URL;
  if (resolved !== undefined) return resolved;
  const cached = localStore.getItem(CACHE_KEY);
  try {
    const r = await fetchWithTimeout(`${LINKS_JSON}?t=${Math.floor(Date.now() / 600000)}`, {}, 6000);
    if (r.ok) {
      const j = (await r.json()) as { url?: unknown };
      const url = typeof j.url === 'string' && URL_RE.test(j.url.trim()) ? j.url.trim() : '';
      localStore.setItem(CACHE_KEY, url);
      resolved = url || null;
      return resolved;
    }
    if (r.status === 404) {
      localStore.setItem(CACHE_KEY, '');
      resolved = null;
      return null;
    }
  } catch {
    // Offline or slow: use what was seen last time.
  }
  return cached && URL_RE.test(cached) ? cached : null;
}

export class EmailCodeError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

async function call<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T & { ok: true }> {
  const url = await getEmailCodeUrl();
  if (!url) throw new EmailCodeError('not-ready');
  let res: Response;
  try {
    // text/plain keeps the browser from asking the web app for permission first (no CORS preflight).
    res = await fetchWithTimeout(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }, 30000);
  } catch {
    throw new EmailCodeError('network');
  }
  let data: { ok?: boolean; error?: string } & Record<string, unknown>;
  try {
    data = await res.json();
  } catch {
    throw new EmailCodeError('server');
  }
  if (!data.ok) throw new EmailCodeError(String(data.error || 'server'));
  return data as T & { ok: true };
}

async function idToken(): Promise<string> {
  const u = auth.currentUser;
  if (!u) throw new EmailCodeError('signed-out');
  return u.getIdToken();
}

/** Sends a code to the new email for the signed-in account. */
export async function sendAddEmailCode(email: string): Promise<void> {
  await call({ action: 'add-send', idToken: await idToken(), email: email.trim().toLowerCase() });
}

/** Checks the code; on success the account's email is set and marked as checked. */
export async function verifyAddEmailCode(code: string): Promise<string> {
  const res = await call<{ email: string }>({ action: 'add-verify', idToken: await idToken(), code: code.replace(/\D/g, '') });
  const u = auth.currentUser;
  if (u) {
    await u.reload().catch(() => {});
    await u.getIdToken(true).catch(() => '');
  }
  return res.email;
}

/** Sends a password code to the email added to a mobile-number account. Returns the masked address. */
export async function sendResetCode(phoneDigits: string): Promise<string> {
  const res = await call<{ sentTo: string }>({ action: 'reset-send', phone: phoneDigits });
  return res.sentTo;
}

export async function resetPasswordWithCode(phoneDigits: string, code: string, password: string): Promise<void> {
  await call({ action: 'reset-verify', phone: phoneDigits, code: code.replace(/\D/g, ''), password });
}

/** Bangla message for an error from the code service. */
export function emailCodeMessage(e: unknown): string {
  const code = e instanceof EmailCodeError ? e.code : (e as { code?: string })?.code || '';
  switch (code) {
    case 'wrong-code':
      return 'কোডটি মিলছে না। ইমেইলে আসা ৬ অঙ্কের কোডটি আবার দেখে লিখুন।';
    case 'code-expired':
      return 'কোডের সময় শেষ হয়ে গেছে। নতুন কোড নিন।';
    case 'too-many-tries':
      return 'অনেকবার ভুল কোড দেওয়া হয়েছে। নতুন কোড নিন।';
    case 'wait':
      return 'একটু আগেই কোড পাঠানো হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।';
    case 'too-many-codes':
      return 'অনেকবার কোড নেওয়া হয়েছে। কয়েক ঘণ্টা পরে আবার চেষ্টা করুন।';
    case 'email-in-use':
      return 'এই ইমেইল দিয়ে আগেই অন্য একাউন্ট আছে। অন্য ইমেইল দিন।';
    case 'same-email':
      return 'এই ইমেইলটি আগেই যুক্ত আছে।';
    case 'bad-email':
      return 'সঠিক ইমেইল লিখুন।';
    case 'no-email':
      return 'এই নম্বরের একাউন্টে কোনো ইমেইল যুক্ত নেই, তাই কোড পাঠানো যাচ্ছে না। এডমিনের সাথে যোগাযোগ করুন।';
    case 'weak-password':
      return 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।';
    case 'signed-out':
      return 'আবার লগইন করে চেষ্টা করুন।';
    case 'network':
      return 'ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।';
    default:
      return 'এখন কোড পাঠানো যাচ্ছে না। কিছুক্ষণ পরে আবার চেষ্টা করুন।';
  }
}
