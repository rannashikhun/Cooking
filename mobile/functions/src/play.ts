import { createHash } from 'node:crypto';
import { GoogleAuth } from 'google-auth-library';
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { MAX_PREMIUM_QUOTA, PACKAGE_NAME, PRO_PREMIUM_QUOTA, PRODUCT_TIERS, STANDARD_MONTHLY_PREMIUM, YEARLY_BASE_PLAN, type PaidTier } from './config';

/**
 * Google Play Developer API (subscriptionsv2). The functions' service account
 * must be invited in Play Console (Users and permissions) with permission to
 * view financial data and manage orders and subscriptions.
 */
const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/androidpublisher'] });
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE_NAME}`;

export interface PlaySubscription {
  subscriptionState?: string;
  acknowledgementState?: string;
  linkedPurchaseToken?: string;
  latestOrderId?: string;
  externalAccountIdentifiers?: { obfuscatedExternalAccountId?: string };
  lineItems?: Array<{
    productId?: string;
    expiryTime?: string;
    autoRenewingPlan?: { autoRenewEnabled?: boolean };
    offerDetails?: { basePlanId?: string; offerId?: string };
    offerPhase?: Record<string, unknown>;
  }>;
}

async function call(method: 'GET' | 'POST', url: string, body?: unknown) {
  const client = await auth.getClient();
  const res = await client.request({ url, method, data: body });
  return res.data;
}

export async function getSubscription(token: string): Promise<PlaySubscription> {
  return (await call('GET', `${API}/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`)) as PlaySubscription;
}

export async function acknowledge(productId: string, token: string): Promise<void> {
  await call('POST', `${API}/purchases/subscriptions/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(token)}:acknowledge`, {});
}

export const tokenKey = (token: string) => createHash('sha256').update(token).digest('hex');

const ACTIVE_STATES = new Set(['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD']);
const STATE_NAMES: Record<string, string> = {
  SUBSCRIPTION_STATE_ACTIVE: 'active',
  SUBSCRIPTION_STATE_IN_GRACE_PERIOD: 'grace',
  SUBSCRIPTION_STATE_CANCELED: 'canceled',
  SUBSCRIPTION_STATE_ON_HOLD: 'on_hold',
  SUBSCRIPTION_STATE_PAUSED: 'paused',
  SUBSCRIPTION_STATE_EXPIRED: 'expired',
  SUBSCRIPTION_STATE_PENDING: 'pending',
  SUBSCRIPTION_STATE_PENDING_PURCHASE_CANCELED: 'pending_canceled',
};

const rank = (t: unknown) => (t === 'pro' ? 2 : t === 'standard' ? 1 : 0);
const toMs = (v: unknown): number | null =>
  v instanceof Timestamp ? v.toMillis() : typeof v === 'number' ? v : null;

export interface ApplyResult {
  ok: boolean;
  tier?: PaidTier;
  state?: string;
  message?: string;
}

/**
 * Turns what Google Play says about one purchase into the user's plan, the
 * same fields the website's admin approval writes (subscriptionPlan,
 * subscriptionStatus, subscriptionExpiresAt, premiumRecipeQuota), so the
 * site, the app and the Firestore rules all agree.
 * - a new paid period adds quota (Standard: the site's monthly recipeLimit,
 *   12x for yearly; Pro: every premium recipe);
 * - a later expiry or a higher tier from a site purchase is kept;
 * - a refund, hold or pause ends the access this purchase gave.
 */
export async function applySubscription(db: Firestore, uid: string, token: string, sub: PlaySubscription): Promise<ApplyResult> {
  const line = sub.lineItems?.[0];
  const productId = line?.productId || '';
  const tier = PRODUCT_TIERS[productId];
  if (!tier || !line?.expiryTime) return { ok: false, message: 'unknown product' };

  const expiryMs = Date.parse(line.expiryTime);
  const state = sub.subscriptionState || '';
  const now = Date.now();
  const active = (ACTIVE_STATES.has(state) || state === 'SUBSCRIPTION_STATE_CANCELED') && expiryMs > now;
  const period = line.offerDetails?.basePlanId === YEARLY_BASE_PLAN ? 'yearly' : 'monthly';
  const stateName = STATE_NAMES[state] || 'unknown';

  const planSnap = await db.collection('subscriptionPlans').doc('standard').get();
  const monthly = Number(planSnap.get('recipeLimit')) > 0 ? Math.round(Number(planSnap.get('recipeLimit'))) : STANDARD_MONTHLY_PREMIUM;

  const userRef = db.collection('users').doc(uid);
  const purchaseRef = db.collection('playPurchases').doc(tokenKey(token));
  const memberRef = db.collection('appMemberships').doc(uid);

  await db.runTransaction(async (tx) => {
    const [userSnap, purchaseSnap] = await Promise.all([tx.get(userRef), tx.get(purchaseRef)]);
    if (!userSnap.exists) throw new Error('no user');
    const u = userSnap.data() || {};
    const prevExpiry = purchaseSnap.exists ? Number(purchaseSnap.get('lastExpiryMs')) || 0 : 0;
    const userExpiry = toMs(u.subscriptionExpiresAt);
    const userPaidActive =
      u.subscriptionStatus === 'active' && rank(u.subscriptionPlan) > 0 && (userExpiry === null || userExpiry > now);
    const unlocked = Array.isArray(u.premiumUnlockedRecipeIds) ? u.premiumUnlockedRecipeIds.length : 0;
    const oldQuota = typeof u.premiumRecipeQuota === 'number' ? u.premiumRecipeQuota : 0;

    const patch: Record<string, unknown> = {};
    if (active) {
      const newPeriod = expiryMs > prevExpiry;
      const keepHigher = userPaidActive && rank(u.subscriptionPlan) > rank(tier);
      const planTier = keepHigher ? u.subscriptionPlan : tier;
      const expires = Math.max(expiryMs, userPaidActive && userExpiry ? userExpiry : 0);
      let quota = oldQuota;
      if (planTier === 'pro') quota = PRO_PREMIUM_QUOTA;
      else if (newPeriod) {
        const grant = monthly * (period === 'yearly' ? 12 : 1);
        const remaining = userPaidActive ? Math.max(0, oldQuota - unlocked) : 0;
        quota = Math.min(MAX_PREMIUM_QUOTA, unlocked + remaining + grant);
      }
      Object.assign(patch, {
        subscriptionPlan: planTier,
        subscriptionStatus: 'active',
        subscriptionExpiresAt: Timestamp.fromMillis(expires),
        premiumRecipeQuota: Math.max(quota, unlocked),
      });
    } else if (prevExpiry && userExpiry && userExpiry > now && userExpiry <= prevExpiry) {
      // This purchase was what kept the plan on; it no longer does (refund, hold, pause).
      patch.subscriptionExpiresAt = Timestamp.fromMillis(now);
    }
    if (Object.keys(patch).length) tx.update(userRef, { ...patch, updatedAt: FieldValue.serverTimestamp() });

    tx.set(
      purchaseRef,
      {
        uid,
        productId,
        period,
        state: stateName,
        lastExpiryMs: active ? Math.max(expiryMs, prevExpiry) : prevExpiry,
        latestOrderId: sub.latestOrderId || '',
        linkedPurchaseKey: sub.linkedPurchaseToken ? tokenKey(sub.linkedPurchaseToken) : '',
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    tx.set(memberRef, {
      source: 'google_play',
      tier,
      period,
      state: stateName,
      autoRenewing: line.autoRenewingPlan?.autoRenewEnabled === true,
      inTrial: Boolean(line.offerPhase && 'freeTrial' in line.offerPhase),
      expiresAt: Timestamp.fromMillis(expiryMs),
      productId,
      purchaseKey: tokenKey(token),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  return { ok: active, tier, state: stateName };
}
