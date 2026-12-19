/**
 * Google AdMob settings. While `useTestAds` is true (or the app is a debug
 * build) the app shows only Google's test ads, which are safe to tap.
 * After making the AdMob account (see store/BILLING_AND_ADS.md):
 *   1. put the real app id in app.json (react-native-google-mobile-ads > androidAppId),
 *   2. put the three real ad unit ids below,
 *   3. set useTestAds to false.
 */
export const ADMOB = {
  useTestAds: true,
  /** Google's test app id; app.json holds the same value. */
  androidAppId: 'ca-app-pub-3940256099942544~3347511713',
  bannerUnitId: '',
  interstitialUnitId: '',
  rewardedUnitId: '',
};
