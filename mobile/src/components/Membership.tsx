import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { billingSupported, loadPlayOffers, openPlaySubscriptions, restorePlayPurchases, startPlayPurchase } from '../lib/billing';
import { formatBengaliDate, toBengaliDigits as bn } from '../lib/format';
import {
  OFFLINE_LIMITS,
  PLAY_PRODUCT_IDS,
  STANDARD_MONTHLY_PREMIUM,
  memberTier,
  membershipExpiresMs,
  tierLabel,
  type BillingPeriod,
  type PaidTier,
  type PlayOffer,
} from '../lib/membership';
import { FREE_RECIPE_LIMIT } from '../lib/service';
import { Gradient } from './Brand';
import { PlanCard } from './PlanCard';
import { Empty, T } from './ui';

const PERKS: { icon: keyof typeof Ionicons.glyphMap; title: string; text: string }[] = [
  { icon: 'eye-off-outline', title: 'বিজ্ঞাপন নেই', text: 'পুরো অ্যাপ বিজ্ঞাপন ছাড়া' },
  { icon: 'lock-open-outline', title: 'প্রিমিয়াম রেসিপি', text: 'বাছাই করা বিশেষ রান্না' },
  { icon: 'cloud-download-outline', title: 'অফলাইনে বেশি', text: 'ইন্টারনেট ছাড়াও রান্না' },
];

/** The membership page. Buying happens only through Google Play. */
export function MembershipScreen({ withHeaderSpace }: { withHeaderSpace?: boolean }) {
  const { plans } = useData();
  const { colors, theme } = useAppTheme();
  const { user, playMembership } = useAuth();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState<BillingPeriod>('monthly');
  const [offers, setOffers] = useState<PlayOffer[] | null>(null);
  const [busy, setBusy] = useState<PaidTier | 'restore' | ''>('');

  const sitePlan = (tier: PaidTier) => plans.find((p) => p.tier === tier);
  const examplePrices = useMemo(
    () => ({ standard: sitePlan('standard')?.priceAmount || 0, pro: sitePlan('pro')?.priceAmount || 0 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plans]
  );
  const standardMonthly = sitePlan('standard')?.recipeLimit || STANDARD_MONTHLY_PREMIUM;

  useEffect(() => {
    if (!theme.purchasesEnabled) return;
    let alive = true;
    loadPlayOffers(examplePrices)
      .then((o) => alive && setOffers(o))
      .catch(() => alive && setOffers([]));
    return () => {
      alive = false;
    };
  }, [theme.purchasesEnabled, examplePrices]);

  if (!theme.purchasesEnabled) return <Empty icon="diamond-outline" title="এই পাতাটি এখন বন্ধ আছে" />;

  const tier = memberTier(user);
  const exp = membershipExpiresMs(user);
  const offerFor = (t: PaidTier) => offers?.find((o) => o.tier === t && o.period === period);

  const buy = async (t: PaidTier) => {
    if (!user) {
      router.push({ pathname: '/login', params: { next: '/plans' } });
      return;
    }
    const offer = offerFor(t);
    if (!offer || offer.example) {
      toast('প্রিভিউতে কেনা যায় না। অ্যাপে Google Play দিয়ে কেনা যাবে।');
      return;
    }
    setBusy(t);
    const res = await startPlayPurchase(offer, user.uid);
    setBusy('');
    if (res === 'unavailable') toast('Google Play এখন সাড়া দিচ্ছে না। একটু পরে চেষ্টা করুন।');
    else if (res === 'error') toast('কেনা শুরু করা যায়নি। একটু পরে চেষ্টা করুন।');
  };

  const restore = async () => {
    if (!user) {
      router.push({ pathname: '/login', params: { next: '/plans' } });
      return;
    }
    if (!billingSupported) {
      toast('প্রিভিউতে এটা কাজ করে না। অ্যাপে Google Play থেকে আগের কেনা মেম্বারশিপ ফিরে আসবে।');
      return;
    }
    setBusy('restore');
    const n = await restorePlayPurchases(user.uid).catch(() => -1);
    setBusy('');
    toast(n > 0 ? 'আপনার মেম্বারশিপ আবার চালু হয়েছে।' : n === 0 ? 'এই Google একাউন্টে কোনো চালু মেম্বারশিপ পাওয়া যায়নি।' : 'এখন যাচাই করা যায়নি। একটু পরে চেষ্টা করুন।');
  };

  const paidCard = (t: PaidTier) => {
    const offer = offerFor(t);
    const isCurrent = tier === t;
    const managedHere = isCurrent && Boolean(playMembership && playMembership.tier === t);
    const trial = offer && offer.trialDays > 0 && !isCurrent ? offer.trialDays : 0;
    const loading = offers === null;
    const features =
      t === 'standard'
        ? [
            'পুরো অ্যাপ বিজ্ঞাপন ছাড়া',
            period === 'yearly' ? `বছরে ${bn(standardMonthly * 12)}টি প্রিমিয়াম রেসিপি` : `প্রতি মাসে ${bn(standardMonthly)}টি প্রিমিয়াম রেসিপি`,
            `অফলাইনে ${bn(OFFLINE_LIMITS.standard)}টি রেসিপি রাখা যাবে`,
            'একবার খোলা রেসিপি সবসময় খোলা থাকবে',
          ]
        : [
            'পুরো অ্যাপ বিজ্ঞাপন ছাড়া',
            'সব প্রিমিয়াম রেসিপি খোলা',
            `অফলাইনে ${bn(OFFLINE_LIMITS.pro)}টি রেসিপি রাখা যাবে`,
            ...(trial ? [`নতুন সদস্যদের জন্য প্রথম ${bn(trial)} দিন ফ্রি`] : []),
          ];
    const button = managedHere
      ? 'Google Play-তে পরিচালনা করুন'
      : isCurrent
        ? 'আপনার প্ল্যান চালু আছে'
        : loading
          ? 'দাম আসছে...'
          : !offer
            ? 'এখন পাওয়া যাচ্ছে না'
            : trial
              ? `${bn(trial)} দিন ফ্রি শুরু করুন`
              : 'সাবস্ক্রাইব করুন';
    return (
      <PlanCard
        key={t}
        look={t}
        name={tierLabel(t)}
        price={offer?.priceLabel || (loading ? '...' : '—')}
        per={offer?.priceLabel ? (period === 'yearly' ? '/বছর' : '/মাস') : undefined}
        note={
          trial
            ? `প্রথম ${bn(trial)} দিন বিনামূল্যে, তারপর ${offer?.priceLabel || ''}${period === 'yearly' ? '/বছর' : '/মাস'}`
            : period === 'yearly'
              ? '১২ মাস, দাম ১০ মাসের (২ মাস ফ্রি)'
              : 'প্রতি মাসে নিজে থেকে নবায়ন হয়'
        }
        badge={trial ? `${bn(trial)} দিন ফ্রি` : t === 'pro' ? 'সবচেয়ে বেশি সুবিধা' : undefined}
        features={features}
        current={isCurrent}
        button={button}
        busy={busy === t}
        disabled={(isCurrent && !managedHere) || (!offer && !managedHere)}
        onPress={managedHere ? () => openPlaySubscriptions(PLAY_PRODUCT_IDS[t]) : () => buy(t)}
      />
    );
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#FCFBF8' }} contentContainerStyle={{ padding: 16, paddingBottom: 28 + (withHeaderSpace ? 0 : insets.bottom), gap: 16 }}>
      <View style={{ borderRadius: 24, overflow: 'hidden', padding: 20 }}>
        <Gradient from={colors.primary} to="#2D6A3A" />
        <View style={{ position: 'absolute', right: -30, top: -40, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.08)' }} />
        <View style={{ position: 'absolute', left: -20, bottom: -50, width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(244,196,48,0.12)' }} />
        <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
          <MaterialCommunityIcons name="crown" size={28} color="#F4C430" />
        </View>
        <T bold size={22} color="#FFF" style={{ marginTop: 12 }}>
          মেম্বারশিপ
        </T>
        <T size={13.5} color="rgba(255,255,255,0.88)" style={{ marginTop: 4, lineHeight: 22 }}>
          বিজ্ঞাপন ছাড়া অ্যাপ, প্রিমিয়াম রেসিপি আর অফলাইনে বেশি রেসিপি। Google Play দিয়ে নিরাপদে কিনুন।
        </T>
        {user ? (
          <View style={{ marginTop: 14, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}>
            <Ionicons name={tier === 'standard' || tier === 'pro' ? 'checkmark-circle' : 'person-circle-outline'} size={15} color="#FFF" />
            <T size={12.5} color="#FFF">
              {tier === 'standard' || tier === 'pro'
                ? `আপনার প্ল্যান: ${tierLabel(tier)}${
                    playMembership?.inTrial ? ' (ফ্রি ট্রায়াল)' : ''
                  }${exp ? ` · ${playMembership?.autoRenewing ? 'নবায়ন' : 'মেয়াদ'} ${formatBengaliDate(exp)}` : ''}`
                : tier === 'admin'
                  ? 'আপনি এডমিন, সব খোলা'
                  : 'আপনি এখন বেসিক (ফ্রি) সদস্য'}
            </T>
          </View>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {PERKS.map((p) => (
          <View key={p.title} style={{ flex: 1, backgroundColor: '#FFF', borderRadius: 16, borderWidth: 1, borderColor: '#EFEAE0', padding: 10, alignItems: 'center', gap: 4 }}>
            <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: '#F1F6EF', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={p.icon} size={18} color={colors.primary} />
            </View>
            <T bold size={12} center>
              {p.title}
            </T>
            <T size={10.5} center color="#7A746B" style={{ lineHeight: 15 }}>
              {p.text}
            </T>
          </View>
        ))}
      </View>

      <View style={{ flexDirection: 'row', backgroundColor: '#EFEBE3', borderRadius: 999, padding: 4 }}>
        {(['monthly', 'yearly'] as BillingPeriod[]).map((p) => {
          const on = period === p;
          return (
            <Pressable key={p} onPress={() => setPeriod(p)} style={{ flex: 1, borderRadius: 999, paddingVertical: 10, alignItems: 'center', backgroundColor: on ? '#FFF' : 'transparent', shadowColor: '#000', shadowOpacity: on ? 0.08 : 0, shadowRadius: 6, elevation: on ? 2 : 0 }}>
              <T bold={on} size={14} color={on ? colors.primary : '#6B6256'}>
                {p === 'monthly' ? 'মাসিক' : 'বাৎসরিক · ২ মাস ফ্রি'}
              </T>
            </Pressable>
          );
        })}
      </View>

      {paidCard('pro')}
      {paidCard('standard')}

      <PlanCard
        look="free"
        name="বেসিক"
        price="বিনামূল্যে"
        note="একাউন্ট খুললেই চালু"
        features={[
          'সব ফ্রি রেসিপি দেখা যাবে',
          theme.adUnlocksPerDay > 0 ? `বিজ্ঞাপন দেখে দিনে ${bn(theme.adUnlocksPerDay)}টি প্রিমিয়াম রেসিপি খোলা যাবে` : '',
          `অফলাইনে ${bn(OFFLINE_LIMITS.free)}টি রেসিপি রাখা যাবে`,
          'অ্যাপে বিজ্ঞাপন দেখাবে',
        ].filter(Boolean)}
        current={tier === 'free'}
        button={user ? (tier === 'free' ? 'আপনার একাউন্টে চালু আছে' : 'সবার জন্য বিনামূল্যে') : 'লগইন / একাউন্ট খুলুন'}
        onPress={user ? undefined : () => router.push({ pathname: '/login', params: { next: '/plans' } })}
      />

      <View style={{ backgroundColor: '#FFF', borderRadius: 16, borderWidth: 1, borderColor: '#EFEAE0', padding: 14, gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Ionicons name="logo-google-playstore" size={19} color={colors.primary} />
          <T size={12.5} color="#5B554C" style={{ flex: 1, lineHeight: 21 }}>
            পেমেন্ট হয় Google Play-এর মাধ্যমে। মেম্বারশিপ মেয়াদ শেষে নিজে থেকে নবায়ন হয়, Google Play থেকে যেকোনো সময় বাতিল করা যায়। ফ্রি ট্রায়াল শেষ হওয়ার আগে বাতিল করলে কোনো টাকা কাটবে না। আগে খোলা প্রিমিয়াম রেসিপি সবসময় খোলা থাকবে।
          </T>
        </View>
        <View style={{ flexDirection: 'row', gap: 16, paddingLeft: 29, flexWrap: 'wrap' }}>
          <Pressable onPress={restore} disabled={busy === 'restore'} hitSlop={8}>
            <T bold size={12.5} color={colors.primary}>
              {busy === 'restore' ? 'যাচাই হচ্ছে...' : 'কেনাকাটা ফিরিয়ে আনুন'}
            </T>
          </Pressable>
          <Pressable onPress={() => (billingSupported ? openPlaySubscriptions() : toast('প্রিভিউতে এটা কাজ করে না।'))} hitSlop={8}>
            <T bold size={12.5} color={colors.primary}>
              Google Play-তে সাবস্ক্রিপশন
            </T>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}
