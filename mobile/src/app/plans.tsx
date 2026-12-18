import React from 'react';
import { ScrollView, View } from 'react-native';
import { PlanCard } from '../components/PlanCard';
import { Empty, Loader, T } from '../components/ui';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { sortByOrderIndexAsc } from '../lib/service';

export default function Plans() {
  const { plans, loaded } = useData();
  const { colors, theme } = useAppTheme();
  if (!theme.purchasesEnabled) return <Empty icon="pricetags-outline" title="এখন অ্যাপে প্ল্যান কেনা বন্ধ আছে" />;
  if (!loaded) return <Loader />;
  const list = sortByOrderIndexAsc(plans);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <View style={{ gap: 4, marginBottom: 4 }}>
        <T bold size={20}>
          আপনার জন্য সঠিক প্ল্যান বেছে নিন
        </T>
        <T muted size={14}>
          প্রিমিয়াম রেসিপি একবার খুললে তা সবসময় আপনার জন্য খোলা থাকবে।
        </T>
      </View>
      {list.length ? list.map((p) => <PlanCard key={p.id} plan={p} />) : <Empty icon="pricetags-outline" title="এখন কোনো প্ল্যান নেই" />}
    </ScrollView>
  );
}
