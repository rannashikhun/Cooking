import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useShowAds } from '../hooks/useShowAds';
import { T } from './ui';

/** Web preview: a stand-in showing where the Google banner ad sits in the app. */
export function AdBanner({ style }: { style?: StyleProp<ViewStyle> }) {
  const show = useShowAds();
  if (!show) return null;
  return (
    <View
      style={[
        {
          marginVertical: 12,
          marginHorizontal: 16,
          height: 58,
          borderRadius: 10,
          borderWidth: 1,
          borderStyle: 'dashed',
          borderColor: '#CFC8BA',
          backgroundColor: '#F4F1EA',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 6,
        },
        style,
      ]}
    >
      <Ionicons name="megaphone-outline" size={16} color="#8A8174" />
      <T size={12.5} color="#8A8174">এখানে Google বিজ্ঞাপন (ব্যানার) থাকবে</T>
    </View>
  );
}
