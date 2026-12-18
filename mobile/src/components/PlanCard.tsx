import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { isPaidPlanActive } from '../lib/service';
import type { SubscriptionPlan } from '../lib/types';
import { Button, Card, T } from './ui';

export function PlanCard({ plan, compact }: { plan: SubscriptionPlan; compact?: boolean }) {
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const accent = plan.accentColor === 'gold' ? colors.gold : plan.accentColor === 'red' ? colors.accent : colors.primary;
  const isCurrent =
    Boolean(user) &&
    user!.subscriptionPlan === plan.tier &&
    (plan.tier === 'basic' ? user!.subscriptionStatus === 'active' : isPaidPlanActive(user));

  const choose = () => {
    if (!user) {
      router.push('/login');
      return;
    }
    router.push(`/checkout/${plan.id}`);
  };

  return (
    <Card style={{ width: compact ? 240 : undefined, padding: 16, gap: 8, borderTopWidth: 5, borderTopColor: accent }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T bold size={18} color={accent}>
          {plan.name}
        </T>
        {isCurrent ? (
          <View style={{ backgroundColor: accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
            <T bold size={11} color="#FFF">
              চালু আছে
            </T>
          </View>
        ) : null}
      </View>
      <T bold size={22}>
        {plan.priceLabel}
      </T>
      {plan.subtitle ? (
        <T muted size={13}>
          {plan.subtitle}
        </T>
      ) : null}
      {(compact ? plan.features.slice(0, 3) : plan.features).map((f, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
          <Ionicons name="checkmark-circle" size={17} color={accent} style={{ marginTop: 3 }} />
          <T size={13} style={{ flex: 1 }}>
            {f}
          </T>
        </View>
      ))}
      <Button
        title={isCurrent ? 'আবার নিন / রিনিউ' : plan.priceAmount > 0 ? 'এই প্ল্যান কিনুন' : 'ফ্রি শুরু করুন'}
        onPress={choose}
        small={compact}
        style={{ marginTop: 6, backgroundColor: accent }}
      />
    </Card>
  );
}
