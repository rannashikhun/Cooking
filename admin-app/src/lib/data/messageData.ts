/**
 * Two-way messages between the admin and a user ("মেসেজ"), in the place the phone app reads them:
 *   directThreads/{uid}            one per user: name, last message, unread counts for each side
 *   directThreads/{uid}/messages   the messages, oldest first in the app's "এডমিনের সাথে কথা" screen
 * The app shows an unread badge from unreadByUser and hides users/{uid}/notifications of type admin_message, so an
 * admin message has to go here to reach the person.
 */
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { fb } from '../firebase';

export const THREADS = 'directThreads';
export const ADMIN_NAME = 'রান্না শিখুন';
export const MESSAGE_MAX = 1000;

export interface ThreadRow {
  uid: string;
  name: string;
  contact: string;
  photo: string;
  lastMessage: string;
  lastFromAdmin: boolean;
  unreadByAdmin: number;
  unreadByUser: number;
  updatedAt: Timestamp | null;
}

export interface DirectMessage {
  id: string;
  fromAdmin: boolean;
  senderName: string;
  text: string;
  createdAt: Timestamp | null;
}

const s = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);

/** The latest conversations, newest first. */
export async function listThreads(max = 40): Promise<ThreadRow[]> {
  const { db } = fb();
  const snap = await getDocs(query(collection(db, THREADS), orderBy('updatedAt', 'desc'), limit(max)));
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      uid: d.id,
      name: s(x.userName, 100) || 'সদস্য',
      contact: s(x.userContact, 160),
      photo: s(x.userPhotoURL, 160000),
      lastMessage: s(x.lastMessage, 1000),
      lastFromAdmin: x.lastSenderRole === 'admin',
      unreadByAdmin: n(x.unreadByAdmin),
      unreadByUser: n(x.unreadByUser),
      updatedAt: (x.updatedAt as Timestamp) || null,
    };
  });
}

/** One person's messages, oldest first (the latest 60). */
export async function listMessages(uid: string): Promise<DirectMessage[]> {
  const { db } = fb();
  const snap = await getDocs(query(collection(db, THREADS, uid, 'messages'), orderBy('createdAt', 'desc'), limit(60)));
  return snap.docs
    .map((d) => {
      const x = d.data();
      return {
        id: d.id,
        fromAdmin: x.senderRole === 'admin',
        senderName: s(x.senderName, 100),
        text: s(x.text, 1000),
        createdAt: (x.createdAt as Timestamp) || null,
      };
    })
    .reverse();
}

/** Conversations with a message the admin hasn't opened yet (for the menu's number). */
export async function countUnreadThreads(): Promise<number> {
  const { db } = fb();
  return (await getCountFromServer(query(collection(db, THREADS), where('unreadByAdmin', '>', 0)))).data().count;
}

/** The admin opened the conversation. */
export async function markThreadRead(uid: string): Promise<void> {
  const { db } = fb();
  const ref = doc(db, THREADS, uid);
  const snap = await getDoc(ref);
  if (snap.exists() && n(snap.get('unreadByAdmin')) > 0) await updateDoc(ref, { unreadByAdmin: 0 });
}

/**
 * Sends a message to the person. It shows in the app's "এডমিনের সাথে কথা" screen with an unread badge, and the
 * person can answer there. who: the person's name and email/phone, used only when this is the first message.
 */
export async function sendAdminMessage(uid: string, text: string, who: { name?: string; contact?: string } = {}): Promise<void> {
  const clean = text.trim().slice(0, MESSAGE_MAX);
  if (!clean) throw new Error('বার্তা লিখুন।');
  const { db, auth } = fb();
  const me = auth.currentUser;
  if (!me) throw new Error('আবার লগইন করুন।');
  const threadRef = doc(db, THREADS, uid);
  const msgId = `dm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const existing = await getDoc(threadRef);
  const batch = writeBatch(db);
  batch.set(doc(db, THREADS, uid, 'messages', msgId), {
    senderUid: me.uid,
    senderName: ADMIN_NAME,
    senderRole: 'admin',
    text: clean,
    createdAt: serverTimestamp(),
  });
  if (existing.exists()) {
    batch.update(threadRef, {
      lastMessage: clean,
      lastSenderRole: 'admin',
      unreadByUser: n(existing.get('unreadByUser')) >= 10000 ? 10000 : increment(1),
      unreadByAdmin: 0,
      updatedAt: serverTimestamp(),
    });
  } else {
    const thread: Record<string, unknown> = {
      userId: uid,
      userName: (who.name || '').trim().slice(0, 100) || 'সদস্য',
      lastMessage: clean,
      lastSenderRole: 'admin',
      unreadByAdmin: 0,
      unreadByUser: 1,
      updatedAt: serverTimestamp(),
    };
    const contact = (who.contact || '').trim().slice(0, 160);
    if (contact) thread.userContact = contact;
    batch.set(threadRef, thread);
  }
  await batch.commit();
}
