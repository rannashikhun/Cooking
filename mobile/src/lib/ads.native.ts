/**
 * Google AdMob (Android). Test ads until lib/adConfig.ts says otherwise.
 * - asks for consent first where the law needs it (Google's own UMP form),
 * - full-screen ad after every few recipe openings,
 * - rewarded ad that opens one premium recipe; the reward is checked by the
 *   server (AdMob server-side verification -> admobRewardCheck function),
 *   which writes adUnlocks/{uid}. The app never unlocks on its own.
 */
import mobileAds, {
  AdEventType,
  AdsConsent,
  InterstitialAd,
  MaxAdContentRating,
  RewardedAd,
  RewardedAdEventType,
  TestIds,
} from 'react-native-google-mobile-ads';
import { ADMOB } from './adConfig';
import { INTERSTITIAL_EVERY } from './membership';
import { recordAdUnlock } from './adUnlock';

const useTest = __DEV__ || ADMOB.useTestAds;
export const AD_UNITS = {
  banner: useTest || !ADMOB.bannerUnitId ? TestIds.ADAPTIVE_BANNER : ADMOB.bannerUnitId,
  interstitial: useTest || !ADMOB.interstitialUnitId ? TestIds.INTERSTITIAL : ADMOB.interstitialUnitId,
  rewarded: useTest || !ADMOB.rewardedUnitId ? TestIds.REWARDED : ADMOB.rewardedUnitId,
};

export function setAdPreviewHost(_l: unknown) {}

let ready: Promise<boolean> | null = null;
let canRequest = false;

export function adsReady(): boolean {
  return canRequest;
}

export function initAds(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      try {
        await AdsConsent.gatherConsent();
      } catch {
        // No consent form needed or it could not load; Google decides below.
      }
      try {
        canRequest = (await AdsConsent.getConsentInfo()).canRequestAds;
      } catch {
        canRequest = true;
      }
      if (!canRequest) return false;
      await mobileAds().setRequestConfiguration({
        maxAdContentRating: MaxAdContentRating.PG,
        tagForChildDirectedTreatment: false,
        tagForUnderAgeOfConsent: false,
      });
      await mobileAds().initialize();
      loadInterstitial();
      return true;
    })().catch(() => false);
  }
  return ready.then(() => undefined);
}

let interstitial: InterstitialAd | null = null;
let interstitialLoaded = false;

function loadInterstitial() {
  if (!canRequest) return;
  interstitialLoaded = false;
  const ad = InterstitialAd.createForAdRequest(AD_UNITS.interstitial);
  ad.addAdEventListener(AdEventType.LOADED, () => {
    interstitialLoaded = true;
  });
  ad.addAdEventListener(AdEventType.CLOSED, () => {
    interstitialLoaded = false;
    setTimeout(loadInterstitial, 1000);
  });
  ad.addAdEventListener(AdEventType.ERROR, () => {
    interstitialLoaded = false;
    setTimeout(loadInterstitial, 60_000);
  });
  ad.load();
  interstitial = ad;
}

let opens = 0;
/** Counts a recipe opening; every INTERSTITIAL_EVERY-th one shows a full-screen ad. */
export function noteRecipeOpenForAds(): void {
  opens += 1;
  if (opens % INTERSTITIAL_EVERY !== 0) return;
  if (interstitial && interstitialLoaded) {
    interstitial.show().catch(() => {});
  } else {
    // Not ready this time; try on the next opening instead.
    opens -= 1;
  }
}

export type RewardResult = 'earned' | 'closed' | 'unavailable' | 'preview' | 'not_saved';

/** Shows a rewarded ad that, once watched, opens this premium recipe (the server records it). */
export async function showRewardedForRecipe(uid: string, recipeId: string): Promise<RewardResult> {
  await initAds();
  if (!canRequest) return 'unavailable';
  return new Promise((resolve) => {
    let earned = false;
    let done = false;
    const finish = (r: RewardResult) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      unsubs.forEach((u) => u());
      resolve(r);
    };
    const ad = RewardedAd.createForAdRequest(AD_UNITS.rewarded, {
      serverSideVerificationOptions: { userId: uid, customData: recipeId },
    });
    const unsubs = [
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
        ad.show().catch(() => finish('unavailable'));
      }),
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      }),
      ad.addAdEventListener(AdEventType.CLOSED, () => {
        if (!earned) return finish('closed');
        recordAdUnlock(uid, recipeId).then((ok) => finish(ok ? 'earned' : 'not_saved'));
      }),
      ad.addAdEventListener(AdEventType.ERROR, () => finish('unavailable')),
    ];
    const timer = setTimeout(() => {
      if (!earned) finish('unavailable');
    }, 20_000);
    ad.load();
  });
}
