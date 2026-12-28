/**
 * Google AdMob (Android). Release builds (preview APK and Play AAB) show the real
 * ad units; only dev builds use Google's test units. Ids can still be overridden
 * from appConfig/main > ads (lib/adSettings.ts), else the built-in real units.
 * - asks for consent first where the law needs it (Google's own UMP form),
 * - full-screen ad after every few recipe openings,
 * - rewarded ad that opens one premium recipe; once the ad is watched the app
 *   itself writes adUnlocks/{uid} (recordAdUnlock), and the Firestore rules cap
 *   how many a day (appConfig/main adUnlocksPerDay). The free Spark plan has no
 *   Cloud Functions, so there is no server-side check of the reward yet.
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
import { getAdSettings } from './adSettings';
import { recordAdUnlock } from './adUnlock';

/** The ad unit to ask Google for: the real unit in release builds, Google's test unit in dev builds. */
export function adUnit(kind: 'banner' | 'interstitial' | 'rewarded' | 'native'): string {
  const s = getAdSettings();
  const real = { banner: s.bannerId, interstitial: s.interstitialId, rewarded: s.rewardedId, native: s.nativeId }[kind];
  if (!__DEV__ && real) return real;
  return { banner: TestIds.ADAPTIVE_BANNER, interstitial: TestIds.INTERSTITIAL, rewarded: TestIds.REWARDED, native: TestIds.NATIVE }[kind];
}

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
  const ad = InterstitialAd.createForAdRequest(adUnit('interstitial'));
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
/** Counts a recipe opening; every interstitialEvery-th one shows a full-screen ad. */
export function noteRecipeOpenForAds(): void {
  const every = getAdSettings().interstitialEvery;
  if (every <= 0) return;
  opens += 1;
  if (opens % every !== 0) return;
  if (interstitial && interstitialLoaded) {
    interstitial.show().catch(() => {});
  } else {
    // Not ready this time; try on the next opening instead.
    opens -= 1;
  }
}

export type RewardResult = 'earned' | 'closed' | 'unavailable' | 'preview' | 'not_saved';

/** Shows a rewarded ad that, once watched, opens this premium recipe (the app records it in adUnlocks). */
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
    const ad = RewardedAd.createForAdRequest(adUnit('rewarded'), {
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
