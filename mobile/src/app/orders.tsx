import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Button, Empty, Loader, T } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { db } from '../lib/firebase';
import { formatBengaliDate, toBengaliDigits } from '../lib/format';
import { sortByNewestCreatedAt } from '../lib/service';
import type { SubscriptionOrder } from '../lib/types';

type Tone = { label: string; text: string; bg: string; border: string; icon: keyof typeof Ionicons.glyphMap; note: string };
const STATUS: Record<SubscriptionOrder['status'], Tone> = {
  pending: {
    label: 'যাচাই চলছে',
    text: '#A16207',
    bg: '#FFF8E6',
    border: '#F6E2A8',
    icon: 'time-outline',
    note: 'আমরা আপনার পেমেন্ট দেখছি। যাচাই হলেই প্ল্যান চালু হবে।',
  },
  active: {
    label: 'চালু হয়েছে',
    text: '#1E7B34',
    bg: '#ECF7EE',
    border: '#BFE3C7',
    icon: 'checkmark-circle',
    note: 'পেমেন্ট যাচাই হয়েছে, প্ল্যানটি চালু আছে।',
  },
  rejected: {
    label: 'বাতিল',
    text: '#B3381C',
    bg: '#FDEEEA',
    border: '#F4C7BA',
    icon: 'close-circle',
    note: 'পেমেন্ট মেলেনি। প্রশ্ন থাকলে অ্যাডমিনকে মেসেজ দিন।',
  },
  revoked: {
    label: 'প্রত্যাহার',
    text: '#4B5563',
    bg: '#F3F4F6',
    border: '#E5E7EB',
    icon: 'remove-circle-outline',
    note: 'এই প্ল্যানটি এখন আর চালু নেই।',
  },
};

const METHOD_COLOR: Record<string, string> = { বিকাশ: '#E2136E', নগদ: '#EC6A1C', রকেট: '#8C3494', ব্যাংক: '#1E3A8A', ফ্রি: '#1E7B34' };

function planLabel(name: string) {
  if (name === 'Basic') return 'বেসিক';
  if (name === 'Standard') return 'স্ট্যান্ডার্ড';
  if (name === 'Pro') return 'প্রো';
  return name;
}

/** With buying switched off (Play Store build) the orders page is closed too. */
export default function Orders() {
  const { theme } = useAppTheme();
  if (!theme.purchasesEnabled) return <Empty icon="receipt-outline" title="এই পাতাটি এখন বন্ধ আছে" />;
  return <OrdersList />;
}

function OrdersList() {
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

  if (!user)
    return (
      <Empty
        icon="log-in-outline"
        title="আগে লগইন করুন"
        action={<Button title="লগইন" onPress={() => router.push({ pathname: '/login', params: { next: '/orders' } })} />}
      />
    );
  if (!orders) return <Loader />;

  const total = orders.filter((o) => o.status === 'active').reduce((sum, o) => sum + (o.amount || 0), 0);
  const pending = orders.filter((o) => o.status === 'pending').length;

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.background }}
      data={orders}
      keyExtractor={(o) => o.id}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
      ListHeaderComponent={
        orders.length ? (
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 2 }}>
            <Stat icon="receipt-outline" label="মোট অর্ডার" value={`${toBengaliDigits(orders.length)}টি`} color={colors.primary} />
            <Stat icon="time-outline" label="যাচাই চলছে" value={`${toBengaliDigits(pending)}টি`} color="#A16207" />
            <Stat icon="wallet-outline" label="মোট পরিশোধ" value={`৳${toBengaliDigits(total)}`} color="#1E3A8A" />
          </View>
        ) : undefined
      }
      renderItem={({ item }) => <OrderCard order={item} />}
      ListEmptyComponent={
        <Empty
          icon="receipt-outline"
          title="এখনও কোনো অর্ডার নেই"
          text="কোনো প্ল্যান নিলে তার পেমেন্ট আর অবস্থা এখানে দেখা যাবে।"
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

function Stat({ icon, label, value, color }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; color: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#FFF', borderRadius: 14, paddingVertical: 11, paddingHorizontal: 10, gap: 4, borderWidth: 1, borderColor: '#EEE7DA' }}>
      <View style={{ width: 28, height: 28, borderRadius: 9, backgroundColor: color + '16', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={15} color={color} />
      </View>
      <T bold size={15.5} color="#1F1A14">{value}</T>
      <T size={11} color="#6D6254">{label}</T>
    </View>
  );
}

function OrderCard({ order }: { order: SubscriptionOrder }) {
  const st = STATUS[order.status] || STATUS.pending;
  const paid = order.amount > 0;
  const mColor = METHOD_COLOR[order.paymentMethod] || '#4B5563';
  const pro = order.planTier === 'pro';
  const steps = order.status === 'rejected' || order.status === 'revoked' ? null : order.status === 'active' ? 2 : 1;
  return (
    <View style={{ backgroundColor: '#FFF', borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: '#EEE7DA', elevation: 2, shadowColor: '#101828', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } }}>
      <View style={{ height: 4, backgroundColor: st.text }} />
      <View style={{ padding: 14, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: pro ? '#1F1A14' : '#FFF6DB', alignItems: 'center', justifyContent: 'center' }}>
            <MaterialCommunityIcons name={paid ? 'crown' : 'leaf'} size={22} color={pro ? '#F4C430' : paid ? '#B8860B' : '#1E7B34'} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T bold size={16.5} color="#1F1A14">{planLabel(order.planName)} প্ল্যান</T>
            <T size={12} color="#6D6254">
              {formatBengaliDate(order.createdAt)}
              {order.durationDays ? ` · ${toBengaliDigits(order.durationDays)} দিনের জন্য` : ''}
            </T>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <T bold size={18} color="#1F1A14">{paid ? `৳${toBengaliDigits(order.amount)}` : 'ফ্রি'}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: st.bg, borderWidth: 1, borderColor: st.border, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
              <Ionicons name={st.icon} size={12} color={st.text} />
              <T bold size={11} color={st.text}>{st.label}</T>
            </View>
          </View>
        </View>

        {paid ? (
          <View style={{ backgroundColor: '#FBF8F2', borderRadius: 12, padding: 12, gap: 8 }}>
            <Row label="মাধ্যম">
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: mColor }} />
                <T bold size={13} color={mColor}>{order.paymentMethod}</T>
              </View>
            </Row>
            <Row label="প্রেরকের নম্বর">
              <T bold size={13} color="#1F1A14" selectable>{order.senderNumber || '—'}</T>
            </Row>
            <Row label="TxID">
              <T bold size={13} color="#1F1A14" selectable>{order.transactionId || '—'}</T>
            </Row>
            {order.recipeLimit ? (
              <Row label="প্রিমিয়াম রেসিপি">
                <T bold size={13} color="#1F1A14">{toBengaliDigits(order.recipeLimit)}টি</T>
              </Row>
            ) : null}
          </View>
        ) : null}

        {steps ? (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Step on label="জমা হয়েছে" />
            <View style={{ flex: 1, height: 2, backgroundColor: steps >= 2 ? '#1E7B34' : '#E5DED0', marginHorizontal: 4 }} />
            <Step on={steps >= 2} active={steps === 1} label="যাচাই" />
            <View style={{ flex: 1, height: 2, backgroundColor: steps >= 2 ? '#1E7B34' : '#E5DED0', marginHorizontal: 4 }} />
            <Step on={steps >= 2} label="চালু" />
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: st.bg, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 }}>
          <Ionicons name="information-circle-outline" size={16} color={st.text} style={{ marginTop: 1 }} />
          <T size={12} color={st.text} style={{ flex: 1 }}>{st.note}</T>
        </View>
        {order.status === 'rejected' ? (
          <Pressable onPress={() => router.push('/messages')} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 10, borderWidth: 1, borderColor: '#F4C7BA', paddingVertical: 9 }}>
            <Ionicons name="chatbubble-ellipses-outline" size={16} color="#B3381C" />
            <T bold size={13} color="#B3381C">অ্যাডমিনকে মেসেজ দিন</T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <T size={12.5} color="#6D6254">{label}</T>
      {children}
    </View>
  );
}

function Step({ on, active, label }: { on: boolean; active?: boolean; label: string }) {
  const c = on ? '#1E7B34' : active ? '#A16207' : '#B9AF9E';
  return (
    <View style={{ alignItems: 'center', gap: 3 }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: on ? '#1E7B34' : active ? '#FFF8E6' : '#F3EEE4', borderWidth: active ? 1.5 : 0, borderColor: '#E5B93A', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={on ? 'checkmark' : active ? 'ellipsis-horizontal' : 'ellipse-outline'} size={12} color={on ? '#FFF' : c} />
      </View>
      <T size={10.5} bold color={c}>{label}</T>
    </View>
  );
}
