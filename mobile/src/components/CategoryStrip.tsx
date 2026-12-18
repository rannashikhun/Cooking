import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useUi } from '../context/UiContext';
import { recordCategoryInterestClick } from '../lib/service';
import type { RecipeCategory } from '../lib/types';
import { CategoryIcon } from './CategoryIcon';
import { T } from './ui';

/** The website's category strip: a white card with soft rose tiles and food icons. */
export function CategoryStrip({ categories }: { categories: RecipeCategory[] }) {
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const { filter, setFilter, bumpInterest } = useUi();
  const list = categories.filter((c) => c.isActive !== false);
  if (!list.length) return null;
  const pick = (name: string) => {
    if (name !== 'সব') {
      recordCategoryInterestClick(user?.uid, name);
      bumpInterest();
    }
    setFilter(name);
    router.navigate('/recipes');
  };
  const Tile = ({ name, label, iconKey, iconImageUrl }: { name: string; label?: string; iconKey?: string; iconImageUrl?: string }) => {
    const on = filter === name && name !== 'সব';
    return (
      <Pressable
        onPress={() => pick(name)}
        style={({ pressed }) => ({
          width: 92,
          paddingHorizontal: 6,
          paddingVertical: 10,
          borderRadius: 14,
          alignItems: 'center',
          gap: 5,
          backgroundColor: on ? '#F8EAE6' : pressed ? '#F9EAE6' : '#FDF5F3',
          borderWidth: on ? 1.5 : 0,
          borderColor: colors.accent + '99',
        })}
      >
        <CategoryIcon iconKey={iconKey} iconImageUrl={iconImageUrl} name={name} size={42} />
        <T bold size={11.5} lines={1} center color="#1A1A1A">
          {label || name}
        </T>
      </Pressable>
    );
  };
  return (
    <View style={{ marginHorizontal: 16, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#EAE7E2', padding: 7 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
        <Tile name="সব" label="সব রেসিপি" iconKey="all" />
        {list.map((c) => (
          <Tile key={c.id} name={c.name} iconKey={c.iconKey} iconImageUrl={c.iconImageUrl} />
        ))}
      </ScrollView>
    </View>
  );
}
