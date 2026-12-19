/**
 * Google Play Billing (Android). Uses expo-iap.
 * Flow: the person picks a plan -> Google Play's own sheet takes payment ->
 * the purchase comes back here -> we send its token to the server
 * (verifyPlayPurchase), which checks it with Google, turns the plan on in
 * Firestore and acknowledges it -> we finish the transaction.
 * Renewals, cancels and refunds reach the server from Google directly
 * (Real-time developer notifications), so nothing else is needed here.
 */
import {
  deepLinkToSubscriptions,
  ErrorCode,
  fetchProducts,
  finishTransaction,
  getAvailablePurchases,
  initConnection,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
  type Purchase,
  type ProductSubscriptionAndroid,
} from 'expo-iap';
import { PLAY_BASE_PLAN_IDS, PLAY_PRODUCT_IDS, PLAY_TRIAL_OFFER_ID, type BillingPeriod, type PaidTier, type PlayOffer } from './membership';
import { verifyPlayPurchase } from './serverCalls';

export const billingSupported = true;
const PACKAGE = 'com.rannashikhun.app';

let connected: Promise<boolean> | null = null;
function connect(): Promise<boolean> {
  if (!connected) {
    connected = initConnection()
      .then(() => true)
      .catch(() => {
        connected = null;
        return false;
      });
  }
  return connected;
}

const tierOf = (productId: string): PaidTier | null =>
  productId === PLAY_PRODUCT_IDS.pro ? 'pro' : productId === PLAY_PRODUCT_IDS.standard ? 'standard' : null;

function daysOf(isoPeriod: string): number {
  // ISO 8601 period such as P7D, P1W, P1M.
  const m = /^P(\d+)([DWMY])$/.exec(isoPeriod || '');
  if (!m) return 0;
  const n = Number(m[1]);
  return m[2] === 'D' ? n : m[2] === 'W' ? n * 7 : m[2] === 'M' ? n * 30 : n * 365;
}

export async function loadPlayOffers(_examplePrices: Record<PaidTier, number>): Promise<PlayOffer[]> {
  if (!(await connect())) return [];
  const products = (await fetchProducts({ skus: Object.values(PLAY_PRODUCT_IDS), type: 'subs' })) || [];
  const out: PlayOffer[] = [];
  for (const raw of products) {
    const p = raw as ProductSubscriptionAndroid;
    const tier = tierOf(p.id);
    if (!tier || !Array.isArray(p.subscriptionOffers)) continue;
    (['monthly', 'yearly'] as BillingPeriod[]).forEach((period) => {
      const basePlanId = PLAY_BASE_PLAN_IDS[period];
      const offers = p.subscriptionOffers.filter((o) => o.basePlanIdAndroid === basePlanId && o.offerTokenAndroid);
      if (!offers.length) return;
      // Google lists the trial only to people who may still get it.
      const trial = tier === 'pro' ? offers.find((o) => o.id === PLAY_TRIAL_OFFER_ID) : undefined;
      const base = offers.find((o) => !o.id || o.id === basePlanId) || offers[0];
      const chosen = trial || base;
      const phases = chosen.pricingPhasesAndroid?.pricingPhaseList || [];
      const paid = phases.find((ph) => Number(ph.priceAmountMicros) > 0) || phases[phases.length - 1];
      const free = phases.find((ph) => Number(ph.priceAmountMicros) === 0);
      out.push({
        tier,
        period,
        productId: p.id,
        basePlanId,
        offerToken: chosen.offerTokenAndroid || '',
        priceLabel: paid?.formattedPrice || chosen.displayPrice || '',
        trialDays: trial && free ? daysOf(free.billingPeriod) : 0,
      });
    });
  }
  return out;
}

export type PurchaseStart = 'started' | 'unavailable' | 'cancelled' | 'error';

export async function startPlayPurchase(offer: PlayOffer, uid: string): Promise<PurchaseStart> {
  if (!offer.offerToken || !(await connect())) return 'unavailable';
  try {
    await requestPurchase({
      type: 'subs',
      request: {
        google: {
          skus: [offer.productId],
          subscriptionOffers: [{ sku: offer.productId, offerToken: offer.offerToken }],
          // Lets the server tie the purchase to this account (a Firebase user id, no personal data).
          obfuscatedAccountId: uid,
        },
      },
    });
    return 'started';
  } catch (e) {
    return (e as { code?: string })?.code === ErrorCode.UserCancelled ? 'cancelled' : 'error';
  }
}

export interface PurchaseEvents {
  onActivated: (tier: 'standard' | 'pro' | undefined) => void;
  onPending: () => void;
  onFailed: (message: string) => void;
}

const handled = new Set<string>();

async function settle(p: Purchase): Promise<{ ok: boolean; tier?: 'standard' | 'pro'; message?: string }> {
  const token = p.purchaseToken || '';
  if (!token || !tierOf(p.productId)) return { ok: false };
  const res = await verifyPlayPurchase(token, p.productId);
  if (res.ok) await finishTransaction({ purchase: p, isConsumable: false }).catch(() => {});
  return res;
}

/** Listens for finished purchases and sends them to the server. Returns a stop function. */
export function watchPlayPurchases(_uid: string, events: PurchaseEvents): () => void {
  let stopped = false;
  const sub = purchaseUpdatedListener(async (p) => {
    const token = p.purchaseToken || '';
    if (stopped || !token || handled.has(token)) return;
    if (p.purchaseState === 'pending') return events.onPending();
    handled.add(token);
    try {
      const res = await settle(p);
      if (res.ok) events.onActivated(res.tier);
      else {
        handled.delete(token);
        events.onFailed(res.message || '');
      }
    } catch {
      handled.delete(token);
      events.onFailed('');
    }
  });
  const err = purchaseErrorListener((e) => {
    if (stopped || e.code === ErrorCode.UserCancelled) return;
    events.onFailed(e.message || '');
  });
  connect().catch(() => {});
  return () => {
    stopped = true;
    sub.remove();
    err.remove();
  };
}

/** Sends every membership Google Play still holds for this phone to the server again. */
export async function restorePlayPurchases(_uid: string): Promise<number> {
  if (!(await connect())) return 0;
  const list = (await getAvailablePurchases()) || [];
  let ok = 0;
  for (const p of list) {
    if (!tierOf(p.productId)) continue;
    try {
      if ((await settle(p)).ok) ok += 1;
    } catch {
      // Try the rest.
    }
  }
  return ok;
}

/** Opens Google Play's own subscriptions page, where the person changes or cancels. */
export async function openPlaySubscriptions(productId?: string): Promise<void> {
  await connect();
  await deepLinkToSubscriptions({ packageNameAndroid: PACKAGE, skuAndroid: productId || null }).catch(() => {});
}
