/**
 * Settings shared with the app (keep in step with mobile/src/lib/access.ts).
 */
export const REGION = 'asia-south1';
/** Firestore database of the ranna-shikhun-app project (the default one). */
export const DATABASE_ID = '(default)';
export const AD_UNLOCKS_PER_DAY = 3;

/** Today's date in Bangladesh (YYYY-MM-DD). */
export function dhakaDay(now = Date.now()): string {
  return new Date(now + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
