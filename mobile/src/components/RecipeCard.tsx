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
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { CARD_SHADOW, LOOK } from '../lib/look';

export type RecipeCardLayout = 'grid' | 'list' | 'wide' | 'feature' | 'tile' | 'hero';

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

/** A dark fade from the bottom of a photo, so white words on it stay readable. */
export function PhotoShade({ id, from = 0.15, strength = 0.82 }: { id: string; from?: number; strength?: number }) {
  return (
    <Svg style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset={String(from)} stopColor="#1A120A" stopOpacity="0" />
          <Stop offset="0.62" stopColor="#1A120A" stopOpacity={String(strength * 0.45)} />
          <Stop offset="1" stopColor="#1A120A" stopOpacity={String(strength)} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Cooking time on a small white pill over the photo. */
function TimePill({ recipe, small }: { recipe: Recipe; small?: boolean }) {
  if (!recipe.cookTime) return null;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingLeft: small ? 6 : 7,
        paddingRight: small ? 8 : 9,
        paddingVertical: small ? 2 : 3,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.95)',
      }}
    >
      <Ionicons name="time" size={small ? 11 : 12} color={LOOK.orange} />
      <T bold size={small ? 10.5 : 11.5} color={LOOK.ink} style={{ lineHeight: small ? 15 : 17 }}>
        {cookTimeLabel(recipe.cookTime)}
      </T>
    </View>
  );
}

/** The category's icon and name in one small line. */
function CategoryLine({ recipe, cat, size = 11.5 }: { recipe: Recipe; cat?: Pick<RecipeCategory, 'iconKey' | 'iconImageUrl'>; size?: number }) {
  if (!recipe.category) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <CategoryIcon iconKey={cat?.iconKey} iconImageUrl={cat?.iconImageUrl} name={recipe.category} size={size + 4} />
      <T bold size={size} color={LOOK.green} lines={1} style={{ flexShrink: 1 }}>
        {recipe.category}
      </T>
    </View>
  );
}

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
  const { categories } = useData();
  const cat = category || categories.find((c) => c.name === recipe.category);
  const open = () => openRecipe(recipe);

  if (layout === 'hero') {
    // The big picture cards of "বাছাই করা রেসিপি" on the home page.
    return (
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={recipe.title}
        style={({ pressed }) => [{ width, height: Math.round((width || 300) * 0.68), borderRadius: 22, overflow: 'hidden', backgroundColor: '#3A2A1A', transform: [{ scale: pressed ? 0.985 : 1 }] }, CARD_SHADOW]}
      >
        <Pic uri={recipe.imageUrl} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
        <PhotoShade id={`hero-${recipe.id}`} from={0.25} />
        <View style={{ position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <AccessBadge premium={recipe.isPremium} id={recipe.id} />
          {recipe.category ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 999, paddingLeft: 4, paddingRight: 10, paddingVertical: 3, maxWidth: '55%' }}>
              <CategoryIcon iconKey={cat?.iconKey} iconImageUrl={cat?.iconImageUrl} name={recipe.category} size={17} />
              <T bold size={11} color={LOOK.ink} lines={1} style={{ lineHeight: 16, flexShrink: 1 }}>
                {recipe.category}
              </T>
            </View>
          ) : null}
        </View>
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: 14, gap: 8 }}>
          <T display size={19} color="#FFFFFF" lines={2} style={{ lineHeight: 29, textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 6 }}>
            {recipe.title}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {recipe.cookTime ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons name="time-outline" size={14} color="#FFE3CC" />
                <T bold size={12.5} color="#FFFFFF">
                  {cookTimeLabel(recipe.cookTime)}
                </T>
              </View>
            ) : null}
            {recipe.servings ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons name="people-outline" size={14} color="#FFE3CC" />
                <T bold size={12.5} color="#FFFFFF">
                  {recipe.servings}
                </T>
              </View>
            ) : null}
            <View style={{ flex: 1 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: LOOK.orange, borderRadius: 999, paddingLeft: 13, paddingRight: 5, height: 34 }}>
              <T bold size={12.5} color="#FFFFFF">
                রান্না শিখুন
              </T>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
              </View>
            </View>
          </View>
        </View>
      </Pressable>
    );
  }

  if (layout === 'feature') {
    return (
      <Pressable
        onPress={open}
        style={({ pressed }) => [{ marginHorizontal: 16, marginBottom: 16, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LOOK.line, transform: [{ scale: pressed ? 0.985 : 1 }] }, CARD_SHADOW]}
      >
        <View style={{ margin: 7, borderRadius: 15, overflow: 'hidden' }}>
          <Pic uri={recipe.imageUrl} style={{ width: '100%', aspectRatio: 16 / 10 }} />
          <View style={{ position: 'absolute', top: 10, left: 10 }}>
            <AccessBadge premium={recipe.isPremium} id={recipe.id} />
          </View>
          <View style={{ position: 'absolute', left: 10, bottom: 10 }}>
            <TimePill recipe={recipe} />
          </View>
        </View>
        <View style={{ paddingHorizontal: 14, paddingTop: 4, paddingBottom: 14, gap: 5 }}>
          <CategoryLine recipe={recipe} cat={cat} />
          <T display size={17} lines={2} color={LOOK.ink} style={{ lineHeight: 27 }}>
            {recipe.title}
          </T>
          {recipe.subtitle ? (
            <T size={13} lines={2} color={LOOK.muted}>
              {recipe.subtitle}
            </T>
          ) : null}
          {note ? <Note text={note} /> : null}
        </View>
      </Pressable>
    );
  }

  if (layout === 'list') {
    return (
      <Pressable
        onPress={open}
        style={({ pressed }) => [
          { flexDirection: 'row', marginHorizontal: 16, marginBottom: 12, padding: 8, gap: 12, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LOOK.line, transform: [{ scale: pressed ? 0.985 : 1 }] },
          CARD_SHADOW,
        ]}
      >
        <View style={{ width: 112, height: 104, borderRadius: 13, overflow: 'hidden' }}>
          <Pic uri={recipe.imageUrl} style={{ width: '100%', height: '100%' }} />
          <View style={{ position: 'absolute', top: 6, left: 6 }}>
            <AccessBadge premium={recipe.isPremium} id={recipe.id} size="sm" />
          </View>
        </View>
        <View style={{ flex: 1, gap: 4, paddingVertical: 2, justifyContent: 'center' }}>
          <CategoryLine recipe={recipe} cat={cat} size={11} />
          <T bold size={15} lines={2} color={LOOK.ink} style={{ lineHeight: 22 }}>
            {recipe.title}
          </T>
          {showSubtitle && recipe.subtitle ? (
            <T size={12} lines={2} color={LOOK.muted} style={{ lineHeight: 18 }}>
              {recipe.subtitle}
            </T>
          ) : null}
          <Meta recipe={recipe} />
          {note ? <Note text={note} /> : null}
        </View>
        <View style={{ justifyContent: 'center' }}>
          <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: LOOK.orangeSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="chevron-forward" size={15} color={LOOK.orange} />
          </View>
        </View>
      </Pressable>
    );
  }

  // 'tile' (two to a row on the রেসিপি page), 'grid' and 'wide' (sideways rows on the home page).
  const fill = layout === 'tile';
  const wide = layout === 'wide';
  return (
    <Pressable
      onPress={open}
      style={({ pressed }) => [
        { width: fill ? undefined : width, flex: fill ? 1 : undefined, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LOOK.line, transform: [{ scale: pressed ? 0.97 : 1 }] },
        CARD_SHADOW,
      ]}
    >
      <View style={{ margin: 6, marginBottom: 0, borderRadius: 13, overflow: 'hidden' }}>
        <Pic uri={recipe.imageUrl} style={{ width: '100%', aspectRatio: wide ? 16 / 10 : 1.08 }} />
        <View style={{ position: 'absolute', top: 7, left: 7 }}>
          <AccessBadge premium={recipe.isPremium} id={recipe.id} size="sm" />
        </View>
        <View style={{ position: 'absolute', left: 7, bottom: 7 }}>
          <TimePill recipe={recipe} small />
        </View>
      </View>
      <View style={{ paddingHorizontal: 10, paddingTop: 8, paddingBottom: 10, gap: 4 }}>
        <CategoryLine recipe={recipe} cat={cat} size={10.5} />
        <T bold size={14} lines={2} color={LOOK.ink} style={{ minHeight: 42, lineHeight: 21 }}>
          {recipe.title}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          {recipe.servings ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 }}>
              <Ionicons name="people-outline" size={12} color={LOOK.muted} />
              <T size={11.5} color={LOOK.muted} lines={1}>
                {recipe.servings}
              </T>
            </View>
          ) : (
            <T size={11.5} bold color={LOOK.orange}>
              রেসিপি দেখুন
            </T>
          )}
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: LOOK.orangeSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="arrow-forward" size={13} color={LOOK.orange} />
          </View>
        </View>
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

/** Time, servings and rating in one quiet line (no difficulty, their ask). */
function Meta({ recipe }: { recipe: Recipe }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10, rowGap: 2, flexWrap: 'wrap' }}>
      {recipe.cookTime ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Ionicons name="time-outline" size={13} color={LOOK.orange} />
          <T size={12} color={LOOK.muted}>
            {cookTimeLabel(recipe.cookTime)}
          </T>
        </View>
      ) : null}
      {recipe.servings ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Ionicons name="people-outline" size={13} color={LOOK.orange} />
          <T size={12} color={LOOK.muted}>
            {recipe.servings}
          </T>
        </View>
      ) : null}
      {recipe.rating > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Ionicons name="star" size={12} color="#E5B83B" />
          <T size={12} color={LOOK.muted}>
            {toBengaliDigits(recipe.rating.toFixed(1))}
          </T>
        </View>
      ) : null}
    </View>
  );
}

/** The last card of a sideways row: opens the full list. */
export function MoreCard({ width, label, onPress }: { width: number; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        width,
        flex: 1,
        borderRadius: 18,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: '#F6C9A5',
        backgroundColor: pressed ? '#FFE6D2' : LOOK.orangeSoft,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        padding: 12,
      })}
    >
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: LOOK.orange, alignItems: 'center', justifyContent: 'center', shadowColor: LOOK.orange, shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 }}>
        <Ionicons name="arrow-forward" size={22} color="#FFF" />
      </View>
      <T bold size={13.5} center color={LOOK.orange}>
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
