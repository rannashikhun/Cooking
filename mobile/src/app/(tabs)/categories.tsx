import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { AdBanner } from '../../components/AdBanner';
import { AppHeader } from '../../components/AppHeader';
import { useBottomSpace, useTabBarScroll } from '../../components/BottomBar';
import { CategoryIcon } from '../../components/CategoryIcon';
import { DataError } from '../../components/DataError';
import { SearchBox } from '../../components/SearchBox';
import { Empty, Loader, Pic, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { useUi } from '../../context/UiContext';
import { toBengaliDigits } from '../../lib/format';
import { CARD_SHADOW, LOOK, SOFT_TINTS, pageBg } from '../../lib/look';
import { router } from '../../lib/nav';
import { recordCategoryInterestClick } from '../../lib/service';
import type { Recipe, RecipeCategory } from '../../lib/types';

type Item = { cat: RecipeCategory; count: number; photos: Recipe[]; tint: string };

/**
 * The footer menu's ক্যাটাগরি page: every category as a card, the ones with
 * the most recipes first, each with its icon, its count and a few of its
 * recipe photos. A tap opens the রেসিপি page with that category picked.
 */
export default function CategoriesScreen() {
  const bottomSpace = useBottomSpace();
  const onBarScroll = useTabBarScroll();
  const { recipes, categories, loaded, error } = useData();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const { setFilter, bumpInterest } = useUi();
  const { width: screenW } = useWindowDimensions();
  const [q, setQ] = useState('');

  const items = useMemo<Item[]>(() => {
    const by: Record<string, Recipe[]> = {};
    recipes.forEach((r) => r.category && (by[r.category] = by[r.category] || []).push(r));
    return categories
      .filter((c) => c.isActive !== false)
      .map((c, i) => ({ c, i, list: by[c.name] || [] }))
      .sort((a, b) => b.list.length - a.list.length || a.i - b.i)
      .map(({ c, list }, k) => ({ cat: c, count: list.length, photos: list.filter((r) => r.imageUrl).slice(0, 3), tint: SOFT_TINTS[k % SOFT_TINTS.length] }));
  }, [recipes, categories]);
  const query = q.trim().toLowerCase();
  const shown = query ? items.filter((x) => x.cat.name.toLowerCase().includes(query)) : items;
  const withRecipes = items.filter((x) => x.count > 0).length;

  const contentW = Math.min(screenW, 640);
  const cols = contentW >= 560 ? 3 : 2;
  const rows: Item[][] = [];
  for (let i = 0; i < shown.length; i += cols) rows.push(shown.slice(i, i + cols));

  const open = (name: string) => {
    if (name !== 'সব') {
      recordCategoryInterestClick(user?.uid, name);
      bumpInterest();
    }
    setFilter(name);
    router.navigate({ pathname: '/recipes', params: { opt: '', t: String(Date.now()) } });
  };

  const header = (
    <View style={{ paddingBottom: 6 }}>
      {/* Top panel */}
      <View style={{ marginHorizontal: 16, marginTop: 14, borderRadius: 24, overflow: 'hidden', padding: 18, gap: 14 }}>
        <Svg style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="catHeroBg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={colors.primary} />
              <Stop offset="1" stopColor={colors.primaryDark} />
            </LinearGradient>
            <RadialGradient id="catHeroGlow" cx="0.95" cy="0.05" r="0.7">
              <Stop offset="0" stopColor={LOOK.orange} stopOpacity="0.45" />
              <Stop offset="1" stopColor={LOOK.orange} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#catHeroBg)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#catHeroGlow)" />
        </Svg>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 50, height: 50, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center' }}>
            <MaterialCommunityIcons name="shape-outline" size={26} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <T display size={21} color="#FFFFFF" style={{ lineHeight: 32 }}>
              রেসিপির ক্যাটাগরি
            </T>
            <T size={12.5} color="rgba(255,255,255,0.82)">
              যে ধরনের রান্না শিখতে চান, বেছে নিন
            </T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Stat value={toBengaliDigits(items.length)} label="ক্যাটাগরি" />
          <Stat value={toBengaliDigits(recipes.length)} label="রেসিপি" />
          <Stat value={toBengaliDigits(withRecipes)} label="রেসিপি আছে" />
        </View>
      </View>

      <View style={{ marginHorizontal: 16, marginTop: 14 }}>
        <SearchBox value={q} onChangeText={setQ} placeholder="ক্যাটাগরির নাম লিখুন..." />
      </View>

      {/* All recipes */}
      {!query ? (
        <Pressable
          onPress={() => open('সব')}
          style={({ pressed }) => [
            { marginHorizontal: 16, marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, backgroundColor: LOOK.orange, transform: [{ scale: pressed ? 0.985 : 1 }] },
            { shadowColor: LOOK.orange, shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 4 },
          ]}
        >
          <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
            <MaterialCommunityIcons name="silverware-fork-knife" size={24} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <T bold size={16} color="#FFFFFF">
              সব রেসিপি
            </T>
            <T size={12} color="rgba(255,255,255,0.88)">
              {toBengaliDigits(recipes.length)}টি রেসিপি এক জায়গায়
            </T>
          </View>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="arrow-forward" size={17} color={LOOK.orange} />
          </View>
        </Pressable>
      ) : null}
      <View style={{ height: 14 }} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: pageBg(colors.background) }}>
      <AppHeader />
      {!loaded ? (
        <Loader label="ক্যাটাগরি আসছে..." />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(row) => row.map((x) => x.cat.id || x.cat.name).join('|')}
          contentContainerStyle={{ paddingBottom: bottomSpace, width: '100%', maxWidth: 640, alignSelf: 'center' }}
          onScroll={onBarScroll}
          scrollEventThrottle={32}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={header}
          renderItem={({ item: row }) => (
            <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginBottom: 12 }}>
              {row.map((x) => (
                <CategoryCard key={x.cat.id || x.cat.name} item={x} onPress={() => open(x.cat.name)} />
              ))}
              {row.length < cols ? Array.from({ length: cols - row.length }).map((_, k) => <View key={`e${k}`} style={{ flex: 1 }} />) : null}
            </View>
          )}
          ListFooterComponent={shown.length ? <AdBanner /> : undefined}
          ListEmptyComponent={
            error && recipes.length === 0 ? (
              <DataError />
            ) : (
              <Empty icon="search-outline" title="কোনো ক্যাটাগরি পাওয়া যায়নি" text="অন্য নাম দিয়ে খুঁজে দেখুন।" />
            )
          }
        />
      )}
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.13)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' }}>
      <T bold size={17} color="#FFFFFF" style={{ lineHeight: 24 }}>
        {value}
      </T>
      <T size={11} color="rgba(255,255,255,0.82)">
        {label}
      </T>
    </View>
  );
}

/** One category: a tinted icon tile, its name and count, and up to three of its recipe photos. */
function CategoryCard({ item, onPress }: { item: Item; onPress: () => void }) {
  const { cat, count, photos, tint } = item;
  const empty = count === 0;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${cat.name}, ${toBengaliDigits(count)}টি রেসিপি`}
      style={({ pressed }) => [
        { flex: 1, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LOOK.line, padding: 10, gap: 10, transform: [{ scale: pressed ? 0.97 : 1 }] },
        CARD_SHADOW,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 52, height: 52, borderRadius: 17, backgroundColor: tint, alignItems: 'center', justifyContent: 'center', opacity: empty ? 0.75 : 1 }}>
          <CategoryIcon iconKey={cat.iconKey} iconImageUrl={cat.iconImageUrl} name={cat.name} size={32} />
        </View>
        <View style={{ flex: 1 }}>
          <T bold size={14} lines={2} color={LOOK.ink} style={{ lineHeight: 20 }}>
            {cat.name}
          </T>
          <T size={11.5} bold color={empty ? '#B5A48F' : LOOK.orange} style={{ lineHeight: 17 }}>
            {empty ? 'শীঘ্রই আসছে' : `${toBengaliDigits(count)}টি রেসিপি`}
          </T>
        </View>
      </View>
      {/* Photo strip: the category's recipes, or a soft empty bar */}
      <View style={{ flexDirection: 'row', gap: 4, borderRadius: 12, overflow: 'hidden' }}>
        {[0, 1, 2].map((k) => {
          const r = photos[k];
          return (
            <View key={k} style={{ flex: 1, aspectRatio: 16 / 9, backgroundColor: r ? '#EFE6DA' : tint, alignItems: 'center', justifyContent: 'center' }}>
              {r ? <Pic uri={r.imageUrl} style={{ width: '100%', height: '100%' }} /> : <MaterialCommunityIcons name="silverware-variant" size={14} color="#C9B9A4" />}
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}
