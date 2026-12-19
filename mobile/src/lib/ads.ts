/**
 * Ads, web preview version. A browser has no Google Mobile Ads, so the
 * preview shows a stand-in card where each ad would appear (see AdPreviewHost).
 * The real version is ads.native.ts.
 */
import { INTERSTITIAL_EVERY } from './membership';

type Listener = (kind: 'interstitial' | 'rewarded', done: (watched: boolean) => void) => void;
let host: Listener | null = null;

/** Used by AdPreviewHost (web only) to show the stand-in full-screen ad. */
export function setAdPreviewHost(l: Listener | null) {
  host = l;
}

export async function initAds(): Promise<void> {}

let opens = 0;
/** Counts a recipe opening; every INTERSTITIAL_EVERY-th one shows a full-screen ad. */
export function noteRecipeOpenForAds(): void {
  opens += 1;
  if (opens % INTERSTITIAL_EVERY === 0) host?.('interstitial', () => {});
}

export type RewardResult = 'earned' | 'closed' | 'unavailable' | 'preview';

/** Shows a rewarded ad that, once watched, opens this premium recipe (the server records it). */
export function showRewardedForRecipe(_uid: string, _recipeId: string): Promise<RewardResult> {
  return new Promise((resolve) => {
    if (!host) return resolve('unavailable');
    host('rewarded', (watched) => resolve(watched ? 'preview' : 'closed'));
  });
}
