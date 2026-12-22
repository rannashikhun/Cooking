import { Ionicons } from '@expo/vector-icons';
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
import { toBengaliDigits } from '../../lib/format';
import { matchesFilter, searchRecipes } from '../../lib/interest';
import { recordCategoryInterestClick } from '../../lib/service';
import type { Recipe } from '../../lib/types';
import { AdBanner } from '../../components/AdBanner';
import { AdInList } from '../../components/AdInList';
import { useBottomSpace } from '../../components/BottomBar';

const PAGE_SIZE = 10;

/**
 * All recipes, ten to a page. Category chips sit under the search box;
 * free / premium also come from the strip above the bottom menu.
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
  const listRef = useRef<FlatList<Recipe>>(null);
  const chipsRef = useRef<ScrollViewInstance>(null);
  const chipX = useRef<Record<string, number>>({});

  const list = useMemo(() => searchRecipes(recipes.filter((r) => matchesFilter(r, filter)), q), [recipes, q, filter]);
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const shown = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => setPage(1), [filter, q]);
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
  const chips = [{ id: '_all', name: 'সব', iconKey: 'all', iconImageUrl: undefined as string | undefined }, ...categories.filter((c) => c.isActive !== false)];
  const heading = filter === 'সব' ? 'সব রেসিপি' : filter === 'বিনামূল্যে' ? 'ফ্রি রেসিপি' : filter === 'প্রিমিয়াম' ? 'প্রিমিয়াম রেসিপি' : filter;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* No top bar on this page (their ask): the search box sits right under the status bar. */}
      <View style={{ paddingHorizontal: 16, paddingTop: insets.top + 12, paddingBottom: 6, gap: 10 }}>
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
          {filter !== 'সব' ? (
            <Pressable
              onPress={() => setFilter('সব')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.primary + '12' }}
            >
              <Ionicons name="close" size={13} color={colors.primary} />
              <T size={12} bold color={colors.primary}>
                সব দেখুন
              </T>
            </Pressable>
          ) : null}
        </View>
      </View>
      {!loaded ? (
        <Loader />
      ) : (
        <FlatList
          ref={listRef}
          data={shown}
          keyExtractor={(r) => r.id}
          renderItem={({ item, index }) => (
            <>
              <RecipeCard recipe={item} layout="feature" />
              <AdInList index={index} />
            </>
          )}
          contentContainerStyle={{ paddingTop: 6, paddingBottom: bottomSpace }}
          onScroll={onScroll}
          scrollEventThrottle={32}
          keyboardShouldPersistTaps="handled"
          ListFooterComponent={
            <>
              <Pagination page={page} totalPages={totalPages} onChange={goPage} />
              <AdBanner />
            </>
          }
          ListEmptyComponent={error && recipes.length === 0 ? <DataError /> : <Empty icon="search-outline" title="কোনো রেসিপি পাওয়া যায়নি" text="অন্য শব্দ বা অন্য ক্যাটাগরি দিয়ে দেখুন।" />}
        />
      )}
    </View>
  );
}
