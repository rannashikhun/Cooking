/**
 * "ইউজারের বার্তা": the app's "এডমিনের সাথে কথা" chat (mobile/src/app/messages.tsx on branch mobile-app).
 * Each person has directThreads/{uid} (last message, unread counts) and directThreads/{uid}/messages/{id}.
 * The admin's reply is written exactly the way the app expects one: senderRole 'admin', the thread's
 * lastSenderRole 'admin' and unreadByUser + 1, so the person sees it in the chat with an unread badge.
 * Today's database rules already allow this for admins (not for moderators).
 */
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { fb } from '../firebase';
import { toMillis } from '../format';
import { loadAdminProfile } from './adminProfile';

export const THREADS = 'directThreads';
export const THREAD_PAGE = 15;

export interface ChatThread {
  uid: string;
  name: string;
  contact: string;
  photo: string;
  lastMessage: string;
  lastFromAdmin: boolean;
  unreadByAdmin: number;
  unreadByUser: number;
  updatedAt: number | null;
}

export interface ChatMessage {
  id: string;
  fromAdmin: boolean;
  senderName: string;
  text: string;
  createdAt: number | null;
}

const str = (v: unknown, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);

function toThread(id: string, d: Record<string, unknown>): ChatThread {
  return {
    uid: id,
    name: str(d.userName, 100) || 'সদস্য',
    contact: str(d.userContact, 160),
    photo: str(d.userPhotoURL, 160000),
    lastMessage: str(d.lastMessage, 1000),
    lastFromAdmin: d.lastSenderRole === 'admin',
    unreadByAdmin: int(d.unreadByAdmin),
    unreadByUser: int(d.unreadByUser),
    updatedAt: toMillis(d.updatedAt),
  };
}

/** Conversations, newest first, a page at a time. 'unread' = only those waiting for the admin. */
export async function listThreads(opts: { unread?: boolean; after?: QueryDocumentSnapshot | null }): Promise<{ items: ChatThread[]; cursor: QueryDocumentSnapshot | null }> {
  const { db } = fb();
  const col = collection(db, THREADS);
  const c = opts.unread ? [where('unreadByAdmin', '>', 0), orderBy('unreadByAdmin', 'desc'), orderBy('updatedAt', 'desc')] : [orderBy('updatedAt', 'desc')];
  let snap;
  try {
    snap = await getDocs(query(col, ...c, ...(opts.after ? [startAfter(opts.after)] : []), limit(THREAD_PAGE)));
  } catch (e) {
    // The two-field sort needs an index; without it read the unread ones in one go and sort here.
    if (!opts.unread || !String((e as { code?: string })?.code || '').includes('failed-precondition')) throw e;
    const all = await getDocs(query(col, where('unreadByAdmin', '>', 0), limit(100)));
    const items = all.docs.map((d) => toThread(d.id, d.data())).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return { items, cursor: null };
  }
  return { items: snap.docs.map((d) => toThread(d.id, d.data())), cursor: snap.docs.length === THREAD_PAGE ? snap.docs[snap.docs.length - 1] : null };
}

/** How many people are waiting for an answer (one small count read). */
export async function countUnreadThreads(): Promise<number> {
  const { db } = fb();
  const r = await getCountFromServer(query(collection(db, THREADS), where('unreadByAdmin', '>', 0)));
  return r.data().count;
}

export async function getThread(uid: string): Promise<ChatThread | null> {
  const { db } = fb();
  const s = await getDoc(doc(db, THREADS, uid));
  return s.exists() ? toThread(s.id, s.data()) : null;
}

/**
 * The newest `n` messages of one conversation, oldest first, kept up to date while the chat is open
 * (one read per message, then one per new message).
 */
export function watchMessages(uid: string, n: number, cb: (m: ChatMessage[]) => void, onError: (e: unknown) => void): () => void {
  const { db } = fb();
  const q = query(collection(db, THREADS, uid, 'messages'), orderBy('createdAt', 'asc'), limitToLast(n));
  return onSnapshot(
    q,
    (snap) =>
      cb(
        snap.docs.map((d) => {
          const x = d.data();
          return { id: d.id, fromAdmin: x.senderRole === 'admin', senderName: str(x.senderName, 100), text: str(x.text, 1000), createdAt: toMillis(x.createdAt) ?? Date.now() };
        })
      ),
    onError
  );
}

/** Marks the conversation read by the admin (the person's "unread" count stays as it is). */
export async function markThreadRead(uid: string): Promise<void> {
  const { db } = fb();
  await updateDoc(doc(db, THREADS, uid), { unreadByAdmin: 0 });
}

/** Sends the admin's answer. It shows in the person's chat with the admin profile's name. */
export async function sendAdminMessage(uid: string, text: string): Promise<void> {
  const { db, auth } = fb();
  const me = auth.currentUser;
  if (!me) throw new Error('আবার লগইন করুন।');
  const clean = text.trim().slice(0, 1000);
  if (!clean) throw new Error('কিছু লিখুন।');
  const profile = await loadAdminProfile();
  const ref = doc(db, THREADS, uid);
  const t = await getDoc(ref);
  if (!t.exists()) throw new Error('এই কথোপকথনটা আর নেই।');
  const prev = Math.min(9999, int(t.get('unreadByUser')));
  const msgId = `dm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const batch = writeBatch(db);
  batch.set(doc(db, THREADS, uid, 'messages', msgId), {
    senderUid: me.uid,
    senderName: profile.name.slice(0, 100),
    senderRole: 'admin',
    text: clean,
    createdAt: serverTimestamp(),
  });
  batch.update(ref, {
    lastMessage: clean,
    lastSenderRole: 'admin',
    unreadByAdmin: 0,
    unreadByUser: prev + 1,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}
