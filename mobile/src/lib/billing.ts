/**
 * Google Play Billing, web preview version. There is no Google Play in a
 * browser, so this shows example prices (monthly = the site's plan price,
 * yearly = 10 months) and buying only explains that it works in the app.
 * The real version is billing.native.ts (Metro picks it on Android).
 */
import { PLAY_BASE_PLAN_IDS, PLAY_PRODUCT_IDS, PLAY_TRIAL_DAYS, YEARLY_MONTHS_PRICE, type PaidTier, type PlayOffer } from './membership';
import { toBengaliDigits } from './format';

export const billingSupported = false;

export async function loadPlayOffers(examplePrices: Record<PaidTier, number>): Promise<PlayOffer[]> {
  const out: PlayOffer[] = [];
  (['standard', 'pro'] as PaidTier[]).forEach((tier) => {
    const monthly = examplePrices[tier] || 0;
    (['monthly', 'yearly'] as const).forEach((period) => {
      const amount = period === 'yearly' ? monthly * YEARLY_MONTHS_PRICE : monthly;
      out.push({
        tier,
        period,
        productId: PLAY_PRODUCT_IDS[tier],
        basePlanId: PLAY_BASE_PLAN_IDS[period],
        offerToken: '',
        priceLabel: amount > 0 ? `৳${toBengaliDigits(amount.toLocaleString('en-US'))}` : '',
        trialDays: tier === 'pro' ? PLAY_TRIAL_DAYS : 0,
        example: true,
      });
    });
  });
  return out;
}

export type PurchaseStart = 'started' | 'unavailable' | 'cancelled' | 'error';

export async function startPlayPurchase(_offer: PlayOffer, _uid: string): Promise<PurchaseStart> {
  return 'unavailable';
}

export interface PurchaseEvents {
  onActivated: (tier: 'standard' | 'pro' | undefined) => void;
  onPending: () => void;
  onFailed: (message: string) => void;
}

/** Listens for finished purchases and sends them to the server. Returns a stop function. */
export function watchPlayPurchases(_uid: string, _events: PurchaseEvents): () => void {
  return () => {};
}

export async function restorePlayPurchases(_uid: string): Promise<number> {
  return 0;
}

export async function openPlaySubscriptions(_productId?: string): Promise<void> {}
