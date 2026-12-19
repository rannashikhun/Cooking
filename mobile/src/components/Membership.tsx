import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { formatBengaliDate } from '../lib/format';
import { isPaidPlanActive, sortByOrderIndexAsc } from '../lib/service';
import { Gradient } from './Brand';
import { PlanCard, planDisplayName } from './PlanCard';
import { Empty, Loader, T } from './ui';

const PERKS: { icon: keyof typeof Ionicons.glyphMap; title: string; text: string }[] = [
  { icon: 'lock-open-outline', title: 'প্রিমিয়াম রেসিপি', text: 'বাছাই করা বিশেষ রান্না' },
  { icon: 'infinite-outline', title: 'সবসময় খোলা', text: 'একবার খুললে আর বন্ধ হবে না' },
  { icon: 'shield-checkmark-outline', title: 'সহজ পেমেন্ট', text: 'বিকাশ, নগদ, রকেট' },
];

/** The membership page: live plan prices from the site, redesigned for the app. */
export function MembershipScreen({ withHeaderSpace }: { withHeaderSpace?: boolean }) {
  const { plans, loaded } = useData();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { theme } = useAppTheme();
  if (!theme.purchasesEnabled) return <Empty icon="diamond-outline" title="এই পাতাটি এখন বন্ধ আছে" />;
  if (!loaded) return <Loader />;
  const list = sortByOrderIndexAsc(plans.filter((p) => p.isActive !== false));
  const paid = isPaidPlanActive(user);
  const currentPlan = user ? list.find((p) => p.tier === user.subscriptionPlan) : undefined;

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
          সদস্যপদ ও সাবস্ক্রিপশন
        </T>
        <T size={13.5} color="rgba(255,255,255,0.88)" style={{ marginTop: 4, lineHeight: 22 }}>
          পছন্দের প্ল্যান বেছে নিন, প্রিমিয়াম রেসিপি খুলে রান্না শুরু করুন।
        </T>
        {user ? (
          <View style={{ marginTop: 14, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}>
            <Ionicons name={paid ? 'checkmark-circle' : 'person-circle-outline'} size={15} color="#FFF" />
            <T size={12.5} color="#FFF">
              {paid
                ? `আপনার প্ল্যান: ${currentPlan ? planDisplayName(currentPlan) : user.subscriptionPlan}${user.subscriptionExpiresAt ? ` · মেয়াদ ${formatBengaliDate(user.subscriptionExpiresAt)}` : ''}`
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

      {list.length ? list.map((p) => <PlanCard key={p.id} plan={p} />) : <Empty icon="pricetags-outline" title="এখন কোনো প্ল্যান নেই" />}

      <View style={{ backgroundColor: '#FFF', borderRadius: 16, borderWidth: 1, borderColor: '#EFEAE0', padding: 14, flexDirection: 'row', gap: 10 }}>
        <Ionicons name="information-circle" size={20} color={colors.primary} />
        <T size={12.5} color="#5B554C" style={{ flex: 1, lineHeight: 21 }}>
          যেকোনো প্ল্যান আপগ্রেড করলে শুধু প্রিমিয়াম রেসিপির কোটা বাড়বে। আগে খোলা প্রিমিয়াম রেসিপি সবসময় আপনার জন্য খোলা থাকবে।
        </T>
      </View>
    </ScrollView>
  );
}
