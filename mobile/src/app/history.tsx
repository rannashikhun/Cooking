import { router } from '../lib/nav';
import React, { useMemo, useRef, useState } from 'react';
import { FlatList } from 'react-native';
import { Pagination } from '../components/Pagination';
import { RecipeCard } from '../components/RecipeCard';
import { Button, Empty, T } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { timeAgo } from '../lib/format';
import type { Recipe } from '../lib/types';
import { getLocalRecipeHistory } from '../lib/service';

/** Fifteen recently seen recipes to a page (their ask), with the site's page numbers. */
const PAGE_SIZE = 15;

type Seen = { recipe: Recipe; at: number };

export default function History() {
  const { user } = useAuth();
  const { recipes } = useData();
  const { colors } = useAppTheme();
  const [page, setPage] = useState(1);
  const listRef = useRef<FlatList<Seen>>(null);

  const items = useMemo<Seen[]>(() => {
    if (!user) return [];
    const seen = new Map<string, number>();
    for (const e of [...(user.viewedHistory || []), ...getLocalRecipeHistory(user.uid)]) {
      if (!e?.recipeId) continue;
      seen.set(e.recipeId, Math.max(seen.get(e.recipeId) || 0, Number(e.viewedAt) || 0));
    }
    return [...seen.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id, at]) => ({ recipe: recipes.find((r) => r.id === id), at }))
      .filter((x): x is Seen => Boolean(x.recipe));
  }, [user, recipes]);

  if (!user) return <Empty icon="log-in-outline" title="আগে লগইন করুন" action={<Button title="লগইন" onPress={() => router.push('/login')} />} />;

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const cur = Math.min(page, totalPages);
  const shown = items.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);
  const goPage = (p: number) => {
    setPage(p);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  return (
    <FlatList
      ref={listRef}
      style={{ flex: 1, backgroundColor: colors.background }}
      data={shown}
      keyExtractor={(x) => x.recipe.id}
      contentContainerStyle={{ paddingVertical: 16 }}
      ListHeaderComponent={
        items.length ? (
          <T muted size={12.5} style={{ marginHorizontal: 18, marginBottom: 12 }}>
            যে রেসিপি একবার দেখেছেন, সেটা সবসময় খুলতে পারবেন।
          </T>
        ) : undefined
      }
      renderItem={({ item }) => <RecipeCard recipe={item.recipe} layout="list" note={`দেখেছেন ${timeAgo(item.at)}`} />}
      ListFooterComponent={items.length ? <Pagination page={cur} totalPages={totalPages} total={items.length} unit="দেখা রেসিপি" onChange={goPage} /> : undefined}
      ListEmptyComponent={<Empty icon="time-outline" title="এখনও কোনো রেসিপি দেখা হয়নি" text="রেসিপি খুললে এখানে জমা থাকবে।" />}
    />
  );
}
