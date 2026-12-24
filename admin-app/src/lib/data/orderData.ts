/**
 * Payment orders from the payment site (repo ranna-shikhun-pay). People pay by
 * bKash/Nagad/Rocket/bank there and submit the sender number or TxID; the site
 * saves subscriptionOrders/{id} with status "pending" and a payment_pending
 * notification. Here the admin checks the payment and turns premium on (order
 * "active" + plan fields on users/{uid}) or rejects it. Database rules allow the
 * admin to change only the order's status.
 */
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { fb } from '../firebase';
import { toMillis } from '../format';

export type OrderStatus = 'pending' | 'active' | 'rejected' | 'revoked';

export interface PayOrder {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  planId: string;
  planName: string;
  planTier: 'basic' | 'standard' | 'pro';
  durationDays: number;
  recipeLimit: number | null;
  amount: number;
  method: string;
  senderNumber: string;
  transactionId: string;
  status: OrderStatus | string;
  createdAt: number | null;
}

const toOrder = (d: { id: string; get: (k: string) => any }): PayOrder => ({
  id: d.id,
  userId: d.get('userId') || '',
  userName: d.get('userName') || '',
  userEmail: d.get('userEmail') || '',
  planId: d.get('planId') || '',
  planName: d.get('planName') || '',
  planTier: (['basic', 'standard', 'pro'].includes(d.get('planTier')) ? d.get('planTier') : 'standard') as PayOrder['planTier'],
  durationDays: Number.isInteger(d.get('durationDays')) ? d.get('durationDays') : 30,
  recipeLimit: Number.isInteger(d.get('recipeLimit')) ? d.get('recipeLimit') : null,
  amount: Number(d.get('amount')) || 0,
  method: d.get('paymentMethod') || '',
  senderNumber: d.get('senderNumber') || '',
  transactionId: d.get('transactionId') || '',
  status: d.get('status') || '',
  createdAt: toMillis(d.get('createdAt')),
});

const newest = (a: PayOrder, b: PayOrder) => (b.createdAt || 0) - (a.createdAt || 0);

/**
 * Orders with one status, newest first. Sorted here, not in the query, so the
 * database needs no extra index. 'all' = the latest 60 of any status.
 */
export async function listOrders(status: OrderStatus | 'all'): Promise<PayOrder[]> {
  const { db, paths } = fb();
  const col = collection(db, paths.siteOrders);
  if (status === 'all') {
    const snap = await getDocs(query(col, orderBy('createdAt', 'desc'), limit(60)));
    return snap.docs.map(toOrder);
  }
  const snap = await getDocs(query(col, where('status', '==', status), limit(200)));
  return snap.docs.map(toOrder).filter((o) => o.amount > 0 || status !== 'active').sort(newest);
}

export async function ordersOfUser(uid: string): Promise<PayOrder[]> {
  const { db, paths } = fb();
  const snap = await getDocs(query(collection(db, paths.siteOrders), where('userId', '==', uid), limit(50)));
  return snap.docs.map(toOrder).filter((o) => o.amount > 0).sort(newest);
}

/** Same order number twice? Shows other orders with the same TxID (a payment used twice). */
export async function sameTxid(o: PayOrder): Promise<PayOrder[]> {
  if (o.transactionId.trim().length < 4) return [];
  const { db, paths } = fb();
  const snap = await getDocs(query(collection(db, paths.siteOrders), where('transactionId', '==', o.transactionId.trim()), limit(10)));
  return snap.docs.map(toOrder).filter((x) => x.id !== o.id);
}

const DAY = 86_400_000;

/** An order without its own recipe limit (older payment site) takes the limit of the plan it was for. */
async function planRecipeLimit(planId: string): Promise<number | null> {
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(planId)) return null;
  try {
    const { db, paths } = fb();
    const p = await getDoc(doc(db, paths.plans, planId));
    const n = p.exists() ? p.get('recipeLimit') : null;
    return Number.isInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

/** When premium would end if this order is approved now (added on top of a plan that is still running). */
export async function approvalPreview(o: PayOrder): Promise<{ from: number; until: number; userMissing: boolean; quota: number | null }> {
  const { db, paths } = fb();
  const u = await getDoc(doc(db, paths.users, o.userId));
  if (!u.exists()) return { from: Date.now(), until: Date.now() + o.durationDays * DAY, userMissing: true, quota: null };
  const exp = toMillis(u.get('subscriptionExpiresAt'));
  const running = u.get('subscriptionStatus') === 'active' && (u.get('subscriptionPlan') === 'standard' || u.get('subscriptionPlan') === 'pro') && !!exp && exp > Date.now();
  const from = running ? (exp as number) : Date.now();
  const used = (u.get('premiumUnlockedRecipeIds') || []).length;
  const limit = o.recipeLimit ?? (await planRecipeLimit(o.planId));
  const quota = limit ? Math.min(500, used + limit) : null;
  return { from, until: from + o.durationDays * DAY, userMissing: false, quota };
}

/** Payment checked: order active, premium on the account, a notice in the person's app. */
export async function approveOrder(o: PayOrder): Promise<number> {
  const { db, paths, auth } = fb();
  const p = await approvalPreview(o);
  if (p.userMissing) throw Object.assign(new Error('user-missing'), { code: 'user-missing' });
  const batch = writeBatch(db);
  batch.update(doc(db, paths.siteOrders, o.id), { status: 'active' });
  const userFields: Record<string, unknown> = {
    subscriptionPlan: o.planTier === 'basic' ? 'standard' : o.planTier,
    subscriptionStatus: 'active',
    subscriptionExpiresAt: Timestamp.fromMillis(p.until),
    lastOrderId: o.id,
    updatedAt: serverTimestamp(),
  };
  if (p.quota !== null) userFields.premiumRecipeQuota = p.quota;
  batch.update(doc(db, paths.users, o.userId), userFields);
  batch.set(doc(collection(db, paths.users, o.userId, 'notifications')), {
    type: 'payment_approved',
    title: 'প্রিমিয়াম চালু হয়েছে',
    message: `আপনার ${o.planName || 'প্রিমিয়াম'} পেমেন্ট যাচাই হয়েছে। প্রিমিয়াম রেসিপি এখন খোলা যাবে।`.slice(0, 400),
    orderId: o.id,
    senderUid: auth.currentUser?.uid || '',
    senderName: 'রান্না শিখুন',
    isRead: false,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
  return p.until;
}

/** Payment not found or wrong: order rejected, with the reason in the person's notifications. */
export async function rejectOrder(o: PayOrder, reason: string): Promise<void> {
  const { db, paths, auth } = fb();
  const batch = writeBatch(db);
  batch.update(doc(db, paths.siteOrders, o.id), { status: 'rejected' });
  const why = reason.trim() || 'পেমেন্টটি খুঁজে পাওয়া যায়নি।';
  batch.set(doc(collection(db, paths.users, o.userId, 'notifications')), {
    type: 'payment_rejected',
    title: 'পেমেন্ট যাচাই হয়নি',
    message: `${o.planName || 'প্ল্যান'}: ${why} প্রশ্ন থাকলে আমাদের সাথে যোগাযোগ করুন।`.slice(0, 400),
    orderId: o.id,
    senderUid: auth.currentUser?.uid || '',
    senderName: 'রান্না শিখুন',
    isRead: false,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

/** Takes back an approved order (e.g. the money was returned): order revoked, premium ends now. */
export async function revokeOrder(o: PayOrder): Promise<void> {
  const { db, paths } = fb();
  const batch = writeBatch(db);
  batch.update(doc(db, paths.siteOrders, o.id), { status: 'revoked' });
  const u = await getDoc(doc(db, paths.users, o.userId));
  if (u.exists() && u.get('lastOrderId') === o.id) {
    batch.update(doc(db, paths.users, o.userId), {
      subscriptionPlan: 'basic',
      subscriptionStatus: 'active',
      subscriptionExpiresAt: Timestamp.fromMillis(Date.now()),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}
