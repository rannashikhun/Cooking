import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CategoryIcon } from '../../components/CategoryIcon';
import { Pagination } from '../../components/Pagination';
import { RecipeCard } from '../../components/RecipeCard';
import { SearchBox } from '../../components/SearchBox';
import { DataError } from '../../components/DataError';
import { Empty, Loader, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { useUi } from '../../context/UiContext';
import { timestampToMillis, toBengaliDigits } from '../../lib/format';
import { localStore } from '../../lib/localStore';
import { cookMinutes, matchesFilter, searchRecipes, sortRecipes, type RecipeSort } from '../../lib/interest';
import { recordCategoryInterestClick } from '../../lib/service';
import type { Recipe } from '../../lib/types';
import { AdBanner } from '../../components/AdBanner';
import { AdInList, adDueAfter } from '../../components/AdInList';
import { useBottomSpace } from '../../components/BottomBar';

const PAGE_SIZE = 12;
const VIEW_KEY = 'recipes:view';

type Access = '' | 'free' | 'premium';
type Row = { key: string; kind: 'cards'; items: Recipe[] } | { key: string; kind: 'ad'; index: number };

/** The sort and filter chips under the heading. */
const OPTIONS: { id: string; label: string; icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'] }[] = [
  { id: 'new', label: 'নতুন', icon: 'new-box' },
  { id: 'popular', label: 'জনপ্রিয়', icon: 'fire' },
  { id: 'quick', label: '৩০ মিনিটের কম', icon: 'timer-outline' },
  { id: 'free', label: 'ফ্রি', icon: 'leaf' },
  { id: 'premium', label: 'প্রিমিয়াম', icon: 'crown' },
];

/**
 * All recipes, twelve to a page, two to a row (or one per row as a list).
 * Search, category chips and the sort chips stay at the top while the list scrolls.
 */
export default function RecipesScreen() {
  const bottomSpace = useBottomSpace();
  const params = useLocalSearchParams<{ q?: string; page?: string }>();
  const { recipes, categories, loaded, error } = useData();
  const { user } = useAuth();
  const { colors } = useAppTheme();
  const { filter, setFilter, bumpInterest, setTabBarHidden } = useUi();
  const insets = useSafeAreaInsets();
  const lastY = useRef(0);
  const [q, setQ] = useState(params.q || '');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<RecipeSort>('');
  const [access, setAccess] = useState<Access>('');
  const [quick, setQuick] = useState(false);
  const [view, setView] = useState<'grid' | 'list'>(() => (localStore.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'));
  const [scrolled, setScrolled] = useState(false);
  const listRef = useRef<FlatList<Row>>(null);
  const chipsRef = useRef<ScrollViewInstance>(null);
  const chipX = useRef<Record<string, number>>({});

  // Free / premium picked from the home page's strip become this page's own chips.
  useEffect(() => {
    if (filter === 'বিনামূল্যে' || filter === 'প্রিমিয়াম') {
      setAccess(filter === 'বিনামূল্যে' ? 'free' : 'premium');
      setFilter('সব');
    }
  }, [filter, setFilter]);

  const list = useMemo(() => {
    let out = recipes.filter((r) => matchesFilter(r, filter));
    if (access) out = out.filter((r) => (access === 'premium' ? r.isPremium : !r.isPremium));
    if (quick) out = out.filter((r) => {
      const m = cookMinutes(r.cookTime);
      return m !== null && m <= 30;
    });
    return sortRecipes(searchRecipes(out, q), sort, timestampToMillis);
  }, [recipes, q, filter, access, quick, sort]);
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const shown = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Grid: two cards per row; a list ad goes after the row that holds its card.
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    const per = view === 'grid' ? 2 : 1;
    for (let i = 0; i < shown.length; i += per) {
      const items = shown.slice(i, i + per);
      out.push({ key: items.map((r) => r.id).join('|'), kind: 'cards', items });
      const due = items.map((_, j) => i + j).find((k) => adDueAfter(k));
      if (due !== undefined) out.push({ key: `ad-${due}`, kind: 'ad', index: due });
    }
    return out;
  }, [shown, view]);

  useEffect(() => setPage(1), [filter, q, access, quick, sort]);
  useEffect(() => {
    if (params.page) setPage(1);
  }, [params.page]);
  useEffect(() => {
    const x = chipX.current[filter];
    chipsRef.current?.scrollTo({ x: Math.max(0, (x ?? 0) - 60), animated: true });
  }, [filter]);

  // The bottom menu hides while the person scrolls down and comes back on the way up.
  useFocusEffect(
    useCallback(() => {
      setTabBarHidden(false);
      return () => setTabBarHidden(false);
    }, [setTabBarHidden])
  );
  const onScroll = (e: { nativeEvent: { contentOffset: { y: number }; contentSize: { height: number }; layoutMeasurement: { height: number } } }) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const yNow = contentOffset.y;
    if (yNow > 6 !== scrolled) setScrolled(yNow > 6);
    const dy = yNow - lastY.current;
    const atEnd = yNow + layoutMeasurement.height >= contentSize.height - 30;
    if (yNow < 40 || atEnd) setTabBarHidden(false);
    else if (dy > 8) setTabBarHidden(true);
    else if (dy < -8) setTabBarHidden(false);
    if (Math.abs(dy) > 8 || yNow < 40) lastY.current = yNow;
  };

  const goPage = (p: number) => {
    setPage(p);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };
  const pick = (name: string) => {
    if (name !== 'সব') {
      recordCategoryInterestClick(user?.uid, name);
      bumpInterest();
    }
    setFilter(name);
  };
  const optionOn = (id: string) => (id === 'new' || id === 'popular' ? sort === id : id === 'quick' ? quick : access === id);
  const toggleOption = (id: string) => {
    if (id === 'new' || id === 'popular') setSort((cur) => (cur === id ? '' : id));
    else if (id === 'quick') setQuick((v) => !v);
    else setAccess((cur) => (cur === id ? '' : (id as Access)));
  };
  const switchView = () => {
    const next = view === 'grid' ? 'list' : 'grid';
    setView(next);
    localStore.setItem(VIEW_KEY, next);
  };
  const anyOption = Boolean(sort || access || quick);
  const clearAll = () => {
    setFilter('সব');
    setSort('');
    setAccess('');
    setQuick(false);
  };
  const chips = [{ id: '_all', name: 'সব', iconKey: 'all', iconImageUrl: undefined as string | undefined }, ...categories.filter((c) => c.isActive !== false)];
  const heading = filter !== 'সব' ? filter : access === 'free' ? 'ফ্রি রেসিপি' : access === 'premium' ? 'প্রিমিয়াম রেসিপি' : 'সব রেসিপি';

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* No top bar on this page (their ask): the search box sits right under the status bar. */}
      <View
        style={[
          { paddingHorizontal: 16, paddingTop: insets.top + 12, paddingBottom: 10, gap: 10, backgroundColor: colors.background, zIndex: 2 },
          scrolled ? { shadowColor: '#3A2A12', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4, borderBottomWidth: 1, borderBottomColor: '#EFE9DF' } : null,
        ]}
      >
        <SearchBox value={q} onChangeText={setQ} />
        <ScrollView ref={chipsRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, alignItems: 'center' }}>
          {chips.map((c) => {
            const on = filter === c.name;
            return (
              <Pressable
                key={c.id}
                onLayout={(e) => (chipX.current[c.name] = e.nativeEvent.layout.x)}
                onPress={() => pick(c.name)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 8, paddingRight: 13, paddingVertical: 5, borderRadius: 999, backgroundColor: on ? '#1F2937' : '#FFFFFF', borderWidth: 1, borderColor: on ? '#1F2937' : '#E7E3DC' }}
              >
                <CategoryIcon iconKey={c.iconKey} iconImageUrl={c.iconImageUrl} name={c.name} size={16} />
                <T size={12.5} bold={on} color={on ? '#FFF' : '#4B5563'} style={{ lineHeight: 18 }}>
                  {c.name === 'সব' ? 'সব রেসিপি' : c.name}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 4, height: 22, borderRadius: 2, backgroundColor: colors.accent }} />
          <T bold size={17} style={{ flex: 1 }}>
            {heading}
            <T muted size={12.5}>
              {'  '}
              {toBengaliDigits(list.length)}টি
            </T>
          </T>
          {filter !== 'সব' || anyOption ? (
            <Pressable
              onPress={clearAll}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.primary + '12' }}
            >
              <Ionicons name="close" size={13} color={colors.primary} />
              <T size={12} bold color={colors.primary}>
                সব দেখুন
              </T>
            </Pressable>
          ) : null}
          <Pressable
            onPress={switchView}
            accessibilityLabel={view === 'grid' ? 'লিস্ট আকারে দেখুন' : 'গ্রিড আকারে দেখুন'}
            hitSlop={6}
            style={{ width: 34, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E3DC' }}
          >
            <Ionicons name={view === 'grid' ? 'list' : 'grid-outline'} size={17} color="#374151" />
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
          {OPTIONS.map((o) => {
            const on = optionOn(o.id);
            const gold = o.id === 'premium';
            const tint = gold ? '#B7791F' : o.id === 'free' ? '#1E7B34' : colors.primary;
            return (
              <Pressable
                key={o.id}
                onPress={() => toggleOption(o.id)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: on ? tint : tint + '10',
                  borderWidth: 1,
                  borderColor: on ? tint : tint + '33',
                }}
              >
                <MaterialCommunityIcons name={o.icon} size={14} color={on ? '#FFF' : tint} />
                <T size={12} bold color={on ? '#FFF' : tint} style={{ lineHeight: 17 }}>
                  {o.label}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      {!loaded ? (
        <Loader />
      ) : (
        <FlatList
          key={view}
          ref={listRef}
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={({ item: row }) =>
            row.kind === 'ad' ? (
              <AdInList index={row.index} />
            ) : view === 'grid' ? (
              <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginBottom: 14 }}>
                {row.items.map((r) => (
                  <RecipeCard key={r.id} recipe={r} layout="tile" />
                ))}
                {row.items.length === 1 ? <View style={{ flex: 1 }} /> : null}
              </View>
            ) : (
              <RecipeCard recipe={row.items[0]} layout="list" showSubtitle />
            )
          }
          contentContainerStyle={{ paddingTop: 12, paddingBottom: bottomSpace }}
          onScroll={onScroll}
          scrollEventThrottle={32}
          keyboardShouldPersistTaps="handled"
          ListFooterComponent={
            list.length > 0 ? (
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
              <Empty icon="search-outline" title="কোনো রেসিপি পাওয়া যায়নি" text={anyOption ? 'ওপরের বাছাই বদলে বা "সব দেখুন" চেপে দেখুন।' : 'অন্য শব্দ বা অন্য ক্যাটাগরি দিয়ে দেখুন।'} />
            )
          }
        />
      )}
    </View>
  );
}
