import { Ionicons } from '@expo/vector-icons';
import { router } from '../../lib/nav';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { Empty, Loader, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { toBengaliDigits } from '../../lib/format';
import { sortByNewestCreatedAt } from '../../lib/service';
import type { CookingTip } from '../../lib/types';
import { AdBanner } from '../../components/AdBanner';
import { FloatingBottomNav, useBottomSpace, useHideOnScroll } from '../../components/BottomBar';

/** One colour per tip category, so the same kind of tip always looks the same. */
const TONES = [
  { main: '#E0A21B', soft: '#FDF5E2', icon: 'bulb' },
  { main: '#1E9E4A', soft: '#E8F6ED', icon: 'leaf' },
  { main: '#2E86DE', soft: '#E8F1FB', icon: 'water' },
  { main: '#F26B1D', soft: '#FEEFE5', icon: 'flame' },
  { main: '#8E44AD', soft: '#F3EAF8', icon: 'sparkles' },
  { main: '#C2185B', soft: '#FBE8EF', icon: 'heart' },
] as const;

function toneFor(category: string, order: string[]) {
  const i = Math.max(0, order.indexOf(category));
  return TONES[i % TONES.length];
}

export default function Tips() {
  const { tips, loaded } = useData();
  const { colors } = useAppTheme();
  const bottomSpace = useBottomSpace();
  const { hidden, onScroll } = useHideOnScroll();
  const [cat, setCat] = useState('সব');
  const sorted = useMemo(() => sortByNewestCreatedAt(tips), [tips]);
  const cats = useMemo(() => [...new Set(sorted.map((t) => t.category).filter(Boolean))], [sorted]);
  const list = cat === 'সব' ? sorted : sorted.filter((t) => t.category === cat);
  if (!loaded) return <Loader />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
      style={{ flex: 1, backgroundColor: colors.background }}
      onScroll={onScroll}
      scrollEventThrottle={32}
      data={list}
      keyExtractor={(t) => t.id}
      ListFooterComponent={<AdBanner style={{ marginHorizontal: 0 }} />}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: bottomSpace, gap: 12 }}
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 2 }}>
          <View style={{ borderRadius: 20, backgroundColor: colors.primary, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, overflow: 'hidden' }}>
            <View pointerEvents="none" style={{ position: 'absolute', right: -30, top: -34, width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.08)' }} />
            <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: '#FDF5E2', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="bulb" size={24} color="#E0A21B" />
            </View>
            <View style={{ flex: 1 }}>
              <T bold size={18} color="#FFF">
                রান্নার টিপস
              </T>
              <T size={12.5} color="rgba(255,255,255,0.85)">
                {toBengaliDigits(sorted.length)}টি ছোট কৌশল, রান্না হবে আরও সহজ
              </T>
            </View>
          </View>
          {cats.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
              {['সব', ...cats].map((c) => {
                const on = cat === c;
                const tone = c === 'সব' ? null : toneFor(c, cats);
                return (
                  <Pressable
                    key={c}
                    onPress={() => setCat(c)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingHorizontal: 12,
                      height: 32,
                      borderRadius: 16,
                      backgroundColor: on ? (tone ? tone.main : colors.primary) : '#FFF',
                      borderWidth: 1,
                      borderColor: on ? 'transparent' : '#E9E5DE',
                    }}
                  >
                    {tone && !on ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: tone.main }} /> : null}
                    <T bold={on} size={12.5} color={on ? '#FFF' : '#4B4339'} style={{ lineHeight: 17 }}>
                      {c === 'সব' ? 'সব টিপস' : c}
                    </T>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </View>
      }
      renderItem={({ item, index }) => <TipCard tip={item} index={index} tone={toneFor(item.category, cats)} />}
      ListEmptyComponent={<Empty icon="bulb-outline" title="এখনও কোনো টিপস নেই" />}
      />
      <FloatingBottomNav hidden={hidden} />
    </View>
  );
}

function TipCard({ tip, index, tone }: { tip: CookingTip; index: number; tone: (typeof TONES)[number] }) {
  return (
    <Pressable
      onPress={() => router.push(`/tips/${tip.id}`)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: 13,
        padding: 13,
        borderRadius: 18,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#EFEBE5',
        transform: [{ scale: pressed ? 0.985 : 1 }],
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
        elevation: 2,
      })}
    >
      <View style={{ width: 52, alignItems: 'center', gap: 6 }}>
        <View style={{ width: 50, height: 50, borderRadius: 16, backgroundColor: tone.soft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={tone.icon} size={23} color={tone.main} />
        </View>
        <T bold size={11} color={tone.main} style={{ lineHeight: 14 }}>
          #{toBengaliDigits(String(index + 1).padStart(2, '0'))}
        </T>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        {tip.category ? (
          <T bold size={11} color={tone.main} lines={1} style={{ lineHeight: 15 }}>
            {tip.category}
          </T>
        ) : null}
        <T bold size={15.5} lines={2} style={{ lineHeight: 22 }}>
          {tip.title}
        </T>
        {tip.summary ? (
          <T muted size={12.5} lines={2} style={{ lineHeight: 19 }}>
            {tip.summary}
          </T>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 5 }}>
          {tip.readTime ? (
            <>
              <Ionicons name="time-outline" size={13} color="#9A9387" />
              <T muted size={11.5} style={{ flex: 1 }}>
                {tip.readTime}
              </T>
            </>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          <T bold size={12} color={tone.main}>
            পড়ুন
          </T>
          <Ionicons name="arrow-forward" size={13} color={tone.main} />
        </View>
      </View>
    </Pressable>
  );
}
