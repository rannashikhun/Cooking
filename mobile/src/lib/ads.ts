/**
 * Ads, web preview version. A browser has no Google Mobile Ads, so the
 * preview shows a stand-in card where each ad would appear (see AdPreviewHost).
 * The real version is ads.native.ts.
 */
import { getAdSettings } from './adSettings';
import { recordAdUnlock } from './adUnlock';

type Listener = (kind: 'interstitial' | 'rewarded', done: (watched: boolean) => void) => void;
let host: Listener | null = null;

/** Used by AdPreviewHost (web only) to show the stand-in full-screen ad. */
export function setAdPreviewHost(l: Listener | null) {
  host = l;
}

export async function initAds(): Promise<void> {}

export function adsReady(): boolean {
  return true;
}

let opens = 0;
/** Counts a recipe opening; every interstitialEvery-th one shows a full-screen ad. */
export function noteRecipeOpenForAds(): void {
  const every = getAdSettings().interstitialEvery;
  if (every <= 0) return;
  opens += 1;
  if (opens % every === 0) host?.('interstitial', () => {});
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
