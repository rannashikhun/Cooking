/**
 * Push notifications to the phone app's users, sent from the admin apps (the free Spark plan has no server
 * functions to do it). Follows mobile/docs/PUSH_SENDING.md on branch mobile-app (direct FCM HTTP v1).
 *
 * How it is sent:
 *  - Each phone saves its FCM token in Firestore pushTokens/{installId}; only admins may read them.
 *  - The Windows admin app keeps the Firebase service account key file on that PC only (picked once, encrypted by
 *    Windows, read only by the app shell; the screens never see it). It reads the switched-on tokens once per send
 *    and sends one FCM data message per phone (electron main process, 20 at a time, retries, dead tokens removed).
 *  - The Android admin app never holds the key: it writes a send request in pushQueue/{id}; a Windows admin app that
 *    is open and has the key sends it and writes the result back. A Windows app without the key does the same.
 *  - Nothing secret is in the APK, the EXE, the repo or Firestore.
 *
 * Each send is logged in pushLog/{id} (admins only; rules in handoff/pushlog-rules.rules, not published yet)
 * and on this device, so the limits below hold even before those rules are published.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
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
  /** Send requests from admin apps without the key (Android). */
  queueCollection: 'pushQueue',
  /** The app's Android channels, one per kind, so a person can mute one kind. */
  channels: { recipe: 'recipes', tip: 'recipes', blog: 'recipes', update: 'updates', notice: 'notices' } as Record<PushKind, string>,
  /** Phones handed to the app shell per call (it sends 20 at a time, with its own retries). */
  batch: 500,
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
  max: { title: 60, body: 180 },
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
  /** notice: any https page (optional). A new version always opens the app's Play Store page. */
  url?: string;
  /** For a request from the queue: recipeId is already the id the app knows. */
  appId?: boolean;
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

/** What sendPush did: sent from this PC, or left as a request for a PC with the key. */
export type PushOutcome = { mode: 'sent'; result: PushResult } | { mode: 'queued'; id: string };

const isHttps = (u: string) => /^https:\/\/[^\s]+$/i.test(u);
const isFcmToken = (t: unknown): t is string => typeof t === 'string' && t.length > 10 && t.length < 400 && !/\s/.test(t);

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
  if (u && m.kind === 'notice' && !isHttps(u)) out.push('লিংক https:// দিয়ে শুরু হতে হবে।');
  if (m.kind === 'recipe' && !m.recipeId) out.push('রেসিপি বেছে নিন।');
  return out;
}

/** What a tap does, as the app reads it (sent as a JSON string in the message's body field). */
export function tapPayload(m: PushMessage): Record<string, string> {
  const p: Record<string, string> = { type: m.kind };
  if (m.kind === 'recipe' && m.recipeId) p.recipeId = m.appId ? m.recipeId : appRecipeId(m.recipeId, m.isPremium);
  if ((m.kind === 'tip' || m.kind === 'blog') && m.postId) p.postId = m.postId;
  const u = (m.url || '').trim();
  if (m.kind === 'notice' && u && isHttps(u)) p.url = u;
  return p;
}

/** The FCM data message (data only: the app builds the notification itself). All values are strings. */
export function fcmData(m: PushMessage): Record<string, string> {
  return {
    title: m.title.trim(),
    message: m.body.trim(),
    channelId: PUSH.channels[m.kind],
    body: JSON.stringify(tapPayload(m)),
  };
}

// ---- the key on this PC ----

/** The key's state on this device: null = this device can't hold one (Android, browser). */
export async function keyStatus(): Promise<{ ok: boolean; email?: string } | null> {
  const b = desktopBridge();
  if (!b?.fcmKeyStatus) return null;
  try {
    return await b.fcmKeyStatus();
  } catch {
    return { ok: false };
  }
}

export const KEY_ERROR: Record<string, string> = {
  canceled: '',
  'not-json': 'এটা ঠিক কী ফাইল নয়। Firebase থেকে নামানো .json ফাইলটা বাছাই করুন।',
  'not-service-account': 'এটা service account কী নয়। Firebase কনসোল → Project settings → Service accounts → Generate new private key থেকে নামানো ফাইলটা দিন।',
  'wrong-project': 'এই কী অন্য Firebase প্রজেক্টের। ranna-shikhun-app প্রজেক্টের কী দিন।',
  incomplete: 'কী ফাইলটা অসম্পূর্ণ। নতুন করে নামিয়ে আবার দিন।',
  'no-encryption': 'এই কম্পিউটারে কী নিরাপদে (এনক্রিপ্ট করে) রাখা যাচ্ছে না, তাই রাখা হয়নি।',
  'no-key': 'এই কম্পিউটারে নোটিফিকেশন কী রাখা নেই। "নোটিফিকেশন পাঠান" পাতায় কী ফাইলটা একবার বাছাই করুন।',
  'key-refused': 'Google কী-টা নিচ্ছে না (মুছে ফেলা হয়েছে বা ভুল)। Firebase থেকে নতুন কী নামিয়ে আবার বাছাই করুন।',
  'bad-request': 'নোটিফিকেশনের লেখায় সমস্যা। শিরোনাম আর লেখা ছোট করে আবার চেষ্টা করুন।',
};

class PushSendError extends Error {
  code: string;
  constructor(code: string) {
    super(KEY_ERROR[code] || code);
    this.code = code;
  }
}

/** Plain Bangla for a send that broke. */
export function pushErrorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/permission|insufficient/i.test(msg)) return 'ডাটাবেসের অনুমতি নেই। Firestore রুলসে নোটিফিকেশনের অংশগুলো (pushTokens, pushQueue) এখনো প্রকাশ হয়নি, অথবা এই অ্যাকাউন্ট অ্যাডমিন নয়।';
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
    if (!isFcmToken(x.fcmToken) || seen.has(x.fcmToken)) continue;
    const ls = x.lastSeen && typeof x.lastSeen.toMillis === 'function' ? (x.lastSeen.toMillis() as number) : 0;
    if (ls && ls < oldest) continue;
    seen.add(x.fcmToken);
    out.push({ id: d.id, token: x.fcmToken });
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

/** Sends to the given phones from this PC; deletes the tokens of phones that no longer have the app. */
export async function sendToTargets(m: PushMessage, targets: PushTarget[]): Promise<PushResult> {
  const problems = pushProblems(m);
  if (problems.length) throw new Error(problems.join(' '));
  const b = desktopBridge();
  if (!b?.fcmSend) throw new PushSendError('no-key');
  const data = fcmData(m);
  let sent = 0;
  let failed = 0;
  let problem = '';
  const dead: string[] = [];
  for (let i = 0; i < targets.length; i += PUSH.batch) {
    const part = targets.slice(i, i + PUSH.batch);
    const r = await b.fcmSend({ tokens: part, data });
    // The key missing or refused on the first part means nothing went: say why.
    if (r.error && sent === 0 && failed === 0 && r.sent === 0) throw new PushSendError(r.error);
    sent += r.sent;
    failed += r.failed;
    dead.push(...r.dead);
    if (r.error) {
      problem = KEY_ERROR[r.error] || r.error;
      failed += targets.length - i - part.length;
      break;
    }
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
  // A request left on this phone is logged here when it is left, and again by the PC when it really goes:
  // keep only the PC's line for it, so it is not listed twice and the 10 minutes count from the real send.
  const sentLater = (l: PushLogItem) => remote.some((r) => r.title === l.title && r.body === l.body && r.sentAtMs >= l.sentAtMs && r.sentAtMs - l.sentAtMs < 3 * 86400_000);
  const items = [...remote, ...local.filter((l) => !seen.has(key(l)) && !sentLater(l))].sort((a, b) => b.sentAtMs - a.sentAtMs).slice(0, n);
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
  // A time well ahead of this device's clock (another device's clock running fast) is left out, so the wait can never get stuck.
  const last = items.filter((x) => x.source === 'manual' && x.sentAtMs <= now + 2 * 60_000).reduce((a, x) => Math.max(a, Math.min(x.sentAtMs, now)), 0);
  if (last) {
    const wait = Math.ceil((last + PUSH.limits.manualGapMin * 60_000 - now) / 60_000);
    if (wait > 0) return `আগের নোটিফিকেশনের পর ${toBn(PUSH.limits.manualGapMin)} মিনিট পার হয়নি। আর ${toBn(wait)} মিনিট পর পাঠাতে পারবেন।`;
  }
  return null;
}

async function writeLocal(m: PushMessage, source: PushSource, sentAtMs: number, r: PushResult) {
  const by = fb().auth.currentUser?.email || '';
  const item: PushLogItem = { id: `local-${sentAtMs}`, kind: m.kind, source, title: m.title.trim(), body: m.body.trim(), recipeId: m.recipeId || '', sentAtMs, by, sent: r.sent, failed: r.failed, removed: r.removed };
  try {
    const list = [item, ...(await localLog())].slice(0, 50);
    await AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  } catch {
    /* only the limits on this device need it */
  }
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

/** Can this device send right now (a Windows admin app with the key)? */
export async function canSendNow(): Promise<boolean> {
  return !!(await keyStatus())?.ok;
}

/**
 * Checks the limit, then: on a PC with the key, reads the phones (unless given), sends and logs; anywhere else,
 * leaves a send request for a PC with the key. Throws with plain Bangla when the limit stops it, no phone is
 * there, or the key is missing or refused.
 */
export async function sendPush(m: PushMessage, source: PushSource, opts: { targets?: PushTarget[]; recipeCount?: number } = {}): Promise<PushOutcome> {
  const problems = pushProblems(m);
  if (problems.length) throw new Error(problems.join(' '));
  const { items } = await recentSends();
  const why = limitProblem(items, source);
  if (why) throw new Error(why);
  if (!(await canSendNow())) {
    const id = await queueRequest(m);
    await writeLocal(m, source, Date.now(), { sent: 0, failed: 0, removed: 0, problem: '' });
    return { mode: 'queued', id };
  }
  const targets = opts.targets ?? (await readTargets());
  if (!targets.length) throw new Error('এখনো কোনো ফোন নোটিফিকেশনের জন্য যুক্ত হয়নি, তাই পাঠানোর কেউ নেই।');
  const at = Date.now();
  const r = await sendToTargets(m, targets);
  await writeLog(m, source, at, r, { recipeCount: opts.recipeCount });
  return { mode: 'sent', result: r };
}

export const QUEUED_TEXT = 'পাঠানোর অনুরোধ জমা হয়েছে। পিসির অ্যাডমিন অ্যাপ (যেখানে নোটিফিকেশন কী রাখা) খোলা থাকলে সাথে সাথে চলে যাবে, না হলে পরের বার খুললে।';

export function outcomeText(o: PushOutcome): string {
  return o.mode === 'queued' ? QUEUED_TEXT : resultText(o.result);
}

// ---- send requests (pushQueue) ----

export type RequestStatus = 'pending' | 'sending' | 'sent' | 'failed';

export interface PushRequest {
  id: string;
  kind: PushKind;
  title: string;
  message: string;
  status: RequestStatus;
  createdAtMs: number;
  sentCount: number;
  failCount: number;
  removedCount: number;
  error: string;
}

export const REQUEST_STATUS: Record<RequestStatus, string> = {
  pending: 'পিসির অপেক্ষায়',
  sending: 'পাঠানো হচ্ছে',
  sent: 'পাঠানো হয়েছে',
  failed: 'যায়নি',
};

/** Leaves a request for a PC with the key (the recipe id is stored as the app knows it). */
export async function queueRequest(m: PushMessage): Promise<string> {
  const { db, auth } = fb();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('আগে সাইন ইন করুন।');
  const p = tapPayload(m);
  const ref = await addDoc(collection(db, PUSH.queueCollection), {
    kind: m.kind,
    title: m.title.trim(),
    message: m.body.trim(),
    ...(p.recipeId ? { recipeId: p.recipeId } : {}),
    ...(p.postId ? { postId: p.postId } : {}),
    ...(p.url ? { url: p.url } : {}),
    status: 'pending',
    createdBy: uid,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

function toRequest(id: string, x: Record<string, unknown>): PushRequest {
  const at = x.createdAt as Timestamp | undefined;
  return {
    id,
    kind: (PUSH_KINDS.includes(x.kind as PushKind) ? x.kind : 'notice') as PushKind,
    title: str(x.title, 100),
    message: str(x.message, 400),
    status: (['pending', 'sending', 'sent', 'failed'].includes(x.status as string) ? x.status : 'pending') as RequestStatus,
    createdAtMs: at && typeof at.toMillis === 'function' ? at.toMillis() : 0,
    sentCount: num(x.sentCount),
    failCount: num(x.failCount),
    removedCount: num(x.removedCount),
    error: str(x.error, 500),
  };
}

/** The newest requests, live. Returns the stop function. */
export function watchRequests(n: number, cb: (items: PushRequest[] | null) => void): () => void {
  try {
    return onSnapshot(
      query(collection(fb().db, PUSH.queueCollection), orderBy('createdAt', 'desc'), limit(n)),
      (snap) => cb(snap.docs.map((d) => toRequest(d.id, d.data()))),
      () => cb(null)
    );
  } catch {
    cb(null);
    return () => undefined;
  }
}

/** Takes one pending request for this PC (so two PCs never both send it). false when someone else took it. */
async function claim(id: string): Promise<boolean> {
  const { db, auth } = fb();
  const ref = doc(db, PUSH.queueCollection, id);
  return runTransaction(db, async (tx) => {
    const cur = await tx.get(ref);
    if (!cur.exists() || cur.data().status !== 'pending') return false;
    tx.update(ref, { status: 'sending', claimedBy: auth.currentUser?.uid || '', claimedAt: serverTimestamp() });
    return true;
  });
}

/** Sends one request (already claimed) and writes the result back. */
async function sendRequest(r: PushRequest & { recipeId?: string; postId?: string; url?: string }): Promise<void> {
  const ref = doc(fb().db, PUSH.queueCollection, r.id);
  const m: PushMessage = { kind: r.kind, title: r.title, body: r.message, recipeId: r.recipeId, appId: true, postId: r.postId, url: r.url };
  try {
    const targets = await readTargets();
    const res = targets.length ? await sendToTargets(m, targets) : { sent: 0, failed: 0, removed: 0, problem: 'এখনো কোনো ফোন যুক্ত হয়নি।' };
    await updateDoc(ref, {
      status: res.sent > 0 || (!targets.length && !res.failed) ? 'sent' : 'failed',
      sentAt: serverTimestamp(),
      sentCount: res.sent,
      failCount: res.failed,
      removedCount: res.removed,
      ...(res.problem ? { error: res.problem.slice(0, 500) } : {}),
    });
    await writeLog(m, r.kind === 'recipe' ? 'auto' : 'manual', Date.now(), res);
  } catch (e) {
    await updateDoc(ref, { status: 'failed', sentAt: serverTimestamp(), error: pushErrorText(e).slice(0, 500) }).catch(() => undefined);
  }
}

/**
 * On a Windows admin app with the key: sends pending requests as they come in, one at a time. Returns the stop
 * function (does nothing elsewhere).
 */
export function startQueueWorker(onSent?: (r: PushRequest) => void): () => void {
  let stopped = false;
  let unsub: () => void = () => undefined;
  const busy = new Set<string>();
  let chain: Promise<void> = Promise.resolve();
  let started = false;
  const tryStart = async () => {
    if (started || stopped || !(await canSendNow()) || stopped) return;
    started = true;
    try {
      unsub = onSnapshot(
        query(collection(fb().db, PUSH.queueCollection), where('status', '==', 'pending'), limit(20)),
        (snap) => {
          for (const d of snap.docs) {
            if (busy.has(d.id)) continue;
            busy.add(d.id);
            const x = d.data();
            const r = { ...toRequest(d.id, x), recipeId: str(x.recipeId, 200) || undefined, postId: str(x.postId, 200) || undefined, url: str(x.url, 500) || undefined };
            chain = chain.then(async () => {
              if (stopped || !(await canSendNow())) return;
              if (!(await claim(d.id).catch(() => false))) return;
              await sendRequest(r);
              onSent?.(r);
            });
          }
        },
        () => undefined
      );
    } catch {
      /* rules not published yet */
    }
  };
  // The key may be picked later in this session: look again every minute until it is there.
  void tryStart();
  const timer = setInterval(() => void tryStart(), 60_000);
  return () => {
    stopped = true;
    clearInterval(timer);
    unsub();
  };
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
  try {
    const o = await sendPush(m, 'auto', { recipeCount: recipes.length });
    return { sent: o.mode === 'queued' || o.result.sent > 0, text: `নোটিফিকেশন "${m.title.trim()}": ${outcomeText(o)}` };
  } catch (e) {
    return { sent: false, text: `নোটিফিকেশন যায়নি: ${pushErrorText(e)}` };
  }
}
