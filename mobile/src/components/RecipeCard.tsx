import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useAppTheme } from '../context/ThemeContext';
import { toBengaliDigits } from '../lib/format';
import type { Recipe, RecipeCategory } from '../lib/types';
import { Badge, Card, Pic, T } from './ui';

export function RecipeCard({ recipe, layout = 'grid', width }: { recipe: Recipe; layout?: 'grid' | 'list' | 'wide'; width?: number }) {
  const { colors, radius } = useAppTheme();
  const open = () => router.push(`/recipe/${recipe.id}`);

  if (layout === 'list') {
    return (
      <Card onPress={open} style={{ flexDirection: 'row', overflow: 'hidden', marginHorizontal: 16, marginBottom: 12 }}>
        <Pic uri={recipe.imageUrl} style={{ width: 110, height: 110 }} />
        <View style={{ flex: 1, padding: 12, gap: 4 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {recipe.isPremium ? <Badge label="প্রিমিয়াম" color={colors.gold} icon="star" /> : <Badge label="ফ্রি" color={colors.primary} />}
          </View>
          <T bold size={15} lines={2}>
            {recipe.title}
          </T>
          <Meta recipe={recipe} />
        </View>
      </Card>
    );
  }

  return (
    <Card onPress={open} style={{ width, overflow: 'hidden' }}>
      <View>
        <Pic uri={recipe.imageUrl} style={{ width: '100%', height: layout === 'wide' ? 170 : 120, borderTopLeftRadius: radius, borderTopRightRadius: radius }} />
        <View style={{ position: 'absolute', top: 8, left: 8 }}>
          {recipe.isPremium ? <Badge label="প্রিমিয়াম" color={colors.gold} icon="star" /> : <Badge label="ফ্রি" color={colors.primary} />}
        </View>
      </View>
      <View style={{ padding: 10, gap: 3 }}>
        <T bold size={14} lines={2} style={{ minHeight: layout === 'wide' ? undefined : 40 }}>
          {recipe.title}
        </T>
        <Meta recipe={recipe} />
      </View>
    </Card>
  );
}

function Meta({ recipe }: { recipe: Recipe }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
        <Ionicons name="time-outline" size={13} color={colors.muted} />
        <T muted size={12}>
          {recipe.cookTime}
        </T>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
        <Ionicons name="star" size={12} color={colors.gold} />
        <T muted size={12}>
          {toBengaliDigits((recipe.rating || 0).toFixed(1))}
        </T>
      </View>
    </View>
  );
}

const CATEGORY_EMOJI: Record<string, string> = {
  all: '🍽️', biryani: '🍛', bread: '🫓', chinese: '🥡', dal: '🥣', dessert: '🍮', drink: '🥤',
  egg: '🥚', fish: '🐟', meat: '🍗', rice: '🍚', salad: '🥗', snacks: '🥟', soup: '🍲', spice: '🌶️', veg: '🥦',
};

export function CategoryBubble({ category, onPress, active }: { category: Pick<RecipeCategory, 'name' | 'iconKey' | 'iconImageUrl'>; onPress?: () => void; active?: boolean }) {
  const { colors } = useAppTheme();
  return (
    <Pressable onPress={onPress} style={{ alignItems: 'center', width: 78, gap: 6 }}>
      <View
        style={{
          width: 62,
          height: 62,
          borderRadius: 31,
          backgroundColor: active ? colors.primary : colors.card,
          borderWidth: 1.5,
          borderColor: active ? colors.primary : '#E5E7EB',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {category.iconImageUrl ? (
          <Pic uri={category.iconImageUrl} style={{ width: 62, height: 62 }} />
        ) : (
          <T size={26}>{CATEGORY_EMOJI[category.iconKey || ''] || '🍽️'}</T>
        )}
      </View>
      <T size={12} center lines={2} bold={active}>
        {category.name}
      </T>
    </Pressable>
  );
}
