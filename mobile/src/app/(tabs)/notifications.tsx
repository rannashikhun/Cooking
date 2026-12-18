import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Button, Card, Empty, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useAppTheme } from '../../context/ThemeContext';
import { timeAgo, toBengaliDigits } from '../../lib/format';
import { markAllNotificationsRead, markNotificationRead } from '../../lib/service';
import type { UserNotification } from '../../lib/types';

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  comment_reply: 'chatbubble-ellipses-outline',
  payment_approved: 'checkmark-circle-outline',
  payment_rejected: 'close-circle-outline',
  payment_pending: 'time-outline',
  free_limit_reached: 'lock-closed-outline',
  pro_limit_reached: 'lock-closed-outline',
  plan_expiry_reminder: 'alarm-outline',
};

export default function Notifications() {
  const { user, notifications, unreadCount, unreadMessages } = useAuth();
  const { colors, theme } = useAppTheme();

  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center' }}>
        <Empty
          icon="notifications-outline"
          title="নোটিফিকেশন দেখতে লগইন করুন"
          text="পেমেন্ট, কমেন্টের উত্তর আর প্ল্যানের খবর এখানে আসবে।"
          action={<Button title="লগইন করুন" onPress={() => router.push('/login')} style={{ marginTop: 8 }} />}
        />
      </View>
    );
  }

  const open = (n: UserNotification) => {
    if (!n.isRead) markNotificationRead(user.uid, n.id).catch(() => {});
    if (n.recipeId) router.push(`/recipe/${n.recipeId}`);
    else if (!theme.purchasesEnabled) return;
    else if (n.orderId || n.type.startsWith('payment')) router.push('/orders');
    else if (n.type === 'free_limit_reached' || n.type === 'pro_limit_reached' || n.type === 'plan_expiry_reminder')
      router.push('/plans');
  };

  const readAll = () => {
    const ids = notifications.filter((n) => !n.isRead).map((n) => n.id);
    if (ids.length) markAllNotificationsRead(user.uid, ids).catch(() => {});
  };

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.background }}
      data={notifications}
      keyExtractor={(n) => n.id}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 4 }}>
          <Card onPress={() => router.push('/messages')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Ionicons name="chatbubbles-outline" size={24} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <T bold>এডমিনের সাথে কথা</T>
              <T muted size={13}>
                {unreadMessages > 0 ? `${toBengaliDigits(unreadMessages)}টি নতুন মেসেজ` : 'প্রশ্ন বা সমস্যা থাকলে লিখুন'}
              </T>
            </View>
            {unreadMessages > 0 ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent }} /> : null}
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Card>
          {unreadCount > 0 ? (
            <Pressable onPress={readAll} style={{ alignSelf: 'flex-end', padding: 4 }}>
              <T bold size={13} color={colors.primary}>
                সব পড়া হয়েছে
              </T>
            </Pressable>
          ) : null}
        </View>
      }
      renderItem={({ item }) => (
        <Card
          onPress={() => open(item)}
          style={{
            flexDirection: 'row',
            gap: 12,
            backgroundColor: item.isRead ? colors.card : colors.background,
            borderColor: item.isRead ? '#E5E7EB' : colors.primary,
          }}
        >
          <Ionicons name={ICONS[item.type] || 'notifications-outline'} size={22} color={item.isRead ? colors.muted : colors.primary} />
          <View style={{ flex: 1, gap: 2 }}>
            <T bold size={14}>
              {item.title}
            </T>
            <T size={13} muted>
              {item.message}
            </T>
            <T size={11} muted>
              {timeAgo(item.createdAt)}
            </T>
          </View>
        </Card>
      )}
      ListEmptyComponent={<Empty icon="notifications-off-outline" title="কোনো নোটিফিকেশন নেই" />}
    />
  );
}
