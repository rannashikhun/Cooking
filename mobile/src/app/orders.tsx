import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { FlatList, View } from 'react-native';
import { Badge, Button, Card, Empty, Loader, T } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { db } from '../lib/firebase';
import { formatBengaliDate, toBengaliDigits } from '../lib/format';
import { sortByNewestCreatedAt } from '../lib/service';
import type { SubscriptionOrder } from '../lib/types';

const STATUS: Record<SubscriptionOrder['status'], { label: string; key: 'gold' | 'primary' | 'accent' | 'muted' }> = {
  pending: { label: 'যাচাই চলছে', key: 'gold' },
  active: { label: 'চালু হয়েছে', key: 'primary' },
  rejected: { label: 'বাতিল', key: 'accent' },
  revoked: { label: 'প্রত্যাহার', key: 'muted' },
};

export default function Orders() {
  const { user } = useAuth();
  const { colors, theme } = useAppTheme();
  const [orders, setOrders] = useState<SubscriptionOrder[] | null>(null);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'subscriptionOrders'), where('userId', '==', user.uid));
    return onSnapshot(
      q,
      (snap) => setOrders(sortByNewestCreatedAt(snap.docs.map((d) => ({ ...(d.data() as SubscriptionOrder), id: d.id })))),
      () => setOrders([])
    );
  }, [user?.uid]);

  if (!user) return <Empty icon="log-in-outline" title="আগে লগইন করুন" action={<Button title="লগইন" onPress={() => router.push('/login')} />} />;
  if (!orders) return <Loader />;

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.background }}
      data={orders}
      keyExtractor={(o) => o.id}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      renderItem={({ item }) => {
        const st = STATUS[item.status] || STATUS.pending;
        return (
          <Card style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T bold size={16}>
                {item.planName === 'Basic' ? 'বেসিক' : item.planName}
              </T>
              <Badge label={st.label} color={colors[st.key]} />
            </View>
            <T muted size={13}>
              {item.amount > 0 ? `${toBengaliDigits(item.amount)} টাকা • ${item.paymentMethod}` : 'ফ্রি প্ল্যান'}
            </T>
            {item.amount > 0 ? (
              <T muted size={12}>
                প্রেরক: {item.senderNumber || '-'} • TxID: {item.transactionId || '-'}
              </T>
            ) : null}
            <T muted size={12}>
              {formatBengaliDate(item.createdAt)}
            </T>
          </Card>
        );
      }}
      ListEmptyComponent={
        <Empty
          icon="receipt-outline"
          title="এখনও কোনো অর্ডার নেই"
          action={
            theme.purchasesEnabled ? (
              <Button title="প্ল্যান দেখুন" onPress={() => router.push('/plans')} style={{ marginTop: 8 }} />
            ) : undefined
          }
        />
      }
    />
  );
}
