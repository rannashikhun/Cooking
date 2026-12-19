import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { AppHeader } from '../../components/AppHeader';
import { Gradient } from '../../components/Brand';
import { DeleteAccountModal } from '../../components/DeleteAccount';
import { AdminChatCard, CrownBadge, MenuGroup, MenuRow, QuotaBar } from '../../components/ProfileParts';
import { Avatar, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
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
} from '../../lib/service';

const PLAN_NAMES: Record<string, string> = { basic: 'বেসিক', standard: 'স্ট্যান্ডার্ড', pro: 'প্রো' };

export default function Profile() {
  const { user, signOut, unreadMessages } = useAuth();
  const { recipes, plans } = useData();
  const { colors, theme } = useAppTheme();
  const [deleting, setDeleting] = useState(false);
  const showPlans = theme.purchasesEnabled;

  const moreGroup = (
    <MenuGroup title="আরও">
      <MenuRow icon="bulb-outline" label="রান্নার টিপস" onPress={() => router.push('/tips')} tint="#C69214" />
      <MenuRow icon="newspaper-outline" label="ব্লগ" onPress={() => router.push('/blog')} tint="#2563EB" />
      <MenuRow icon="call-outline" label="যোগাযোগ ও আমাদের কথা" onPress={() => router.push('/about')} />
      <MenuRow icon="shield-checkmark-outline" label="গোপনীয়তা নীতি" onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)} tint="#6B7280" last />
    </MenuGroup>
  );
  const version = (
    <T muted size={11.5} center style={{ marginTop: 4 }}>
      {theme.appName} • সংস্করণ {toBengaliDigits(Constants.expoConfig?.version || '1.0.0')}
    </T>
  );

  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <AppHeader />
        <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 28 }}>
          <View style={{ borderRadius: 24, overflow: 'hidden', padding: 22, alignItems: 'center', gap: 10 }}>
            <Gradient from={colors.primary} to="#2D6A3A" />
            <View style={{ position: 'absolute', right: -30, top: -30, width: 130, height: 130, borderRadius: 65, backgroundColor: 'rgba(255,255,255,0.08)' }} />
            <View style={{ width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="person" size={34} color="#FFF" />
            </View>
            <T bold size={19} color="#FFF">
              স্বাগতম!
            </T>
            <T center size={13.5} color="rgba(255,255,255,0.88)" style={{ lineHeight: 22 }}>
              {showPlans
                ? 'লগইন করলে প্রিয় রেসিপি, প্ল্যান আর নোটিফিকেশন সব জায়গায় একসাথে থাকবে।'
                : 'লগইন করলে প্রিয় রেসিপি আর নোটিফিকেশন সব জায়গায় একসাথে থাকবে।'}
            </T>
            <Pressable onPress={() => router.push({ pathname: '/login', params: { next: '/profile' } })} style={{ marginTop: 6, backgroundColor: '#FFF', paddingHorizontal: 26, paddingVertical: 11, borderRadius: 999, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Ionicons name="log-in-outline" size={18} color={colors.primary} />
              <T bold color={colors.primary}>
                লগইন / একাউন্ট খুলুন
              </T>
            </Pressable>
          </View>
          {showPlans ? (
            <MenuGroup>
              <MenuRow icon="diamond-outline" label="মেম্বারশিপ প্ল্যান" hint="প্রিমিয়াম রেসিপি খুলুন" onPress={() => router.push('/plans')} tint="#C69214" last />
            </MenuGroup>
          ) : null}
          {moreGroup}
          {version}
        </ScrollView>
      </View>
    );
  }

  const paid = isPaidPlanActive(user);
  const expMs = getSubscriptionExpiresMillis(user.subscriptionExpiresAt);
  const isAdmin = user.role === 'admin';
  const freeUsed = Math.min(getUserFreeUnlockedIds(user, recipes).length, FREE_RECIPE_LIMIT);
  const premiumUsed = getUserPremiumUnlockedIds(user, recipes).length;
  const premiumQuota = getUserPremiumQuota(user, plans, recipes);
  const planName = PLAN_NAMES[user.subscriptionPlan] || user.subscriptionPlan;
  const expired = user.subscriptionStatus === 'expired' && user.subscriptionPlan !== 'basic';

  const confirmLogout = () =>
    Alert.alert('লগআউট', 'আপনি কি লগআউট করতে চান?', [
      { text: 'না', style: 'cancel' },
      { text: 'হ্যাঁ, লগআউট', style: 'destructive', onPress: () => signOut() },
    ]);

  const Stat = ({ n, label }: { n: number; label: string }) => (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)' }}>
      <T bold size={17} color="#FFF">
        {toBengaliDigits(n)}
      </T>
      <T size={11} color="rgba(255,255,255,0.85)">
        {label}
      </T>
    </View>
  );

  const card = paid
    ? { from: '#A9780A', to: '#E2B73B', text: '#FFF', sub: 'rgba(255,255,255,0.88)', light: true }
    : { from: '#FFFDF8', to: '#F6EFDF', text: '#2C1108', sub: '#7A6F60', light: false };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 28 }}>
        {/* Profile card */}
        <View style={{ borderRadius: 24, overflow: 'hidden', padding: 18, gap: 16 }}>
          <Gradient from={colors.primary} to="#2D6A3A" />
          <View style={{ position: 'absolute', right: -40, top: -40, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.07)' }} />
          <View style={{ position: 'absolute', left: 90, bottom: -60, width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(244,196,48,0.10)' }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ padding: 3, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.25)' }}>
              <Avatar uri={user.photoURL} name={user.displayName} size={68} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T bold size={18.5} color="#FFF" lines={1}>
                {user.displayName || 'ব্যবহারকারী'}
              </T>
              <T size={12.5} color="rgba(255,255,255,0.85)" lines={1}>
                {formatUserContact(user.email, user.phoneNumber)}
              </T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999 }}>
                {paid || isAdmin ? <CrownBadge size={13} /> : <Ionicons name="leaf" size={12} color="#CDE7C9" />}
                <T size={11.5} bold color="#FFF">
                  {isAdmin ? 'এডমিন' : paid ? `${planName} সদস্য` : 'বেসিক সদস্য'}
                </T>
              </View>
            </View>
            <Pressable onPress={() => router.push('/edit-profile')} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' }} hitSlop={6}>
              <Ionicons name="create-outline" size={19} color={colors.primary} />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Stat n={(user.favoriteRecipeIds || []).length} label="প্রিয় রেসিপি" />
            <Stat n={(user.viewedHistory || []).length} label="দেখা রেসিপি" />
            <Stat n={premiumUsed} label="প্রিমিয়াম খোলা" />
          </View>
        </View>

        {/* Member card */}
        {!isAdmin ? (
          <View style={{ borderRadius: 22, overflow: 'hidden', padding: 18, gap: 14, borderWidth: paid ? 0 : 1, borderColor: '#EDE3CC' }}>
            <Gradient from={card.from} to={card.to} />
            <View style={{ position: 'absolute', right: -20, bottom: -30, opacity: paid ? 0.18 : 0.08 }}>
              <CrownBadge size={130} color={paid ? '#FFF' : '#C69214'} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: paid ? 'rgba(255,255,255,0.2)' : '#FBF1D8', alignItems: 'center', justifyContent: 'center' }}>
                <CrownBadge size={22} color={paid ? '#FFF' : '#C69214'} />
              </View>
              <View style={{ flex: 1 }}>
                <T size={11.5} color={card.sub} style={{ letterSpacing: 0.4 }}>
                  সদস্য কার্ড
                </T>
                <T bold size={17} color={card.text}>
                  {paid ? `${planName} প্ল্যান` : expired ? `${planName} প্ল্যানের মেয়াদ শেষ` : 'বেসিক (ফ্রি) প্ল্যান'}
                </T>
              </View>
              {paid && expMs ? (
                <View style={{ alignItems: 'flex-end' }}>
                  <T size={10.5} color={card.sub}>
                    মেয়াদ
                  </T>
                  <T bold size={12.5} color={card.text}>
                    {formatBengaliDate(expMs)}
                  </T>
                </View>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <QuotaBar label="ফ্রি রেসিপি" used={freeUsed} total={FREE_RECIPE_LIMIT} light={card.light} />
              <QuotaBar label="প্রিমিয়াম" used={premiumUsed} total={premiumQuota} light={card.light} />
            </View>
            {showPlans && !paid ? (
              <Pressable onPress={() => router.push('/plans')} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#C69214', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 }}>
                <CrownBadge size={15} color="#FFF" />
                <T bold size={13} color="#FFF">
                  {expired ? 'প্ল্যান রিনিউ করুন' : 'প্রিমিয়াম প্ল্যান দেখুন'}
                </T>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <AdminChatCard unread={unreadMessages} onPress={() => router.push('/messages')} />

        <MenuGroup title="আমার রান্নাঘর">
          <MenuRow icon="heart-outline" label="প্রিয় রেসিপি" onPress={() => router.navigate('/favorites')} tint="#E0245E" />
          <MenuRow icon="time-outline" label="সম্প্রতি দেখা রেসিপি" onPress={() => router.push('/history')} tint="#7C3AED" />
          {theme.purchasesEnabled ? <MenuRow icon="receipt-outline" label="আমার অর্ডার" onPress={() => router.push('/orders')} tint="#0EA5E9" /> : null}
          <MenuRow icon="person-outline" label="প্রোফাইল এডিট" onPress={() => router.push('/edit-profile')} last />
        </MenuGroup>

        {moreGroup}

        <MenuGroup title="একাউন্ট">
          <MenuRow icon="log-out-outline" label="লগআউট" onPress={confirmLogout} tint="#374151" />
          <MenuRow icon="trash-outline" label="একাউন্ট মুছে ফেলুন" hint="সব তথ্যসহ স্থায়ীভাবে" onPress={() => setDeleting(true)} tint="#C0392B" last />
        </MenuGroup>
        {version}
      </ScrollView>
      <DeleteAccountModal visible={deleting} onClose={() => setDeleting(false)} />
    </View>
  );
}
