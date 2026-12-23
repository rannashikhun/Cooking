import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { resolveImageUrl } from '../lib/format';
import type { CookingTip } from '../lib/types';

/** One colour per tip category, so the same kind of tip always looks the same. */
export const TIP_TONES = [
  { main: '#E0A21B', soft: '#FDF5E2', icon: 'bulb' },
  { main: '#1E9E4A', soft: '#E8F6ED', icon: 'leaf' },
  { main: '#2E86DE', soft: '#E8F1FB', icon: 'water' },
  { main: '#F26B1D', soft: '#FEEFE5', icon: 'flame' },
  { main: '#8E44AD', soft: '#F3EAF8', icon: 'sparkles' },
  { main: '#C2185B', soft: '#FBE8EF', icon: 'heart' },
] as const;

export type TipTone = (typeof TIP_TONES)[number];

export function tipToneFor(category: string, order: string[]): TipTone {
  const i = Math.max(0, order.indexOf(category));
  return TIP_TONES[i % TIP_TONES.length];
}

/**
 * Where a tip's thumbnail is. The tip's own picture comes first; tips
 * published before pictures were allowed on tips use the cover that was
 * made with their draft (public files on the repo's recipe-drafts branch).
 */
const DRAFT_COVER = 'https://raw.githubusercontent.com/rannashikhun/Cooking/recipe-drafts/drafts/tips/';
export function tipImageUri(tip: CookingTip): string | undefined {
  const own = resolveImageUrl(tip.imageUrl);
  if (own) return own;
  if (/^[a-z0-9-]{3,60}$/.test(tip.id)) return `${DRAFT_COVER}${tip.id}/cover.jpg`;
  return undefined;
}

/**
 * The tip's picture; when it has none (or it fails to load) a soft panel
 * in the category's colour with its icon stands in, so nothing looks broken.
 */
export function TipThumb({
  tip,
  tone,
  style,
  iconSize = 24,
}: {
  tip: CookingTip;
  tone: TipTone;
  style?: StyleProp<ViewStyle>;
  iconSize?: number;
}) {
  const uri = tipImageUri(tip);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: tone.soft, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Ionicons name={tone.icon} size={iconSize} color={tone.main} />
      {uri && !failed ? (
        <Image
          source={{ uri }}
          style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
          contentFit="cover"
          transition={200}
          cachePolicy="memory-disk"
          onError={() => setFailed(true)}
        />
      ) : null}
    </View>
  );
}
