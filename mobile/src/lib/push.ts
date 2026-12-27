import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Platform } from 'react-native';
import { db } from './firebase';
import { localStore } from './localStore';

/**
 * Push notifications on the phone (new recipes, notices, app updates).
 *
 * The app only receives. The Windows admin app sends straight to Firebase Cloud
 * Messaging (FCM HTTP v1, free) with the owner's service account key, which stays
 * on that PC only (docs/PUSH_SENDING.md), so no server or Cloud Function is needed
 * on the free Firebase plan. Each phone saves one document in
 * pushTokens/{installId} with its FCM token; only admins can read that collection.
 * Pushes arrive as FCM data messages (title, message, body = JSON of PushData,
 * channelId), which expo-notifications shows and passes back on a tap.
 */

export const PUSH_COLLECTION = 'pushTokens';
/** Android channels. The admin apps send each kind on its own channel so a person can mute one kind in Android settings. */
export const PUSH_CHANNELS = {
  recipes: { id: 'recipes', name: 'নতুন রেসিপি', description: 'নতুন রেসিপি এলে জানাবে' },
  notices: { id: 'notices', name: 'গুরুত্বপূর্ণ নোটিস', description: 'রান্না শিখুনের জরুরি খবর ও নোটিস' },
  updates: { id: 'updates', name: 'অ্যাপ আপডেট', description: 'অ্যাপের নতুন সংস্করণ এলে জানাবে' },
} as const;

export type PushKind = 'recipe' | 'notice' | 'update' | 'tip' | 'blog';

/** What a push carries in its data field (see docs/PUSH_SENDING.md). */
export interface PushData {
  type?: PushKind;
  recipeId?: string;
  postId?: string;
  url?: string;
  title?: string;
  body?: string;
}

const KEY_INSTALL = 'push_install_id';
const KEY_ENABLED = 'push_enabled';
const KEY_SAVED = 'push_saved';
const KEY_ASKED = 'push_asked';
const KEY_OPENS = 'push_opens';
const SAVE_EVERY_MS = 3 * 24 * 60 * 60 * 1000;

export const pushSupported = Platform.OS === 'android' || Platform.OS === 'ios';

export function getInstallId(): string {
  let id = localStore.getItem(KEY_INSTALL);
  if (!id || !/^[a-zA-Z0-9_-]{16,64}$/.test(id)) {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    id = 'i';
    for (let i = 0; i < 27; i += 1) id += chars[Math.floor(Math.random() * chars.length)];
    localStore.setItem(KEY_INSTALL, id);
  }
  return id;
}

/** The person's own on/off switch inside the app (default on). */
export function isPushEnabled(): boolean {
  return localStore.getItem(KEY_ENABLED) !== '0';
}

let configured = false;
/** Shows pushes while the app is open too, and makes the Android channels. Safe to call more than once. */
export async function configurePush(): Promise<void> {
  if (!pushSupported || configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    const list = Object.values(PUSH_CHANNELS);
    for (const c of list) {
      await Notifications.setNotificationChannelAsync(c.id, {
        name: c.name,
        description: c.description,
        importance: c.id === 'updates' ? Notifications.AndroidImportance.DEFAULT : Notifications.AndroidImportance.HIGH,
        lightColor: '#1B4D24',
        vibrationPattern: [0, 200, 120, 200],
      }).catch(() => {});
    }
  }
}

export type PushPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export async function getPushPermission(): Promise<PushPermission> {
  if (!pushSupported || !Device.isDevice) return 'unsupported';
  try {
    const p = await Notifications.getPermissionsAsync();
    if (p.status === 'granted') return 'granted';
    // Allowed once but switched off in Android settings: only settings can turn it back on.
    if (p.granted) return 'denied';
    // Android 13+ reports "denied" before it has ever asked (notifications are off
    // until allowed), so whether Android may still ask is what counts here.
    return p.canAskAgain === false ? 'denied' : 'undetermined';
  } catch {
    return 'unsupported';
  }
}

/** Asks Android (13+) for permission. Returns true when pushes may be shown. */
export async function requestPushPermission(): Promise<boolean> {
  if (!pushSupported || !Device.isDevice) return false;
  await configurePush();
  try {
    const p = await Notifications.requestPermissionsAsync();
    return !!p.granted;
  } catch {
    return false;
  }
}

/**
 * Gets this phone's push address and saves it in Firestore. It writes only when
 * something changed or every few days (lastSeen), to stay well inside the free
 * plan's daily write limit.
 */
export async function savePushToken(userId: string | null, opts: { force?: boolean } = {}): Promise<boolean> {
  if (!pushSupported || !Device.isDevice) return false;
  const perm = await getPushPermission();
  if (perm !== 'granted') return false;
  await configurePush();
  // Sending goes straight through FCM, so only the device (FCM) token is needed.
  const expoToken = '';
  let fcmToken = '';
  try {
    const d = await Notifications.getDevicePushTokenAsync();
    fcmToken = typeof d.data === 'string' ? d.data : '';
  } catch {
    // no device token
  }
  if (!fcmToken) return false;

  const enabled = isPushEnabled();
  const versionCode = Number(Constants.expoConfig?.android?.versionCode || 0);
  const appVersion = String(Constants.expoConfig?.version || '');
  const sig = [expoToken, fcmToken, userId || '', enabled ? 1 : 0, versionCode].join('|');
  let prev: { sig?: string; at?: number } = {};
  try {
    prev = JSON.parse(localStore.getItem(KEY_SAVED) || '{}');
  } catch {
    prev = {};
  }
  if (!opts.force && prev.sig === sig && prev.at && Date.now() - prev.at < SAVE_EVERY_MS) return true;

  const installId = getInstallId();
  const data: Record<string, unknown> = {
    installId,
    expoToken,
    fcmToken,
    platform: Platform.OS,
    enabled,
    topics: { recipes: enabled, notices: enabled, updates: enabled },
    userId: userId || null,
    appVersion,
    versionCode,
    lastSeen: serverTimestamp(),
  };
  if (!prev.sig) data.createdAt = serverTimestamp();
  const ref = doc(db, PUSH_COLLECTION, installId);
  try {
    await setDoc(ref, data, { merge: true });
  } catch {
    // The rules want createdAt only on the first save; try once the other way round.
    try {
      if (data.createdAt) delete data.createdAt;
      else data.createdAt = serverTimestamp();
      await setDoc(ref, data, { merge: true });
    } catch {
      return false;
    }
  }
  localStore.setItem(KEY_SAVED, JSON.stringify({ sig, at: Date.now() }));
  return true;
}

/** The in-app switch: off keeps the token but tells the admin apps to skip this phone. */
export async function setPushEnabled(on: boolean, userId: string | null): Promise<boolean> {
  localStore.setItem(KEY_ENABLED, on ? '1' : '0');
  if (on && (await getPushPermission()) !== 'granted') {
    const ok = await requestPushPermission();
    if (!ok) return false;
  }
  await savePushToken(userId, { force: true });
  return true;
}

/** Counts app opens, for when to show the friendly "turn on notifications?" card. */
export function countAppOpen(): number {
  const n = Number(localStore.getItem(KEY_OPENS) || '0') + 1;
  localStore.setItem(KEY_OPENS, String(n));
  return n;
}

/** The friendly card shows from the 2nd open, at most 3 times, at least 3 days apart. */
export function shouldShowPushAsk(opens: number): boolean {
  if (opens < 2 || !isPushEnabled()) return false;
  let asked: { n?: number; at?: number } = {};
  try {
    asked = JSON.parse(localStore.getItem(KEY_ASKED) || '{}');
  } catch {
    asked = {};
  }
  if ((asked.n || 0) >= 3) return false;
  if (asked.at && Date.now() - asked.at < 3 * 24 * 60 * 60 * 1000) return false;
  return true;
}

export function markPushAsked(final = false): void {
  let asked: { n?: number; at?: number } = {};
  try {
    asked = JSON.parse(localStore.getItem(KEY_ASKED) || '{}');
  } catch {
    asked = {};
  }
  localStore.setItem(KEY_ASKED, JSON.stringify({ n: final ? 3 : (asked.n || 0) + 1, at: Date.now() }));
}

export function readPushData(n: Notifications.Notification | null | undefined): PushData {
  const raw = (n?.request?.content?.data || {}) as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    type: s(raw.type) as PushKind,
    recipeId: s(raw.recipeId),
    postId: s(raw.postId),
    url: s(raw.url),
    title: n?.request?.content?.title || s(raw.title),
    body: n?.request?.content?.body || s(raw.body),
  };
}

/** Calls cb when the person taps a push (app open or in the background). */
export function onPushOpened(cb: (d: PushData) => void): () => void {
  if (!pushSupported) return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener((r) => cb(readPushData(r.notification)));
  return () => sub.remove();
}

/** The push that started the app from closed, if any (read once). */
export async function getStartingPush(): Promise<PushData | null> {
  if (!pushSupported) return null;
  try {
    const r = Notifications.getLastNotificationResponse();
    if (!r) return null;
    Notifications.clearLastNotificationResponse();
    return readPushData(r.notification);
  } catch {
    return null;
  }
}
