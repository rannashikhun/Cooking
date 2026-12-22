import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from '../lib/nav';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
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
  { name: 'premium', label: 'প্রিমিয়াম', icon: 'crown', family: 'mci' },
  { name: 'favorites', label: 'প্রিয়', icon: 'heart' },
  { name: 'profile', label: 'প্রোফাইল', icon: 'person' },
];

/**
 * The bottom menu floats a little above the bottom edge, with space on both
 * sides. The open page's tab sits in a coloured pill with its name. While the
 * person scrolls down it shrinks to icons only; scrolling up, or stopping,
 * brings the names back. On the premium page it takes a light golden tint.
 * It always stays above the phone's own home/back buttons (safe-area inset).
 */
export function BottomBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { theme } = useAppTheme();
  const { tabBarHidden, tabBarCompact } = useUi();
  const active = state.routes[state.index]?.name;
  const tabs = TABS.filter((t) => t.name !== 'premium' || theme.showPremiumTab).filter((t) => state.routes.some((r) => r.name === t.name));
  // On the recipes page the menu slides away on scroll and the small
  // category chips take its place only while it is hidden.
  const chipsPage = active === 'recipes';
  const hidden = chipsPage && tabBarHidden;
  const onPick = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    if (!route) return;
    const focused = active === name;
    const ev = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!focused && !ev.defaultPrevented) navigateToTab(route.key);
  };
  return (
    <>
      {chipsPage && theme.showCategoryBar ? <FloatingChips visible={hidden} /> : null}
      <FloatingBar
        tabs={tabs}
        active={active}
        compact={tabBarCompact && !chipsPage}
        hidden={hidden}
        gold={active === 'premium'}
        strip={theme.showCategoryBar && active === 'index' ? <FilterStrip /> : null}
        onPick={onPick}
      />
    </>
  );
}

const BAR_H = 60;
const BAR_H_SMALL = 48;
const STRIP_H = 40;
const PILL_W = 46;

/** How far above the screen's bottom edge the floating menu sits. */
function useBarGap() {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, 8) + 8;
}

/**
 * Empty space a page leaves at the end of its list, so the last item is not
 * hidden behind the floating menu. Pass withStrip on the home page, where the
 * category strip sits above the menu.
 */
export function useBottomSpace(withStrip = false) {
  const { theme } = useAppTheme();
  const gap = useBarGap();
  return BAR_H + gap + 16 + (withStrip && theme.showCategoryBar ? STRIP_H : 0);
}

function FloatingBar({
  tabs,
  active,
  compact,
  hidden = false,
  gold,
  strip,
  onPick,
}: {
  tabs: typeof TABS;
  active: string | null;
  compact: boolean;
  hidden?: boolean;
  gold: boolean;
  strip?: React.ReactNode;
  onPick: (name: string) => void;
}) {
  const { colors } = useAppTheme();
  const { width: screenW } = useWindowDimensions();
  const gap = useBarGap();
  const fullW = Math.min(screenW - 24, 460);
  const smallW = Math.min(fullW, tabs.length * (PILL_W + 8) + 20);
  const p = useRef(new Animated.Value(compact ? 0 : 1)).current;
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(p, { toValue: compact ? 0 : 1, duration: 230, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [compact, p]);
  useEffect(() => {
    Animated.timing(y, { toValue: hidden ? BAR_H + gap + 30 : 0, duration: 220, useNativeDriver: true }).start();
  }, [hidden, gap, y]);

  const labelH = p.interpolate({ inputRange: [0, 1], outputRange: [0, 14] });
  return (
    <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: gap, alignItems: 'center', transform: [{ translateY: y }] }}>
      <Animated.View
        style={{
          width: p.interpolate({ inputRange: [0, 1], outputRange: [smallW, fullW] }),
          borderRadius: 30,
          backgroundColor: gold ? '#FFF8E7' : colors.card,
          borderWidth: 1,
          borderColor: gold ? '#EBD39A' : '#ECE8E1',
          shadowColor: gold ? '#7A5A00' : '#000',
          shadowOpacity: 0.16,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: 14,
          overflow: 'hidden',
        }}
      >
        {strip ? (
          <Animated.View style={{ height: p.interpolate({ inputRange: [0, 1], outputRange: [0, STRIP_H] }), opacity: p, overflow: 'hidden' }}>{strip}</Animated.View>
        ) : null}
        <Animated.View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, height: p.interpolate({ inputRange: [0, 1], outputRange: [BAR_H_SMALL, BAR_H] }) }}>
          {tabs.map((t) => {
            const focused = active === t.name;
            const isGold = t.name === 'premium';
            const pill = isGold ? '#C69214' : colors.primary;
            const color = focused ? '#FFFFFF' : isGold ? '#C69214' : '#7E848D';
            return (
              <Pressable
                key={t.name}
                onPress={() => onPick(t.name)}
                accessibilityRole="tab"
                accessibilityLabel={t.label}
                accessibilityState={{ selected: focused }}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
              >
                <View
                  style={{
                    minWidth: PILL_W,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 8,
                    paddingVertical: 5,
                    borderRadius: 18,
                    backgroundColor: focused ? pill : 'transparent',
                  }}
                >
                  {t.family === 'mci' ? (
                    <MaterialCommunityIcons name={(focused ? t.icon : `${t.icon}-outline`) as any} size={22} color={color} />
                  ) : (
                    <Ionicons name={(focused ? t.icon : `${t.icon}-outline`) as any} size={21} color={color} />
                  )}
                  <Animated.View style={{ height: labelH, opacity: p, overflow: 'hidden' }}>
                    <T bold={focused} size={10.5} color={color} style={{ lineHeight: 14 }}>
                      {t.label}
                    </T>
                  </Animated.View>
                </View>
              </Pressable>
            );
          })}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/**
 * For the tab pages: shrinks the floating menu while the person scrolls down,
 * and opens it again when they scroll up, reach the top, or stop scrolling.
 */
export function useTabBarScroll() {
  const { setTabBarCompact } = useUi();
  const last = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useFocusEffect(
    useCallback(() => {
      setTabBarCompact(false);
      return () => {
        if (timer.current) clearTimeout(timer.current);
        setTabBarCompact(false);
      };
    }, [setTabBarCompact])
  );
  return (e: { nativeEvent: { contentOffset: { y: number } } }) => {
    const yNow = e.nativeEvent.contentOffset.y;
    const dy = yNow - last.current;
    if (yNow < 40) setTabBarCompact(false);
    else if (dy > 8) setTabBarCompact(true);
    else if (dy < -8) setTabBarCompact(false);
    if (Math.abs(dy) > 8 || yNow < 40) last.current = yNow;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setTabBarCompact(false), 1400);
  };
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
      contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 8, gap: 6, alignItems: 'center' }}
      style={{ height: STRIP_H }}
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

const CHIP_DOTS = ['#E0A21B', '#2E86DE', '#8E44AD', '#1E9E4A', '#F26B1D', '#C2185B', '#0EA5A4', '#B92B27'];

/**
 * The recipes page's small category chips. They sit in a floating rounded
 * card where the bottom menu was, and only while that menu is hidden. The
 * round button on the right brings the menu back.
 */
function FloatingChips({ visible }: { visible: boolean }) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const { categories, recipes } = useData();
  const { user } = useAuth();
  const { filter, setFilter, interestVersion, bumpInterest, setTabBarHidden } = useUi();
  const { filters } = useMemo(
    () => rankFilters(categories, recipes, user),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [categories, recipes, user?.uid, user?.viewedHistory, user?.favoriteRecipeIds, user?.unlockedRecipeIds, user?.subscriptionPlan, user?.subscriptionStatus, interestVersion]
  );
  const a = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(false);
  const ref = useRef<ScrollViewInstance>(null);
  const xs = useRef<Record<string, number>>({});
  useEffect(() => {
    if (visible) setMounted(true);
    Animated.timing(a, { toValue: visible ? 1 : 0, duration: 220, useNativeDriver: true }).start(() => {
      if (!visible) setMounted(false);
    });
  }, [visible, a]);
  useEffect(() => {
    const x = xs.current[filter];
    if (mounted && x !== undefined) ref.current?.scrollTo({ x: Math.max(0, x - 60), animated: true });
  }, [filter, mounted]);
  if (!mounted) return null;

  const choose = (f: string) => {
    if (f !== 'সব' && f !== 'প্রিমিয়াম' && f !== 'বিনামূল্যে') {
      recordCategoryInterestClick(user?.uid, f);
      bumpInterest();
    }
    setFilter(f);
  };

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: 10,
        right: 10,
        bottom: Math.max(insets.bottom, 6) + 8,
        zIndex: 5,
        opacity: a,
        transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.97)',
        borderRadius: 22,
        borderWidth: 1,
        borderColor: '#ECE8E1',
        paddingLeft: 6,
        paddingRight: 5,
        paddingVertical: 5,
        shadowColor: '#000',
        shadowOpacity: 0.14,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 4 },
        elevation: 10,
      }}
    >
      <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primary + '14', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="sparkles" size={14} color={colors.primary} />
      </View>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 6, gap: 5, alignItems: 'center' }}>
        {filters.map((f, i) => {
          const on = filter === f;
          const dot = f === 'প্রিমিয়াম' ? '#C69214' : f === 'বিনামূল্যে' ? '#1E9E4A' : f === 'সব' ? colors.primary : CHIP_DOTS[i % CHIP_DOTS.length];
          return (
            <Pressable
              key={f}
              onLayout={(e) => (xs.current[f] = e.nativeEvent.layout.x)}
              onPress={() => choose(f)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                height: 28,
                paddingHorizontal: 10,
                borderRadius: 14,
                backgroundColor: on ? dot : '#F6F4F0',
              }}
            >
              {on ? null : <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dot }} />}
              <T bold={on} size={11.5} color={on ? '#FFF' : '#3F3A33'} style={{ lineHeight: 16 }}>
                {f === 'সব' ? 'সব রেসিপি' : f}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>
      <Pressable
        onPress={() => setTabBarHidden(false)}
        accessibilityLabel="মেনু দেখান"
        hitSlop={6}
        style={({ pressed }) => ({ width: 32, height: 32, borderRadius: 16, backgroundColor: pressed ? colors.primaryDark : colors.primary, alignItems: 'center', justifyContent: 'center' })}
      >
        <Ionicons name="chevron-up" size={17} color="#FFF" />
      </Pressable>
    </Animated.View>
  );
}

/**
 * The same floating menu for pages outside the tabs (the recipe page). No tab
 * is marked there. It shrinks to icons while the person scrolls down.
 */
export function FloatingBottomNav({ hidden }: { hidden: boolean }) {
  const { theme } = useAppTheme();
  const tabs = TABS.filter((t) => t.name !== 'premium' || theme.showPremiumTab);
  const go = (name: string) => {
    const path = name === 'index' ? '/' : `/${name}`;
    router.navigate(path as any);
  };
  return <FloatingBar tabs={tabs} active={null} compact={hidden} gold={false} onPick={go} />;
}

/** Tracks scroll direction: true while the person scrolls down (to hide bars). */
export function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const onScroll = (e: { nativeEvent: { contentOffset: { y: number }; contentSize: { height: number }; layoutMeasurement: { height: number } } }) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const yNow = contentOffset.y;
    const dy = yNow - last.current;
    const atEnd = yNow + layoutMeasurement.height >= contentSize.height - 40;
    if (yNow < 40 || atEnd) setHidden(false);
    else if (dy > 8) setHidden(true);
    else if (dy < -8) setHidden(false);
    if (Math.abs(dy) > 8 || yNow < 40) last.current = yNow;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setHidden(false), 1400);
  };
  return { hidden, onScroll };
}
