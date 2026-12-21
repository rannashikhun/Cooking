import { getSubscriptionExpiresMillis, isPaidPlanActive } from './service';
import type { UserProfile } from './types';
import { getAdUnlocksPerDay } from './limits';

/**
 * Who may open what. The app sells nothing: premium recipes open for accounts
 * whose premium access is active on the account itself (set by the admin), for
 * one recipe at a time after a rewarded ad, and for admins.
 * guest = not logged in, free = logged in without premium access,
 * standard / pro = the account's premium level.
 */
export type PremiumLevel = 'standard' | 'pro';
export type AccessTier = 'guest' | 'free' | PremiumLevel | 'admin';

/** How many favourite recipes are kept on the phone for reading offline. */
export const OFFLINE_LIMITS: Record<'guest' | 'free' | PremiumLevel, number> = {
  guest: 5,
  free: 10,
  standard: 30,
  pro: 100,
};

export function accessTier(user: UserProfile | null): AccessTier {
  if (!user) return 'guest';
  if (user.role === 'admin') return 'admin';
  if (!isPaidPlanActive(user)) return 'free';
  return user.subscriptionPlan === 'pro' ? 'pro' : 'standard';
}

/** True for accounts that see no ads (premium access or admin). */
export function hasPremiumAccess(user: UserProfile | null): boolean {
  const t = accessTier(user);
  return t !== 'guest' && t !== 'free';
}

export function offlineLimit(user: UserProfile | null): number {
  const t = accessTier(user);
  return t === 'admin' ? 9999 : OFFLINE_LIMITS[t];
}

export function levelLabel(t: PremiumLevel): string {
  return t === 'pro' ? 'প্রো' : 'স্ট্যান্ডার্ড';
}

/** Today's date in Bangladesh (YYYY-MM-DD), the day the ad-unlock count belongs to. */
export function dhakaDay(now = Date.now()): string {
  return new Date(now + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function adUnlocksLeftToday(a: { day: string; dayCount: number }): number {
  const used = a.day === dhakaDay() ? a.dayCount : 0;
  return Math.max(0, getAdUnlocksPerDay() - used);
}

export function premiumExpiresMs(user: UserProfile | null): number | null {
  return user ? getSubscriptionExpiresMillis(user.subscriptionExpiresAt) : null;
}
