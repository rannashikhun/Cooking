import React from 'react';
import { Image, Text, View } from 'react-native';
import { NativeAdView, NativeAsset, NativeAssetType, NativeMediaView, useNativeAd } from 'react-native-google-mobile-ads';
import { useShowAds } from '../hooks/useShowAds';
import { adUnit, adsReady } from '../lib/ads.native';
import { getAdSettings } from '../lib/adSettings';
import { T } from './ui';

/** Is a list ad due after the card at this index? (every nativeEvery cards, set in the admin app) */
export function adDueAfter(index: number): boolean {
  const every = getAdSettings().nativeEvery;
  return every > 0 && (index + 1) % every === 0;
}

function NativeCard() {
  const { status, nativeAd } = useNativeAd({ adUnitId: adUnit('native'), autoLoad: adsReady() });
  if (status !== 'loaded' || !nativeAd) return null;
  return (
    <NativeAdView
      nativeAd={nativeAd}
      style={{ marginHorizontal: 16, marginBottom: 14, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECE7DE', overflow: 'hidden' }}
    >
      <NativeMediaView resizeMode="cover" style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: '#F4F1EA' }} />
      <View style={{ padding: 12, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {nativeAd.icon ? (
            <NativeAsset assetType={NativeAssetType.ICON}>
              <Image source={{ uri: nativeAd.icon.url }} style={{ width: 28, height: 28, borderRadius: 6 }} />
            </NativeAsset>
          ) : null}
          <NativeAsset assetType={NativeAssetType.HEADLINE}>
            <Text numberOfLines={1} style={{ flex: 1, fontSize: 15, fontWeight: '700', color: '#1F2937' }}>
              {nativeAd.headline}
            </Text>
          </NativeAsset>
          <View style={{ backgroundColor: '#F4C430', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 }}>
            <T size={10.5} bold color="#3A2A00">
              বিজ্ঞাপন
            </T>
          </View>
        </View>
        {nativeAd.body ? (
          <NativeAsset assetType={NativeAssetType.BODY}>
            <Text numberOfLines={2} style={{ fontSize: 13, color: '#6B7280' }}>
              {nativeAd.body}
            </Text>
          </NativeAsset>
        ) : null}
        {nativeAd.callToAction ? (
          <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF', textAlign: 'center', backgroundColor: '#1F2937', borderRadius: 10, paddingVertical: 8, overflow: 'hidden' }}>
              {nativeAd.callToAction}
            </Text>
          </NativeAsset>
        ) : null}
      </View>
    </NativeAdView>
  );
}

/** A Google native ad that sits between recipe cards. Premium accounts and admins never see it. */
export function AdInList({ index }: { index: number }) {
  const show = useShowAds();
  if (!show || !adDueAfter(index)) return null;
  return <NativeCard />;
}
