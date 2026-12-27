/**
 * Dashboard numbers. Uses count/sum queries where it can (one read per 1000
 * matches) so opening the dashboard costs only a few reads on the free quota.
 * Each number loads on its own, so one blocked number doesn't hide the rest.
 */
import {
  Timestamp,
  collection,
  doc,
  getAggregateFromServer,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  sum,
  where,
} from 'firebase/firestore';
import { fb } from '../firebase';
import { dhakaDayNum, toMillis } from '../format';
import { readDays, dhakaDayStr, type DayStats } from './statsData';

export type Num = { value: number | null; error?: string };

const wrap = async (f: () => Promise<number>): Promise<Num> => {
  try {
    return { value: await f() };
  } catch (e) {
    return { value: null, error: (e as { code?: string }).code || 'error' };
  }
};

export async function countUsers(): Promise<Num> {
  const { db, paths } = fb();
  return wrap(async () => (await getCountFromServer(collection(db, paths.users))).data().count);
}

export async function countNewUsers(days: number): Promise<Num> {
  const { db, paths } = fb();
  const since = Timestamp.fromMillis(Date.now() - days * 86_400_000);
  return wrap(async () => (await getCountFromServer(query(collection(db, paths.users), where('createdAt', '>=', since)))).data().count);
}

/** New users since midnight today, Bangladesh time (the day the app and the rules count). */
export async function countNewUsersToday(): Promise<Num> {
  const { db, paths } = fb();
  const since = Timestamp.fromMillis(dhakaDayNum() * 86_400_000 - 6 * 3600 * 1000);
  return wrap(async () => (await getCountFromServer(query(collection(db, paths.users), where('createdAt', '>=', since)))).data().count);
}

export async function countRecipes(premium?: boolean): Promise<Num> {
  const { db, paths } = fb();
  const base = collection(db, paths.recipes);
  const q = premium === undefined ? base : query(base, where('isPremium', '==', premium));
  return wrap(async () => (await getCountFromServer(q)).data().count);
}

export async function countCategories(): Promise<Num> {
  const { db, paths } = fb();
  return wrap(async () => (await getCountFromServer(collection(db, paths.categories))).data().count);
}

export interface MemberSummary {
  standard: number;
  pro: number;
  expiringSoon: { uid: string; name: string; tier: string; expiresAt: number }[];
  error?: string;
}

/** Paid members whose plan has not ended yet (plan fields on users/{uid}, set when an order is approved). */
export async function memberSummary(): Promise<MemberSummary> {
  const { db, paths } = fb();
  const out: MemberSummary = { standard: 0, pro: 0, expiringSoon: [] };
  try {
    const now = Date.now();
    const snap = await getDocs(query(collection(db, paths.users), where('subscriptionExpiresAt', '>', Timestamp.fromMillis(now))));
    snap.forEach((d) => {
      const t = d.get('subscriptionPlan');
      if (d.get('subscriptionStatus') !== 'active' || (t !== 'standard' && t !== 'pro')) return;
      if (t === 'pro') out.pro++;
      else out.standard++;
      const exp = toMillis(d.get('subscriptionExpiresAt')) || 0;
      if (exp - now < 7 * 86_400_000) {
        out.expiringSoon.push({ uid: d.id, name: d.get('displayName') || d.get('email') || d.id, tier: t, expiresAt: exp });
      }
    });
    out.expiringSoon.sort((a, b) => a.expiresAt - b.expiresAt);
  } catch (e) {
    out.error = (e as { code?: string }).code || 'error';
  }
  return out;
}

/** Payment-site orders waiting for the admin to check. */
export async function pendingOrders(): Promise<Num> {
  const { db, paths } = fb();
  return wrap(async () => (await getCountFromServer(query(collection(db, paths.siteOrders), where('status', '==', 'pending')))).data().count);
}

/** People who opened a premium recipe by watching an ad today, and how many recipes. */
export async function adUnlocksToday(): Promise<{ people: Num; unlocks: Num }> {
  const { db, paths } = fb();
  const today = dhakaDayNum();
  const field = paths.schema === 'v2' ? 'ad.dayNum' : 'dayNum';
  const countField = paths.schema === 'v2' ? 'ad.count' : 'dayCount';
  const q = query(collection(db, paths.adUsage), where(field, '==', today));
  const [people, unlocks] = await Promise.all([
    wrap(async () => (await getCountFromServer(q)).data().count),
    wrap(async () => Number((await getAggregateFromServer(q, { n: sum(countField) })).data().n) || 0),
  ]);
  return { people, unlocks };
}

export async function siteIncome(): Promise<Num> {
  const { db, paths } = fb();
  const q = query(collection(db, paths.siteOrders), where('status', '==', 'active'));
  return wrap(async () => Number((await getAggregateFromServer(q, { n: sum('amount') })).data().n) || 0);
}

export async function totalExpenses(): Promise<Num> {
  const { db, paths } = fb();
  return wrap(async () => Number((await getAggregateFromServer(collection(db, paths.expenses), { n: sum('amount') })).data().n) || 0);
}

export interface RecentUser {
  uid: string;
  name: string;
  contact: string;
  createdAt: number | null;
  tier: string;
}

export async function recentUsers(n = 6): Promise<RecentUser[]> {
  const { db, paths } = fb();
  const snap = await getDocs(query(collection(db, paths.users), orderBy('createdAt', 'desc'), limit(n)));
  return snap.docs.map((d) => ({
    uid: d.id,
    name: d.get('displayName') || '—',
    contact: d.get('phoneNumber') || d.get('email') || '',
    createdAt: toMillis(d.get('createdAt')),
    tier: d.get('subscriptionPlan') || 'basic',
  }));
}

/** v2 only: totals the server functions keep. */
export async function statsTotals(): Promise<Record<string, unknown> | null> {
  const { db, paths } = fb();
  if (!paths.statsTotals) return null;
  try {
    const snap = await getDoc(doc(db, paths.statsTotals[0], paths.statsTotals[1]));
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
}

// ---- for the new dashboard: short lists (a few reads each) ----

export interface ShortRecipe {
  id: string;
  title: string;
  category: string;
  imageUrl: string;
  isPremium: boolean;
  createdAt: number | null;
}

/** The newest recipes (n reads). */
export async function recentRecipes(n = 4): Promise<ShortRecipe[]> {
  const { db, paths } = fb();
  const snap = await getDocs(query(collection(db, paths.recipes), orderBy('createdAt', 'desc'), limit(n)));
  return snap.docs.map((d) => ({
    id: d.id,
    title: d.get('title') || '(নাম নেই)',
    category: d.get('category') || '',
    imageUrl: d.get('imageUrl') || '',
    isPremium: d.get('isPremium') === true,
    createdAt: toMillis(d.get('createdAt')),
  }));
}

export interface ShortOrder {
  id: string;
  name: string;
  plan: string;
  tier: string;
  amount: number;
  method: string;
  createdAt: number | null;
}

/** Payments waiting to be checked, newest first (at most 20 reads; sorted here, so no index is needed). */
export async function pendingOrderList(n = 4): Promise<ShortOrder[]> {
  const { db, paths } = fb();
  const snap = await getDocs(query(collection(db, paths.siteOrders), where('status', '==', 'pending'), limit(20)));
  return snap.docs
    .map((d) => ({
      id: d.id,
      name: d.get('userName') || d.get('userEmail') || 'সদস্য',
      plan: d.get('planName') || '',
      tier: d.get('planTier') || '',
      amount: Number(d.get('amount')) || 0,
      method: d.get('paymentMethod') || '',
      createdAt: toMillis(d.get('createdAt')),
    }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .slice(0, n);
}

export interface ShortThread {
  uid: string;
  name: string;
  photo: string;
  lastMessage: string;
  lastFromAdmin: boolean;
  unread: number;
  updatedAt: number | null;
}

/** The latest conversations from app users (n reads). */
export async function recentThreads(n = 4): Promise<ShortThread[]> {
  const { db } = fb();
  const snap = await getDocs(query(collection(db, 'directThreads'), orderBy('updatedAt', 'desc'), limit(n)));
  return snap.docs.map((d) => ({
    uid: d.id,
    name: d.get('userName') || 'সদস্য',
    photo: typeof d.get('userPhotoURL') === 'string' && d.get('userPhotoURL').length < 160000 ? d.get('userPhotoURL') : '',
    lastMessage: d.get('lastMessage') || '',
    lastFromAdmin: d.get('lastSenderRole') === 'admin',
    unread: Number(d.get('unreadByAdmin')) || 0,
    updatedAt: toMillis(d.get('updatedAt')),
  }));
}

let seriesCache: { at: number; days: DayStats[] } | null = null;

/**
 * The app's last 30 days of visits (one read per day that had visits). Kept for 10 minutes, so going back
 * to the dashboard doesn't read them again; `fresh` reads again (the refresh button).
 */
export async function last30Days(fresh = false): Promise<DayStats[]> {
  if (!fresh && seriesCache && Date.now() - seriesCache.at < 10 * 60_000) return seriesCache.days;
  const days = await readDays(dhakaDayStr(29), dhakaDayStr(0));
  seriesCache = { at: Date.now(), days };
  return days;
}
