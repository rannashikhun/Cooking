/**
 * Push notifications to the phone app's users, sent from the admin apps (the free Spark plan has no server
 * functions to do it). Follows mobile/docs/PUSH_SENDING.md on branch mobile-app.
 *
 * How it is sent, with no secret in the builds:
 *  - Each phone saves its Expo push address in Firestore pushTokens/{installId}; only admins may read them.
 *  - The admin app reads the switched-on addresses once per send and posts them, 100 at a time, to Expo's free
 *    push service (exp.host), which hands them to Google. Expo's "Enhanced security" stays off, so no key or
 *    token is needed. Nothing secret is in the APK, the EXE, the repo or the device.
 *  - Windows sends through the app shell (electron main process), because the page itself may be stopped by the
 *    browser's cross-site check. Android uses plain fetch. A plain browser can't send.
 *
 * Everything the phone app and the admin apps agree on (collection, channels, data keys) is in PUSH below.
 * Each send is logged in pushLog/{id} (admins only; rules in handoff/pushlog-rules.rules, not published yet)
 * and on this device, so the limits below hold even before those rules are published.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addDoc, collection, deleteDoc, doc, getCountFromServer, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { Platform } from 'react-native';
import { rsIdFor } from './blogger';
import { desktopBridge } from './desktop';
import { fb } from './firebase';
import { dhakaDayNum, toBn } from './format';

export type PushKind = 'recipe' | 'tip' | 'blog' | 'update' | 'notice';
export type PushSource = 'manual' | 'auto';
export const PUSH_KINDS: PushKind[] = ['notice', 'update', 'recipe', 'tip', 'blog'];

/** What the phone app and the admin apps agree on (mobile/docs/PUSH_SENDING.md). */
export const PUSH = {
  tokenCollection: 'pushTokens',
  logCollection: 'pushLog',
  /** The app's Android channels, one per kind, so a person can mute one kind. */
  channels: { recipe: 'recipes', tip: 'recipes', blog: 'recipes', update: 'updates', notice: 'notices' } as Record<PushKind, string>,
  expo: { send: 'https://exp.host/--/api/v2/push/send', getReceipts: 'https://exp.host/--/api/v2/push/getReceipts' },
  /** Messages per request (Expo's limit), wait between requests, tries per request on 429/5xx. */
  batch: 100,
  gapMs: 200,
  tries: 3,
  /** Phones not seen for this many days are skipped (the app refreshes lastSeen every few days while used). */
  staleDays: 90,
  limits: {
    /** Minutes between two notices written by hand. */
    manualGapMin: 10,
    /** Notices written by hand per day (Dhaka time). */
    manualPerDay: 5,
    /** New-recipe notices sent by themselves per day; a bulk publish sends one notice. */
    autoPerDay: 4,
  },
  max: { title: 60, body: 200 },
  /** A new-version notice may only open the Play Store. */
  updateUrlPrefix: 'https://play.google.com/',
};

export const KIND_LABEL: Record<PushKind, string> = {
  notice: 'ঘোষণা',
  update: 'অ্যাপের নতুন ভার্সন',
  recipe: 'নতুন রেসিপি',
  tip: 'নতুন টিপস',
  blog: 'নতুন ব্লগ',
};

export interface PushMessage {
  kind: PushKind;
  title: string;
  body: string;
  /** For kind recipe: the recipe's Firestore id (opens it in the app). */
  recipeId?: string;
  /** For kind recipe: premium recipes are known in the app by their Firestore id, free ones by the blog's id. */
  isPremium?: boolean;
  /** For tip/blog (optional; without it the app opens the list). */
  postId?: string;
  /** update: Play Store page; notice: any https page (optional). */
  url?: string;
}

export interface PushResult {
  /** Phones the message was handed to. */
  sent: number;
  failed: number;
  /** Addresses deleted because the app was removed from that phone. */
  removed: number;
  /** Plain Bangla for the main failure reason, '' when none. */
  problem: string;
}

export interface PushLogItem {
  id: string;
  kind: PushKind;
  source: PushSource;
  title: string;
  body: string;
  recipeId: string;
  sentAtMs: number;
  by: string;
  sent: number;
  failed: number;
  removed: number;
}

export interface PushTarget {
  id: string;
  token: string;
}

const isHttps = (u: string) => /^https:\/\/[^\s]+$/i.test(u);
const isExpoToken = (t: unknown): t is string => typeof t === 'string' && /^Expo(nent)?PushToken\[[^\]]+\]$/.test(t);

/** The id the phone app knows this recipe by. */
export function appRecipeId(firestoreId: string, isPremium?: boolean): string {
  return isPremium ? firestoreId : rsIdFor(firestoreId);
}

/** Problems that stop a send (empty when fine). */
export function pushProblems(m: PushMessage): string[] {
  const out: string[] = [];
  const t = m.title.trim();
  const b = m.body.trim();
  const u = (m.url || '').trim();
  if (!t) out.push('শিরোনাম লিখুন।');
  if (t.length > PUSH.max.title) out.push(`শিরোনাম ${toBn(PUSH.max.title)} অক্ষরের মধ্যে রাখুন (এখন ${toBn(t.length)})।`);
  if (!b) out.push('বার্তা লিখুন।');
  if (b.length > PUSH.max.body) out.push(`বার্তা ${toBn(PUSH.max.body)} অক্ষরের মধ্যে রাখুন (এখন ${toBn(b.length)})।`);
  if (u && !isHttps(u)) out.push('লিংক https:// দিয়ে শুরু হতে হবে।');
  if (u && m.kind === 'update' && !u.startsWith(PUSH.updateUrlPrefix)) out.push('নতুন ভার্সনের লিংক Play Store-এর হতে হবে (https://play.google.com/...), অথবা খালি রাখুন।');
  if (m.kind === 'recipe' && !m.recipeId) out.push('রেসিপি বেছে নিন।');
  return out;
}

/** The data the app reads when the notification is tapped. All values are strings. */
export function pushData(m: PushMessage): Record<string, string> {
  const data: Record<string, string> = { type: m.kind };
  if (m.kind === 'recipe' && m.recipeId) data.recipeId = appRecipeId(m.recipeId, m.isPremium);
  if ((m.kind === 'tip' || m.kind === 'blog') && m.postId) data.postId = m.postId;
  const u = (m.url || '').trim();
  if ((m.kind === 'notice' || m.kind === 'update') && u && pushProblems({ ...m, url: u }).length === 0) data.url = u;
  return data;
}

/** One Expo message for one phone. */
export function expoMessage(m: PushMessage, to: string) {
  return {
    to,
    title: m.title.trim(),
    body: m.body.trim(),
    data: pushData(m),
    channelId: PUSH.channels[m.kind],
    sound: 'default' as const,
    priority: 'high' as const,
  };
}

// ---- talking to Expo ----

class ExpoHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Can this device send? (Android app, or the Windows app; not a plain browser.) */
export function canSendHere(): boolean {
  return Platform.OS !== 'web' || !!desktopBridge()?.expoPush;
}

async function postExpo(which: 'send' | 'getReceipts', body: unknown): Promise<unknown> {
  const bridge = desktopBridge();
  if (Platform.OS === 'web') {
    if (!bridge?.expoPush) throw new Error('ব্রাউজার থেকে নোটিফিকেশন পাঠানো যায় না। Windows বা Android অ্যাডমিন অ্যাপ থেকে পাঠান।');
    const r = await bridge.expoPush(which, body);
    if (!r.ok) throw new ExpoHttpError(r.status, r.error || `Expo ${r.status}`);
    return r.json;
  }
  let res: Response;
  try {
    res = await fetch(PUSH.expo[which], {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (e) {
    throw new ExpoHttpError(0, e instanceof Error ? e.message : String(e));
  }
  if (!res.ok) throw new ExpoHttpError(res.status, `Expo ${res.status}`);
  return res.json();
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function postWithRetry(body: unknown): Promise<unknown> {
  let last: unknown;
  for (let i = 0; i < PUSH.tries; i++) {
    try {
      return await postExpo('send', body);
    } catch (e) {
      last = e;
      const st = e instanceof ExpoHttpError ? e.status : -1;
      // Network trouble (0), too many (429) or Expo's own trouble (5xx): wait and try again. Anything else won't change.
      if (!(st === 0 || st === 429 || st >= 500)) break;
      if (i < PUSH.tries - 1) await sleep(2000 * (i + 1));
    }
  }
  throw last;
}

/** Plain Bangla for one of Expo's error names. */
export function expoErrorText(code: string): string {
  switch (code) {
    case 'InvalidCredentials':
      return 'Expo-তে Firebase-এর FCM চাবি এখনো দেওয়া হয়নি, তাই ফোনে যায়নি। একবারের কাজ: Firebase কনসোল থেকে service account চাবি নিয়ে expo.dev-এর প্রজেক্ট rannashikhun → Credentials → Android-এ "FCM V1 service account key" হিসেবে দিন।';
    case 'MessageTooBig':
      return 'বার্তাটা বেশি বড়। ছোট করে আবার পাঠান।';
    case 'MessageRateExceeded':
      return 'খুব দ্রুত অনেক পাঠানো হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।';
    case 'DeviceNotRegistered':
      return 'কিছু ফোনে অ্যাপ আর নেই, সেগুলোর ঠিকানা মুছে দেওয়া হয়েছে।';
    default:
      return code ? `Expo জানিয়েছে: ${code}` : '';
  }
}

/** Plain Bangla for a send that broke. */
export function pushErrorText(e: unknown): string {
  if (e instanceof ExpoHttpError) {
    if (e.status === 0) return 'Expo-র সার্ভারে পৌঁছানো যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।';
    if (e.status === 429) return 'Expo এখন বেশি অনুরোধ নিচ্ছে না। কয়েক মিনিট পরে আবার চেষ্টা করুন।';
    if (e.status >= 500) return 'Expo-র সার্ভারে এখন সমস্যা। একটু পরে আবার চেষ্টা করুন।';
    return `Expo নোটিফিকেশনটি নেয়নি (${e.status})।`;
  }
  const msg = e instanceof Error ? e.message : String(e);
  if (/permission|insufficient/i.test(msg)) return 'ফোনের ঠিকানাগুলো পড়ার অনুমতি নেই। Firestore রুলসে pushTokens অংশটি এখনো প্রকাশ হয়নি, অথবা এই অ্যাকাউন্ট অ্যাডমিন নয়।';
  return msg;
}

// ---- the phones ----

/**
 * The switched-on phones (one Firestore read per phone). Skips empty or broken addresses, phones not seen for
 * PUSH.staleDays, and the same address twice.
 */
export async function readTargets(now = Date.now()): Promise<PushTarget[]> {
  const snap = await getDocs(query(collection(fb().db, PUSH.tokenCollection), where('enabled', '==', true)));
  const oldest = now - PUSH.staleDays * 86_400_000;
  const seen = new Set<string>();
  const out: PushTarget[] = [];
  for (const d of snap.docs) {
    const x = d.data();
    if (!isExpoToken(x.expoToken) || seen.has(x.expoToken)) continue;
    const ls = x.lastSeen && typeof x.lastSeen.toMillis === 'function' ? (x.lastSeen.toMillis() as number) : 0;
    if (ls && ls < oldest) continue;
    seen.add(x.expoToken);
    out.push({ id: d.id, token: x.expoToken });
  }
  return out;
}

/** A cheap count for the page (one read per 1,000 phones). null when it can't be counted (rules not published). */
export async function countRecipients(): Promise<number | null> {
  try {
    const snap = await getCountFromServer(query(collection(fb().db, PUSH.tokenCollection), where('enabled', '==', true)));
    return snap.data().count;
  } catch {
    return null;
  }
}

export const recipientsText = (n: number | null) =>
  n === null
    ? 'অ্যাপের সব ইউজার, যারা নোটিফিকেশন চালু রেখেছেন (সংখ্যাটা এখনো দেখা যাচ্ছে না)'
    : n === 0
      ? 'এখনো কোনো ফোন নোটিফিকেশনের জন্য যুক্ত হয়নি'
      : `প্রায় ${toBn(n)}টি ফোন`;

type Ticket = { status?: string; id?: string; message?: string; details?: { error?: string } };

/** Sends to the given phones, 100 at a time; deletes the addresses of phones that no longer have the app. */
export async function sendToTargets(m: PushMessage, targets: PushTarget[]): Promise<PushResult> {
  const problems = pushProblems(m);
  if (problems.length) throw new Error(problems.join(' '));
  let sent = 0;
  let failed = 0;
  const dead: string[] = [];
  const reasons = new Map<string, number>();
  const note = (code: string, n: number) => reasons.set(code, (reasons.get(code) || 0) + n);
  for (let i = 0; i < targets.length; i += PUSH.batch) {
    const part = targets.slice(i, i + PUSH.batch);
    let tickets: Ticket[] = [];
    try {
      const res = (await postWithRetry(part.map((t) => expoMessage(m, t.token)))) as { data?: Ticket[]; errors?: { code?: string }[] } | null;
      tickets = res && Array.isArray(res.data) ? res.data : [];
      const whole = res?.errors?.[0]?.code;
      if (!tickets.length && whole) note(whole, 0);
    } catch (e) {
      // The first request failing means nothing went: say why. Later ones count as failed and the rest goes on.
      if (sent === 0 && failed === 0) throw e;
      failed += part.length;
      note('network', part.length);
      continue;
    }
    part.forEach((t, k) => {
      const tk = tickets[k];
      if (tk?.status === 'ok') sent++;
      else {
        failed++;
        const code = tk?.details?.error || '';
        if (code === 'DeviceNotRegistered') dead.push(t.id);
        else note(code || 'unknown', 1);
      }
    });
    if (i + PUSH.batch < targets.length) await sleep(PUSH.gapMs);
  }
  let removed = 0;
  for (const id of dead) {
    try {
      await deleteDoc(doc(fb().db, PUSH.tokenCollection, id));
      removed++;
    } catch {
      /* rules may not allow it yet; it is tried again on the next send */
    }
  }
  const top = [...reasons.entries()].sort((a, b) => b[1] - a[1])[0];
  const problem = !top
    ? ''
    : top[0] === 'network'
      ? 'কিছু ফোনে পাঠানোর সময় ইন্টারনেট বা Expo-র সমস্যা হয়েছিল।'
      : expoErrorText(top[0] === 'unknown' ? '' : top[0]) || 'কিছু ফোনে যায়নি।';
  return { sent, failed, removed, problem };
}

export function resultText(r: PushResult): string {
  const parts = [`${toBn(r.sent)}টি ফোনে গেছে`];
  if (r.failed) parts.push(`${toBn(r.failed)}টিতে যায়নি`);
  if (r.removed) parts.push(`অ্যাপ মুছে ফেলা ${toBn(r.removed)}টি ফোনের ঠিকানা সরানো হয়েছে`);
  return `${parts.join(', ')}।${r.problem && r.failed > r.removed ? ` ${r.problem}` : ''}`;
}

// ---- log and limits ----

const LOCAL_KEY = 'rs-admin-push-log-v2';
const SETTINGS_KEY = 'rs-admin-push-settings-v1';

async function localLog(): Promise<PushLogItem[]> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_KEY);
    const v = raw ? (JSON.parse(raw) as PushLogItem[]) : [];
    return Array.isArray(v) ? v.filter((x) => x && typeof x.sentAtMs === 'number') : [];
  } catch {
    return [];
  }
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** The latest sends, newest first: from pushLog (all admins, all devices) and this device, together. */
export async function recentSends(n = 30): Promise<{ items: PushLogItem[]; shared: boolean }> {
  const local = await localLog();
  let remote: PushLogItem[] = [];
  let shared = false;
  try {
    const snap = await getDocs(query(collection(fb().db, PUSH.logCollection), orderBy('sentAtMs', 'desc'), limit(n)));
    shared = true;
    remote = snap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        kind: (PUSH_KINDS.includes(x.kind) ? x.kind : 'notice') as PushKind,
        source: x.source === 'auto' ? 'auto' : 'manual',
        title: str(x.title, 100),
        body: str(x.body, 300),
        recipeId: str(x.recipeId, 80),
        sentAtMs: num(x.sentAtMs),
        by: str(x.by, 160),
        sent: num(x.sent),
        failed: num(x.failed),
        removed: num(x.removed),
      };
    });
  } catch {
    /* rules not published yet: this device's own log only */
  }
  const key = (x: PushLogItem) => `${x.sentAtMs}|${x.title}`;
  const seen = new Set(remote.map(key));
  const items = [...remote, ...local.filter((l) => !seen.has(key(l)))].sort((a, b) => b.sentAtMs - a.sentAtMs).slice(0, n);
  return { items, shared };
}

/** Why a send must wait (null = it may go now). */
export function limitProblem(items: PushLogItem[], source: PushSource, now = Date.now()): string | null {
  const today = items.filter((x) => x.source === source && dhakaDayNum(x.sentAtMs) === dhakaDayNum(now));
  if (source === 'auto') {
    return today.length >= PUSH.limits.autoPerDay
      ? `আজ নতুন রেসিপির ${toBn(PUSH.limits.autoPerDay)}টি নোটিফিকেশন চলে গেছে, তাই এটা আর নিজে থেকে যাবে না (ইউজার বিরক্ত হয়ে নোটিফিকেশন বন্ধ করে দিতে পারেন)। দরকার হলে "নোটিফিকেশন পাঠান" পাতা থেকে হাতে পাঠান।`
      : null;
  }
  if (today.length >= PUSH.limits.manualPerDay) return `আজ হাতে লেখা ${toBn(PUSH.limits.manualPerDay)}টি নোটিফিকেশন পাঠানো হয়ে গেছে। কাল আবার পাঠাতে পারবেন।`;
  const last = items.find((x) => x.source === 'manual');
  if (last) {
    const wait = Math.ceil((last.sentAtMs + PUSH.limits.manualGapMin * 60_000 - now) / 60_000);
    if (wait > 0) return `আগের নোটিফিকেশনের পর ${toBn(PUSH.limits.manualGapMin)} মিনিট পার হয়নি। আর ${toBn(wait)} মিনিট পর পাঠাতে পারবেন।`;
  }
  return null;
}

async function writeLog(m: PushMessage, source: PushSource, sentAtMs: number, r: PushResult, extra: { recipeCount?: number } = {}) {
  const { db, auth } = fb();
  const by = auth.currentUser?.email || '';
  const item: PushLogItem = {
    id: `local-${sentAtMs}`,
    kind: m.kind,
    source,
    title: m.title.trim(),
    body: m.body.trim(),
    recipeId: m.recipeId || '',
    sentAtMs,
    by,
    sent: r.sent,
    failed: r.failed,
    removed: r.removed,
  };
  try {
    const list = [item, ...(await localLog())].slice(0, 50);
    await AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  } catch {
    /* the shared log below still has it */
  }
  try {
    await addDoc(collection(db, PUSH.logCollection), {
      kind: m.kind,
      source,
      title: item.title,
      body: item.body,
      recipeId: item.recipeId,
      ...(extra.recipeCount ? { recipeCount: extra.recipeCount } : {}),
      sentAtMs,
      byUid: auth.currentUser?.uid || '',
      by,
      device: desktopBridge() ? 'pc' : Platform.OS === 'web' ? 'web' : 'android',
      sent: r.sent,
      failed: r.failed,
      removed: r.removed,
    });
  } catch {
    /* rules not published yet: kept on this device only */
  }
}

/**
 * Checks the limit, reads the phones (unless given), sends and logs. Throws with plain Bangla when the limit
 * stops it, no phone is there, or the very first request fails.
 */
export async function sendPush(m: PushMessage, source: PushSource, opts: { targets?: PushTarget[]; recipeCount?: number } = {}): Promise<PushResult> {
  const problems = pushProblems(m);
  if (problems.length) throw new Error(problems.join(' '));
  const { items } = await recentSends();
  const why = limitProblem(items, source);
  if (why) throw new Error(why);
  const targets = opts.targets ?? (await readTargets());
  if (!targets.length) throw new Error('এখনো কোনো ফোন নোটিফিকেশনের জন্য যুক্ত হয়নি, তাই পাঠানোর কেউ নেই।');
  const at = Date.now();
  const r = await sendToTargets(m, targets);
  await writeLog(m, source, at, r, { recipeCount: opts.recipeCount });
  return r;
}

// ---- new recipes ----

export type LiveRecipe = { id: string; title: string; isPremium?: boolean };

const cut = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1)}…`);

/** The automatic notice for recipes that just went live (one notice for a whole bulk publish). */
export function newRecipeMessage(recipes: LiveRecipe[]): PushMessage | null {
  const list = recipes.filter((r) => r.id && r.title.trim());
  if (!list.length) return null;
  const first = list[0];
  if (list.length === 1) {
    return {
      kind: 'recipe',
      title: cut(`নতুন রেসিপি: ${first.title.trim()}`, PUSH.max.title),
      body: first.isPremium ? 'প্রিমিয়াম রেসিপিটি এখন অ্যাপে। দেখে নিন কীভাবে বানাবেন।' : 'রেসিপিটি এখন অ্যাপে। উপকরণ আর ধাপগুলো দেখে আজই বানিয়ে ফেলুন।',
      recipeId: first.id,
      isPremium: !!first.isPremium,
    };
  }
  const names = list.slice(0, 3).map((r) => r.title.trim()).join(', ');
  return {
    kind: 'recipe',
    title: `${toBn(list.length)}টি নতুন রেসিপি এসেছে`,
    body: cut(`${names}${list.length > 3 ? ' এবং আরও' : ''}। অ্যাপে দেখে নিন।`, PUSH.max.body),
    recipeId: first.id,
    isPremium: !!first.isPremium,
  };
}

/** This device's choice: send the new-recipe notice by itself after publishing (on unless turned off). */
export async function autoRecipePushOn(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    const v = raw ? (JSON.parse(raw) as { autoRecipe?: unknown }) : {};
    return v.autoRecipe !== false;
  } catch {
    return true;
  }
}

export async function setAutoRecipePush(on: boolean): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ autoRecipe: on }));
}

/**
 * After recipes went live: sends the one new-recipe notice when that is on. Never throws; says what happened in
 * plain Bangla (or null when it is turned off or there is nothing to send).
 */
export async function notifyNewRecipes(
  recipes: LiveRecipe[],
  /** chosen: the person already chose on screen for this publish. message: their edited title and text. */
  opts: { chosen?: boolean; message?: { title: string; body: string } } = {}
): Promise<{ sent: boolean; text: string } | null> {
  if (!opts.chosen && !(await autoRecipePushOn())) return null;
  const base = newRecipeMessage(recipes);
  if (!base) return null;
  const m = opts.message ? { ...base, title: opts.message.title, body: opts.message.body } : base;
  if (!canSendHere()) return { sent: false, text: 'নোটিফিকেশন যায়নি: ব্রাউজার থেকে পাঠানো যায় না, Windows বা Android অ্যাডমিন অ্যাপ থেকে পাঠান।' };
  try {
    const r = await sendPush(m, 'auto', { recipeCount: recipes.length });
    return { sent: r.sent > 0, text: `নোটিফিকেশন "${m.title.trim()}": ${resultText(r)}` };
  } catch (e) {
    return { sent: false, text: `নোটিফিকেশন যায়নি: ${pushErrorText(e)}` };
  }
}
