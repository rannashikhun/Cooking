import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { localStore } from '../lib/localStore';
import { LOOK } from '../lib/look';
import { T } from './ui';

/** How a recipe list is drawn: two to a row, one per row with a small photo, or a big photo with the details under it. */
export type RecipeView = 'grid' | 'list' | 'big';

const ORDER: RecipeView[] = ['grid', 'list', 'big'];

/** The view a list was left in, remembered on this phone under `key`. */
export function useRecipeView(key: string) {
  const [view, setView] = useState<RecipeView>(() => {
    const saved = localStore.getItem(key);
    return saved === 'list' || saved === 'big' ? saved : 'grid';
  });
  const next = () => {
    const v = ORDER[(ORDER.indexOf(view) + 1) % ORDER.length];
    setView(v);
    localStore.setItem(key, v);
  };
  return { view, next };
}

const ICON: Record<RecipeView, { name: string; family: 'ion' | 'mci'; label: string }> = {
  grid: { name: 'grid-outline', family: 'ion', label: 'গ্রিড' },
  list: { name: 'list', family: 'ion', label: 'লিস্ট' },
  big: { name: 'image-outline', family: 'ion', label: 'বড় ছবি' },
};

/**
 * One button that steps through the three views (গ্রিড → লিস্ট → বড় ছবি).
 * It shows the view that is on now, with three small dots for where it is in the round.
 */
export function ViewSwitch({ view, onPress, gold }: { view: RecipeView; onPress: () => void; gold?: boolean }) {
  const now = ICON[view];
  const nextView = ORDER[(ORDER.indexOf(view) + 1) % ORDER.length];
  const ink = gold ? '#8A6410' : LOOK.ink;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`এখন ${now.label} ভিউ, চাপলে ${ICON[nextView].label} ভিউ`}
      hitSlop={6}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: 40,
        paddingLeft: 10,
        paddingRight: 11,
        borderRadius: 14,
        backgroundColor: pressed ? (gold ? '#FCEFCB' : LOOK.orangeSoft) : gold ? '#FFF8E6' : '#FFFFFF',
        borderWidth: 1,
        borderColor: gold ? '#EED9A4' : LOOK.line,
      })}
    >
      {now.family === 'mci' ? (
        <MaterialCommunityIcons name={now.name as any} size={18} color={gold ? '#B07A00' : LOOK.orange} />
      ) : (
        <Ionicons name={now.name as any} size={18} color={gold ? '#B07A00' : LOOK.orange} />
      )}
      <View style={{ gap: 3 }}>
        <T bold size={11.5} color={ink} style={{ lineHeight: 14 }}>
          {now.label}
        </T>
        <View style={{ flexDirection: 'row', gap: 3 }}>
          {ORDER.map((v) => (
            <View key={v} style={{ width: v === view ? 10 : 4, height: 4, borderRadius: 2, backgroundColor: v === view ? (gold ? '#C69214' : LOOK.orange) : '#D9CFC2' }} />
          ))}
        </View>
      </View>
    </Pressable>
  );
}
