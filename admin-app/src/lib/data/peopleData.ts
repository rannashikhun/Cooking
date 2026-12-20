import {
  Timestamp,
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { fb } from '../firebase';
import { dhakaDayNum, toMillis } from '../format';

export interface UserRow {
  uid: string;
  name: string;
  email: string;
  phone: string;
  photoURL: string;
  role: string;
  tier: string;
  status: string;
  expiresAt: number | null;
  createdAt: number | null;
  lastActiveAt: number | null;
}

const toRow = (d: QueryDocumentSnapshot | { id: string; get: (k: string) => any }): UserRow => ({
  uid: d.id,
  name: d.get('displayName') || '',
  email: d.get('email') || '',
  phone: d.get('phoneNumber') || '',
  photoURL: d.get('photoURL') || '',
  role: d.get('role') || 'member',
  tier: d.get('subscriptionPlan') || 'basic',
  status: d.get('subscriptionStatus') || 'active',
  expiresAt: toMillis(d.get('subscriptionExpiresAt')),
  createdAt: toMillis(d.get('createdAt')),
  lastActiveAt: toMillis(d.get('lastActiveAt')),
});

export const isPaidActive = (u: Pick<UserRow, 'tier' | 'status' | 'expiresAt'>) =>
  u.status === 'active' && (u.tier === 'standard' || u.tier === 'pro') && (u.expiresAt === null || u.expiresAt > Date.now());

export type PeopleFilter = 'all' | 'members' | 'play';

export async function listUsers(opts: {
  filter: PeopleFilter;
  search?: string;
  after?: QueryDocumentSnapshot | null;
}): Promise<{ items: UserRow[]; cursor: QueryDocumentSnapshot | null }> {
  const { db, paths } = fb();
  const s = (opts.search || '').trim();
  if (s) return { items: await searchUsers(s), cursor: null };
  if (opts.filter === 'members') {
    const snap = await getDocs(
      query(collection(db, paths.users), where('subscriptionExpiresAt', '>', Timestamp.fromMillis(Date.now())), limit(300))
    );
    const items = snap.docs.map(toRow).filter(isPaidActive).sort((a, b) => (a.expiresAt || 0) - (b.expiresAt || 0));
    return { items, cursor: null };
  }
  if (opts.filter === 'play') {
    const snap = await getDocs(query(collection(db, paths.playMembers), orderBy('updatedAt', 'desc'), limit(100)));
    const rows = await Promise.all(
      snap.docs.map(async (m) => {
        try {
          const u = await getDoc(doc(db, paths.users, m.id));
          if (u.exists()) return toRow({ id: u.id, get: (k: string) => u.get(k) });
        } catch {
          /* fall back to the membership record */
        }
        return {
          uid: m.id,
          name: '',
          email: '',
          phone: '',
          photoURL: '',
          role: 'member',
          tier: m.get('tier') || 'basic',
          status: m.get('state') || m.get('status') || '',
          expiresAt: toMillis(m.get('expiresAt')),
          createdAt: null,
          lastActiveAt: null,
        } as UserRow;
      })
    );
    return { items: rows, cursor: null };
  }
  const size = 25;
  const c: QueryConstraint[] = [orderBy('createdAt', 'desc')];
  if (opts.after) c.push(startAfter(opts.after));
  c.push(limit(size));
  const snap = await getDocs(query(collection(db, paths.users), ...c));
  return { items: snap.docs.map(toRow), cursor: snap.docs.length === size ? snap.docs[snap.docs.length - 1] : null };
}

/** Exact email or phone, the uid itself, or a name that starts with the text. */
async function searchUsers(s: string): Promise<UserRow[]> {
  const { db, paths } = fb();
  const col = collection(db, paths.users);
  const found = new Map<string, UserRow>();
  const add = (docs: QueryDocumentSnapshot[]) => docs.forEach((d) => found.set(d.id, toRow(d)));
  const tries: Promise<void>[] = [];
  if (s.includes('@')) {
    tries.push(getDocs(query(col, where('email', '==', s.toLowerCase()), limit(5))).then((r) => add(r.docs)));
  }
  const digits = s.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/\D/g, '');
  if (digits.length >= 10) {
    const local = digits.startsWith('880') ? `0${digits.slice(3)}` : digits;
    tries.push(getDocs(query(col, where('phoneNumber', '==', local), limit(5))).then((r) => add(r.docs)));
    tries.push(
      getDocs(query(col, where('email', '==', `p${local.startsWith('0') ? `88${local}` : local}@phone.rannashikhun.app`), limit(5))).then(
        (r) => add(r.docs)
      )
    );
  }
  if (/^[A-Za-z0-9]{20,40}$/.test(s)) {
    tries.push(
      getDoc(doc(col, s)).then((u) => {
        if (u.exists()) found.set(u.id, toRow({ id: u.id, get: (k: string) => u.get(k) }));
      })
    );
  }
  tries.push(
    getDocs(query(col, where('displayName', '>=', s), where('displayName', '<=', s + '\uf8ff'), limit(20))).then((r) => add(r.docs))
  );
  await Promise.all(tries.map((p) => p.catch(() => {})));
  return [...found.values()];
}

export interface UserDetail {
  row: UserRow;
  premiumQuota: number | null;
  premiumUsed: number;
  freeUsed: number;
  favorites: number;
  lastDevice: string;
  play: Record<string, unknown> | null;
  playError?: string;
  adToday: number;
  adTotal: number;
}

export async function getUserDetail(uid: string): Promise<UserDetail | null> {
  const { db, paths } = fb();
  const u = await getDoc(doc(db, paths.users, uid));
  if (!u.exists()) return null;
  const detail: UserDetail = {
    row: toRow({ id: u.id, get: (k: string) => u.get(k) }),
    premiumQuota: typeof u.get('premiumRecipeQuota') === 'number' ? u.get('premiumRecipeQuota') : null,
    premiumUsed: (u.get('premiumUnlockedRecipeIds') || []).length,
    freeUsed: (u.get('freeUnlockedRecipeIds') || []).length,
    favorites: (u.get('favoriteRecipeIds') || []).length,
    lastDevice: u.get('lastLoginDevice') || '',
    play: null,
    adToday: 0,
    adTotal: 0,
  };
  try {
    const m = await getDoc(doc(db, paths.playMembers, uid));
    detail.play = m.exists() ? m.data() : null;
  } catch (e) {
    detail.playError = (e as { code?: string }).code || 'error';
  }
  try {
    const a = await getDoc(doc(db, paths.adUsage, uid));
    if (a.exists()) {
      const ad = paths.schema === 'v2' ? a.get('ad') || {} : a.data();
      const dayNum = ad.dayNum;
      detail.adToday = dayNum === dhakaDayNum() ? Number(ad.dayCount ?? ad.count) || 0 : 0;
      detail.adTotal = (ad.recipeIds || []).length;
    }
  } catch {
    /* rules may hide it */
  }
  return detail;
}

/** Gives a plan by hand (e.g. a gift or a fix). Same fields the website's approval writes. */
export async function grantPlan(uid: string, tier: 'standard' | 'pro', days: number, quota: number): Promise<void> {
  const { db, paths } = fb();
  const u = await getDoc(doc(db, paths.users, uid));
  const used = (u.get('premiumUnlockedRecipeIds') || []).length;
  const exp = toMillis(u.get('subscriptionExpiresAt'));
  const from = exp && exp > Date.now() && u.get('subscriptionStatus') === 'active' ? exp : Date.now();
  await updateDoc(doc(db, paths.users, uid), {
    subscriptionPlan: tier,
    subscriptionStatus: 'active',
    subscriptionExpiresAt: Timestamp.fromMillis(from + days * 86_400_000),
    premiumRecipeQuota: Math.min(500, Math.max(used, used + quota)),
    updatedAt: serverTimestamp(),
  });
}

/** Ends a paid plan now; the person goes back to the free plan. */
export async function endPlan(uid: string): Promise<void> {
  const { db, paths } = fb();
  await updateDoc(doc(db, paths.users, uid), {
    subscriptionPlan: 'basic',
    subscriptionStatus: 'active',
    subscriptionExpiresAt: Timestamp.fromMillis(Date.now()),
    updatedAt: serverTimestamp(),
  });
}

/** A message that shows in the person's notifications inside the app. */
export async function sendUserNotice(uid: string, title: string, message: string): Promise<void> {
  const { db, paths, auth } = fb();
  const me = auth.currentUser;
  await addDoc(collection(db, paths.users, uid, 'notifications'), {
    type: 'admin_message',
    title: title.trim().slice(0, 140),
    message: message.trim().slice(0, 400),
    senderUid: me?.uid || '',
    senderName: 'রান্না শিখুন',
    isRead: false,
    createdAt: serverTimestamp(),
  });
}

// ---------- Plans ----------

export interface Plan {
  id: string;
  name: string;
  tier: 'basic' | 'standard' | 'pro';
  priceLabel: string;
  priceAmount: number;
  durationLabel: string;
  durationDays: number;
  recipeLimit: number | null;
  subtitle: string;
  features: string[];
  accentColor: 'green' | 'gold' | 'red';
  isActive: boolean;
  orderIndex: number;
}

export async function listPlans(): Promise<Plan[]> {
  const { db, paths } = fb();
  const snap = await getDocs(collection(db, paths.plans));
  return snap.docs
    .map((d) => {
      const r = d.data() as Record<string, any>;
      return {
        id: d.id,
        name: r.name || '',
        tier: ['basic', 'standard', 'pro'].includes(r.tier) ? r.tier : 'basic',
        priceLabel: r.priceLabel || '',
        priceAmount: Number.isInteger(r.priceAmount) ? r.priceAmount : 0,
        durationLabel: r.durationLabel || '',
        durationDays: Number.isInteger(r.durationDays) ? r.durationDays : 30,
        recipeLimit: Number.isInteger(r.recipeLimit) ? r.recipeLimit : null,
        subtitle: r.subtitle || '',
        features: Array.isArray(r.features) ? r.features.map(String) : [],
        accentColor: ['green', 'gold', 'red'].includes(r.accentColor) ? r.accentColor : 'green',
        isActive: r.isActive !== false,
        orderIndex: Number.isInteger(r.orderIndex) ? r.orderIndex : 0,
      } as Plan;
    })
    .sort((a, b) => a.orderIndex - b.orderIndex);
}

export async function savePlan(p: Plan): Promise<void> {
  const { db, paths } = fb();
  const fields: Record<string, unknown> = {
    name: p.name.trim(),
    tier: p.tier,
    priceLabel: p.priceLabel.trim(),
    priceAmount: Math.max(0, Math.round(p.priceAmount)),
    durationLabel: p.durationLabel.trim(),
    durationDays: Math.max(1, Math.round(p.durationDays)),
    subtitle: p.subtitle.trim().slice(0, 140),
    features: p.features.map((f) => f.trim()).filter(Boolean).slice(0, 10),
    accentColor: p.accentColor,
    isActive: p.isActive,
    orderIndex: Math.max(0, Math.round(p.orderIndex)),
    updatedAt: serverTimestamp(),
  };
  if (p.recipeLimit && p.recipeLimit > 0) fields.recipeLimit = Math.min(1000, Math.round(p.recipeLimit));
  const { setDoc } = await import('firebase/firestore');
  await setDoc(doc(db, paths.plans, p.id), fields);
}

// ---------- Expenses ----------

export interface Expense {
  id: string;
  amount: number;
  date: string;
  note: string;
}

export async function listExpenses(): Promise<Expense[]> {
  const { db, paths } = fb();
  const snap = await getDocs(query(collection(db, paths.expenses), orderBy('date', 'desc'), limit(200)));
  return snap.docs.map((d) => ({ id: d.id, amount: Number(d.get('amount')) || 0, date: d.get('date') || '', note: d.get('note') || '' }));
}

export async function addExpense(e: Omit<Expense, 'id'>): Promise<void> {
  const { db, paths, auth } = fb();
  await addDoc(collection(db, paths.expenses), {
    amount: e.amount,
    date: e.date,
    note: e.note.trim().slice(0, 300),
    createdByUid: auth.currentUser?.uid || '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteExpense(id: string): Promise<void> {
  const { db, paths } = fb();
  const { deleteDoc } = await import('firebase/firestore');
  await deleteDoc(doc(db, paths.expenses, id));
}

export interface SiteOrder {
  id: string;
  amount: number;
  planTier: string;
  status: string;
  userName: string;
  method: string;
  createdAt: number | null;
}

export async function recentSiteOrders(): Promise<SiteOrder[]> {
  const { db, paths } = fb();
  const snap = await getDocs(query(collection(db, paths.siteOrders), orderBy('createdAt', 'desc'), limit(30)));
  return snap.docs.map((d) => ({
    id: d.id,
    amount: Number(d.get('amount')) || 0,
    planTier: d.get('planTier') || '',
    status: d.get('status') || '',
    userName: d.get('userName') || d.get('userContact') || '',
    method: d.get('paymentMethod') || '',
    createdAt: toMillis(d.get('createdAt')),
  }));
}
