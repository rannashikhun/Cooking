import { Ionicons } from '@expo/vector-icons';
import { router } from '../lib/nav';
import React from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Button, Card, Empty, T } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { timeAgo, toBengaliDigits } from '../lib/format';
import { markAllNotificationsRead } from '../lib/service';
import { NOTIFICATION_ICONS, openNotification } from '../components/NotificationPopup';
import { PushSwitch } from '../components/PushSwitch';
import type { UserNotification } from '../lib/types';

const ICONS = NOTIFICATION_ICONS;

export default function Notifications() {
  const { user, notifications, unreadCount, unreadMessages, lastThread } = useAuth();
  const { colors, theme } = useAppTheme();

  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center' }}>
        <View style={{ padding: 16 }}>
          <PushSwitch />
        </View>
        <Empty
          icon="notifications-outline"
          title="নোটিফিকেশন দেখতে লগইন করুন"
          text="কমেন্টের উত্তর আর একাউন্টের খবর এখানে আসবে।"
          action={<Button title="লগইন করুন" onPress={() => router.push({ pathname: '/login', params: { next: '/notifications' } })} style={{ marginTop: 8 }} />}
        />
      </View>
    );
  }

  const open = (n: UserNotification) => openNotification(user.uid, n);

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
          <PushSwitch />
          <Card onPress={() => router.push('/messages')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Ionicons name="chatbubbles-outline" size={24} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <T bold>{lastThread?.fromAdmin ? 'অ্যাডমিনের মেসেজ' : 'এডমিনের সাথে কথা'}</T>
              <T muted size={13} lines={2}>
                {lastThread ? lastThread.text : 'প্রশ্ন বা সমস্যা থাকলে লিখুন'}
              </T>
              <T size={11} color={unreadMessages > 0 ? colors.accent : colors.muted} bold={unreadMessages > 0}>
                {unreadMessages > 0 ? `${toBengaliDigits(unreadMessages)}টি নতুন মেসেজ` : lastThread ? timeAgo(lastThread.updatedAt) : ''}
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
