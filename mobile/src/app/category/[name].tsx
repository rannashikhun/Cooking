import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { FlatList } from 'react-native';
import { RecipeCard } from '../../components/RecipeCard';
import { DataError } from '../../components/DataError';
import { Empty } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { AdBanner } from '../../components/AdBanner';
import { AdInList } from '../../components/AdInList';

export default function CategoryScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const catName = decodeURIComponent(String(name || ''));
  const { recipes, error } = useData();
  const { colors } = useAppTheme();
  const list = useMemo(() => recipes.filter((r) => r.category === catName), [recipes, catName]);
  return (
    <>
      <Stack.Screen options={{ title: catName }} />
      <FlatList
        style={{ flex: 1, backgroundColor: colors.background }}
        data={list}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ paddingVertical: 16 }}
        renderItem={({ item, index }) => (
          <>
            <RecipeCard recipe={item} layout="feature" />
            <AdInList index={index} />
          </>
        )}
        ListEmptyComponent={error && recipes.length === 0 ? <DataError /> : <Empty title="এই ক্যাটাগরিতে এখনও রেসিপি নেই" />}
        ListFooterComponent={list.length ? <AdBanner /> : undefined}
      />
    </>
  );
}
