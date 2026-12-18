import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { isPaidPlanActive } from '../lib/service';
import type { SubscriptionPlan } from '../lib/types';
import { Gradient } from './Brand';
import { T } from './ui';

export function planPalette(plan: SubscriptionPlan, primary: string, accent: string) {
  if (plan.accentColor === 'gold') return { main: '#C69214', from: '#B8860B', to: '#E2B73B', tint: '#FBF5E6', icon: 'diamond' as const };
  if (plan.accentColor === 'red') return { main: accent, from: '#9E1C19', to: '#D14E28', tint: '#FCEFEC', icon: 'flame' as const };
  return { main: primary, from: '#123A1B', to: '#2D6A3A', tint: '#F1F6EF', icon: 'leaf' as const };
}

export function planDisplayName(plan: SubscriptionPlan) {
  return plan.name === 'Basic' ? 'বেসিক' : plan.name;
}

/**
 * One membership plan. Price, duration and features come live from the
 * site's subscriptionPlans, so a price changed on the site shows here at once.
 */
export function PlanCard({ plan }: { plan: SubscriptionPlan }) {
  const { colors, theme } = useAppTheme();
  const { user } = useAuth();
  const p = planPalette(plan, colors.primary, colors.accent);
  const isCurrent =
    Boolean(user) &&
    user!.subscriptionPlan === plan.tier &&
    (plan.tier === 'basic' ? user!.subscriptionStatus === 'active' : isPaidPlanActive(user));
  const basicLocked = plan.tier === 'basic' && Boolean(user);
  const canBuy = theme.purchasesEnabled && !basicLocked;
  const label = basicLocked
    ? isCurrent
      ? 'অ্যাকাউন্টে চালু আছে'
      : 'বিনামূল্যে অন্তর্ভুক্ত'
    : !theme.purchasesEnabled
      ? 'শীঘ্রই অ্যাপ থেকে নেওয়া যাবে'
      : isCurrent
        ? 'প্ল্যান রিনিউ / কোটা বাড়ান'
        : plan.priceAmount > 0
          ? 'অ্যাক্টিভেট করুন'
          : 'ফ্রি শুরু করুন';

  const choose = () => {
    if (!canBuy) return;
    if (!user) {
      router.push({ pathname: '/login', params: { next: `/checkout/${plan.id}` } });
      return;
    }
    router.push(`/checkout/${plan.id}`);
  };

  return (
    <View
      style={{
        backgroundColor: '#FFFFFF',
        borderRadius: 22,
        borderWidth: isCurrent ? 2 : 1,
        borderColor: isCurrent ? p.main : '#ECE7DD',
        overflow: 'hidden',
        shadowColor: '#3B2A14',
        shadowOpacity: 0.08,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
        elevation: 3,
      }}
    >
      <View style={{ paddingHorizontal: 18, paddingTop: 16, paddingBottom: 18 }}>
        <Gradient from={p.from} to={p.to} angle="right" />
        <View style={{ position: 'absolute', right: -24, top: -30, width: 110, height: 110, borderRadius: 55, backgroundColor: 'rgba(255,255,255,0.10)' }} />
        <View style={{ position: 'absolute', right: 40, bottom: -36, width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,255,255,0.08)' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={p.icon} size={20} color="#FFF" />
          </View>
          <View style={{ flex: 1 }}>
            <T bold size={19} color="#FFF">
              {planDisplayName(plan)}
            </T>
            <T size={12.5} color="rgba(255,255,255,0.85)">
              {plan.durationLabel}
            </T>
          </View>
          {isCurrent ? (
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="checkmark-circle" size={13} color={p.main} />
              <T bold size={11} color={p.main}>
                চালু আছে
              </T>
            </View>
          ) : null}
        </View>
        <T bold size={30} color="#FFF" style={{ marginTop: 12, lineHeight: 40 }}>
          {plan.priceLabel}
        </T>
        {plan.subtitle ? (
          <T size={12.5} color="rgba(255,255,255,0.9)">
            {plan.subtitle}
          </T>
        ) : null}
      </View>
      <View style={{ padding: 18, gap: 11 }}>
        {plan.features.map((f, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: p.tint, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
              <Ionicons name="checkmark" size={13} color={p.main} />
            </View>
            <T size={14.5} style={{ flex: 1, lineHeight: 23 }}>
              {f}
            </T>
          </View>
        ))}
        <Pressable
          onPress={choose}
          disabled={!canBuy}
          style={({ pressed }) => ({
            marginTop: 8,
            borderRadius: 999,
            paddingVertical: 13,
            alignItems: 'center',
            backgroundColor: canBuy ? p.main : basicLocked ? p.tint : '#F3F2EF',
            borderWidth: canBuy ? 0 : 1,
            borderColor: basicLocked ? p.main + '40' : '#E7E4DE',
            opacity: pressed ? 0.88 : 1,
          })}
        >
          <T bold size={14.5} color={canBuy ? '#FFF' : basicLocked ? p.main : '#8A857D'}>
            {label}
          </T>
        </Pressable>
      </View>
    </View>
  );
}
