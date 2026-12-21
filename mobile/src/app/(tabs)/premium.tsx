import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { AdBanner } from '../../components/AdBanner';
import { AdInList, adDueAfter } from '../../components/AdInList';
import { AppHeader } from '../../components/AppHeader';
import { DataError } from '../../components/DataError';
import { Pagination } from '../../components/Pagination';
import { Empty, Loader, Pic, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { adUnlocksLeftToday, hasPremiumAccess } from '../../lib/access';
import { toBengaliDigits } from '../../lib/format';
import { openRecipe } from '../../lib/premiumGate';
import type { Recipe } from '../../lib/types';

/** Rows of two cards per page. */
const PAGE_SIZE = 12;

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

/** Dark-and-gold background used behind the page's top and the featured cards' text. */
function GoldGradient({ id, radius = 0 }: { id: string; radius?: number }) {
  return (
    <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={INK} />
          <Stop offset="0.6" stopColor={INK_2} />
          <Stop offset="1" stopColor="#6B4A0F" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" rx={radius} ry={radius} fill={`url(#${id})`} />
      <Circle cx="92%" cy="8%" r="70" fill={GOLD} opacity={0.1} />
      <Circle cx="78%" cy="96%" r="46" fill={GOLD} opacity={0.07} />
    </Svg>
  );
}

/** Shows whether this person can open a premium recipe right now. */
function LockTag({ open }: { open: boolean }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: open ? 'rgba(232,245,234,0.96)' : 'rgba(28,21,12,0.8)',
        borderWidth: 1,
        borderColor: open ? '#BFDDC5' : GOLD + '66',
      }}
    >
      <MaterialCommunityIcons name={open ? 'lock-open-variant' : 'lock'} size={11} color={open ? '#1E7B34' : GOLD} />
      <T bold size={10.5} color={open ? '#1E7B34' : GOLD_LIGHT} style={{ lineHeight: 14 }}>
        {open ? 'খোলা' : 'প্রিমিয়াম'}
      </T>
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
function SpotlightCard({ recipe, width, open }: { recipe: Recipe; width: number; open: boolean }) {
  return (
    <Pressable
      onPress={() => openRecipe(recipe)}
      style={({ pressed }) => [
        { width, borderRadius: 20, overflow: 'hidden', borderWidth: 1.5, borderColor: GOLD + 'AA', transform: [{ scale: pressed ? 0.98 : 1 }] },
        cardShadow,
      ]}
    >
      <Pic uri={recipe.imageUrl} style={{ width: '100%', height: width * 0.62 }} />
      <View style={{ position: 'absolute', top: 10, left: 10 }}>
        <LockTag open={open} />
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
function PremiumTile({ recipe, width, open }: { recipe: Recipe; width: number; open: boolean }) {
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
        <LockTag open={open} />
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
  const { recipes, loaded, error } = useData();
  const { user, adUnlocks } = useAuth();
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const [page, setPage] = useState(1);
  const [cat, setCat] = useState<string>('সব');
  const listRef = useRef<FlatList<Recipe[]>>(null);

  const all = useMemo(() => recipes.filter((r) => r.isPremium), [recipes]);
  const cats = useMemo(() => {
    const seen: string[] = [];
    all.forEach((r) => r.category && !seen.includes(r.category) && seen.push(r.category));
    return seen;
  }, [all]);
  const spotlight = useMemo(() => {
    const featured = all.filter((r) => r.isFeatured);
    const rest = [...all].filter((r) => !r.isFeatured).sort((a, b) => (b.rating || 0) - (a.rating || 0));
    return [...featured, ...rest].slice(0, 5);
  }, [all]);

  const list = cat === 'সব' ? all : all.filter((r) => r.category === cat);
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

  const isAdmin = user?.role === 'admin';
  const unlocked = isAdmin || hasPremiumAccess(user);
  const isOpen = (r: Recipe) => unlocked || adUnlocks.recipeIds.includes(r.id);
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

      {/* Spotlight row */}
      {spotlight.length > 1 && cat === 'সব' && page === 1 ? (
        <View style={{ marginTop: 20 }}>
          <SectionHead title="বিশেষ বাছাই" icon="star-four-points" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 6 }}>
            {spotlight.map((r) => (
              <SpotlightCard key={r.id} recipe={r} width={spotW} open={isOpen(r)} />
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
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  borderRadius: 999,
                  backgroundColor: active ? INK_2 : '#FFF8E6',
                  borderWidth: 1,
                  borderColor: active ? GOLD : '#EED9A4',
                }}
              >
                <T bold={active} size={12.5} color={active ? GOLD_LIGHT : '#6B4E05'}>
                  {c === 'সব' ? 'সব রেসিপি' : c}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View style={{ marginTop: 16 }}>
        <SectionHead title={cat === 'সব' ? 'সব প্রিমিয়াম রেসিপি' : cat} icon="silverware-fork-knife" />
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
          contentContainerStyle={{ paddingBottom: 24 + Math.max(insets.bottom, 6), width: '100%', maxWidth: 640, alignSelf: 'center' }}
          ListHeaderComponent={all.length ? header : undefined}
          renderItem={({ item, index }) => (
            <>
              <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginBottom: 14 }}>
                {item.map((r) => (
                  <PremiumTile key={r.id} recipe={r} width={tileW} open={isOpen(r)} />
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
