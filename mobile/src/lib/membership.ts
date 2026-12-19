import { getSubscriptionExpiresMillis, isPaidPlanActive } from './service';
import type { UserProfile } from './types';

/**
 * Membership in the app is sold only through Google Play Billing.
 *
 * Google Play Console setup (Monetize > Subscriptions), see store/BILLING_AND_ADS.md:
 *   product "standard_membership"  base plans "monthly" (1 month) and "yearly" (1 year)
 *   product "pro_membership"       base plans "monthly" and "yearly",
 *                                  each with offer "pro-free-week" (7-day free trial, new customers only)
 * Prices are set in Play Console; the app shows Google Play's own price.
 * The free tier ("বেসিক") is the ordinary account: free recipes, ads, ad-unlocks.
 */
export type PaidTier = 'standard' | 'pro';
export type BillingPeriod = 'monthly' | 'yearly';
export type MemberTier = 'guest' | 'free' | PaidTier | 'admin';

export const PLAY_PRODUCT_IDS: Record<PaidTier, string> = {
  standard: 'standard_membership',
  pro: 'pro_membership',
};
export const PLAY_BASE_PLAN_IDS: Record<BillingPeriod, string> = { monthly: 'monthly', yearly: 'yearly' };
export const PLAY_TRIAL_OFFER_ID = 'pro-free-week';
export const PLAY_TRIAL_DAYS = 7;

/** Yearly price = this many months (two months free). */
export const YEARLY_MONTHS_PRICE = 10;

/** Premium recipes a free (logged-in) member can open by watching an ad, per day (Asia/Dhaka). */
export const AD_UNLOCKS_PER_DAY = 3;
/** A full-screen ad after every this-many recipe opens (never inside the step viewer). */
export const INTERSTITIAL_EVERY = 3;

/** How many favourite recipes are kept on the phone for reading offline. */
export const OFFLINE_LIMITS: Record<'guest' | 'free' | PaidTier, number> = {
  guest: 5,
  free: 10,
  standard: 30,
  pro: 100,
};

/** Premium recipes per month on Standard when the site's plan has no recipeLimit. */
export const STANDARD_MONTHLY_PREMIUM = 10;
/** Pro opens every premium recipe; the server stores this as the quota. */
export const PRO_PREMIUM_QUOTA = 500;

export function memberTier(user: UserProfile | null): MemberTier {
  if (!user) return 'guest';
  if (user.role === 'admin') return 'admin';
  if (!isPaidPlanActive(user)) return 'free';
  return user.subscriptionPlan === 'pro' ? 'pro' : 'standard';
}

export function offlineLimit(user: UserProfile | null): number {
  const t = memberTier(user);
  return t === 'admin' ? 9999 : OFFLINE_LIMITS[t];
}

export function tierLabel(t: PaidTier): string {
  return t === 'pro' ? 'প্রো' : 'স্ট্যান্ডার্ড';
}

/** Today's date in Bangladesh (YYYY-MM-DD), the day the ad-unlock count belongs to. */
export function dhakaDay(now = Date.now()): string {
  return new Date(now + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function adUnlocksLeftToday(a: { day: string; dayCount: number }): number {
  const used = a.day === dhakaDay() ? a.dayCount : 0;
  return Math.max(0, AD_UNLOCKS_PER_DAY - used);
}

export function membershipExpiresMs(user: UserProfile | null): number | null {
  return user ? getSubscriptionExpiresMillis(user.subscriptionExpiresAt) : null;
}

/** One way to buy: a tier, a period, and what Google Play says it costs. */
export interface PlayOffer {
  tier: PaidTier;
  period: BillingPeriod;
  productId: string;
  basePlanId: string;
  /** Token Google Play needs to buy this base plan (or its trial offer). */
  offerToken: string;
  /** Google Play's price for the paid period, e.g. "৳200.00". */
  priceLabel: string;
  /** Free days before the first charge, 0 when this person can't get the trial. */
  trialDays: number;
  /** True in the web preview, where prices are examples, not Google Play's. */
  example?: boolean;
}
