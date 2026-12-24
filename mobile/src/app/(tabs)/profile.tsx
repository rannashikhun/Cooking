import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from '../../lib/nav';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { AppHeader } from '../../components/AppHeader';
import { useBottomSpace, useTabBarScroll } from '../../components/BottomBar';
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
  formatUserContact,
  getLocalRecipeReads,
  getSubscriptionExpiresMillis,
  getUserPremiumQuota,
  getUserPremiumUnlockedIds,
  isPaidPlanActive,
} from '../../lib/service';
import { dhakaDay } from '../../lib/access';
import type { Recipe, UserProfile } from '../../lib/types';

const PLAN_NAMES: Record<string, string> = { basic: 'ফ্রি', standard: 'স্ট্যান্ডার্ড', pro: 'প্রো' };

/** Member card colours by package: free green, Standard blue, Pro gold, ended grey. */
const CARD_COLORS = {
  free: { from: '#256B43', to: '#4CAF7A', badge: '#E3F5E8' },
  standard: { from: '#1F5F99', to: '#3B8FD1', badge: '#E1EEFA' },
  pro: { from: '#A9780A', to: '#E2B73B', badge: '#FFF6DA' },
  expired: { from: '#5E6670', to: '#9AA3AD', badge: '#EEF0F2' },
};

/**
 * How many free and premium recipes this person has opened: everything the
 * account records (opened free recipes, unlocked premium ones, ad unlocks, the
 * last 50 views) plus every recipe opened on this phone. Each recipe counts once.
 */
function viewedCounts(user: UserProfile, recipes: Recipe[], adIds: string[]): { free: number; premium: number } {
  const ids = new Set<string>([
    ...(user.freeUnlockedRecipeIds || []),
    ...(user.premiumUnlockedRecipeIds || []),
    ...adIds,
    ...(user.viewedHistory || []).map((h) => h.recipeId),
    ...getLocalRecipeReads(`rs_all_reads_${user.uid}`),
  ]);
  const byId = new Map(recipes.map((r) => [r.id, r]));
  let free = 0;
  let premium = 0;
  for (const id of ids) {
    const r = byId.get(id);
    if (!r) continue;
    if (r.isPremium) premium += 1;
    else free += 1;
  }
  return { free, premium };
}

export default function Profile() {
  const bottomSpace = useBottomSpace();
  const onBarScroll = useTabBarScroll();
  const { user, signOut, unreadMessages, adUnlocks } = useAuth();
  const { recipes } = useData();
  const { colors, theme } = useAppTheme();
  const [deleting, setDeleting] = useState(false);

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
        <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: bottomSpace }} onScroll={onBarScroll} scrollEventThrottle={32}>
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
              লগইন করলে প্রিয় রেসিপি আর নোটিফিকেশন সব জায়গায় একসাথে থাকবে।
            </T>
            <Pressable onPress={() => router.push({ pathname: '/login', params: { next: '/profile' } })} style={{ marginTop: 6, backgroundColor: '#FFF', paddingHorizontal: 26, paddingVertical: 11, borderRadius: 999, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Ionicons name="log-in-outline" size={18} color={colors.primary} />
              <T bold color={colors.primary}>
                লগইন / একাউন্ট খুলুন
              </T>
            </Pressable>
          </View>
          <MenuGroup>
            <MenuRow icon="diamond-outline" label="প্রিমিয়াম রেসিপি" hint="সব প্রিমিয়াম রেসিপি" onPress={() => router.navigate('/premium')} tint="#C69214" last />
          </MenuGroup>
          {moreGroup}
          {version}
        </ScrollView>
      </View>
    );
  }

  const paid = isPaidPlanActive(user);
  const expMs = getSubscriptionExpiresMillis(user.subscriptionExpiresAt);
  const isAdmin = user.role === 'admin';
  const premiumUsed = getUserPremiumUnlockedIds(user, recipes).length;
  const viewed = viewedCounts(user, recipes, adUnlocks.recipeIds);
  // Premium recipes a free member opened today by watching an ad, against the daily limit.
  const adToday = adUnlocks.day === dhakaDay() ? adUnlocks.dayCount : 0;
  const adLimit = theme.adUnlocksPerDay;
  const showAdLimit = !paid && theme.adsEnabled && adLimit > 0;
  const premiumQuota = getUserPremiumQuota(user, recipes);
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

  const tone = paid
    ? user.subscriptionPlan === 'pro'
      ? CARD_COLORS.pro
      : CARD_COLORS.standard
    : expired
      ? CARD_COLORS.expired
      : CARD_COLORS.free;
  const card = { ...tone, text: '#FFF', sub: 'rgba(255,255,255,0.88)', light: true };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: bottomSpace }} onScroll={onBarScroll} scrollEventThrottle={32}>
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
                  {isAdmin ? 'এডমিন' : paid ? `${planName} প্রিমিয়াম সদস্য` : 'ফ্রি সদস্য'}
                </T>
              </View>
            </View>
            <Pressable onPress={() => router.push('/edit-profile')} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' }} hitSlop={6}>
              <Ionicons name="create-outline" size={19} color={colors.primary} />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Stat n={(user.favoriteRecipeIds || []).length} label="প্রিয় রেসিপি" />
            <Stat n={viewed.free} label="ফ্রি রেসিপি দেখা" />
            <Stat n={viewed.premium} label="প্রিমিয়াম দেখা" />
          </View>
        </View>

        {/* Member card */}
        {!isAdmin ? (
          <View style={{ borderRadius: 22, overflow: 'hidden', padding: 18, gap: 14 }}>
            <Gradient from={card.from} to={card.to} />
            <View style={{ position: 'absolute', right: -20, bottom: -30, opacity: 0.16 }}>
              <CrownBadge size={130} color="#FFF" />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
                {paid ? <CrownBadge size={22} color="#FFF" /> : <Ionicons name="leaf" size={21} color="#FFF" />}
              </View>
              <View style={{ flex: 1 }}>
                <T size={11.5} color={card.sub} style={{ letterSpacing: 0.4 }}>
                  সদস্য কার্ড
                </T>
                <T bold size={17} color={card.text}>
                  {paid ? `${planName} প্রিমিয়াম` : expired ? 'প্রিমিয়াম অ্যাক্সেসের মেয়াদ শেষ' : 'ফ্রি অ্যাকাউন্ট'}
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
              <QuotaBar label="ফ্রি রেসিপি" used={viewed.free} total={0} text="সব খোলা" light={card.light} />
              {paid ? (
                <QuotaBar label="প্রিমিয়াম" used={premiumUsed} total={premiumQuota} light={card.light} />
              ) : showAdLimit ? (
                <QuotaBar label="আজকের প্রিমিয়াম" used={adToday} total={adLimit} light={card.light} />
              ) : null}
            </View>
            {paid ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="checkmark-circle" size={14} color={card.text} />
                <T size={11.5} color={card.sub}>
                  বিজ্ঞাপন ছাড়া অ্যাপ চালু আছে
                </T>
              </View>
            ) : null}
            {showAdLimit ? (
              <T size={11.5} color={card.sub}>
                {adToday >= adLimit
                  ? 'আজকের প্রিমিয়াম রেসিপি দেখা শেষ। কাল আবার দেখতে পারবেন।'
                  : `আজ আরও ${toBengaliDigits(adLimit - adToday)}টি প্রিমিয়াম রেসিপি দেখতে পারবেন।`}
              </T>
            ) : null}
            {!paid ? (
              <Pressable onPress={() => router.navigate('/premium')} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.22)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 }}>
                <CrownBadge size={15} color="#FFF" />
                <T bold size={13} color="#FFF">
                  প্রিমিয়াম রেসিপি দেখুন
                </T>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <AdminChatCard unread={unreadMessages} onPress={() => router.push('/messages')} />

        <MenuGroup title="আমার রান্নাঘর">
          <MenuRow icon="heart-outline" label="প্রিয় রেসিপি" onPress={() => router.navigate('/favorites')} tint="#E0245E" />
          <MenuRow icon="time-outline" label="সম্প্রতি দেখা রেসিপি" onPress={() => router.push('/history')} tint="#7C3AED" />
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
