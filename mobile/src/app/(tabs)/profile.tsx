import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { Avatar, Button, Card, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { PRIVACY_URL } from '../../lib/config';
import { formatBengaliDate, toBengaliDigits } from '../../lib/format';
import {
  FREE_RECIPE_LIMIT,
  formatUserContact,
  getSubscriptionExpiresMillis,
  getUserFreeUnlockedIds,
  getUserPremiumQuota,
  getUserPremiumUnlockedIds,
  isPaidPlanActive,
  sendDirectMessageAsUser,
} from '../../lib/service';

type RowProps = { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; badge?: number; danger?: boolean };

function Row({ icon, label, onPress, badge, danger }: RowProps) {
  const { colors } = useAppTheme();
  const c = danger ? colors.accent : colors.text;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 13,
        paddingHorizontal: 14,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Ionicons name={icon} size={21} color={danger ? colors.accent : colors.primary} />
      <T style={{ flex: 1 }} color={c}>
        {label}
      </T>
      {badge ? (
        <View style={{ minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
          <T bold size={11} color="#FFF">
            {toBengaliDigits(badge)}
          </T>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

const PLAN_NAMES: Record<string, string> = { basic: 'বেসিক (ফ্রি)', standard: 'স্ট্যান্ডার্ড', pro: 'প্রো' };

export default function Profile() {
  const { user, signOut, unreadMessages } = useAuth();
  const { recipes, plans } = useData();
  const { colors, theme } = useAppTheme();
  const toast = useToast();

  const common = (
    <Card style={{ padding: 0 }}>
      <Row icon="bulb-outline" label="রান্নার টিপস" onPress={() => router.push('/tips')} />
      <Row icon="newspaper-outline" label="ব্লগ" onPress={() => router.push('/blog')} />
      {theme.purchasesEnabled ? (
        <Row icon="pricetags-outline" label="প্ল্যান ও মূল্য" onPress={() => router.push('/plans')} />
      ) : null}
      <Row icon="information-circle-outline" label="যোগাযোগ ও আমাদের কথা" onPress={() => router.push('/about')} />
      <Row icon="shield-checkmark-outline" label="গোপনীয়তা নীতি" onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)} />
    </Card>
  );

  const version = (
    <T muted size={12} center style={{ marginTop: 8 }}>
      {theme.appName} • সংস্করণ {toBengaliDigits(Constants.expoConfig?.version || '1.0.0')}
    </T>
  );

  if (!user) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, gap: 16 }}>
        <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
          <Ionicons name="person-circle-outline" size={64} color={colors.primary} />
          <T bold size={18}>
            আপনি এখনো লগইন করেননি
          </T>
          <T muted center>
            লগইন করলে প্রিয় রেসিপি, প্ল্যান আর নোটিফিকেশন সব জায়গায় একসাথে থাকবে।
          </T>
          <Button title="লগইন / একাউন্ট খুলুন" icon="log-in-outline" onPress={() => router.push('/login')} />
        </Card>
        {common}
        {version}
      </ScrollView>
    );
  }

  const paid = isPaidPlanActive(user);
  const expMs = getSubscriptionExpiresMillis(user.subscriptionExpiresAt);
  const isAdmin = user.role === 'admin';
  const freeUsed = getUserFreeUnlockedIds(user, recipes).length;
  const premiumUsed = getUserPremiumUnlockedIds(user, recipes).length;
  const premiumQuota = getUserPremiumQuota(user, plans, recipes);

  const planLine = isAdmin
    ? 'এডমিন — সব রেসিপি খোলা'
    : paid
      ? `${PLAN_NAMES[user.subscriptionPlan] || user.subscriptionPlan} প্ল্যান চালু`
      : user.subscriptionStatus === 'expired' && user.subscriptionPlan !== 'basic'
        ? 'প্ল্যানের মেয়াদ শেষ'
        : 'ফ্রি একাউন্ট';

  const confirmLogout = () =>
    Alert.alert('লগআউট', 'আপনি কি লগআউট করতে চান?', [
      { text: 'না', style: 'cancel' },
      { text: 'হ্যাঁ, লগআউট', style: 'destructive', onPress: () => signOut() },
    ]);

  const requestDeletion = () =>
    Alert.alert(
      'একাউন্ট মুছে ফেলার অনুরোধ',
      'অনুরোধ পাঠালে এডমিন আপনার একাউন্ট ও এর সব তথ্য (প্রোফাইল, প্রিয় তালিকা, অর্ডার, কমেন্ট) মুছে দেবেন। এটা আর ফেরানো যাবে না। পাঠাবেন?',
      [
        { text: 'না', style: 'cancel' },
        {
          text: 'অনুরোধ পাঠান',
          style: 'destructive',
          onPress: async () => {
            try {
              await sendDirectMessageAsUser({
                user,
                text: `[একাউন্ট মুছে ফেলার অনুরোধ] আমি আমার একাউন্ট (${formatUserContact(user.email, user.phoneNumber)}) ও এর সব তথ্য মুছে ফেলতে চাই।`,
              });
              toast('অনুরোধ পাঠানো হয়েছে। এডমিন শিগগিরই ব্যবস্থা নেবেন।');
            } catch {
              toast('অনুরোধ পাঠানো যায়নি, আবার চেষ্টা করুন।');
            }
          },
        },
      ]
    );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar uri={user.photoURL} name={user.displayName} size={64} />
        <View style={{ flex: 1 }}>
          <T bold size={18} lines={1}>
            {user.displayName || 'ব্যবহারকারী'}
          </T>
          <T muted size={13} lines={1}>
            {formatUserContact(user.email, user.phoneNumber)}
          </T>
        </View>
        <Pressable onPress={() => router.push('/edit-profile')} hitSlop={10}>
          <Ionicons name="create-outline" size={22} color={colors.primary} />
        </Pressable>
      </Card>

      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="ribbon-outline" size={20} color={colors.gold} />
          <T bold style={{ flex: 1 }}>
            {planLine}
          </T>
        </View>
        {paid && expMs ? (
          <T muted size={13}>
            মেয়াদ: {formatBengaliDate(expMs)} পর্যন্ত
          </T>
        ) : null}
        {!isAdmin ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1, backgroundColor: colors.background, borderRadius: 12, padding: 10 }}>
              <T muted size={12}>
                ফ্রি রেসিপি দেখা
              </T>
              <T bold size={16}>
                {toBengaliDigits(Math.min(freeUsed, FREE_RECIPE_LIMIT))}/{toBengaliDigits(FREE_RECIPE_LIMIT)}
              </T>
            </View>
            <View style={{ flex: 1, backgroundColor: colors.background, borderRadius: 12, padding: 10 }}>
              <T muted size={12}>
                প্রিমিয়াম আনলক
              </T>
              <T bold size={16}>
                {toBengaliDigits(premiumUsed)}
                {premiumQuota > 0 ? `/${toBengaliDigits(premiumQuota)}` : ''}
              </T>
            </View>
          </View>
        ) : null}
        {theme.purchasesEnabled && !isAdmin && !paid ? (
          <Button title="প্রিমিয়াম প্ল্যান নিন" variant="gold" small onPress={() => router.push('/plans')} />
        ) : null}
      </Card>

      <Card style={{ padding: 0 }}>
        <Row icon="chatbubbles-outline" label="এডমিনের সাথে কথা" badge={unreadMessages} onPress={() => router.push('/messages')} />
        {theme.purchasesEnabled ? (
          <Row icon="receipt-outline" label="আমার অর্ডার" onPress={() => router.push('/orders')} />
        ) : null}
        <Row icon="time-outline" label="সম্প্রতি দেখা রেসিপি" onPress={() => router.push('/history')} />
        <Row icon="heart-outline" label="প্রিয় রেসিপি" onPress={() => router.push('/favorites')} />
      </Card>

      {common}

      <Card style={{ padding: 0 }}>
        <Row icon="log-out-outline" label="লগআউট" onPress={confirmLogout} danger />
        <Row icon="trash-outline" label="একাউন্ট মুছে ফেলার অনুরোধ" onPress={requestDeletion} danger />
      </Card>
      {version}
    </ScrollView>
  );
}
