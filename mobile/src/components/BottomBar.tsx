import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { useUi } from '../context/UiContext';
import { rankFilters } from '../lib/interest';
import { recordCategoryInterestClick } from '../lib/service';
import { T } from './ui';

const TABS: { name: string; label: string; icon: string; family?: 'mci' }[] = [
  { name: 'index', label: 'হোম', icon: 'home' },
  { name: 'recipes', label: 'রেসিপি', icon: 'book' },
  { name: 'membership', label: 'মেম্বারশিপ', icon: 'crown', family: 'mci' },
  { name: 'favorites', label: 'প্রিয়', icon: 'heart' },
  { name: 'profile', label: 'প্রোফাইল', icon: 'person' },
];

/**
 * The bottom bar, like the website's: five tabs with a small line over the
 * active one, and above it a strip of filters sorted by what the person reads.
 * It sits above the phone's own home/back buttons (safe-area inset).
 */
export function BottomBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors, theme } = useAppTheme();
  const active = state.routes[state.index]?.name;
  const tabs = TABS.filter((t) => t.name !== 'membership' || theme.showMembershipTab);
  const showStrip = theme.showCategoryBar && (active === 'index' || active === 'recipes');

  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderTopWidth: 1,
        borderTopColor: '#EEECE8',
        paddingBottom: Math.max(insets.bottom, 6),
        shadowColor: '#000',
        shadowOpacity: 0.06,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: -2 },
        elevation: 12,
      }}
    >
      {showStrip ? <FilterStrip /> : null}
      <View style={{ flexDirection: 'row', height: 56 }}>
        {tabs.map((t) => {
          const route = state.routes.find((r) => r.name === t.name);
          if (!route) return null;
          const focused = active === t.name;
          const isGold = t.name === 'membership';
          const color = focused ? colors.primary : isGold ? '#C69214' : '#8A8F98';
          const onPress = () => {
            const ev = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !ev.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable key={t.name} onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
              {focused ? <View style={{ position: 'absolute', top: 0, width: 28, height: 2.5, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: colors.primary }} /> : null}
              {t.family === 'mci' ? (
                <MaterialCommunityIcons name={(focused ? t.icon : `${t.icon}-outline`) as any} size={23} color={color} />
              ) : (
                <Ionicons name={(focused ? t.icon : `${t.icon}-outline`) as any} size={22} color={color} />
              )}
              <T bold={focused} size={10.5} color={color} style={{ lineHeight: 14 }}>
                {t.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function FilterStrip() {
  const { colors } = useAppTheme();
  const { categories, recipes } = useData();
  const { user } = useAuth();
  const { filter, setFilter, interestVersion, bumpInterest } = useUi();
  const { filters } = useMemo(
    () => rankFilters(categories, recipes, user),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [categories, recipes, user?.uid, user?.viewedHistory, user?.favoriteRecipeIds, user?.unlockedRecipeIds, user?.subscriptionPlan, user?.subscriptionStatus, interestVersion]
  );
  const ref = useRef<ScrollViewInstance>(null);
  const xs = useRef<Record<string, number>>({});
  useEffect(() => {
    const x = xs.current[filter];
    if (x !== undefined) ref.current?.scrollTo({ x: Math.max(0, x - 80), animated: true });
  }, [filter]);

  const choose = (f: string) => {
    if (f !== 'সব' && f !== 'প্রিমিয়াম' && f !== 'বিনামূল্যে') {
      recordCategoryInterestClick(user?.uid, f);
      bumpInterest();
    }
    setFilter(f);
    router.navigate('/recipes');
  };

  return (
    <ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 10, paddingVertical: 6, gap: 6, alignItems: 'center' }}
      style={{ borderBottomWidth: 1, borderBottomColor: '#F3F1ED' }}
    >
      {filters.map((f) => {
        // Only the chosen filter is coloured; the ones the person likes are just placed first.
        const on = filter === f && f !== 'সব';
        return (
          <Pressable
            key={f}
            onLayout={(e) => (xs.current[f] = e.nativeEvent.layout.x)}
            onPress={() => choose(f)}
            style={{
              paddingHorizontal: 11,
              paddingVertical: 3,
              borderRadius: 999,
              borderWidth: 1,
              backgroundColor: on ? colors.primary : '#FAFAF9',
              borderColor: on ? colors.primary : '#ECEAE6',
            }}
          >
            <T bold size={11.5} color={on ? '#FFF' : '#4B5563'} style={{ lineHeight: 17 }}>
              {f}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * The same bottom menu for pages outside the tabs (the recipe page). It slides
 * away while the person scrolls down and comes back when they scroll up.
 * The category strip is not shown here.
 */
export function FloatingBottomNav({ hidden }: { hidden: boolean }) {
  const insets = useSafeAreaInsets();
  const { colors, theme } = useAppTheme();
  const y = useRef(new Animated.Value(0)).current;
  const h = 56 + Math.max(insets.bottom, 6) + 4;
  useEffect(() => {
    Animated.timing(y, { toValue: hidden ? h : 0, duration: 220, useNativeDriver: true }).start();
  }, [hidden, h, y]);
  const tabs = TABS.filter((t) => t.name !== 'membership' || theme.showMembershipTab);
  const go = (name: string) => {
    const path = name === 'index' ? '/' : `/${name}`;
    router.navigate(path as any);
  };
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        transform: [{ translateY: y }],
        backgroundColor: colors.card,
        borderTopWidth: 1,
        borderTopColor: '#EEECE8',
        paddingBottom: Math.max(insets.bottom, 6),
        shadowColor: '#000',
        shadowOpacity: 0.06,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: -2 },
        elevation: 12,
      }}
    >
      <View style={{ flexDirection: 'row', height: 56 }}>
        {tabs.map((t) => {
          const isGold = t.name === 'membership';
          const color = isGold ? '#C69214' : '#8A8F98';
          return (
            <Pressable key={t.name} onPress={() => go(t.name)} accessibilityRole="tab" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
              {t.family === 'mci' ? (
                <MaterialCommunityIcons name={`${t.icon}-outline` as any} size={23} color={color} />
              ) : (
                <Ionicons name={`${t.icon}-outline` as any} size={22} color={color} />
              )}
              <T size={10.5} color={color} style={{ lineHeight: 14 }}>
                {t.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

/** Tracks scroll direction: true while the person scrolls down (to hide bars). */
export function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);
  const onScroll = (e: { nativeEvent: { contentOffset: { y: number }; contentSize: { height: number }; layoutMeasurement: { height: number } } }) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const yNow = contentOffset.y;
    const dy = yNow - last.current;
    const atEnd = yNow + layoutMeasurement.height >= contentSize.height - 40;
    if (yNow < 40 || atEnd) setHidden(false);
    else if (dy > 8) setHidden(true);
    else if (dy < -8) setHidden(false);
    if (Math.abs(dy) > 8 || yNow < 40) last.current = yNow;
  };
  return { hidden, onScroll };
}
