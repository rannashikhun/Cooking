import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { RecipeCard } from '../../components/RecipeCard';
import { Empty, Input, Loader, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { toBengaliDigits } from '../../lib/format';

type Filter = 'all' | 'free' | 'premium' | 'veg' | 'nonveg';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'সব' },
  { key: 'free', label: 'ফ্রি' },
  { key: 'premium', label: 'প্রিমিয়াম' },
  { key: 'veg', label: 'ভেজ' },
  { key: 'nonveg', label: 'নন-ভেজ' },
];

function normalize(s: string) {
  return (s || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export default function RecipesScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const { recipes, categories, loaded } = useData();
  const { colors } = useAppTheme();
  const [q, setQ] = useState(params.q || '');
  const [cat, setCat] = useState<string>('সব');
  const [filter, setFilter] = useState<Filter>('all');

  const list = useMemo(() => {
    const nq = normalize(q);
    return recipes.filter((r) => {
      if (cat !== 'সব' && r.category !== cat) return false;
      if (filter === 'free' && r.isPremium) return false;
      if (filter === 'premium' && !r.isPremium) return false;
      if (filter === 'veg' && r.dietType !== 'ভেজ') return false;
      if (filter === 'nonveg' && r.dietType !== 'নন-ভেজ') return false;
      if (!nq) return true;
      return [r.title, r.subtitle, r.category, r.cuisine].some((f) => normalize(f).includes(nq));
    });
  }, [recipes, q, cat, filter]);

  const Chip = ({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) => (
    <Pressable
      onPress={onPress}
      style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: active ? colors.primary : colors.card, borderWidth: 1, borderColor: active ? colors.primary : '#E5E7EB' }}
    >
      <T size={13} bold={active} color={active ? '#FFF' : colors.text}>
        {label}
      </T>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ padding: 16, paddingBottom: 8, gap: 10 }}>
        <Input icon="search" placeholder="রেসিপির নাম লিখুন..." value={q} onChangeText={setQ} returnKeyType="search" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {FILTERS.map((f) => (
            <Chip key={f.key} label={f.label} active={filter === f.key} onPress={() => setFilter(f.key)} />
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {['সব', ...categories.map((c) => c.name)].map((name) => (
            <Chip key={name} label={name} active={cat === name} onPress={() => setCat(name)} />
          ))}
        </ScrollView>
        <T muted size={12}>
          {toBengaliDigits(list.length)}টি রেসিপি
        </T>
      </View>
      {!loaded ? (
        <Loader />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(r) => r.id}
          renderItem={({ item }) => <RecipeCard recipe={item} layout="list" />}
          contentContainerStyle={{ paddingBottom: 30 }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Empty icon="search-outline" title="কোনো রেসিপি পাওয়া যায়নি" text="অন্য শব্দ দিয়ে খুঁজে দেখুন।" />}
        />
      )}
    </View>
  );
}
