/**
 * "টিপস ও ব্লগ": the tips (tips/) and blog posts (blogPosts/) the phone app shows. Write a new one, edit, hide or
 * delete. Each change is followed by signalApp({ catalog: true }) so open apps read the list again at once.
 *
 * Database rules (mobile/firebase/firestore.rules: isValidTip, isValidBlogPost):
 *  - create: admin, or a moderator writing as themselves (createdByUid = their uid);
 *  - update: admin, or the moderator who wrote it; createdAt must stay the same;
 *  - delete: admin only.
 * A tip's picture is saved only where the published rules take one; until then it is saved without it.
 */
import { collection, deleteDoc, deleteField, doc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { fb } from '../firebase';
import { toMillis } from '../format';
import { POST_LIMITS, type PostKind } from './postDraftData';

export interface PostRow {
  kind: PostKind;
  /** '' for a new one. */
  id: string;
  title: string;
  category: string;
  /** A tip's summary or a blog post's excerpt. */
  summary: string;
  content: string;
  readTime: string;
  authorName: string;
  imageUrl: string;
  isPublished: boolean;
  createdAt: number | null;
  updatedAt: number | null;
  createdByUid: string;
}

const colOf = (kind: PostKind) => (kind === 'tip' ? fb().paths.tips : fb().paths.blogPosts);
const s = (v: unknown) => (typeof v === 'string' ? v : '');

export function emptyPost(kind: PostKind): PostRow {
  return {
    kind,
    id: '',
    title: '',
    category: '',
    summary: '',
    content: '',
    readTime: '',
    authorName: kind === 'blog' ? 'রান্না শিখুন' : '',
    imageUrl: '',
    isPublished: true,
    createdAt: null,
    updatedAt: null,
    createdByUid: '',
  };
}

function rowOf(kind: PostKind, id: string, d: Record<string, unknown>): PostRow {
  return {
    kind,
    id,
    title: s(d.title),
    category: s(d.category),
    summary: kind === 'blog' ? s(d.excerpt) : s(d.summary),
    content: s(d.content),
    readTime: s(d.readTime),
    authorName: s(d.authorName),
    imageUrl: s(d.imageUrl),
    isPublished: d.isPublished !== false,
    createdAt: toMillis(d.createdAt),
    updatedAt: toMillis(d.updatedAt),
    createdByUid: s(d.createdByUid),
  };
}

/** Every tip or every blog post, newest first. */
export async function listPosts(kind: PostKind): Promise<PostRow[]> {
  const snap = await getDocs(collection(fb().db, colOf(kind)));
  return snap.docs
    .map((d) => rowOf(kind, d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

/** What is wrong before saving ('' when it is fine). */
export function postRowProblem(p: PostRow): string {
  const L = POST_LIMITS[p.kind];
  if (p.title.trim().length < 2) return 'শিরোনাম লিখুন।';
  if (p.title.trim().length > L.title) return `শিরোনাম ${L.title} অক্ষরের মধ্যে রাখুন।`;
  if (!p.content.trim()) return 'মূল লেখা লিখুন।';
  if (p.content.trim().length > L.content) return `মূল লেখা ${L.content} অক্ষরের মধ্যে রাখুন।`;
  if (p.summary.trim().length > L.summary) return `${p.kind === 'blog' ? 'ছোট বিবরণ' : 'সারাংশ'} ${L.summary} অক্ষরের মধ্যে রাখুন।`;
  if (p.category.trim().length > POST_LIMITS.category) return `ধরন ${POST_LIMITS.category} অক্ষরের মধ্যে রাখুন।`;
  if (p.readTime.trim().length > POST_LIMITS.readTime) return `পড়ার সময় ${POST_LIMITS.readTime} অক্ষরের মধ্যে রাখুন।`;
  if (p.authorName.trim().length > POST_LIMITS.author) return `লেখকের নাম ${POST_LIMITS.author} অক্ষরের মধ্যে রাখুন।`;
  if (p.imageUrl.length > POST_LIMITS.image) return 'ছবিটা বেশি বড়।';
  return '';
}

/**
 * Saves a new or edited tip / blog post. Returns its id and whether the picture was saved
 * (false for a tip while the published rules take no picture on a tip).
 */
export async function savePostRow(p: PostRow): Promise<{ id: string; withImage: boolean }> {
  const problem = postRowProblem(p);
  if (problem) throw new Error(problem);
  const { db, auth } = fb();
  const col = colOf(p.kind);
  const ref = p.id ? doc(db, col, p.id) : doc(collection(db, col));
  const fields: Record<string, unknown> = {
    title: p.title.trim(),
    category: p.category.trim(),
    content: p.content.trim(),
    readTime: p.readTime.trim(),
    isPublished: p.isPublished,
    updatedAt: serverTimestamp(),
  };
  if (p.kind === 'blog') {
    fields.excerpt = p.summary.trim();
    fields.imageUrl = p.imageUrl;
    fields.authorName = p.authorName.trim() || 'রান্না শিখুন';
  } else {
    fields.summary = p.summary.trim();
  }
  const write = async (image: string | null) => {
    // Tips: the picture field is left out (deleted on an edit) when there is none or the rules take none.
    const extra: Record<string, unknown> = p.kind === 'tip' ? (image ? { imageUrl: image } : p.id ? { imageUrl: deleteField() } : {}) : {};
    if (p.id) {
      await updateDoc(ref, { ...fields, ...extra });
    } else {
      const u = auth.currentUser;
      await setDoc(ref, {
        ...fields,
        ...extra,
        ...(u?.uid ? { createdByUid: u.uid, createdByName: (u.displayName || u.email || 'অ্যাডমিন').slice(0, 100) } : {}),
        createdAt: serverTimestamp(),
      });
    }
  };
  if (p.kind === 'blog') {
    await write(null);
    return { id: ref.id, withImage: !!p.imageUrl };
  }
  if (p.imageUrl) {
    try {
      await write(p.imageUrl);
      return { id: ref.id, withImage: true };
    } catch (e) {
      if (!String((e as { code?: string })?.code || '').includes('permission-denied')) throw e;
      // Today's published rules take no picture on a tip: save the text.
    }
  }
  await write(null);
  return { id: ref.id, withImage: false };
}

/** Shows or hides one in the app without deleting it. */
export async function setPostPublished(p: PostRow, isPublished: boolean): Promise<void> {
  await updateDoc(doc(fb().db, colOf(p.kind), p.id), { isPublished, updatedAt: serverTimestamp() });
}

/** Deletes it for good (admin only). */
export async function deletePostRow(p: PostRow): Promise<void> {
  await deleteDoc(doc(fb().db, colOf(p.kind), p.id));
}
