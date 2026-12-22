import { Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { Badge, Empty, Loader, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { formatBengaliDate } from '../../lib/format';
import { FloatingBottomNav, useBottomSpace, useHideOnScroll } from '../../components/BottomBar';

export default function TipDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tips, loaded } = useData();
  const { colors } = useAppTheme();
  const bottomSpace = useBottomSpace();
  const { hidden, onScroll } = useHideOnScroll();
  if (!loaded) return <Loader />;
  const tip = tips.find((t) => t.id === id);
  if (!tip) return <Empty icon="bulb-outline" title="টিপসটি পাওয়া যায়নি" />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.card }}>
      <ScrollView style={{ flex: 1 }} onScroll={onScroll} scrollEventThrottle={32} contentContainerStyle={{ padding: 20, paddingBottom: bottomSpace, gap: 12 }}>
      <Stack.Screen options={{ title: tip.title }} />
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {tip.category ? <Badge label={tip.category} color={colors.primary} /> : null}
        <T muted size={12}>
          {[tip.readTime, formatBengaliDate(tip.createdAt)].filter(Boolean).join(' • ')}
        </T>
      </View>
      <T bold size={22}>
        {tip.title}
      </T>
      {tip.summary ? (
        <T muted size={15}>
          {tip.summary}
        </T>
      ) : null}
      <T recipe size={16} selectable>
        {tip.content}
      </T>
      </ScrollView>
      <FloatingBottomNav hidden={hidden} />
    </View>
  );
}
