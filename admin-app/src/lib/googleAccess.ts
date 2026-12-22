/**
 * A Google access token with extra permissions, used for:
 *  - Blogger: posting recipes (scope blogger)
 *  - Drive: keeping recipe photos that are stored inside the database, so Blogger can show them (scope drive.file,
 *    which only reaches files this app made)
 *  - Cloud Monitoring: reading Firestore's daily read/write counts (scope monitoring.read)
 *
 * Signing in to the admin app does not change. The token is asked for only when one of those features is used,
 * kept in memory for its lifetime (about an hour), and never saved.
 */
import { GoogleAuthProvider, reauthenticateWithPopup, signInWithPopup } from 'firebase/auth';
import { Platform } from 'react-native';
import { desktopBridge } from './desktop';
import { fb } from './firebase';

export const SCOPES = {
  blogger: 'https://www.googleapis.com/auth/blogger',
  drive: 'https://www.googleapis.com/auth/drive.file',
  monitoring: 'https://www.googleapis.com/auth/monitoring.read',
} as const;
export type ScopeKey = keyof typeof SCOPES;
const ALL: ScopeKey[] = ['blogger', 'drive', 'monitoring'];

interface Held {
  token: string;
  until: number;
  email: string;
}
let held: Held | null = null;
let waiting: Promise<Held> | null = null;

export function currentGoogleAccount(): string | null {
  return held && held.until > Date.now() ? held.email || 'Google' : null;
}

export function forgetGoogleAccess() {
  held = null;
}

/** Ask Google for all three permissions at once, so the person is asked only once. */
async function ask(): Promise<Held> {
  const scopes = ALL.map((k) => SCOPES[k]);
  const bridge = desktopBridge();
  if (bridge) {
    const { conn } = fb();
    return new Promise<Held>((resolve, reject) => {
      const timer = setTimeout(() => {
        off();
        void bridge.cancelGoogleLogin();
        reject(new Error('Google অ্যাকাউন্ট যুক্ত করা হয়নি (সময় শেষ)। আবার চেষ্টা করুন।'));
      }, 5 * 60 * 1000);
      const off = bridge.onGoogleToken(({ accessToken, purpose, email }) => {
        if (purpose !== 'access') return;
        clearTimeout(timer);
        off();
        if (!accessToken) reject(new Error('Google থেকে অনুমতি পাওয়া যায়নি।'));
        else resolve({ token: accessToken, until: Date.now() + 55 * 60 * 1000, email: email || '' });
      });
      bridge.startGoogleLogin({ firebase: conn.firebase, purpose: 'access', scopes }).catch((e) => {
        clearTimeout(timer);
        off();
        reject(e);
      });
    });
  }
  if (Platform.OS === 'web') {
    const { auth } = fb();
    const provider = new GoogleAuthProvider();
    for (const s of scopes) provider.addScope(s);
    provider.setCustomParameters({ prompt: 'consent' });
    const user = auth.currentUser;
    const res = user ? await reauthenticateWithPopup(user, provider).catch(() => signInWithPopup(auth, provider)) : await signInWithPopup(auth, provider);
    const cred = GoogleAuthProvider.credentialFromResult(res);
    if (!cred?.accessToken) throw new Error('Google থেকে অনুমতি পাওয়া যায়নি।');
    return { token: cred.accessToken, until: Date.now() + 55 * 60 * 1000, email: res.user.email || '' };
  }
  const { conn } = fb();
  const { GoogleSignin, isSuccessResponse } = await import('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId: conn.googleWebClientId, scopes });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  let email = GoogleSignin.getCurrentUser()?.user.email || '';
  if (!email) {
    const res = await GoogleSignin.signIn();
    if (!isSuccessResponse(res)) throw new Error('Google অ্যাকাউন্ট বেছে নেওয়া হয়নি, তাই অনুমতি পাওয়া যায়নি। আবার চেষ্টা করুন।');
    email = res.data.user.email;
  } else {
    await GoogleSignin.addScopes({ scopes });
  }
  const { accessToken } = await GoogleSignin.getTokens();
  if (!accessToken) throw new Error('Google থেকে অনুমতি পাওয়া যায়নি।');
  return { token: accessToken, until: Date.now() + 55 * 60 * 1000, email };
}

/** A token, asking the person only when there isn't a fresh one. */
export async function googleToken(): Promise<string> {
  if (held && held.until > Date.now()) return held.token;
  if (!waiting) {
    waiting = ask().finally(() => {
      waiting = null;
    });
  }
  held = await waiting;
  return held.token;
}

export class GoogleApiError extends Error {
  status: number;
  reason: string;
  constructor(status: number, message: string, reason: string) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

/** fetch a Google API with the token; on 401 the token is dropped so the next try asks again. */
export async function googleFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await googleToken();
  const res = await fetch(url, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` } });
  if (res.ok) return res;
  let message = `HTTP ${res.status}`;
  let reason = '';
  try {
    const j = (await res.json()) as { error?: { message?: string; status?: string; errors?: { reason?: string }[]; details?: { reason?: string }[] } };
    message = j.error?.message || message;
    reason = j.error?.details?.find((d) => d.reason)?.reason || j.error?.errors?.[0]?.reason || j.error?.status || '';
  } catch {
    /* not JSON */
  }
  if (res.status === 401) held = null;
  throw new GoogleApiError(res.status, message, reason);
}

/** Plain Bangla for a failed Google sign-in (Android, the web popup, the Windows browser page), or null. */
export function signInErrorText(e: unknown): string | null {
  const code = String((e as { code?: unknown })?.code ?? '');
  const msg = e instanceof Error ? e.message : String(e);
  if (code === '10' || code === 'DEVELOPER_ERROR' || /DEVELOPER_ERROR/i.test(msg)) {
    return 'মোবাইল অ্যাডমিন অ্যাপে Google অ্যাকাউন্ট যুক্ত করা যাচ্ছে না, কারণ Firebase-এ এই অ্যাপের SHA-1 আঙুলছাপ যোগ করা নেই। ততক্ষণ Windows সফটওয়্যার থেকে সাইট ও অ্যাপে পাঠান।';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' || code === 'SIGN_IN_CANCELLED' || code === '12501') {
    return 'Google-এর জানালা বন্ধ হয়ে গেছে, তাই অনুমতি পাওয়া যায়নি। আবার চেষ্টা করে শেষ পর্যন্ত "Continue" চাপুন।';
  }
  if (code === 'auth/popup-blocked') return 'Google-এর জানালা আটকে গেছে (পপআপ বন্ধ)। পপআপ চালু করে আবার চেষ্টা করুন।';
  if (code === 'auth/unauthorized-domain') return 'এই ঠিকানা থেকে Google অনুমতি নেওয়া যায় না। Windows সফটওয়্যার থেকে চেষ্টা করুন।';
  if (code === 'auth/network-request-failed' || code === 'NETWORK_ERROR' || code === '7') return 'ইন্টারনেট সংযোগ পাওয়া যায়নি। সংযোগ দেখে আবার চেষ্টা করুন।';
  if (code === 'PLAY_SERVICES_NOT_AVAILABLE') return 'ফোনে Google Play সার্ভিস চালু বা আপডেট করা নেই।';
  if (code.startsWith('auth/')) return `Google অনুমতি পাওয়া যায়নি (${code})। আবার চেষ্টা করুন।`;
  return null;
}

/** Plain Bangla for the usual Google API failures. */
export function googleErrorText(e: unknown, api: string): string {
  const signIn = signInErrorText(e);
  if (signIn) return signIn;
  if (e instanceof GoogleApiError) {
    if (e.reason === 'SERVICE_DISABLED' || e.reason === 'accessNotConfigured' || /has not been used|is disabled/i.test(e.message)) {
      return `Google Cloud-এ "${api}" চালু করা নেই। প্রজেক্ট ranna-shikhun-app-এ এটা চালু করলে কাজ করবে।`;
    }
    if (e.status === 401) return 'Google-এর অনুমতির সময় শেষ হয়েছে। আবার চেষ্টা করুন।';
    if (e.status === 403) return `এই Google অ্যাকাউন্টের ${api} ব্যবহারের অনুমতি নেই (${e.message})।`;
    if (e.status === 404) return `${api}: খুঁজে পাওয়া যায়নি (${e.message})।`;
    return `${api}: ${e.message}`;
  }
  return e instanceof Error ? e.message : String(e);
}
