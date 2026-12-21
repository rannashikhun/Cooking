import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { useShowAds } from '../hooks/useShowAds';
import { getAdSettings } from '../lib/adSettings';
import { T } from './ui';

/** Is a list ad due after the card at this index? (every nativeEvery cards, set in the admin app) */
export function adDueAfter(index: number): boolean {
  const every = getAdSettings().nativeEvery;
  return every > 0 && (index + 1) % every === 0;
}

/** Web preview: a stand-in showing where the Google native ad sits between recipe cards. */
export function AdInList({ index }: { index: number }) {
  const show = useShowAds();
  if (!show || !adDueAfter(index)) return null;
  return (
    <View
      style={{
        marginHorizontal: 16,
        marginBottom: 14,
        borderRadius: 16,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: '#CFC8BA',
        backgroundColor: '#F4F1EA',
        padding: 16,
        alignItems: 'center',
        gap: 6,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name="megaphone-outline" size={16} color="#8A8174" />
        <T bold size={13} color="#8A8174">বিজ্ঞাপন</T>
      </View>
      <T size={12.5} center color="#8A8174">
        এখানে রেসিপির ফাঁকে Google-এর নেটিভ বিজ্ঞাপন থাকবে
      </T>
    </View>
  );
}
