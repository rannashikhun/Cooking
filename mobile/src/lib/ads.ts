/**
 * Ads, web preview version. A browser has no Google Mobile Ads, so the
 * preview shows a stand-in card where each ad would appear (see AdPreviewHost).
 * The real version is ads.native.ts.
 */
import { INTERSTITIAL_EVERY } from './membership';
import { recordAdUnlock } from './adUnlock';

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

export type RewardResult = 'earned' | 'closed' | 'unavailable' | 'preview' | 'not_saved';

/** Shows the stand-in rewarded ad; once it is watched, the recipe is opened for this person, as in the app. */
export function showRewardedForRecipe(uid: string, recipeId: string): Promise<RewardResult> {
  return new Promise((resolve) => {
    if (!host) return resolve('unavailable');
    host('rewarded', (watched) => {
      if (!watched) return resolve('closed');
      recordAdUnlock(uid, recipeId).then((ok) => resolve(ok ? 'earned' : 'not_saved'));
    });
  });
}
