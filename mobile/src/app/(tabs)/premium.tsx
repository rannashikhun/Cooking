import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { AdBanner } from '../../components/AdBanner';
import { AdInList, adDueAfter } from '../../components/AdInList';
import { AppHeader } from '../../components/AppHeader';
import { useBottomSpace, useTabBarScroll } from '../../components/BottomBar';
import { CategoryIcon } from '../../components/CategoryIcon';
import { DataError } from '../../components/DataError';
import { Pagination } from '../../components/Pagination';
import { AccessBadge } from '../../components/RecipeCard';
import { SearchBox } from '../../components/SearchBox';
import { Empty, Loader, Pic, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { adUnlocksLeftToday, hasPremiumAccess } from '../../lib/access';
import { toBengaliDigits } from '../../lib/format';
import { openRecipe } from '../../lib/premiumGate';
import type { Recipe } from '../../lib/types';

/** Cards per page (rows of two). */
const PAGE_SIZE = 8;
/** How often the বিশেষ বাছাই row slides to its next card. */
const SLIDE_MS = 4500;

const GOLD = '#E9B949';
const GOLD_LIGHT = '#FCE7A8';
const GOLD_DEEP = '#9A6F07';
const INK = '#1C150C';
const INK_2 = '#3A2A12';

const cardShadow = {
  shadowColor: '#5A3E00',
  shadowOpacity: 0.12,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
};

/**
 * Dark-and-gold background behind the page's top and the featured cards' text.
 * Drawn at the size the box really has (measured), because on Android an SVG
 * set to 100% keeps its first size and leaves the rest of the box uncovered.
 */
function GoldGradient({ id }: { id: string }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: INK_2 }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (Math.abs(width - size.w) > 0.5 || Math.abs(height - size.h) > 0.5) setSize({ w: width, h: height });
      }}
    >
      {size.w > 0 && size.h > 0 ? (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={INK} />
              <Stop offset="0.6" stopColor={INK_2} />
              <Stop offset="1" stopColor="#6B4A0F" />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={size.w} height={size.h} fill={`url(#${id})`} />
          <Circle cx={size.w * 0.92} cy={size.h * 0.08} r={70} fill={GOLD} opacity={0.1} />
          <Circle cx={size.w * 0.78} cy={size.h * 0.96} r={46} fill={GOLD} opacity={0.07} />
        </Svg>
      ) : null}
    </View>
  );
}

function MetaRow({ recipe, light }: { recipe: Recipe; light?: boolean }) {
  const c = light ? '#F3E6C4' : '#7A6A52';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      {recipe.cookTime ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Ionicons name="time-outline" size={12} color={c} />
          <T size={11.5} color={c}>
            {recipe.cookTime}
          </T>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
        <Ionicons name="star" size={11} color={GOLD} />
        <T size={11.5} color={c}>
          {toBengaliDigits((recipe.rating || 0).toFixed(1))}
        </T>
      </View>
    </View>
  );
}

/** A large card in the "বিশেষ বাছাই" row: photo with the title on a dark-gold band. */
function SpotlightCard({ recipe, width }: { recipe: Recipe; width: number }) {
  return (
    <Pressable
      onPress={() => openRecipe(recipe)}
      style={({ pressed }) => [
        { width, borderRadius: 20, overflow: 'hidden', backgroundColor: INK_2, borderWidth: 1.5, borderColor: GOLD + 'AA', transform: [{ scale: pressed ? 0.98 : 1 }] },
        cardShadow,
      ]}
    >
      <Pic uri={recipe.imageUrl} style={{ width: '100%', height: width * 0.62 }} />
      <View style={{ position: 'absolute', top: 10, left: 10 }}>
        <AccessBadge premium id={recipe.id} size="sm" />
      </View>
      <View style={{ paddingHorizontal: 14, paddingTop: 11, paddingBottom: 13, gap: 6 }}>
        <GoldGradient id={`spot-${recipe.id}`} />
        <T bold size={10.5} color={GOLD} style={{ letterSpacing: 0.4 }}>
          {recipe.category}
        </T>
        <T bold size={15.5} lines={1} color="#FFF8E6">
          {recipe.title}
        </T>
        <MetaRow recipe={recipe} light />
      </View>
    </Pressable>
  );
}

/** A grid card: gold frame, photo, lock state and the recipe's name. */
function PremiumTile({ recipe, width }: { recipe: Recipe; width: number }) {
  return (
    <Pressable
      onPress={() => openRecipe(recipe)}
      style={({ pressed }) => [
        { width, borderRadius: 16, backgroundColor: '#FFFDF7', borderWidth: 1, borderColor: '#EED9A4', overflow: 'hidden', transform: [{ scale: pressed ? 0.97 : 1 }] },
        cardShadow,
      ]}
    >
      <Pic uri={recipe.imageUrl} style={{ width: '100%', height: width * 0.78 }} />
      <View style={{ position: 'absolute', top: 8, right: 8 }}>
        <AccessBadge premium id={recipe.id} size="sm" />
      </View>
      <View style={{ height: 3, backgroundColor: GOLD }} />
      <View style={{ paddingHorizontal: 10, paddingTop: 8, paddingBottom: 10, gap: 5 }}>
        <T bold size={13.5} lines={2} color="#1F1A14" style={{ minHeight: 38 }}>
          {recipe.title}
        </T>
        <MetaRow recipe={recipe} />
      </View>
    </Pressable>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: GOLD + '33' }}>
      <T bold size={17} color={GOLD_LIGHT}>
        {value}
      </T>
      <T size={11} color="#D9C79C">
        {label}
      </T>
    </View>
  );
}

function SectionHead({ title, icon }: { title: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, marginBottom: 10 }}>
      <MaterialCommunityIcons name={icon} size={18} color={GOLD_DEEP} />
      <T bold size={16} color="#2B2114">
        {title}
      </T>
      <View style={{ flex: 1, height: 1, backgroundColor: '#EED9A4', marginLeft: 4 }} />
    </View>
  );
}

/** The footer menu's প্রিমিয়াম page: a showcase of every premium recipe. */
export default function PremiumScreen() {
  const bottomSpace = useBottomSpace();
  const onBarScroll = useTabBarScroll();
  const { recipes, categories, loaded, error } = useData();
  const { user, adUnlocks } = useAuth();
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const [page, setPage] = useState(1);
  const [cat, setCat] = useState<string>('সব');
  const [q, setQ] = useState('');
  const [shuffleKey, setShuffleKey] = useState(0);
  const listRef = useRef<FlatList<Recipe[]>>(null);
  const spotRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const spotIndex = useRef(0);
  const spotTouched = useRef(0);

  // A new random বিশেষ বাছাই each time the page is opened.
  useFocusEffect(
    useCallback(() => {
      setShuffleKey((k) => k + 1);
    }, [])
  );

  const all = useMemo(() => recipes.filter((r) => r.isPremium), [recipes]);
  const cats = useMemo(() => {
    const seen: string[] = [];
    all.forEach((r) => r.category && !seen.includes(r.category) && seen.push(r.category));
    return seen;
  }, [all]);
  const spotlight = useMemo(() => {
    const pool = [...all];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 6);
    // shuffleKey: reshuffle on every visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, shuffleKey]);

  const query = q.trim().toLowerCase();
  const byCat = cat === 'সব' ? all : all.filter((r) => r.category === cat);
  const list = query
    ? byCat.filter((r) => [r.title, r.subtitle, r.category].some((t) => (t || '').toLowerCase().includes(query)))
    : byCat;
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const shown = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const rows: Recipe[][] = [];
  for (let i = 0; i < shown.length; i += 2) rows.push(shown.slice(i, i + 2));

  const goPage = (p: number) => {
    setPage(p);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };
  const pickCat = (c: string) => {
    setCat(c);
    setPage(1);
  };
  const onSearch = (t: string) => {
    setQ(t);
    setPage(1);
  };

  const isAdmin = user?.role === 'admin';
  const unlocked = isAdmin || hasPremiumAccess(user);
  const openCount = unlocked ? all.length : all.filter((r) => adUnlocks.recipeIds.includes(r.id)).length;
  const left = user ? adUnlocksLeftToday(adUnlocks) : 0;
  const note = unlocked
    ? 'আপনার অ্যাকাউন্টে সব প্রিমিয়াম রেসিপি খোলা আছে। বিজ্ঞাপন ছাড়াই পড়ুন।'
    : !theme.adsEnabled
    ? 'প্রিমিয়াম রেসিপিগুলো প্রিমিয়াম অ্যাকাউন্টে খোলা যায়।'
    : user
    ? left > 0
      ? `ছোট একটি বিজ্ঞাপন দেখে প্রিমিয়াম রেসিপি খুলতে পারবেন। আজ আরও ${toBengaliDigits(left)}টি খোলা যাবে।`
      : 'আজকের বিজ্ঞাপন দেখে খোলার সুযোগ শেষ। কাল আবার খুলতে পারবেন, আর আগে খোলা রেসিপিগুলো খোলাই থাকবে।'
    : 'লগইন করে ছোট একটি বিজ্ঞাপন দেখে প্রিমিয়াম রেসিপি খুলতে পারবেন।';

  const contentW = Math.min(screenW, 640);
  const tileW = (contentW - 16 * 2 - 12) / 2;
  const spotW = Math.min(300, contentW * 0.74);
  const showSpot = spotlight.length > 1 && cat === 'সব' && page === 1 && !query;

  // The বিশেষ বাছাই row slides on by itself, and waits a while after the person swipes it.
  useEffect(() => {
    if (!showSpot) return;
    spotIndex.current = 0;
    spotRef.current?.scrollTo({ x: 0, animated: false });
    const t = setInterval(() => {
      if (Date.now() - spotTouched.current < 8000) return;
      spotIndex.current = (spotIndex.current + 1) % spotlight.length;
      spotRef.current?.scrollTo({ x: spotIndex.current * (spotW + 12), animated: true });
    }, SLIDE_MS);
    return () => clearInterval(t);
  }, [showSpot, spotlight, spotW]);

  const header = (
    <View style={{ paddingBottom: 6 }}>
      {/* Top showcase */}
      <View style={{ marginHorizontal: 16, marginTop: 14, borderRadius: 22, overflow: 'hidden', padding: 18, gap: 14 }}>
        <GoldGradient id="premium-hero" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: GOLD_LIGHT + '88' }}>
            <MaterialCommunityIcons name="crown" size={28} color="#4A3300" />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T bold size={11.5} color={GOLD} style={{ letterSpacing: 1 }}>
              রান্না শিখুন প্রিমিয়াম
            </T>
            <T bold size={20} color="#FFF8E6">
              বিশেষ রেসিপির সংগ্রহ
            </T>
            <T size={12.5} color="#D9C79C">
              বাছাই করা রেসিপি, ধাপে ধাপে বিস্তারিত
            </T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Stat value={toBengaliDigits(all.length)} label="রেসিপি" />
          <Stat value={toBengaliDigits(cats.length)} label="ক্যাটাগরি" />
          <Stat value={toBengaliDigits(openCount)} label="আপনার খোলা" />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: 'rgba(233,185,73,0.12)', borderRadius: 12, borderWidth: 1, borderColor: GOLD + '44', paddingHorizontal: 12, paddingVertical: 9 }}>
          <MaterialCommunityIcons name={unlocked ? 'check-decagram' : 'play-circle-outline'} size={17} color={GOLD} style={{ marginTop: 2 }} />
          <T size={12.5} color="#F3E6C4" style={{ flex: 1, lineHeight: 20 }}>
            {note}
          </T>
        </View>
      </View>

      {/* Search */}
      <View style={{ marginHorizontal: 16, marginTop: 16 }}>
        <SearchBox value={q} onChangeText={onSearch} placeholder="প্রিমিয়াম রেসিপি খুঁজুন..." />
      </View>

      {/* Spotlight row */}
      {showSpot ? (
        <View style={{ marginTop: 20 }}>
          <SectionHead title="বিশেষ বাছাই" icon="star-four-points" />
          <ScrollView
            ref={spotRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={spotW + 12}
            decelerationRate="fast"
            onScrollBeginDrag={() => {
              spotTouched.current = Date.now();
            }}
            onMomentumScrollEnd={(e) => {
              spotIndex.current = Math.round(e.nativeEvent.contentOffset.x / (spotW + 12));
            }}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingTop: 2, paddingBottom: 10 }}
          >
            {spotlight.map((r) => (
              <SpotlightCard key={r.id} recipe={r} width={spotW} />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Category chips */}
      {cats.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingTop: 18, paddingBottom: 4 }}>
          {['সব', ...cats].map((c) => {
            const active = c === cat;
            return (
              <Pressable
                key={c}
                onPress={() => pickCat(c)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingLeft: 6,
                  paddingRight: 14,
                  paddingVertical: 5,
                  borderRadius: 999,
                  backgroundColor: active ? INK_2 : '#FFF8E6',
                  borderWidth: 1,
                  borderColor: active ? GOLD : '#EED9A4',
                }}
              >
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: active ? '#FFF8E6' : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                  {c === 'সব' ? (
                    <MaterialCommunityIcons name="crown" size={15} color={GOLD_DEEP} />
                  ) : (
                    <CategoryIcon
                      iconKey={categories.find((x) => x.name === c)?.iconKey}
                      iconImageUrl={categories.find((x) => x.name === c)?.iconImageUrl}
                      name={c}
                      size={22}
                    />
                  )}
                </View>
                <T bold={active} size={12.5} color={active ? GOLD_LIGHT : '#6B4E05'}>
                  {c === 'সব' ? 'সব রেসিপি' : c}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View style={{ marginTop: 16 }}>
        <SectionHead
          title={query ? `খোঁজার ফল: ${toBengaliDigits(list.length)}টি` : cat === 'সব' ? 'সব প্রিমিয়াম রেসিপি' : cat}
          icon={query ? 'magnify' : 'silverware-fork-knife'}
        />
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#FBF7EE' }}>
      <AppHeader />
      {!loaded ? (
        <Loader label="প্রিমিয়াম রেসিপি আসছে..." />
      ) : (
        <FlatList
          ref={listRef}
          data={rows}
          keyExtractor={(row) => row.map((r) => r.id).join('-')}
          contentContainerStyle={{ paddingBottom: bottomSpace, width: '100%', maxWidth: 640, alignSelf: 'center' }}
          onScroll={onBarScroll}
          scrollEventThrottle={32}
          ListHeaderComponent={all.length ? header : undefined}
          renderItem={({ item, index }) => (
            <>
              <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginBottom: 14 }}>
                {item.map((r) => (
                  <PremiumTile key={r.id} recipe={r} width={tileW} />
                ))}
              </View>
              {/* One list ad after every few cards, counted by cards, not rows. */}
              {item.some((_, j) => adDueAfter(index * 2 + j)) ? <AdInList index={item.map((_, j) => index * 2 + j).find((k) => adDueAfter(k)) ?? 0} /> : null}
            </>
          )}
          ListFooterComponent={
            list.length ? (
              <>
                <Pagination page={page} totalPages={totalPages} onChange={goPage} />
                <AdBanner />
              </>
            ) : undefined
          }
          ListEmptyComponent={
            error && recipes.length === 0 ? (
              <DataError />
            ) : (
              <Empty icon="diamond-outline" title="এখনও কোনো প্রিমিয়াম রেসিপি নেই" text="নতুন প্রিমিয়াম রেসিপি এলে এখানে দেখা যাবে।" />
            )
          }
        />
      )}
    </View>
  );
}
