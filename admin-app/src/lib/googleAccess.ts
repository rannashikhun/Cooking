/**
 * A Google access token with extra permissions, used for:
 *  - Blogger: posting recipes (scope blogger)
 *  - Drive: keeping recipe photos that are stored inside the database, so Blogger can show them (scope drive.file,
 *    which only reaches files this app made)
 *  - Cloud Monitoring: reading Firestore's daily read/write counts (scope monitoring.read)
 *
 * Signing in to the admin app does not change. Once the person connects a Google account here it stays connected,
 * so "সাইট ও অ্যাপে পাঠান" doesn't ask again:
 *  - Android: Google Play services remembers the account and its permissions; a fresh token is fetched quietly.
 *  - Windows: the app shell keeps a Google refresh token, encrypted by Windows for this user only
 *    (electron/main.cjs, Electron safeStorage), and gets fresh tokens quietly. Needs a "Desktop app" OAuth client of
 *    the project in DESKTOP_CLIENTS; without one it falls back to asking in the browser when the hour is up.
 * Only the account's email is saved by the screens; the token itself stays in memory (about an hour).
 * "সংযোগ বিচ্ছিন্ন করুন" (disconnectGoogle) forgets it everywhere.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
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
/** Posting needs these two; the usage meter's permission is asked for too, but its box may be left unticked. */
const NEEDED: ScopeKey[] = ['blogger', 'drive'];
/** Desktop sign-in answers that mean the software's own Google key is wrong, not that the person said no. */
const KEY_PROBLEMS = new Set(['invalid_client', 'unauthorized_client', 'setup', 'invalid_request', 'redirect_uri_mismatch']);

/**
 * "Desktop app" OAuth clients (Google Cloud → APIs & Services → Credentials), by Firebase project id. Google treats
 * a desktop app's client secret as not secret (it ships inside the app), so it can live here.
 */
const DESKTOP_SECRET = process.env.EXPO_PUBLIC_GOOGLE_DESKTOP_CLIENT_SECRET || '';
const DESKTOP_CLIENTS: Record<string, { id: string; secret: string }> = DESKTOP_SECRET
  ? {
      // "Ranna Shikhun Admin PC software" (Desktop app) in Google Cloud project ranna-shikhun-app.
      // The secret comes from the build (GitHub secret GOOGLE_DESKTOP_CLIENT_SECRET), never from this code.
      'ranna-shikhun-app': { id: '236481050131-77i9hc24h10d43j5a87linh367gbrc39.apps.googleusercontent.com', secret: DESKTOP_SECRET },
    }
  : {};

interface Held {
  token: string;
  until: number;
  email: string;
}
let held: Held | null = null;
let waiting: { p: Promise<Held>; interactive: boolean } | null = null;

/** Thrown when there is no saved permission and asking the person was not allowed. */
export class GoogleNeedsAskError extends Error {
  constructor() {
    super('Google অ্যাকাউন্ট যুক্ত নেই।');
  }
}

// ---- the connected account (email only), remembered between launches ----

const ACCOUNT_KEY = 'rs-admin-google-access-v1';
let saved: { email: string; projectId: string } | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

const projectId = () => fb().conn.firebase.projectId;
const desktopClient = () => DESKTOP_CLIENTS[projectId()] || null;

/** Loaded once at start; screens wait for it before looking quietly. */
export const googleAccountLoaded: Promise<void> = (async () => {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNT_KEY);
    const v = raw ? (JSON.parse(raw) as { email?: unknown; projectId?: unknown }) : null;
    if (v && typeof v.email === 'string' && typeof v.projectId === 'string') saved = { email: v.email, projectId: v.projectId };
  } catch {
    /* nothing saved */
  }
  notify();
})();

function remember(email: string) {
  saved = { email: email || 'Google', projectId: projectId() };
  void AsyncStorage.setItem(ACCOUNT_KEY, JSON.stringify(saved)).catch(() => {});
  notify();
}

function forget() {
  held = null;
  saved = null;
  void AsyncStorage.removeItem(ACCOUNT_KEY).catch(() => {});
  notify();
}

/** The connected Google account's email, or null. */
export function currentGoogleAccount(): string | null {
  if (held && held.until > Date.now()) return held.email || 'Google';
  if (saved && saved.projectId === projectId()) return saved.email;
  return null;
}

/** The connected account, kept up to date on screen. */
export function useGoogleAccount(): string | null {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return currentGoogleAccount();
}

/** Same as before for callers that only want to drop the token in memory. */
export function forgetGoogleAccess() {
  held = null;
}

/** "সংযোগ বিচ্ছিন্ন করুন": forget the account and its permission on this computer/phone. */
export async function disconnectGoogle(): Promise<void> {
  const bridge = desktopBridge();
  try {
    if (bridge?.googleAccessForget) await bridge.googleAccessForget();
    else if (!bridge && Platform.OS !== 'web') {
      const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
      await GoogleSignin.revokeAccess().catch(() => {});
      await GoogleSignin.signOut().catch(() => {});
    }
  } finally {
    forget();
  }
}

// ---- waiting for the Google page in the browser (PC) ----

/** True while the PC waits for the person to answer Google's page in their web browser. */
let browserWait: { cancel: () => void } | null = null;
const waitListeners = new Set<() => void>();
function setBrowserWait(w: typeof browserWait) {
  browserWait = w;
  for (const l of waitListeners) l();
}
/** For the screen: show "Google-এর পাতা ব্রাউজারে খোলা হয়েছে" with a cancel button while this is true. */
export function useGoogleBrowserWait(): boolean {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    waitListeners.add(l);
    return () => {
      waitListeners.delete(l);
    };
  }, []);
  return !!browserWait;
}
/** Stop waiting for the browser (the person closed the page or changed their mind). */
export function cancelGoogleBrowserWait() {
  browserWait?.cancel();
}
/** Run one browser step so the screen can say what is happening and offer to stop waiting. */
function inBrowser<T>(start: () => Promise<T>, onCancel?: () => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let over = false;
    const end = () => {
      over = true;
      if (browserWait === me) setBrowserWait(null);
    };
    const me = {
      cancel: () => {
        if (over) return;
        end();
        onCancel?.();
        reject(new Error('Google অ্যাকাউন্ট যুক্ত করা বাতিল করা হয়েছে।'));
      },
    };
    setBrowserWait(me);
    start().then(
      (v) => {
        if (over) return;
        end();
        resolve(v);
      },
      (e) => {
        if (over) return;
        end();
        reject(e);
      }
    );
  });
}

// ---- getting a token ----

/** Ask Google for all three permissions at once, so the person is asked only once. */
async function ask(interactive: boolean): Promise<Held> {
  const scopes = ALL.map((k) => SCOPES[k]);
  const bridge = desktopBridge();
  if (bridge) {
    const client = desktopClient();
    let keyProblem = false;
    if (client && bridge.googleAccess) {
      const required = NEEDED.map((k) => SCOPES[k]);
      const call = () => bridge.googleAccess!({ clientId: client.id, clientSecret: client.secret, scopes, required, interactive, hint: saved?.email || '' });
      const r = interactive ? await inBrowser(call) : await call();
      if (!r) throw new GoogleNeedsAskError();
      if (r.error === undefined && r.accessToken) {
        return { token: r.accessToken, until: Date.now() + Math.max(60, Math.min(r.expiresIn || 3600, 3600) - 120) * 1000, email: r.email || '' };
      }
      keyProblem = KEY_PROBLEMS.has(String(r.code || ''));
      // Anything but a problem with the software's own key is the real answer (for example: boxes left unticked).
      if (!keyProblem || !interactive) throw new Error(r.error || 'Google থেকে অনুমতি পাওয়া যায়নি।');
      console.warn('[google] desktop sign-in key problem, asking the older way:', r.code);
    }
    if (!interactive) throw new GoogleNeedsAskError();
    const { conn } = fb();
    let cleanup = () => {};
    return inBrowser(() => new Promise<Held>((resolve, reject) => {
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
      cleanup = () => {
        clearTimeout(timer);
        off();
      };
      bridge.startGoogleLogin({ firebase: conn.firebase, purpose: 'access', scopes }).catch((e) => {
        clearTimeout(timer);
        off();
        reject(e);
      });
    }), () => {
      cleanup();
      void bridge.cancelGoogleLogin();
    });
  }
  if (Platform.OS === 'web') {
    if (!interactive) throw new GoogleNeedsAskError();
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
  // Android: Google Play services keeps the signed-in account and the permissions it gave.
  const { conn } = fb();
  const { GoogleSignin, isSuccessResponse } = await import('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId: conn.googleWebClientId, scopes });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: interactive });
  let user = GoogleSignin.getCurrentUser();
  if (!user && GoogleSignin.hasPreviousSignIn()) {
    const quiet = await GoogleSignin.signInSilently().catch(() => null);
    if (quiet && quiet.type === 'success') user = quiet.data;
  }
  // The remembered account is the blog's; a different one on the phone (e.g. the admin login) needs the picker.
  const wanted = saved && saved.projectId === conn.firebase.projectId ? saved.email.toLowerCase() : '';
  if (user && wanted && user.user.email.toLowerCase() !== wanted) user = null;
  if (!user) {
    if (!interactive) throw new GoogleNeedsAskError();
    const res = await GoogleSignin.signIn();
    if (!isSuccessResponse(res)) throw new Error('Google অ্যাকাউন্ট বেছে নেওয়া হয়নি, তাই অনুমতি পাওয়া যায়নি। আবার চেষ্টা করুন।');
    user = res.data;
  }
  const granted = new Set(user.scopes || []);
  const needed = NEEDED.map((k) => SCOPES[k]);
  if (!needed.every((s) => granted.has(s)) || (interactive && !scopes.every((s) => granted.has(s)))) {
    if (!interactive) throw new GoogleNeedsAskError();
    const more = await GoogleSignin.addScopes({ scopes });
    const got = new Set((more && isSuccessResponse(more) ? more.data.scopes : user.scopes) || []);
    if (!needed.every((s) => got.has(s))) throw new Error('Google থেকে সাইটে পোস্ট করার অনুমতি পাওয়া যায়নি। আবার চেষ্টা করে Google-এর পাতায় সব ঘরে টিক দিন।');
  }
  const { accessToken } = await GoogleSignin.getTokens();
  if (!accessToken) throw new Error('Google থেকে অনুমতি পাওয়া যায়নি।');
  return { token: accessToken, until: Date.now() + 50 * 60 * 1000, email: user.user.email };
}

/**
 * A token. With interactive false it never shows a Google page: it uses the saved permission or throws
 * GoogleNeedsAskError.
 */
export async function googleToken(opts: { interactive?: boolean } = {}): Promise<string> {
  const interactive = opts.interactive !== false;
  if (held && held.until > Date.now()) return held.token;
  await googleAccountLoaded;
  // A quiet look already running can't show the Google page; let it finish, then ask if still needed.
  if (waiting && interactive && !waiting.interactive) {
    await waiting.p.catch(() => null);
    if (held && held.until > Date.now()) return held.token;
  }
  if (!waiting) {
    const w = {
      interactive,
      p: ask(false).catch((e) => {
        if (interactive && e instanceof GoogleNeedsAskError) return ask(true);
        throw e;
      }),
    };
    w.p = w.p.finally(() => {
      if (waiting === w) waiting = null;
    });
    waiting = w;
  }
  const got = await waiting.p;
  held = got;
  remember(got.email);
  return got.token;
}

/** For screens that look by themselves: true when a token could be had without showing anything. */
export async function tryQuietGoogleAccess(): Promise<boolean> {
  await googleAccountLoaded;
  if (!currentGoogleAccount()) return false;
  try {
    await googleToken({ interactive: false });
    return true;
  } catch {
    return false;
  }
}

/** On Android a refused token may still be cached by Google Play services; drop it so the next one is fresh. */
async function dropToken(token: string) {
  held = null;
  if (!desktopBridge() && Platform.OS !== 'web') {
    try {
      const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
      await GoogleSignin.clearCachedAccessToken(token);
    } catch {
      /* nothing cached */
    }
  }
  desktopBridge()?.googleAccessDropToken?.();
}

export class GoogleApiError extends Error {
  status: number;
  reason: string;
  /** Set by savePost when Blogger refuses to make a new post (403) for this account; edits still work then. */
  newPostBlocked?: boolean;
  constructor(status: number, message: string, reason: string) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

/** fetch a Google API with the token; on 401 a fresh token is fetched once quietly, then the error is passed on. */
export async function googleFetch(url: string, init: RequestInit = {}): Promise<Response> {
  let token = await googleToken();
  let res = await fetch(url, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` } });
  if (res.status === 401) {
    await dropToken(token);
    const again = await googleToken({ interactive: false }).catch(() => '');
    if (again) {
      token = again;
      res = await fetch(url, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` } });
    }
  }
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

/**
 * Blogger sometimes stops one account from making new posts through apps (often after many posts in a short
 * time), while editing posts that already exist keeps working. Nothing in the app or the sign-in can change that.
 */
export const NEW_POST_BLOCKED_TEXT =
  'Blogger এখন এই Google অ্যাকাউন্ট থেকে অ্যাপ দিয়ে নতুন পোস্ট নিচ্ছে না (The caller does not have permission)। ' +
  'আগের পোস্ট বদলানো যাচ্ছে, তাই অনুমতি বা লগইনের সমস্যা নয়। অল্প সময়ে অনেক পোস্ট দিলে Blogger সাধারণত কিছু সময়ের জন্য এটা আটকে রাখে। ' +
  'কয়েক ঘণ্টা পরে আবার চেষ্টা করুন।';

export function isNewPostBlocked(e: unknown): boolean {
  return e instanceof GoogleApiError && !!e.newPostBlocked;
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
    if (e.newPostBlocked) return NEW_POST_BLOCKED_TEXT;
    if (e.status === 403) return `এই Google অ্যাকাউন্টের ${api} ব্যবহারের অনুমতি নেই (${e.message})।`;
    if (e.status === 404) return `${api}: খুঁজে পাওয়া যায়নি (${e.message})।`;
    return `${api}: ${e.message}`;
  }
  return e instanceof Error ? e.message : String(e);
}
