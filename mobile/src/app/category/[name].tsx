import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';
import { RecipeCard } from '../../components/RecipeCard';
import { DataError } from '../../components/DataError';
import { Pagination } from '../../components/Pagination';
import { Empty, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { AdBanner } from '../../components/AdBanner';
import { AdInList } from '../../components/AdInList';
import { toBengaliDigits } from '../../lib/format';
import { LOOK, pageBg } from '../../lib/look';
import type { Recipe } from '../../lib/types';

const PAGE_SIZE = 10;

/** One category's recipes, ten to a page, with the site's page numbers at the bottom. */
export default function CategoryScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const catName = decodeURIComponent(String(name || ''));
  const { recipes, error } = useData();
  const { colors } = useAppTheme();
  const list = useMemo(() => recipes.filter((r) => r.category === catName), [recipes, catName]);
  const [page, setPage] = useState(1);
  const listRef = useRef<FlatList<Recipe>>(null);
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const shown = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  useEffect(() => setPage(1), [catName]);
  const goPage = (p: number) => {
    setPage(p);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };
  return (
    <>
      <Stack.Screen options={{ title: catName }} />
      <FlatList
        ref={listRef}
        style={{ flex: 1, backgroundColor: pageBg(colors.background) }}
        data={shown}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ paddingBottom: 24 }}
        ListHeaderComponent={
          list.length ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 }}>
              <View style={{ flex: 1 }}>
                <T display size={20} color={LOOK.ink} lines={1} style={{ lineHeight: 31 }}>
                  {catName}
                </T>
                <T size={12.5} color={LOOK.muted} lines={1} style={{ marginTop: -2 }}>
                  এই ক্যাটাগরির সব রেসিপি
                </T>
              </View>
              <View style={{ backgroundColor: LOOK.orangeSoft, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4 }}>
                <T bold size={12.5} color={LOOK.orange}>
                  {toBengaliDigits(list.length)}টি রেসিপি
                </T>
              </View>
            </View>
          ) : undefined
        }
        renderItem={({ item, index }) => (
          <>
            <RecipeCard recipe={item} layout="feature" />
            <AdInList index={(page - 1) * PAGE_SIZE + index} />
          </>
        )}
        ListEmptyComponent={error && recipes.length === 0 ? <DataError /> : <Empty title="এই ক্যাটাগরিতে এখনও রেসিপি নেই" />}
        ListFooterComponent={
          list.length ? (
            <>
              <Pagination page={page} totalPages={totalPages} total={list.length} unit="রেসিপি" onChange={goPage} />
              <AdBanner />
            </>
          ) : undefined
        }
      />
    </>
  );
}
