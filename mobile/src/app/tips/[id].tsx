import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { Empty, Loader, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { formatBengaliDate } from '../../lib/format';
import { sortByNewestCreatedAt } from '../../lib/service';
import { FloatingBottomNav, useBottomSpace, useHideOnScroll } from '../../components/BottomBar';
import { TipThumb, tipToneFor } from '../../components/TipLook';

export default function TipDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tips, loaded } = useData();
  const { colors } = useAppTheme();
  const bottomSpace = useBottomSpace();
  const { hidden, onScroll } = useHideOnScroll();
  const { width } = useWindowDimensions();
  const cats = useMemo(() => [...new Set(sortByNewestCreatedAt(tips).map((t) => t.category).filter(Boolean))], [tips]);
  if (!loaded) return <Loader />;
  const tip = tips.find((t) => t.id === id);
  if (!tip) return <Empty icon="bulb-outline" title="টিপসটি পাওয়া যায়নি" />;
  const tone = tipToneFor(tip.category, cats);
  // Thumbnail across the top in 16:9, like the recipe page.
  const heroH = Math.min(Math.round((width * 9) / 16), 440);
  const meta = [tip.readTime, formatBengaliDate(tip.createdAt)].filter(Boolean).join(' • ');
  return (
    <View style={{ flex: 1, backgroundColor: colors.card }}>
      <ScrollView style={{ flex: 1 }} onScroll={onScroll} scrollEventThrottle={32} contentContainerStyle={{ paddingBottom: bottomSpace }}>
        <Stack.Screen options={{ title: tip.title }} />
        <TipThumb tip={tip} tone={tone} style={{ width: '100%', height: heroH }} iconSize={56} />
        <View
          style={{
            marginTop: -14,
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            backgroundColor: colors.card,
            paddingHorizontal: 20,
            paddingTop: 18,
            gap: 12,
          }}
        >
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {tip.category ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: tone.soft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Ionicons name={tone.icon} size={13} color={tone.main} />
                <T bold size={11.5} color={tone.main} style={{ lineHeight: 16 }}>
                  {tip.category}
                </T>
              </View>
            ) : null}
            {meta ? (
              <T muted size={12}>
                {meta}
              </T>
            ) : null}
          </View>
          <T bold size={22} style={{ lineHeight: 32 }}>
            {tip.title}
          </T>
          {tip.summary ? (
            <View style={{ borderLeftWidth: 3, borderLeftColor: tone.main, backgroundColor: tone.soft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 }}>
              <T size={14.5} color="#4B4339" style={{ lineHeight: 23 }}>
                {tip.summary}
              </T>
            </View>
          ) : null}
          <T recipe size={16} selectable>
            {tip.content}
          </T>
        </View>
      </ScrollView>
      <FloatingBottomNav hidden={hidden} />
    </View>
  );
}
