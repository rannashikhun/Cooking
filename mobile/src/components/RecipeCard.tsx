import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { hasPremiumAccess } from '../lib/access';
import { cookTimeLabel, toBengaliDigits } from '../lib/format';
import { openRecipe } from '../lib/premiumGate';
import type { Recipe, RecipeCategory } from '../lib/types';
import { CategoryIcon } from './CategoryIcon';
import { Pic, T } from './ui';

export type RecipeCardLayout = 'grid' | 'list' | 'wide' | 'feature' | 'tile';

/** True when this person can read a premium recipe now: a premium account, an admin, or unlocked with an ad. */
export function usePremiumOpen() {
  const { user, adUnlocks } = useAuth();
  const all = user?.role === 'admin' || hasPremiumAccess(user);
  return (id: string) => all || adUnlocks.recipeIds.includes(id);
}

/**
 * Tag on a recipe photo's corner. Premium recipes show their lock state, the same
 * as on the প্রিমিয়াম page: "খোলা" once this person can read it, otherwise a locked
 * "প্রিমিয়াম" tag. Free recipes show "ফ্রি".
 */
export function AccessBadge({ premium, id, size = 'md' }: { premium: boolean; id?: string; size?: 'sm' | 'md' }) {
  const sm = size === 'sm';
  const isOpen = usePremiumOpen();
  if (premium) {
    const open = Boolean(id) && isOpen(id as string);
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          paddingHorizontal: sm ? 7 : 9,
          paddingVertical: sm ? 2.5 : 4,
          borderRadius: 999,
          backgroundColor: open ? 'rgba(232,245,234,0.96)' : 'rgba(28,21,12,0.82)',
          borderWidth: 1,
          borderColor: open ? '#BFDDC5' : '#E9B94966',
        }}
      >
        <MaterialCommunityIcons name={open ? 'lock-open-variant' : 'lock'} size={sm ? 11 : 13} color={open ? '#1E7B34' : '#E9B949'} />
        <T bold size={sm ? 10 : 11.5} color={open ? '#1E7B34' : '#FCE7A8'} style={{ lineHeight: sm ? 14 : 16 }}>
          {open ? 'খোলা' : 'প্রিমিয়াম'}
        </T>
      </View>
    );
  }
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingLeft: sm ? 6 : 7,
        paddingRight: sm ? 8 : 10,
        paddingVertical: sm ? 2.5 : 4,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.94)',
        borderWidth: 1,
        borderColor: '#CFE3D3',
      }}
    >
      <View style={{ width: sm ? 15 : 18, height: sm ? 15 : 18, borderRadius: 9, backgroundColor: '#E8F5EA', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="leaf" size={sm ? 9 : 11} color="#1E7B34" />
      </View>
      <T bold size={sm ? 10 : 11.5} color="#1E7B34" style={{ lineHeight: sm ? 14 : 16 }}>
        ফ্রি
      </T>
    </View>
  );
}

const shadow = {
  shadowColor: '#3A2A12',
  shadowOpacity: 0.08,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 3,
};

export function RecipeCard({
  recipe,
  layout = 'grid',
  width,
  note,
  category,
  showSubtitle,
}: {
  recipe: Recipe;
  layout?: RecipeCardLayout;
  width?: number;
  /** A small line under the meta, e.g. "দেখেছেন ২ ঘণ্টা আগে". */
  note?: string;
  /** The recipe's category, to show its icon. */
  category?: Pick<RecipeCategory, 'iconKey' | 'iconImageUrl'>;
  /** List layout: show the short description under the name. */
  showSubtitle?: boolean;
}) {
  const { colors } = useAppTheme();
  const { categories } = useData();
  const cat = category || categories.find((c) => c.name === recipe.category);
  const open = () => openRecipe(recipe);

  if (layout === 'feature') {
    return (
      <Pressable onPress={open} style={({ pressed }) => [{ marginHorizontal: 16, marginBottom: 16, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EFE9DF', transform: [{ scale: pressed ? 0.985 : 1 }] }, shadow]}>
        <View style={{ borderTopLeftRadius: 18, borderTopRightRadius: 18, overflow: 'hidden' }}>
          <Pic uri={recipe.imageUrl} style={{ width: '100%', aspectRatio: 16 / 10 }} />
          <View style={{ position: 'absolute', top: 10, left: 10 }}>
            <AccessBadge premium={recipe.isPremium} id={recipe.id} />
          </View>
          <View style={{ position: 'absolute', left: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingLeft: 4, paddingRight: 10, paddingVertical: 3 }}>
            <CategoryIcon iconKey={cat?.iconKey} iconImageUrl={cat?.iconImageUrl} name={recipe.category} size={18} />
            <T bold size={11.5} color="#3D352B" style={{ lineHeight: 16 }}>
              {recipe.category}
            </T>
          </View>
        </View>
        <View style={{ paddingHorizontal: 14, paddingTop: 11, paddingBottom: 13, gap: 6 }}>
          <T bold size={16.5} lines={2} color="#1F1A14">
            {recipe.title}
          </T>
          {recipe.subtitle ? (
            <T muted size={12.5} lines={1}>
              {recipe.subtitle}
            </T>
          ) : null}
          <Meta recipe={recipe} full />
          {note ? <Note text={note} /> : null}
        </View>
      </Pressable>
    );
  }

  if (layout === 'tile') {
    // Two to a row on the রেসিপি page: photo, name, time and rating only.
    return (
      <Pressable onPress={open} style={({ pressed }) => [{ flex: 1, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EFE9DF', transform: [{ scale: pressed ? 0.97 : 1 }] }, shadow]}>
        <View style={{ borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden' }}>
          <Pic uri={recipe.imageUrl} style={{ width: '100%', aspectRatio: 1.12 }} />
          <View style={{ position: 'absolute', top: 7, left: 7 }}>
            <AccessBadge premium={recipe.isPremium} id={recipe.id} size="sm" />
          </View>
        </View>
        <View style={{ paddingHorizontal: 10, paddingTop: 8, paddingBottom: 10, gap: 5 }}>
          <T bold size={14} lines={2} color="#1F1A14" style={{ minHeight: 40, lineHeight: 20 }}>
            {recipe.title}
          </T>
          <Meta recipe={recipe} />
        </View>
      </Pressable>
    );
  }

  if (layout === 'list') {
    return (
      <Pressable
        onPress={open}
        style={({ pressed }) => [
          { flexDirection: 'row', marginHorizontal: 16, marginBottom: 12, padding: 9, gap: 12, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EFE9DF', transform: [{ scale: pressed ? 0.985 : 1 }] },
          shadow,
        ]}
      >
        <View style={{ width: 118, height: 100, borderRadius: 12, overflow: 'hidden' }}>
          <Pic uri={recipe.imageUrl} style={{ width: '100%', height: '100%' }} />
          <View style={{ position: 'absolute', top: 6, left: 6 }}>
            <AccessBadge premium={recipe.isPremium} id={recipe.id} size="sm" />
          </View>
        </View>
        <View style={{ flex: 1, gap: 4, paddingVertical: 2, justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <CategoryIcon iconKey={cat?.iconKey} iconImageUrl={cat?.iconImageUrl} name={recipe.category} size={15} />
            <T bold size={11} color={colors.primary} lines={1} style={{ flexShrink: 1 }}>
              {recipe.category}
            </T>
          </View>
          <T bold size={15} lines={2} color="#1F1A14">
            {recipe.title}
          </T>
          {showSubtitle && recipe.subtitle ? (
            <T muted size={12} lines={2} style={{ lineHeight: 18 }}>
              {recipe.subtitle}
            </T>
          ) : null}
          <Meta recipe={recipe} />
          {note ? <Note text={note} /> : null}
        </View>
        <View style={{ justifyContent: 'center' }}>
          <Ionicons name="chevron-forward" size={16} color="#C9C2B6" />
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable onPress={open} style={({ pressed }) => [{ width, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EFE9DF', transform: [{ scale: pressed ? 0.98 : 1 }] }, shadow]}>
      <View style={{ borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden' }}>
        <Pic uri={recipe.imageUrl} style={{ width: '100%', height: layout === 'wide' ? 170 : 118 }} />
        <View style={{ position: 'absolute', top: 8, left: 8 }}>
          <AccessBadge premium={recipe.isPremium} id={recipe.id} size="sm" />
        </View>
      </View>
      <View style={{ padding: 10, gap: 4 }}>
        <T bold size={14} lines={2} color="#1F1A14" style={{ minHeight: layout === 'wide' ? undefined : 40 }}>
          {recipe.title}
        </T>
        <Meta recipe={recipe} />
      </View>
    </Pressable>
  );
}

function Note({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name="eye-outline" size={12} color="#9A8F80" />
      <T size={11} color="#9A8F80">
        {text}
      </T>
    </View>
  );
}

function Meta({ recipe, full }: { recipe: Recipe; full?: boolean }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10, rowGap: 2, flexWrap: 'wrap' }}>
      {recipe.cookTime ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Ionicons name="time-outline" size={13} color={colors.muted} />
          <T muted size={12}>
            {cookTimeLabel(recipe.cookTime)}
          </T>
        </View>
      ) : null}
      {full && recipe.difficulty ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <MaterialCommunityIcons name="chef-hat" size={13} color={colors.muted} />
          <T muted size={12}>
            {recipe.difficulty}
          </T>
        </View>
      ) : null}
      {recipe.rating > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Ionicons name="star" size={12} color="#E5B83B" />
          <T muted size={12}>
            {toBengaliDigits(recipe.rating.toFixed(1))}
          </T>
        </View>
      ) : null}
    </View>
  );
}

/** The last card of a sideways row: opens the full list. */
export function MoreCard({ width, label, onPress }: { width: number; label: string; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        width,
        borderRadius: 16,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: colors.primary + '55',
        backgroundColor: pressed ? colors.primary + '14' : colors.primary + '0A',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        padding: 12,
      })}
    >
      <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="arrow-forward" size={22} color="#FFF" />
      </View>
      <T bold size={13.5} center color={colors.primary}>
        {label}
      </T>
    </Pressable>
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
