import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { showRewardedForRecipe } from '../lib/ads';
import { toBengaliDigits } from '../lib/format';
import { adUnlocksLeftToday } from '../lib/membership';
import { getGuestFreeLimit } from '../lib/limits';
import { setPremiumGate } from '../lib/premiumGate';
import { GUEST_READS_KEY, getLocalRecipeReads, getUserPremiumQuota, getUserPremiumUnlockedIds, isPaidPlanActive } from '../lib/service';
import type { Recipe } from '../lib/types';
import { Pic, T } from './ui';

type Why = 'guest' | 'free' | 'expired' | 'quota' | 'guest_free';

const recipePath = (id: string) => `/recipe/${encodeURIComponent(id)}`;

/**
 * When someone who can't open a premium recipe yet taps one, this popup comes
 * up first: watch one ad to open it (a few a day), or become a member.
 * An ad only ever starts from the person's own tap.
 */
export function PremiumGateHost() {
  const { user, adUnlocks } = useAuth();
  const { recipes, plans } = useData();
  const { colors, theme } = useAppTheme();
  const toast = useToast();
  const [open, setOpen] = useState<{ recipe: Recipe; why: Why } | null>(null);
  const [busy, setBusy] = useState<'' | 'ad' | 'wait'>('');

  // adUnlocksPerDay 0 in appConfig turns the watch-an-ad unlock off.
  const adsOn = Boolean(theme.adsEnabled) && theme.adUnlocksPerDay > 0;
  const buyOn = Boolean(theme.purchasesEnabled);
  const adLeft = adUnlocksLeftToday(adUnlocks);

  useEffect(() => {
    setPremiumGate((r) => {
      const recipe = typeof r === 'string' ? recipes.find((x) => x.id === r) : r;
      if (!recipe) return false;
      if (!recipe.isPremium) {
        // A guest who has read appConfig's guestFreeLimit free recipes is asked to log in
        // when they open a new one; logged-in members read every free recipe.
        if (user) return false;
        const reads = getLocalRecipeReads(GUEST_READS_KEY);
        if (reads.includes(recipe.id) || reads.length < getGuestFreeLimit()) return false;
        setBusy('');
        setOpen({ recipe, why: 'guest_free' });
        return true;
      }
      if (!adsOn && !buyOn) return false;
      if (user?.role === 'admin') return false;
      let why: Why;
      if (!user) why = 'guest';
      else {
        if (adUnlocks.recipeIds.includes(recipe.id)) return false;
        const openedIds = getUserPremiumUnlockedIds(user, recipes);
        if (openedIds.includes(recipe.id)) return false;
        if (isPaidPlanActive(user)) {
          if (openedIds.length < getUserPremiumQuota(user, plans, recipes)) return false;
          why = 'quota';
        } else {
          why = user.subscriptionPlan === 'standard' || user.subscriptionPlan === 'pro' ? 'expired' : 'free';
        }
      }
      // A member with no ad left today and no way to buy has nothing to choose here.
      if (why !== 'guest' && !buyOn && adLeft <= 0) return false;
      setBusy('');
      setOpen({ recipe, why });
      return true;
    });
    return () => setPremiumGate(null);
  }, [user, adUnlocks, recipes, plans, adsOn, buyOn, adLeft]);

  // After the ad, wait for the server to record it, then open the recipe.
  const waitingId = busy === 'wait' ? open?.recipe.id : undefined;
  const unlocked = waitingId ? adUnlocks.recipeIds.includes(waitingId) : false;
  useEffect(() => {
    if (!waitingId) return;
    if (unlocked) {
      setOpen(null);
      setBusy('');
      router.push(recipePath(waitingId));
      return;
    }
    const t = setTimeout(() => {
      setOpen(null);
      setBusy('');
      toast('বিজ্ঞাপনটি এখনো যাচাই হয়নি। একটু পরে রেসিপিটি আবার খুলে দেখুন।');
      router.push(recipePath(waitingId));
    }, 20_000);
    return () => clearTimeout(t);
  }, [waitingId, unlocked, toast]);

  if (!open) return null;
  const { recipe, why } = open;
  const close = () => {
    if (busy) return;
    setOpen(null);
  };
  const go = (path: string, params?: Record<string, string>) => {
    setOpen(null);
    router.push(params ? { pathname: path as never, params } : (path as never));
  };
  const plansPath = theme.showMembershipTab ? '/membership' : '/plans';

  const watchAd = async () => {
    if (!user || busy || adLeft <= 0) return;
    setBusy('ad');
    const r = await showRewardedForRecipe(user.uid, recipe.id);
    if (r === 'earned') return setBusy('wait');
    setBusy('');
    if (r === 'preview') {
      setOpen(null);
      toast('প্রিভিউতে রেসিপি খোলে না। অ্যাপে বিজ্ঞাপন শেষ হলে রেসিপিটি নিজেই খুলে যাবে।');
    } else if (r === 'closed') toast('বিজ্ঞাপনটি শেষ পর্যন্ত দেখলে রেসিপিটি খুলবে।');
    else if (r === 'not_saved') toast('বিজ্ঞাপন দেখা হয়েছে, কিন্তু রেসিপিটি খোলা যায়নি। একটু পরে আবার চেষ্টা করুন।');
    else toast('এখন কোনো বিজ্ঞাপন পাওয়া যায়নি। একটু পরে আবার চেষ্টা করুন।');
  };

  const guestFree = why === 'guest_free';
  const showAdButton = !guestFree && adsOn && (why === 'guest' || adLeft > 0);
  const adDoneToday = !guestFree && adsOn && why !== 'guest' && adLeft <= 0;
  const memberLabel =
    why === 'expired' ? 'প্ল্যান রিনিউ করুন' : why === 'quota' ? 'প্ল্যান আপগ্রেড করুন' : 'মেম্বার হোন, ৭ দিন ফ্রি';

  return (
    <Modal transparent animationType="fade" visible={busy !== 'ad'} onRequestClose={close}>
      <Pressable onPress={close} style={{ flex: 1, backgroundColor: '#0008', alignItems: 'center', justifyContent: 'center', padding: 22 }}>
        <Pressable onPress={() => {}} style={{ width: '100%', maxWidth: 380, borderRadius: 20, backgroundColor: '#FFFDF8', overflow: 'hidden' }}>
          <View>
            <Pic uri={recipe.imageUrl} style={{ width: '100%', height: 170 }} />
            {guestFree ? (
              <View style={{ position: 'absolute', left: 12, top: 12, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                <MaterialCommunityIcons name="book-open-page-variant-outline" size={14} color="#FFF" />
                <T bold size={12} color="#FFF">ফ্রি রেসিপি</T>
              </View>
            ) : (
              <View style={{ position: 'absolute', left: 12, top: 12, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#F4C430', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                <MaterialCommunityIcons name="crown" size={14} color="#1A1A1A" />
                <T bold size={12} color="#1A1A1A">প্রিমিয়াম</T>
              </View>
            )}
            {!busy ? (
              <Pressable onPress={close} hitSlop={10} style={{ position: 'absolute', right: 10, top: 10, width: 32, height: 32, borderRadius: 16, backgroundColor: '#0007', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={20} color="#FFF" />
              </Pressable>
            ) : null}
          </View>
          <View style={{ padding: 18, gap: 8 }}>
            <T bold size={18} color="#2B2118" lines={2}>{recipe.title}</T>
            <T size={13.5} color="#6B5E50">
              {guestFree
                ? `অতিথি হিসেবে ${toBengaliDigits(theme.guestFreeLimit)}টি ফ্রি রেসিপি দেখা শেষ। লগইন করলে সব ফ্রি রেসিপি কোনো সীমা ছাড়াই দেখতে পারবেন।`
                : why === 'expired'
                ? 'এটা প্রিমিয়াম রেসিপি। আপনার প্ল্যানের মেয়াদ শেষ হয়েছে।'
                : why === 'quota'
                  ? 'এটা প্রিমিয়াম রেসিপি। আপনার প্ল্যানের প্রিমিয়াম রেসিপি দেখার সীমা শেষ হয়েছে।'
                  : 'এটা প্রিমিয়াম রেসিপি।'}
            </T>

            {busy === 'wait' ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14 }}>
                <ActivityIndicator color={colors.primary} />
                <T bold color={colors.primary}>রেসিপি খুলছে...</T>
              </View>
            ) : (
              <View style={{ gap: 10, marginTop: 6 }}>
                {guestFree ? (
                  <Pressable
                    onPress={() => go('/login', { next: recipePath(recipe.id) })}
                    style={{ backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 13, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }}
                  >
                    <MaterialCommunityIcons name="login" size={20} color="#FFF" />
                    <T bold color="#FFF">লগইন করে সব ফ্রি রেসিপি দেখুন</T>
                  </Pressable>
                ) : null}
                {showAdButton ? (
                  <Pressable
                    onPress={why === 'guest' ? () => go('/login', { next: recipePath(recipe.id) }) : watchAd}
                    style={{ backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                  >
                    <MaterialCommunityIcons name={why === 'guest' ? 'login' : 'play-circle-outline'} size={22} color="#FFF" />
                    <View style={{ flex: 1 }}>
                      <T bold color="#FFF">{why === 'guest' ? 'লগইন করে বিজ্ঞাপন দেখে খুলুন' : 'একটা অ্যাড দেখে খুলুন'}</T>
                      <T size={11.5} color="#FFFFFFD0">
                        {why === 'guest'
                          ? `লগইন করলে দিনে ${toBengaliDigits(theme.adUnlocksPerDay)}টি প্রিমিয়াম রেসিপি এভাবে খোলা যায়`
                          : 'ছোট একটা বিজ্ঞাপন শেষ হলেই রেসিপিটি খুলে যাবে'}
                      </T>
                    </View>
                    {why !== 'guest' ? (
                      <View style={{ backgroundColor: '#FFFFFF33', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center' }}>
                        <T bold size={13} color="#FFF">{`আজ ${toBengaliDigits(adLeft)}টি`}</T>
                        <T size={10} color="#FFFFFFD0">বাকি</T>
                      </View>
                    ) : null}
                  </Pressable>
                ) : null}

                {adDoneToday ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F3EEE6', borderRadius: 12, padding: 10 }}>
                    <MaterialCommunityIcons name="clock-outline" size={18} color="#7A6B5B" />
                    <T size={12.5} color="#5A4D40" style={{ flex: 1 }}>
                      {`আজকের ${toBengaliDigits(theme.adUnlocksPerDay)}টি খোলা হয়ে গেছে। কাল আবার অ্যাড দেখে খুলতে পারবেন।`}
                    </T>
                  </View>
                ) : null}

                {buyOn && !guestFree ? (
                  <Pressable
                    onPress={() => (user ? go(plansPath) : go('/login', { next: plansPath }))}
                    style={{ backgroundColor: '#F4C430', borderRadius: 14, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}
                  >
                    <MaterialCommunityIcons name="crown-outline" size={19} color="#1A1A1A" />
                    <T bold color="#1A1A1A">{memberLabel}</T>
                  </Pressable>
                ) : null}

                <Pressable onPress={() => go(recipePath(recipe.id))} hitSlop={6} style={{ alignSelf: 'center', paddingVertical: 4 }}>
                  <T size={12.5} color="#7A6B5B" style={{ textDecorationLine: 'underline' }}>রেসিপির পাতা দেখুন</T>
                </Pressable>
              </View>
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
