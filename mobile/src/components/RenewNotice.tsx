import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { formatBengaliDate, toBengaliDigits } from '../lib/format';
import { localStore } from '../lib/localStore';
import { getSubscriptionExpiresMillis } from '../lib/service';
import { T } from './ui';

const DAY = 24 * 60 * 60 * 1000;

/** Where a paid plan stands: null when there is nothing to say. */
export function usePlanRenewal() {
  const { user, playMembership } = useAuth();
  if (!user || user.role === 'admin') return null;
  // A Google Play membership renews by itself; nothing to remind.
  if (playMembership?.autoRenewing && (playMembership.state === 'active' || playMembership.state === 'grace')) return null;
  if (user.subscriptionPlan !== 'standard' && user.subscriptionPlan !== 'pro') return null;
  const exp = getSubscriptionExpiresMillis(user.subscriptionExpiresAt);
  if (exp === null) return null;
  const left = exp - Date.now();
  if (left > 3 * DAY) return null;
  return {
    expired: left <= 0,
    daysLeft: Math.max(0, Math.ceil(left / DAY)),
    expiresAt: exp,
    planLabel: user.subscriptionPlan === 'pro' ? 'প্রো' : 'স্ট্যান্ডার্ড',
  };
}

/**
 * A card that asks a paid member to renew when the month is about to end
 * or has ended. Without renewing, the app treats them as a free member again
 * (recipes they already opened stay open).
 */
export function RenewNotice({ style }: { style?: StyleProp<ViewStyle> }) {
  const { theme } = useAppTheme();
  const info = usePlanRenewal();
  const key = info ? `rs_renew_hidden_${info.expired ? 'x' : 'soon'}_${Math.floor(info.expiresAt / DAY)}_${Math.floor(Date.now() / DAY)}` : '';
  const [hidden, setHidden] = useState(() => (key ? localStore.getItem(key) === '1' : false));
  // With buying switched off (Play Store build) the app says nothing about renewing.
  if (!info || hidden || !theme.purchasesEnabled) return null;
  const canBuy = true;
  const hide = () => {
    setHidden(true);
    localStore.setItem(key, '1');
  };
  const tone = info.expired ? { bg: '#FFF4F1', border: '#F5C9BD', ink: '#B3381C', icon: '#E0583A' } : { bg: '#FFFBEB', border: '#F3DE9A', ink: '#8A5A00', icon: '#C98A00' };
  return (
    <View style={[{ backgroundColor: tone.bg, borderWidth: 1, borderColor: tone.border, borderRadius: 16, padding: 14, gap: 10 }, style]}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: tone.border }}>
          <MaterialCommunityIcons name={info.expired ? 'calendar-remove' : 'calendar-clock'} size={21} color={tone.icon} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T bold size={14.5} color={tone.ink}>
            {info.expired ? `${info.planLabel} প্ল্যানের মেয়াদ শেষ হয়েছে` : `${info.planLabel} প্ল্যানের মেয়াদ শেষ হচ্ছে`}
          </T>
          <T size={12.5} color="#5A5044">
            {info.expired
              ? 'আপনি এখন ফ্রি প্ল্যানে আছেন। নতুন প্রিমিয়াম রেসিপি দেখতে রিনিউ করুন। আগে দেখা রেসিপি খোলাই থাকবে।'
              : `${formatBengaliDate(info.expiresAt)} তারিখে মেয়াদ শেষ হবে${info.daysLeft ? ` (আর ${toBengaliDigits(info.daysLeft)} দিন)` : ''}। রিনিউ না করলে ফ্রি প্ল্যানে চলে যাবেন।`}
          </T>
        </View>
        <Pressable onPress={hide} hitSlop={10}>
          <Ionicons name="close" size={18} color="#9A8F80" />
        </Pressable>
      </View>
      {canBuy ? (
        <Pressable
          onPress={() => router.push(theme.showMembershipTab ? '/membership' : '/plans')}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 12, backgroundColor: pressed ? '#E2B11F' : '#F4C430' })}
        >
          <MaterialCommunityIcons name="crown" size={17} color="#3D2A00" />
          <T bold size={14} color="#3D2A00">
            এখনই রিনিউ করুন
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}
