/**
 * Push notifications to the phone app's users, sent from the admin apps (the free Spark plan has no server
 * functions to do it).
 *
 * How it is sent, with no secret in the builds:
 *  - Firebase Cloud Messaging HTTP v1 (fcm.googleapis.com/v1/projects/<project>/messages:send), with an access
 *    token of the admin's OWN Google account (the same Google connect used for the blog), plus the scope
 *    firebase.messaging. Google only accepts it when that account is an Owner or Firebase Admin of the project.
 *    No service-account key is stored anywhere: not in the APK, not in the EXE, not in the repo, not on the device.
 *  - One send reaches everyone through FCM topics (no device tokens are read, so no Firestore reads per user).
 *
 * Everything the phone app has to agree on (topic names, Android channel, data keys, the token collection used
 * only for counting) is in PUSH below and in admin-app/handoff/PUSH_ADMIN_PLAN.md. Change it here when the app's
 * mobile/docs/PUSH_SENDING.md says otherwise.
 *
 * Each send is logged in pushLog/{id} (admins only; needs the rules in the plan) and on this device, so the
 * limits below hold even before those rules are published.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addDoc, collection, getCountFromServer, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { Platform } from 'react-native';
import { rsIdFor } from './blogger';
import { desktopBridge } from './desktop';
import { fb } from './firebase';
import { dhakaDayNum, toBn } from './format';
import { googleFetch, GoogleApiError, googleErrorText } from './googleAccess';

export type PushKind = 'recipe' | 'update' | 'notice';
export type PushSource = 'manual' | 'auto';

/** What the phone app and the admin apps agree on. */
export const PUSH = {
  /** Every install subscribes to this one. */
  topicAll: 'all',
  /** One topic per kind, so a user can turn a kind off in the app (if the app offers that). */
  topics: { recipe: 'recipes', update: 'updates', notice: 'notices' } as Record<PushKind, string>,
  /**
   * true: send to "'all' in topics || '<kind>' in topics" (reaches every install whichever way the app subscribes;
   * FCM delivers once per phone). Set false once the app subscribes per kind and lets users switch kinds off.
   */
  alsoAll: true,
  /** The app's Android notification channel. */
  channelId: 'default',
  /** Where the app keeps one document per phone (only counted here, never read one by one). '' = not known. */
  tokenCollection: 'pushTokens',
  logCollection: 'pushLog',
  /** Hours FCM keeps trying a phone that is off. */
  ttlHours: 24,
  limits: {
    /** Minutes between two notices written by hand. */
    manualGapMin: 10,
    /** Notices written by hand per day (Dhaka time). */
    manualPerDay: 5,
    /** New-recipe notices sent by themselves per day; a bulk publish sends one notice. */
    autoPerDay: 4,
  },
  max: { title: 65, body: 240 },
};

export const KIND_LABEL: Record<PushKind, string> = { recipe: 'নতুন রেসিপি', update: 'অ্যাপের নতুন ভার্সন', notice: 'জরুরি বা সাধারণ ঘোষণা' };

export interface PushMessage {
  kind: PushKind;
  title: string;
  body: string;
  /** https picture shown in the notification (optional). */
  imageUrl?: string;
  /** For kind recipe: opens this recipe in the app. */
  recipeId?: string;
  /** Opens this page (e.g. the Play Store for an update). */
  url?: string;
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
  messageId: string;
}

const isHttps = (u: string) => /^https:\/\/[^\s]+$/i.test(u);

/** Problems that stop a send (empty when fine). */
export function pushProblems(m: PushMessage): string[] {
  const out: string[] = [];
  const t = m.title.trim();
  const b = m.body.trim();
  if (!t) out.push('শিরোনাম লিখুন।');
  if (t.length > PUSH.max.title) out.push(`শিরোনাম ${toBn(PUSH.max.title)} অক্ষরের মধ্যে রাখুন (এখন ${toBn(t.length)})।`);
  if (!b) out.push('বার্তা লিখুন।');
  if (b.length > PUSH.max.body) out.push(`বার্তা ${toBn(PUSH.max.body)} অক্ষরের মধ্যে রাখুন (এখন ${toBn(b.length)})।`);
  if (m.imageUrl && !isHttps(m.imageUrl.trim())) out.push('ছবির লিংক https:// দিয়ে শুরু হতে হবে।');
  if (m.url && !isHttps(m.url.trim())) out.push('লিংক https:// দিয়ে শুরু হতে হবে।');
  if (m.kind === 'recipe' && !m.recipeId) out.push('রেসিপি বেছে নিন।');
  return out;
}

/** Who gets it, in FCM's words: a condition (two topics) or one topic. */
export function targetFor(kind: PushKind): { condition: string } | { topic: string } {
  const own = PUSH.topics[kind];
  if (!PUSH.alsoAll || own === PUSH.topicAll) return { topic: own };
  return { condition: `'${PUSH.topicAll}' in topics || '${own}' in topics` };
}

/** The FCM v1 request body. Data values are all strings, as FCM requires. */
export function buildFcmBody(m: PushMessage, opts: { dryRun?: boolean; sentAtMs?: number } = {}) {
  const title = m.title.trim();
  const body = m.body.trim();
  const image = m.imageUrl && isHttps(m.imageUrl.trim()) ? m.imageUrl.trim() : undefined;
  const data: Record<string, string> = { type: m.kind, sentAt: String(opts.sentAtMs ?? Date.now()) };
  if (m.recipeId) {
    // recipeId: the Firestore id; rsId: the id the app knows the recipe by (the blog post's data-rs-id).
    data.recipeId = m.recipeId;
    data.rsId = rsIdFor(m.recipeId);
  }
  if (m.url && isHttps(m.url.trim())) data.url = m.url.trim();
  return {
    ...(opts.dryRun ? { validate_only: true } : {}),
    message: {
      ...targetFor(m.kind),
      notification: { title, body, ...(image ? { image } : {}) },
      data,
      android: {
        priority: 'HIGH',
        ttl: `${PUSH.ttlHours * 3600}s`,
        collapse_key: m.kind === 'recipe' ? 'recipe' : undefined,
        notification: { channel_id: PUSH.channelId, sound: 'default', ...(image ? { image } : {}) },
      },
    },
  };
}

/** Plain Bangla for a failed send. */
export function pushErrorText(e: unknown): string {
  if (e instanceof GoogleApiError) {
    if (e.status === 403 && e.reason !== 'SERVICE_DISABLED' && !/has not been used|is disabled/i.test(e.message)) {
      return (
        'এই Google অ্যাকাউন্ট দিয়ে নোটিফিকেশন পাঠানো যায় না। Firebase প্রজেক্ট ranna-shikhun-app-এর Owner বা Firebase Admin যে Google অ্যাকাউন্ট, ' +
        `সেটা দিয়ে যুক্ত করুন (Firebase কনসোল → Project settings → Users and permissions)। (${e.message})`
      );
    }
    if (e.status === 400) return `Firebase নোটিফিকেশনটি নেয়নি: ${e.message}`;
  }
  const t = googleErrorText(e, 'Firebase Cloud Messaging API');
  return /সব অনুমতি|সব ঘরে/.test(t) ? `${t} (নোটিফিকেশন পাঠানোর ঘরটিও লাগবে।)` : t;
}

/**
 * Sends (or, with dryRun, only checks with Google that it could be sent: nothing reaches any phone).
 * Returns FCM's message name. Throws GoogleApiError and the like; pushErrorText explains them.
 */
export async function sendToFcm(m: PushMessage, opts: { dryRun?: boolean; sentAtMs?: number } = {}): Promise<string> {
  const problems = pushProblems(m);
  if (problems.length) throw new Error(problems.join(' '));
  const projectId = fb().conn.firebase.projectId;
  const res = await googleFetch(
    `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/messages:send`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(buildFcmBody(m, opts)) },
    ['messaging']
  );
  const j = (await res.json().catch(() => ({}))) as { name?: string };
  return j.name || '';
}

// ---- how many phones (for the preview) ----

/**
 * Phones that can get notifications, counted with one cheap count query on the app's token collection.
 * null when the app doesn't keep one (yet) or the rules don't let the admin count it.
 */
export async function countRecipients(): Promise<number | null> {
  if (!PUSH.tokenCollection) return null;
  try {
    const snap = await getCountFromServer(collection(fb().db, PUSH.tokenCollection));
    return snap.data().count;
  } catch {
    return null;
  }
}

export const recipientsText = (n: number | null) =>
  n === null ? 'অ্যাপের সব ইউজার, যারা নোটিফিকেশন চালু রেখেছেন (সংখ্যাটা এখনো জানা যায় না)' : n === 0 ? 'এখনো কোনো ফোন নোটিফিকেশনের জন্য যুক্ত হয়নি' : `প্রায় ${toBn(n)}টি ফোন`;

// ---- log and limits ----

const LOCAL_KEY = 'rs-admin-push-log-v1';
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
        kind: (['recipe', 'update', 'notice'].includes(x.kind) ? x.kind : 'notice') as PushKind,
        source: x.source === 'auto' ? 'auto' : 'manual',
        title: str(x.title, 100),
        body: str(x.body, 300),
        recipeId: str(x.recipeId, 80),
        sentAtMs: typeof x.sentAtMs === 'number' ? x.sentAtMs : 0,
        by: str(x.by, 160),
        messageId: str(x.messageId, 200),
      };
    });
  } catch {
    /* rules not published yet: this device's own log only */
  }
  const seen = new Set(remote.map((r) => r.messageId).filter(Boolean));
  const items = [...remote, ...local.filter((l) => !l.messageId || !seen.has(l.messageId))].sort((a, b) => b.sentAtMs - a.sentAtMs).slice(0, n);
  return { items, shared };
}

/** Why a send must wait (null = it may go now). */
export function limitProblem(items: PushLogItem[], source: PushSource, now = Date.now()): string | null {
  const today = items.filter((x) => x.source === source && dhakaDayNum(x.sentAtMs) === dhakaDayNum(now));
  if (source === 'auto') {
    return today.length >= PUSH.limits.autoPerDay
      ? `আজ নতুন রেসিপির ${toBn(PUSH.limits.autoPerDay)}টি নোটিফিকেশন চলে গেছে, তাই এটা আর নিজে থেকে যাবে না (ইউজার বিরক্ত হয়ে নোটিফিকেশন বন্ধ করে দিতে পারেন)। দরকার হলে "নোটিফিকেশন" পাতা থেকে হাতে পাঠান।`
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

async function writeLog(m: PushMessage, source: PushSource, sentAtMs: number, messageId: string, extra: { recipeCount?: number } = {}) {
  const { db, auth } = fb();
  const by = auth.currentUser?.email || '';
  const item: PushLogItem = { id: `local-${sentAtMs}`, kind: m.kind, source, title: m.title.trim(), body: m.body.trim(), recipeId: m.recipeId || '', sentAtMs, by, messageId };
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
      messageId,
    });
  } catch {
    /* rules not published yet: kept on this device only */
  }
}

/** Checks the limit, sends and logs. Throws with plain Bangla when the limit stops it. */
export async function sendPush(m: PushMessage, source: PushSource, extra: { recipeCount?: number } = {}): Promise<string> {
  const { items } = await recentSends();
  const why = limitProblem(items, source);
  if (why) throw new Error(why);
  const at = Date.now();
  const id = await sendToFcm(m, { sentAtMs: at });
  await writeLog(m, source, at, id, extra);
  return id;
}

// ---- new recipes ----

/** The automatic notice for recipes that just went live (one notice for a whole bulk publish). */
export function newRecipeMessage(recipes: { id: string; title: string; imageUrl?: string; isPremium?: boolean }[]): PushMessage | null {
  const list = recipes.filter((r) => r.id && r.title.trim());
  if (!list.length) return null;
  const first = list[0];
  const pic = first.imageUrl && isHttps(first.imageUrl) ? first.imageUrl : undefined;
  if (list.length === 1) {
    return {
      kind: 'recipe',
      title: `নতুন রেসিপি: ${first.title.trim()}`.slice(0, PUSH.max.title),
      body: first.isPremium ? 'প্রিমিয়াম রেসিপিটি এখন অ্যাপে। দেখে নিন কীভাবে বানাবেন।' : 'রেসিপিটি এখন অ্যাপে। উপকরণ আর ধাপগুলো দেখে আজই বানিয়ে ফেলুন।',
      imageUrl: pic,
      recipeId: first.id,
    };
  }
  const names = list.slice(0, 3).map((r) => r.title.trim()).join(', ');
  return {
    kind: 'recipe',
    title: `${toBn(list.length)}টি নতুন রেসিপি এসেছে`,
    body: `${names}${list.length > 3 ? ' এবং আরও' : ''}। অ্যাপে দেখে নিন।`.slice(0, PUSH.max.body),
    imageUrl: pic,
    recipeId: first.id,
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
 * plain Bangla (or null when it is turned off).
 */
export async function notifyNewRecipes(
  recipes: { id: string; title: string; imageUrl?: string; isPremium?: boolean }[],
  /** chosen: the person already chose on screen for this publish, so this device's switch isn't looked at. */
  opts: { chosen?: boolean } = {}
): Promise<{ sent: boolean; text: string } | null> {
  if (!opts.chosen && !(await autoRecipePushOn())) return null;
  const m = newRecipeMessage(recipes);
  if (!m) return null;
  try {
    await sendPush(m, 'auto', { recipeCount: recipes.length });
    return { sent: true, text: `অ্যাপ ইউজারদের নোটিফিকেশন গেছে: "${m.title}"।` };
  } catch (e) {
    return { sent: false, text: `নোটিফিকেশন যায়নি: ${pushErrorText(e)}` };
  }
}
