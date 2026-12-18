import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useUi } from '../context/UiContext';
import { recordCategoryInterestClick } from '../lib/service';
import type { RecipeCategory } from '../lib/types';
import { CategoryIcon } from './CategoryIcon';
import { T } from './ui';

const GAP = 6;
const PAD = 6;

/**
 * The website's category strip: a white card with soft rose tiles, food icons
 * and round arrows on both sides. About four tiles fit in one row.
 */
export function CategoryStrip({ categories }: { categories: RecipeCategory[] }) {
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const { filter, setFilter, bumpInterest } = useUi();
  const ref = useRef<ScrollViewInstance>(null);
  const [x, setX] = useState(0);
  const [boxW, setBoxW] = useState(0);
  const [contentW, setContentW] = useState(0);
  const list = categories.filter((c) => c.isActive !== false);
  if (!list.length) return null;

  const inner = width - 32 - PAD * 2 - 2;
  const tileW = Math.floor((inner - GAP * 3) / 4);
  const canLeft = x > 6;
  const canRight = contentW > 0 && x + boxW < contentW - 6;
  const scrollBy = (dir: 1 | -1) => {
    const step = Math.max(tileW * 2, Math.round(boxW * 0.75));
    ref.current?.scrollTo({ x: Math.max(0, x + dir * step), animated: true });
  };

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
          width: tileW,
          paddingHorizontal: 4,
          paddingTop: 8,
          paddingBottom: 7,
          borderRadius: 12,
          alignItems: 'center',
          gap: 4,
          backgroundColor: on ? '#F8EAE6' : pressed ? '#F9EAE6' : '#FDF5F3',
          borderWidth: on ? 1.5 : 0,
          borderColor: colors.accent + '99',
        })}
      >
        <CategoryIcon iconKey={iconKey} iconImageUrl={iconImageUrl} name={name} size={32} />
        <T bold size={10.5} lines={1} center color="#1A1A1A">
          {label || name}
        </T>
      </Pressable>
    );
  };
  return (
    <View style={{ marginHorizontal: 16, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#EAE7E2', padding: PAD }}>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: GAP }}
        onLayout={(e) => setBoxW(e.nativeEvent.layout.width)}
        onContentSizeChange={(w) => setContentW(w)}
        onScroll={(e) => setX(e.nativeEvent.contentOffset.x)}
        scrollEventThrottle={32}
      >
        <Tile name="সব" label="সব রেসিপি" iconKey="all" />
        {list.map((c) => (
          <Tile key={c.id} name={c.name} iconKey={c.iconKey} iconImageUrl={c.iconImageUrl} />
        ))}
      </ScrollView>
      {canLeft ? <Arrow side="left" onPress={() => scrollBy(-1)} /> : null}
      {canRight ? <Arrow side="right" onPress={() => scrollBy(1)} /> : null}
    </View>
  );
}

function Arrow({ side, onPress }: { side: 'left' | 'right'; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityLabel={side === 'left' ? 'আগের ক্যাটাগরি' : 'পরের ক্যাটাগরি'}
      style={({ pressed }) => ({
        position: 'absolute',
        top: '50%',
        marginTop: -15,
        [side]: -8,
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: pressed ? '#F5F5F4' : '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E5E7EB',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 2 },
        elevation: 4,
      })}
    >
      <Ionicons name={side === 'left' ? 'chevron-back' : 'chevron-forward'} size={16} color="#1A1A1A" />
    </Pressable>
  );
}
