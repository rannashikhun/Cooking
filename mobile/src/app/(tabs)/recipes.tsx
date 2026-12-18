import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { AppHeader } from '../../components/AppHeader';
import { RecipeCard } from '../../components/RecipeCard';
import { SearchBox } from '../../components/SearchBox';
import { Empty, Loader, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { useUi } from '../../context/UiContext';
import { toBengaliDigits } from '../../lib/format';
import { matchesFilter, searchRecipes } from '../../lib/interest';

type Diet = 'all' | 'veg' | 'nonveg';
const DIETS: { key: Diet; label: string }[] = [
  { key: 'all', label: 'সব ধরন' },
  { key: 'veg', label: 'ভেজ' },
  { key: 'nonveg', label: 'নন-ভেজ' },
];

/**
 * All recipes. The category / free / premium choice comes from the strip
 * above the bottom menu (or the side menu), like on the website.
 */
export default function RecipesScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const { recipes, loaded } = useData();
  const { colors } = useAppTheme();
  const { filter, setFilter } = useUi();
  const [q, setQ] = useState(params.q || '');
  const [diet, setDiet] = useState<Diet>('all');

  const list = useMemo(() => {
    const base = recipes.filter((r) => {
      if (!matchesFilter(r, filter)) return false;
      if (diet === 'veg' && r.dietType !== 'ভেজ') return false;
      if (diet === 'nonveg' && r.dietType !== 'নন-ভেজ') return false;
      return true;
    });
    return searchRecipes(base, q);
  }, [recipes, q, filter, diet]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader />
      <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6, gap: 10 }}>
        <SearchBox value={q} onChangeText={setQ} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, alignItems: 'center' }}>
          {DIETS.map((d) => {
            const on = diet === d.key;
            return (
              <Pressable
                key={d.key}
                onPress={() => setDiet(d.key)}
                style={{ paddingHorizontal: 13, paddingVertical: 5, borderRadius: 999, backgroundColor: on ? '#1F2937' : '#FFFFFF', borderWidth: 1, borderColor: on ? '#1F2937' : '#E7E3DC' }}
              >
                <T size={12.5} bold={on} color={on ? '#FFF' : '#4B5563'}>
                  {d.label}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T bold size={17} style={{ flex: 1 }}>
            {filter === 'সব' ? 'সব রেসিপি' : filter}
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
          data={list}
          keyExtractor={(r) => r.id}
          renderItem={({ item }) => <RecipeCard recipe={item} layout="list" />}
          contentContainerStyle={{ paddingTop: 4, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Empty icon="search-outline" title="কোনো রেসিপি পাওয়া যায়নি" text="অন্য শব্দ বা অন্য ক্যাটাগরি দিয়ে দেখুন।" />}
        />
      )}
    </View>
  );
}
