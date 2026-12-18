import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { timeAgo, toBengaliDigits } from '../lib/format';
import { markAllNotificationsRead, markNotificationRead } from '../lib/service';
import type { UserNotification } from '../lib/types';
import { T } from './ui';

export const NOTIFICATION_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  comment_reply: 'chatbubble-ellipses-outline',
  payment_approved: 'checkmark-circle-outline',
  payment_rejected: 'close-circle-outline',
  payment_pending: 'time-outline',
  free_limit_reached: 'lock-closed-outline',
  pro_limit_reached: 'lock-closed-outline',
  plan_expiry_reminder: 'alarm-outline',
};

/** Where a notification leads when tapped. Shared by the popup and the full page. */
export function openNotification(uid: string, n: UserNotification, purchasesEnabled: boolean) {
  if (!n.isRead) markNotificationRead(uid, n.id).catch(() => {});
  if (n.recipeId) router.push(`/recipe/${n.recipeId}`);
  else if (!purchasesEnabled) return;
  else if (n.orderId || n.type.startsWith('payment')) router.push('/orders');
  else if (n.type === 'free_limit_reached' || n.type === 'pro_limit_reached' || n.type === 'plan_expiry_reminder')
    router.push('/plans');
}

/** The small drop-down under the bell: newest message from the admin, latest notifications, and a link to all. */
export function NotificationPopup({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, notifications, unreadCount, lastThread } = useAuth();
  const { colors, theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (open) {
      anim.setValue(0);
      Animated.timing(anim, { toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !user) return null;
  const list = notifications.slice(0, 6);
  const go = (fn: () => void) => {
    onClose();
    setTimeout(fn, 120);
  };
  const readAll = () => {
    const ids = notifications.filter((n) => !n.isRead).map((n) => n.id);
    if (ids.length) markAllNotificationsRead(user.uid, ids).catch(() => {});
  };
  const panelW = Math.min(360, width - 20);

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.18)' }} onPress={onClose} accessibilityLabel="বন্ধ করুন" />
      <Animated.View
        style={{
          position: 'absolute',
          top: insets.top + 52,
          right: 10,
          width: panelW,
          maxHeight: Math.min(520, height - insets.top - 90),
          backgroundColor: '#FFF',
          borderRadius: 18,
          overflow: 'hidden',
          elevation: 14,
          shadowColor: '#000',
          shadowOpacity: 0.18,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }],
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, gap: 8 }}>
          <T bold size={16} style={{ flex: 1 }}>নোটিফিকেশন</T>
          {unreadCount > 0 ? (
            <Pressable onPress={readAll} hitSlop={8}>
              <T bold size={12} color={colors.primary}>সব পড়া হয়েছে</T>
            </Pressable>
          ) : null}
        </View>

        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 6, gap: 6 }}>
          {lastThread ? (
            <Pressable
              onPress={() => go(() => router.push('/messages'))}
              style={({ pressed }) => ({ flexDirection: 'row', gap: 10, padding: 10, borderRadius: 14, backgroundColor: pressed ? '#EEF6F0' : lastThread.unread ? colors.primary + '0F' : '#FAF9F7', borderWidth: 1, borderColor: lastThread.unread ? colors.primary + '33' : '#F0EEEA' })}
            >
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="chatbubbles" size={17} color="#FFF" />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <T bold size={13.5} style={{ flex: 1 }} lines={1}>
                    {lastThread.fromAdmin ? 'অ্যাডমিনের মেসেজ' : 'আপনার মেসেজ'}
                  </T>
                  {lastThread.unread ? (
                    <View style={{ backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 6 }}>
                      <T bold size={10} color="#FFF">{toBengaliDigits(lastThread.unread)} নতুন</T>
                    </View>
                  ) : null}
                </View>
                <T size={12.5} color="#4B5563" lines={2}>{lastThread.text}</T>
                <T size={10.5} muted>{timeAgo(lastThread.updatedAt)}</T>
              </View>
            </Pressable>
          ) : null}

          {list.map((n) => (
            <Pressable
              key={n.id}
              onPress={() => go(() => openNotification(user.uid, n, theme.purchasesEnabled))}
              style={({ pressed }) => ({ flexDirection: 'row', gap: 10, padding: 10, borderRadius: 14, backgroundColor: pressed ? '#F5F3EF' : n.isRead ? '#FFF' : '#FFF8EE' })}
            >
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: n.isRead ? '#F3F4F6' : colors.primary + '16', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={NOTIFICATION_ICONS[n.type] || 'notifications-outline'} size={17} color={n.isRead ? '#6B7280' : colors.primary} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <T bold size={13.5} lines={1}>{n.title}</T>
                <T size={12.5} color="#4B5563" lines={2}>{n.message}</T>
                <T size={10.5} muted>{timeAgo(n.createdAt)}</T>
              </View>
              {!n.isRead ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent, marginTop: 6 }} /> : null}
            </Pressable>
          ))}

          {!lastThread && list.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 24, gap: 6 }}>
              <Ionicons name="notifications-off-outline" size={28} color="#B0A99E" />
              <T muted size={13}>এখনো কোনো নোটিফিকেশন নেই</T>
            </View>
          ) : null}
        </ScrollView>

        <Pressable
          onPress={() => go(() => router.push('/notifications'))}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 13, borderTopWidth: 1, borderTopColor: '#F1EFEA', backgroundColor: pressed ? '#F7F6F3' : '#FFF' })}
        >
          <T bold size={13.5} color={colors.primary}>সব নোটিফিকেশন দেখুন</T>
          <Ionicons name="arrow-forward" size={15} color={colors.primary} />
        </Pressable>
      </Animated.View>
    </Modal>
  );
}
