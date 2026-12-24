/**
 * "যোগাযোগ বার্তা": messages people send from the site's contact form.
 *
 * They are kept in contactMessages/{id} with name, email, subject, message, status ('unread' | 'read')
 * and createdAt. The database rules let an admin list, read, change only status, and delete them.
 */
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { fb } from '../firebase';

export const CONTACT_COLLECTION = 'contactMessages';

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'unread' | 'read';
  createdAt: unknown;
}

const s = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Newest first. One read per message, so at most 200 are read at a time. */
export async function listContactMessages(n = 200): Promise<ContactMessage[]> {
  const { db } = fb();
  const snap = await getDocs(query(collection(db, CONTACT_COLLECTION), orderBy('createdAt', 'desc'), limit(n)));
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      name: s(x.name, 100) || '—',
      email: s(x.email, 160),
      subject: s(x.subject, 160),
      message: s(x.message, 2000),
      status: x.status === 'read' ? 'read' : 'unread',
      createdAt: x.createdAt,
    };
  });
}

/** How many are still unread (one read, whatever the number). */
export async function countUnreadContactMessages(): Promise<number> {
  const { db } = fb();
  const snap = await getCountFromServer(query(collection(db, CONTACT_COLLECTION), where('status', '==', 'unread')));
  return snap.data().count;
}

export async function setContactMessageStatus(id: string, status: 'unread' | 'read'): Promise<void> {
  await updateDoc(doc(fb().db, CONTACT_COLLECTION, id), { status });
}

export async function deleteContactMessage(id: string): Promise<void> {
  await deleteDoc(doc(fb().db, CONTACT_COLLECTION, id));
}

/** A mailto: link that opens the admin's mail app with the reply already addressed. */
export function replyMailto(m: ContactMessage): string {
  const subj = m.subject ? `Re: ${m.subject}` : 'রান্না শিখুন';
  const body = `\n\n---\n${m.name} লিখেছেন:\n${m.message.slice(0, 600)}`;
  const to = m.email.trim().replace(/[?&#%,\s]/g, (c) => encodeURIComponent(c));
  return `mailto:${to}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
}

export const looksLikeEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
