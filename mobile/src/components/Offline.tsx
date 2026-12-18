import { Ionicons } from '@expo/vector-icons';
import NetInfo, { useNetInfo } from '@react-native-community/netinfo';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { BrandMark } from './Brand';
import { T } from './ui';

/** True only when the phone says for sure that there is no internet. */
export function useOffline() {
  const net = useNetInfo();
  return net.isConnected === false || (net.isConnected === true && net.isInternetReachable === false);
}

/**
 * The offline page. When nothing has loaded yet and there is no internet,
 * it covers the app; when recipes are already on the phone it shows a slim
 * strip at the top instead, so the person can keep reading.
 */
export function OfflineGate() {
  const offline = useOffline();
  const { recipes } = useData();
  if (!offline) return null;
  return recipes.length ? <OfflineStrip /> : <OfflinePage />;
}

function OfflineStrip() {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 58, left: 0, right: 0, alignItems: 'center', zIndex: 50 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#2C2723', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, opacity: 0.94 }}>
        <Ionicons name="cloud-offline-outline" size={15} color="#FFF" />
        <T size={12.5} color="#FFF">
          ইন্টারনেট নেই, আগের দেখা রেসিপি দেখানো হচ্ছে
        </T>
      </View>
    </View>
  );
}

export function OfflinePage() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [checking, setChecking] = useState(false);
  const retry = async () => {
    setChecking(true);
    await NetInfo.refresh().catch(() => {});
    setTimeout(() => setChecking(false), 900);
  };
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 900, backgroundColor: '#FCFBF8', paddingTop: insets.top + 18, paddingBottom: insets.bottom + 18, paddingHorizontal: 28 }}>
      <View style={{ alignItems: 'center' }}>
        <BrandMark compact />
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        <View style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: '#F1F6EF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.primary + '22' }}>
          <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="cloud-offline-outline" size={40} color={colors.primary} />
          </View>
        </View>
        <T bold size={21} center>
          ইন্টারনেট সংযোগ নেই
        </T>
        <T muted center size={14.5} style={{ lineHeight: 24 }}>
          রান্নাঘর সাজাতে ইন্টারনেট লাগবে। ওয়াই-ফাই বা মোবাইল ডাটা চালু আছে কি না দেখে আবার চেষ্টা করুন।
        </T>
        <Pressable
          onPress={retry}
          disabled={checking}
          style={({ pressed }) => ({ marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primary, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999, opacity: pressed ? 0.85 : 1 })}
        >
          {checking ? <ActivityIndicator size="small" color="#FFF" /> : <Ionicons name="refresh" size={18} color="#FFF" />}
          <T bold color="#FFF">
            আবার চেষ্টা করুন
          </T>
        </Pressable>
      </View>
      <T center size={12} color="#938C82">
        সংযোগ ফিরলে অ্যাপ নিজে থেকেই চালু হবে
      </T>
    </View>
  );
}
