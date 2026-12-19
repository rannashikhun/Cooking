import React, { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { useShowAds } from '../hooks/useShowAds';
import { AD_UNITS, adsReady } from '../lib/ads.native';

/** A Google banner ad under a list. Members and admins never see it. */
export function AdBanner({ style }: { style?: StyleProp<ViewStyle> }) {
  const show = useShowAds();
  const [failed, setFailed] = useState(false);
  if (!show || failed || !adsReady()) return null;
  return (
    <View style={[{ alignItems: 'center', marginVertical: 12 }, style]}>
      <BannerAd unitId={AD_UNITS.banner} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} onAdFailedToLoad={() => setFailed(true)} />
    </View>
  );
}
