import { router } from 'expo-router';
import React from 'react';
import { FlatList } from 'react-native';
import { RecipeCard } from '../components/RecipeCard';
import { Button, Empty, T } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { timeAgo } from '../lib/format';
import { getLocalRecipeHistory } from '../lib/service';

export default function History() {
  const { user } = useAuth();
  const { recipes } = useData();
  const { colors } = useAppTheme();
  if (!user) return <Empty icon="log-in-outline" title="আগে লগইন করুন" action={<Button title="লগইন" onPress={() => router.push('/login')} />} />;

  const seen = new Map<string, number>();
  for (const e of [...(user.viewedHistory || []), ...getLocalRecipeHistory(user.uid)]) {
    if (!e?.recipeId) continue;
    seen.set(e.recipeId, Math.max(seen.get(e.recipeId) || 0, Number(e.viewedAt) || 0));
  }
  const items = [...seen.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, at]) => ({ recipe: recipes.find((r) => r.id === id), at }))
    .filter((x): x is { recipe: NonNullable<typeof x.recipe>; at: number } => Boolean(x.recipe));

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.background }}
      data={items}
      keyExtractor={(x) => x.recipe.id}
      contentContainerStyle={{ paddingVertical: 16 }}
      renderItem={({ item }) => (
        <>
          <RecipeCard recipe={item.recipe} layout="list" />
          <T muted size={11} style={{ marginLeft: 20, marginTop: -6, marginBottom: 8 }}>
            দেখেছেন {timeAgo(item.at)}
          </T>
        </>
      )}
      ListEmptyComponent={<Empty icon="time-outline" title="এখনও কোনো রেসিপি দেখা হয়নি" />}
    />
  );
}
