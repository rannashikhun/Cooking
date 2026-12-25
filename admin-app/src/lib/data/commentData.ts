/**
 * Recipe comments and reports about them ("মন্তব্য" and "রিপোর্ট ইনবক্স").
 *
 * Comments live where the phone app writes them: recipes/{appRecipeId}/comments/{commentId}. The app's
 * recipe id is the blog post's data-rs-id for free recipes, and the Firestore recipe id for premium ones
 * (matched by id, or else by name, the way the app merges them).
 *
 * Reports come from two places:
 *  1. The app as it is now sends a report as a message to the admin: directThreads/{reporterUid}/messages,
 *     text "[মন্তব্য রিপোর্ট] রেসিপি: … (id) · মন্তব্য: … · লিখেছেন: … (uid) · লেখা: "…"". No reason is given.
 *     These can't be changed, so "done" is kept as a small recycleBin entry (rptdone-<messageId>).
 *  2. After the app update in admin-app/handoff/ (and its database rules), a report is its own document in
 *     commentReports/{id} with a reason. Until those rules are published that collection just reads as empty.
 *
 * Hiding a comment sets hidden: true on it. The current database rules don't let anyone change a comment,
 * so hiding works only after the rules line in admin-app/handoff/ is published.
 */
import {
  Timestamp,
  collection,
  deleteDoc,
  deleteField,
  doc,
  documentId,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Platform } from 'react-native';
import { fb } from '../firebase';
import { readAppConfig } from './appConfigData';
import { errText } from '../format';

export const REPORT_PREFIX = '[মন্তব্য রিপোর্ট]';
/** The app started sending reports on 23 Dec 2026, so older message threads are never read. */
const REPORTS_SINCE = Timestamp.fromDate(new Date('2026-12-23T00:00:00Z'));
const DONE = 'rptdone-';
const FOREVER = () => Timestamp.fromDate(new Date('2100-01-01T00:00:00Z'));
export const REPORTS_COLLECTION = 'commentReports';

/** Reasons the updated app offers. Kept in step with the patch in admin-app/handoff/. */
export const REASON_LABEL: Record<string, string> = {
  rude: 'অশালীন বা গালিগালাজ',
  hate: 'ঘৃণা ছড়ানো বা কাউকে আঘাত',
  spam: 'স্প্যাম বা বিজ্ঞাপন',
  wrong: 'ভুল বা বিভ্রান্তিকর তথ্য',
  other: 'অন্য কারণ',
};

// ---------- Comments ----------

export interface AdminComment {
  /** The app's recipe id the comment sits under. */
  recipeId: string;
  id: string;
  authorUid: string;
  authorName: string;
  authorPhotoUrl: string;
  text: string;
  imageUrl: string;
  parentCommentId: string;
  replyToName: string;
  createdAt: unknown;
  hidden: boolean;
  /** Written from the admin app (see replyAsAdmin). */
  byAdmin: boolean;
}

const s = (v: unknown, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');

function toComment(recipeId: string, id: string, d: Record<string, unknown>): AdminComment {
  return {
    recipeId,
    id,
    authorUid: s(d.authorUid, 128),
    authorName: s(d.authorName, 100) || 'সদস্য',
    authorPhotoUrl: s(d.authorPhotoUrl, 200000),
    text: s(d.text, 1000),
    imageUrl: s(d.imageUrl, 400000),
    parentCommentId: s(d.parentCommentId, 128),
    replyToName: s(d.replyToName, 100),
    createdAt: d.createdAt,
    hidden: d.hidden === true,
    byAdmin: d.byAdmin === true,
  };
}

const commentsOf = (recipeId: string) => collection(fb().db, fb().paths.recipes, recipeId, 'comments');

/** All comments on one recipe, newest first (one read per comment). */
export async function listComments(recipeId: string): Promise<AdminComment[]> {
  const snap = await getDocs(query(commentsOf(recipeId), orderBy('createdAt', 'desc'), limit(300)));
  return snap.docs.map((d) => toComment(recipeId, d.id, d.data()));
}

export async function getComment(recipeId: string, id: string): Promise<AdminComment | null> {
  const snap = await getDoc(doc(commentsOf(recipeId), id));
  return snap.exists() ? toComment(recipeId, id, snap.data()) : null;
}

export async function countComments(recipeId: string): Promise<number> {
  const snap = await getCountFromServer(commentsOf(recipeId));
  return snap.data().count;
}

export class RulesNotReady extends Error {}

/** Hide or show again. Needs the rules line from admin-app/handoff/ (comments can't be changed otherwise). */
export async function setCommentHidden(c: { recipeId: string; id: string }, hidden: boolean): Promise<void> {
  const { auth } = fb();
  try {
    await updateDoc(
      doc(commentsOf(c.recipeId), c.id),
      hidden
        ? { hidden: true, hiddenAt: serverTimestamp(), hiddenBy: auth.currentUser?.uid || '' }
        : { hidden: deleteField(), hiddenAt: deleteField(), hiddenBy: deleteField() }
    );
  } catch (e) {
    if (String((e as { code?: string })?.code || '').includes('permission-denied')) {
      throw new RulesNotReady(
        'লুকানো এখনও চালু হয়নি: ডাটাবেসের নিয়মে মন্তব্য লুকানোর লাইনটা যোগ হওয়া বাকি। ততক্ষণ মুছে ফেলতে পারেন।'
      );
    }
    throw e;
  }
}

/** Deletes a comment and, for a top comment, its replies too (the app shows replies only under their comment). */
export async function deleteComment(c: AdminComment, replies: AdminComment[]): Promise<void> {
  const { db } = fb();
  const b = writeBatch(db);
  b.delete(doc(commentsOf(c.recipeId), c.id));
  for (const r of replies) b.delete(doc(commentsOf(r.recipeId), r.id));
  await b.commit();
}

/** Delete by id only (from the inbox), with the replies found under it. */
export async function deleteCommentById(recipeId: string, id: string): Promise<number> {
  const { db } = fb();
  const replies = await getDocs(query(commentsOf(recipeId), where('parentCommentId', '==', id)));
  const b = writeBatch(db);
  b.delete(doc(commentsOf(recipeId), id));
  replies.docs.forEach((d) => b.delete(d.ref));
  await b.commit();
  return replies.size;
}

// ---------- Replies from the admin ----------

/** The name an admin reply shows in the app. */
export const ADMIN_REPLY_NAME = 'রান্না শিখুন (অ্যাডমিন)';
const ID_OK = /^[A-Za-z0-9_-]{1,128}$/;

const PHOTO_MAX = 160_000;
const photoOk = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= PHOTO_MAX && /^(https:\/\/|data:image\/(jpeg|png|webp);base64,)/i.test(v);

/**
 * The picture shown beside an admin reply in the app: the signed-in admin's own profile picture (Google account,
 * or the photo on their user profile), else the app's logo from অ্যাপ কাস্টমাইজ. Empty if there is none.
 */
export async function adminReplyPhoto(): Promise<{ url: string; from: 'profile' | 'logo' | 'none' }> {
  const { db, auth, paths } = fb();
  const u = auth.currentUser;
  if (!u) return { url: '', from: 'none' };
  if (photoOk(u.photoURL)) return { url: u.photoURL, from: 'profile' };
  try {
    const snap = await getDoc(doc(db, paths.users, u.uid));
    const p = snap.exists() ? snap.get('photoURL') : '';
    if (photoOk(p)) return { url: p, from: 'profile' };
  } catch {
    // No profile to read: try the logo.
  }
  try {
    const cfg = await readAppConfig();
    if (photoOk(cfg?.logoUrl)) return { url: cfg.logoUrl, from: 'logo' };
  } catch {
    // No picture then; the app shows the first letter.
  }
  return { url: '', from: 'none' };
}

/**
 * Replies to a comment as the admin. It is saved like a reply written in the app (same fields, under the same top
 * comment, with the admin's picture from adminReplyPhoto as authorPhotoUrl), so the app shows it under that comment straight away, and the person gets the app's usual
 * "new reply" notification.
 *
 * It also asks to mark the reply byAdmin: true, so an updated app can show an "অ্যাডমিন" badge. Until the
 * database rules allow that field (admin-app/handoff/README-admin-comment-reply.md) the reply is saved without it.
 */
export async function replyAsAdmin(
  to: AdminComment,
  text: string,
  recipeTitle: string,
  photoUrl = ''
): Promise<{ reply: AdminComment; badge: boolean; notified: boolean }> {
  const { db, auth, paths } = fb();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('আবার লগইন করুন।');
  const clean = text.trim().slice(0, 1000);
  if (clean.length < 2) throw new Error('কমপক্ষে ২ অক্ষরের উত্তর লিখুন।');
  const rootId = to.parentCommentId || to.id;
  const id = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const base: Record<string, unknown> = {
    authorUid: uid,
    authorName: ADMIN_REPLY_NAME,
    text: clean,
    parentCommentId: rootId,
    replyToName: (to.authorName || 'সদস্য').slice(0, 100),
    createdAt: serverTimestamp(),
  };
  if (ID_OK.test(to.authorUid)) base.replyToUid = to.authorUid;
  // The app shows this picture beside the reply (its Avatar takes an https address or a small data URL).
  if (photoOk(photoUrl)) base.authorPhotoUrl = photoUrl;
  const ref = doc(commentsOf(to.recipeId), id);
  let badge = true;
  try {
    await setDoc(ref, { ...base, byAdmin: true });
  } catch (e) {
    if (!String((e as { code?: string })?.code || '').includes('permission-denied')) throw e;
    badge = false;
    await setDoc(ref, base);
  }

  // The same notice the app sends when someone replies (not to yourself).
  let notified = false;
  if (ID_OK.test(to.authorUid) && to.authorUid !== uid) {
    const dish = (recipeTitle || 'একটি রেসিপি').slice(0, 70);
    try {
      await setDoc(doc(db, paths.users, to.authorUid, 'notifications', `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`), {
        type: 'comment_reply',
        title: 'আপনার মন্তব্যে নতুন রিপ্লাই এসেছে',
        message: `রান্না শিখুন "${dish}"-এ আপনার মন্তব্যের উত্তর দিয়েছে: "${clean.slice(0, 120)}"`.slice(0, 400),
        recipeId: to.recipeId.slice(0, 128),
        senderUid: uid,
        senderName: ADMIN_REPLY_NAME,
        isRead: false,
        createdAt: serverTimestamp(),
      });
      notified = true;
    } catch {
      // The reply is there; only the notice didn't go.
    }
  }

  return {
    reply: {
      ...toComment(to.recipeId, id, { ...base, byAdmin: badge, createdAt: Timestamp.now() }),
    },
    badge,
    notified,
  };
}

// ---------- Recipes, as the app sees them ----------

export interface CommentRecipe {
  /** The id the app keeps comments under. */
  id: string;
  title: string;
  coverUrl: string;
  isPremium: boolean;
  from: 'blog' | 'db';
}

export function titleKey(t: string): string {
  return (t || '').replace(/[\s()।,.!?:;'"“”‘’\-–—]+/g, '').toLowerCase();
}

const ID_RE = /^[a-z][a-z0-9-]{2,59}$/;

interface FeedEntry {
  title?: { $t?: string };
  content?: { $t?: string };
  category?: { term?: string }[];
  media$thumbnail?: { url?: string };
}

let jsonpSeq = 0;
function jsonp(url: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const name = `__rsAdminFeed${Date.now()}_${jsonpSeq++}`;
    const w = globalThis as unknown as Record<string, unknown>;
    const d = (globalThis as unknown as { document: Document }).document;
    const el = d.createElement('script');
    const timer = setTimeout(() => {
      done();
      reject(new Error('সাইটের রেসিপির তালিকা আনতে দেরি হচ্ছে।'));
    }, 20_000);
    function done() {
      delete w[name];
      el.remove();
      clearTimeout(timer);
    }
    w[name] = (data: unknown) => {
      done();
      resolve(data);
    };
    el.onerror = () => {
      done();
      reject(new Error('সাইটের রেসিপির তালিকা আনা যায়নি।'));
    };
    el.src = `${url}&alt=json-in-script&callback=${name}`;
    d.head.appendChild(el);
  });
}

// The blog's blogspot address now forwards to its own domain over plain http, which phones refuse.
// Read the feed straight from the own domain over https (the main app does the same).
const FEED_HOSTS: Record<string, string> = { 'ranna-shikhun.blogspot.com': 'https://www.rannashikhun.com' };
function feedBase(base: string): string {
  const b = base.trim().replace(/\/+$/, '');
  const host = /^https?:\/\/([^/]+)/i.exec(b)?.[1]?.toLowerCase() || '';
  return FEED_HOSTS[host] || b.replace(/^http:\/\//i, 'https://');
}

async function feedPage(base: string, start: number, size: number): Promise<FeedEntry[]> {
  const url = `${feedBase(base)}/feeds/posts/default?max-results=${size}&start-index=${start}`;
  let data: unknown;
  if (Platform.OS === 'web') data = await jsonp(url);
  else {
    const res = await fetch(`${url}&alt=json`);
    if (!res.ok) throw new Error('সাইটের রেসিপির তালিকা আনা যায়নি।');
    data = await res.json();
  }
  return ((data as { feed?: { entry?: FeedEntry[] } })?.feed?.entry || []) as FeedEntry[];
}

const attr = (tag: string, name: string) => {
  const m = new RegExp(`\\b${name}="([^"]*)"`, 'i').exec(tag);
  return m ? m[1] : '';
};
const decode = (t: string) =>
  t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** The recipe posts on the blog (id, name, picture), newest first. */
export async function blogRecipes(base: string): Promise<CommentRecipe[]> {
  const out: CommentRecipe[] = [];
  const seen = new Set<string>();
  for (let p = 0; p < 10; p++) {
    const entries = await feedPage(base, 1 + p * 150, 150);
    for (const e of entries) {
      const html = e.content?.$t || '';
      const tag = /<div\b[^>]*\brs-recipe\b[^>]*>/i.exec(html)?.[0] || '';
      if (!tag || attr(tag, 'data-rs-format') !== '1') continue;
      const id = attr(tag, 'data-rs-id').trim().toLowerCase();
      if (!ID_RE.test(id) || seen.has(id)) continue;
      seen.add(id);
      const labels = (e.category || []).map((c) => (c.term || '').trim());
      const img = /<img\b[^>]*\bsrc="(https:[^"]+)"/i.exec(html)?.[1] || e.media$thumbnail?.url || '';
      out.push({
        id,
        title: decode(e.title?.$t || '').trim() || id,
        coverUrl: img,
        isPremium: attr(tag, 'data-premium') === 'true' || labels.includes('প্রিমিয়াম'),
        from: 'blog',
      });
    }
    if (entries.length < 150) break;
  }
  return out;
}

/**
 * The same list the app shows: free recipes from the blog, premium recipes by their database id.
 * Reads each premium recipe once (premium recipes are few).
 */
export async function appRecipes(base: string): Promise<{ items: CommentRecipe[]; blogError: string }> {
  const { db, paths } = fb();
  let blog: CommentRecipe[] = [];
  let blogError = '';
  try {
    blog = await blogRecipes(base);
  } catch (e) {
    blogError = errText(e);
  }
  const prem = await getDocs(query(collection(db, paths.recipes), where('isPremium', '==', true), limit(300)));
  const fs = prem.docs.map((d) => ({
    id: d.id,
    title: String(d.get('title') || d.id),
    coverUrl: /^https:/.test(String(d.get('imageUrl') || '')) ? String(d.get('imageUrl')) : '',
  }));
  const byId = new Map(fs.map((r) => [r.id, r]));
  const byTitle = new Map(fs.map((r) => [titleKey(r.title), r]));
  const used = new Set<string>();
  const out: CommentRecipe[] = [];
  for (const b of blog) {
    if (!b.isPremium) continue;
    const m = byId.get(b.id) || byTitle.get(titleKey(b.title));
    if (m) used.add(m.id);
    out.push({ ...b, id: m ? m.id : b.id, isPremium: true });
  }
  for (const r of fs) if (!used.has(r.id)) out.push({ ...r, isPremium: true, from: 'db' });
  const premIds = new Set(out.map((r) => r.id));
  const premTitles = new Set(out.map((r) => titleKey(r.title)));
  for (const b of blog) {
    if (b.isPremium || premIds.has(b.id) || premTitles.has(titleKey(b.title))) continue;
    out.push(b);
  }
  return { items: out, blogError };
}

// ---------- Reports ----------

export interface CommentReport {
  /** "doc:<id>" for commentReports, "dm:<threadId>/<messageId>" for a report sent as a message. */
  key: string;
  source: 'doc' | 'dm';
  recipeId: string;
  recipeTitle: string;
  commentId: string;
  commentAuthorName: string;
  commentAuthorUid: string;
  commentText: string;
  hasImage: boolean;
  reporterUid: string;
  reporterName: string;
  reason: string;
  note: string;
  createdAt: unknown;
  done: boolean;
  action: string;
}

const DM_RE =
  /^\[মন্তব্য রিপোর্ট\] রেসিপি: ([\s\S]*?) \(([A-Za-z0-9_-]{1,128})\) · মন্তব্য: ([A-Za-z0-9_-]{1,128}) · লিখেছেন: ([\s\S]*?) \(([A-Za-z0-9_-]{1,128})\) · লেখা: "([\s\S]*)"( \(ছবিসহ\))?(?:\nকারণ: ([^·\n]*?)(?: · ([\s\S]*))?)?\s*$/;

/** Reads the text the app puts in a report message. Null if it isn't one. */
export function parseReportMessage(text: string): Omit<CommentReport, 'key' | 'source' | 'reporterUid' | 'reporterName' | 'createdAt' | 'done' | 'action'> | null {
  const m = DM_RE.exec(text || '');
  if (!m) return null;
  return {
    recipeTitle: m[1].trim(),
    recipeId: m[2],
    commentId: m[3],
    commentAuthorName: m[4].trim(),
    commentAuthorUid: m[5],
    commentText: m[6],
    hasImage: Boolean(m[7]),
    // The updated app adds "কারণ: <label> · <note>" when it has to send the report as a message.
    reason: Object.keys(REASON_LABEL).find((k) => REASON_LABEL[k] === (m[8] || '').trim()) || (m[8] || '').trim(),
    note: (m[9] || '').trim(),
  };
}

async function dmReports(): Promise<CommentReport[]> {
  const { db, paths } = fb();
  const threads = await getDocs(
    query(collection(db, 'directThreads'), where('updatedAt', '>=', REPORTS_SINCE), orderBy('updatedAt', 'desc'), limit(60))
  );
  const out: CommentReport[] = [];
  const msgIds: string[] = [];
  await Promise.all(
    threads.docs.map(async (t) => {
      const msgs = await getDocs(
        query(
          collection(db, 'directThreads', t.id, 'messages'),
          where('text', '>=', REPORT_PREFIX),
          where('text', '<', REPORT_PREFIX + '\uf8ff'),
          limit(30)
        )
      );
      for (const m of msgs.docs) {
        if (m.get('senderRole') !== 'user') continue;
        const p = parseReportMessage(String(m.get('text') || ''));
        if (!p) continue;
        msgIds.push(m.id);
        out.push({
          ...p,
          key: `dm:${t.id}/${m.id}`,
          source: 'dm',
          reporterUid: t.id,
          reporterName: String(m.get('senderName') || t.get('userName') || 'সদস্য'),
          createdAt: m.get('createdAt'),
          done: false,
          action: '',
        });
      }
    })
  );
  if (out.length) {
    // Which of them were already handled (one small read for all, by id range).
    const marks = await getDocs(
      query(collection(db, paths.recycleBin), where(documentId(), '>=', DONE), where(documentId(), '<', DONE.slice(0, -1) + '.'))
    );
    const done = new Map(marks.docs.map((d) => [d.id.slice(DONE.length), String(d.get('subtitle') || '')]));
    for (const r of out) {
      const id = r.key.split('/').pop() || '';
      if (done.has(id)) {
        r.done = true;
        r.action = done.get(id) || '';
      }
    }
  }
  return out;
}

async function docReports(): Promise<CommentReport[]> {
  const { db } = fb();
  const snap = await getDocs(query(collection(db, REPORTS_COLLECTION), orderBy('createdAt', 'desc'), limit(150)));
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      key: `doc:${d.id}`,
      source: 'doc' as const,
      recipeId: s(x.recipeId, 128),
      recipeTitle: s(x.recipeTitle, 160),
      commentId: s(x.commentId, 128),
      commentAuthorName: s(x.commentAuthorName, 100) || 'সদস্য',
      commentAuthorUid: s(x.commentAuthorUid, 128),
      commentText: s(x.commentText, 400),
      hasImage: x.hasImage === true,
      reporterUid: s(x.reporterUid, 128),
      reporterName: s(x.reporterName, 100) || 'সদস্য',
      reason: s(x.reason, 20),
      note: s(x.note, 300),
      createdAt: x.createdAt,
      done: x.status === 'done',
      action: s(x.action, 20),
    };
  });
}

const ms = (v: unknown) => (v as Timestamp)?.toMillis?.() || 0;

export async function listReports(): Promise<{ items: CommentReport[]; dmError: string; docError: string }> {
  const [dm, d] = await Promise.allSettled([dmReports(), docReports()]);
  const items = [...(dm.status === 'fulfilled' ? dm.value : []), ...(d.status === 'fulfilled' ? d.value : [])];
  items.sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
  // commentReports simply doesn't exist yet (or its rules aren't published): not an error for the admin.
  const docErr = d.status === 'rejected' && !String((d.reason as { code?: string })?.code || '').includes('permission-denied') ? errText(d.reason) : '';
  return { items, dmError: dm.status === 'rejected' ? errText(dm.reason) : '', docError: docErr };
}

/** Marks a report handled. action: 'kept' | 'hidden' | 'deleted'. */
export async function markReportDone(r: CommentReport, action: 'kept' | 'hidden' | 'deleted'): Promise<void> {
  const { db, paths, auth } = fb();
  if (r.source === 'doc') {
    await updateDoc(doc(db, REPORTS_COLLECTION, r.key.slice(4)), {
      status: 'done',
      action,
      handledAt: serverTimestamp(),
      handledBy: auth.currentUser?.uid || '',
    });
    return;
  }
  const msgId = r.key.split('/').pop() || '';
  const b = writeBatch(db);
  b.set(doc(db, paths.recycleBin, DONE + msgId), {
    itemType: 'recipe',
    originalId: msgId,
    title: (r.recipeTitle || 'মন্তব্য রিপোর্ট').slice(0, 160),
    subtitle: action,
    payloadJson: JSON.stringify({ v: 1, kind: 'comment-report-done', thread: r.reporterUid, commentId: r.commentId, action }),
    deletedByUid: auth.currentUser?.uid || '',
    deletedByName: (auth.currentUser?.displayName || 'অ্যাডমিন').slice(0, 100),
    deletedAt: serverTimestamp(),
    expiresAt: FOREVER(),
  });
  await b.commit();
}

/** Puts a handled report back in the open list. */
export async function reopenReport(r: CommentReport): Promise<void> {
  const { db, paths } = fb();
  if (r.source === 'doc') {
    await updateDoc(doc(db, REPORTS_COLLECTION, r.key.slice(4)), {
      status: 'open',
      action: deleteField(),
      handledAt: deleteField(),
      handledBy: deleteField(),
    });
    return;
  }
  await deleteDoc(doc(db, paths.recycleBin, DONE + (r.key.split('/').pop() || '')));
}
