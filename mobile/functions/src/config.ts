/**
 * Settings shared with the app (keep in step with mobile/src/lib/membership.ts).
 */
export const REGION = 'asia-south1';
export const PACKAGE_NAME = 'com.rannashikhun.app';
/** Firestore database the site and app use (not the default one). */
export const DATABASE_ID = 'ai-studio-4db24193-56bc-4d6e-aace-0daba88069a3';
/** Pub/Sub topic that Google Play sends Real-time developer notifications to. */
export const RTDN_TOPIC = 'play-billing';

export type PaidTier = 'standard' | 'pro';
export const PRODUCT_TIERS: Record<string, PaidTier> = {
  standard_membership: 'standard',
  pro_membership: 'pro',
};
export const YEARLY_BASE_PLAN = 'yearly';

export const STANDARD_MONTHLY_PREMIUM = 10;
export const PRO_PREMIUM_QUOTA = 500;
export const MAX_PREMIUM_QUOTA = 500;
export const AD_UNLOCKS_PER_DAY = 3;

/** Today's date in Bangladesh (YYYY-MM-DD). */
export function dhakaDay(now = Date.now()): string {
  return new Date(now + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
