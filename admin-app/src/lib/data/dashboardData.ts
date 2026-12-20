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

/** Paid members whose plan has not ended yet (v1: plan fields on users). */
export async function memberSummary(): Promise<MemberSummary> {
  const { db, paths } = fb();
  const out: MemberSummary = { standard: 0, pro: 0, expiringSoon: [] };
  try {
    const now = Date.now();
    if (paths.schema === 'v2') {
      const snap = await getDocs(query(collection(db, paths.playMembers), where('expiresAt', '>', Timestamp.fromMillis(now))));
      snap.forEach((d) => {
        const t = d.get('tier');
        if (d.get('status') === 'active' || d.get('status') === 'grace') {
          if (t === 'pro') out.pro++;
          else if (t === 'standard') out.standard++;
        }
      });
      return out;
    }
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

export interface PlaySummary {
  active: number;
  trial: number;
  autoRenewing: number;
  canceled: number;
  byTier: Record<string, number>;
  error?: string;
}

/** Google Play memberships the server has recorded (appMemberships / entitlements). */
export async function playSummary(): Promise<PlaySummary> {
  const { db, paths } = fb();
  const out: PlaySummary = { active: 0, trial: 0, autoRenewing: 0, canceled: 0, byTier: {} };
  try {
    const now = Timestamp.fromMillis(Date.now());
    const base = collection(db, paths.playMembers);
    const q = paths.schema === 'v2' ? query(base, where('source', '==', 'play')) : base;
    const snap = await getDocs(query(q, where('expiresAt', '>', now)));
    snap.forEach((d) => {
      const state = d.get('state') || d.get('status');
      if (state === 'canceled') out.canceled++;
      if (state === 'active' || state === 'grace' || state === 'canceled') {
        out.active++;
        const t = d.get('tier') || 'unknown';
        out.byTier[t] = (out.byTier[t] || 0) + 1;
        if (d.get('inTrial') === true) out.trial++;
        if (d.get('autoRenewing') === true) out.autoRenewing++;
      }
    });
  } catch (e) {
    out.error = (e as { code?: string }).code || 'error';
  }
  return out;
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
