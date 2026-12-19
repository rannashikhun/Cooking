import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { setAdPreviewHost } from '../lib/ads';
import { toBengaliDigits } from '../lib/format';
import { T } from './ui';

type Showing = { kind: 'interstitial' | 'rewarded'; done: (watched: boolean) => void } | null;

/**
 * Web preview only: a stand-in for Google's full-screen ads, so the preview
 * shows when they appear. In the app, Google draws the real ad.
 */
export function AdPreviewHost() {
  const [ad, setAd] = useState<Showing>(null);
  const [left, setLeft] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setAdPreviewHost((kind, done) => {
      setAd({ kind, done });
      setLeft(kind === 'rewarded' ? 5 : 3);
    });
    return () => setAdPreviewHost(null);
  }, []);

  useEffect(() => {
    if (!ad) return;
    timer.current = setInterval(() => setLeft((n) => (n > 0 ? n - 1 : 0)), 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [ad]);

  if (!ad) return null;
  const close = () => {
    const watched = left === 0;
    const d = ad.done;
    setAd(null);
    d(watched);
  };
  const rewarded = ad.kind === 'rewarded';
  return (
    <Modal transparent animationType="fade" visible onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: 'rgba(17,17,17,0.92)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Pressable onPress={close} hitSlop={12} style={{ position: 'absolute', top: 24, right: 20, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
          <T size={12.5} color="#FFF">{left > 0 ? `${toBengaliDigits(left)} সেকেন্ড` : 'বন্ধ করুন'}</T>
          <Ionicons name="close" size={16} color="#FFF" />
        </Pressable>
        <MaterialCommunityIcons name={rewarded ? 'gift-outline' : 'television-play'} size={56} color="#F4C430" />
        <T bold size={19} center color="#FFF" style={{ marginTop: 14 }}>
          {rewarded ? 'পুরস্কারসহ বিজ্ঞাপন' : 'পুরো পর্দার বিজ্ঞাপন'}
        </T>
        <T size={13.5} center color="rgba(255,255,255,0.8)" style={{ marginTop: 8, lineHeight: 22 }}>
          {rewarded
            ? 'প্রিভিউ: অ্যাপে এখানে Google-এর ভিডিও বিজ্ঞাপন চলবে। শেষ পর্যন্ত দেখলে প্রিমিয়াম রেসিপিটি খুলে যাবে।'
            : 'প্রিভিউ: অ্যাপে কয়েকটা রেসিপি খোলার পর এখানে Google-এর বিজ্ঞাপন দেখাবে।'}
        </T>
      </View>
    </Modal>
  );
}
