import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from '../lib/nav';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../context/ThemeContext';
import { useUi } from '../context/UiContext';
import { T } from './ui';

// ক্যাটাগরি is not a page: it opens the side menu on its category list (their ask, Dec 25).
const MENU_TAB = 'categories';

const TABS: { name: string; label: string; icon: string; family?: 'mci' }[] = [
  { name: 'index', label: 'হোম', icon: 'home' },
  { name: 'recipes', label: 'রেসিপি', icon: 'book' },
  { name: 'premium', label: 'প্রিমিয়াম', icon: 'crown', family: 'mci' },
  { name: 'categories', label: 'ক্যাটাগরি', icon: 'grid' },
  { name: 'favorites', label: 'প্রিয়', icon: 'heart' },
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
  const { tabBarCompact, openMenu, menuOpen } = useUi();
  const active = menuOpen ? MENU_TAB : state.routes[state.index]?.name;
  const tabs = TABS.filter((t) => t.name !== 'premium' || theme.showPremiumTab).filter((t) => t.name === MENU_TAB || state.routes.some((r) => r.name === t.name));
  const onPick = (name: string) => {
    if (name === MENU_TAB) return openMenu('cats');
    const route = state.routes.find((r) => r.name === name);
    if (!route) return;
    const focused = active === name;
    const ev = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!focused && !ev.defaultPrevented) navigateToTab(route.key);
  };
  return (
    // No suggestion chips above the menu any more (their ask, Dec 22).
    <FloatingBar tabs={tabs} active={active} compact={tabBarCompact} gold={active === 'premium'} onPick={onPick} />
  );
}

const BAR_H = 60;
const BAR_H_SMALL = 48;
const PILL_W = 46;

/** How far above the screen's bottom edge the floating menu sits. */
function useBarGap() {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, 8) + 8;
}

/**
 * Empty space a page leaves at the end of its list, so the last item is not
 * hidden behind the floating menu.
 */
export function useBottomSpace(_withStrip = false) {
  const gap = useBarGap();
  return BAR_H + gap + 16;
}

function FloatingBar({
  tabs,
  active,
  compact,
  hidden = false,
  gold,
  onPick,
}: {
  tabs: typeof TABS;
  active: string | null;
  compact: boolean;
  hidden?: boolean;
  gold: boolean;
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
                {/* Android drops the round corners when a view's colour changes
                    from transparent after it is drawn, so the pill showed as a
                    square there. A new key draws the view afresh on each change. */}
                <View
                  key={focused ? 'on' : 'off'}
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

/**
 * The same floating menu for pages outside the tabs (the recipe page). No tab
 * is marked there. It shrinks to icons while the person scrolls down.
 */
export function FloatingBottomNav({ hidden, away }: { hidden: boolean; away?: boolean }) {
  const { theme } = useAppTheme();
  const { openMenu, menuOpen } = useUi();
  const tabs = TABS.filter((t) => t.name !== 'premium' || theme.showPremiumTab);
  const go = (name: string) => {
    if (name === MENU_TAB) return openMenu('cats');
    const path = name === 'index' ? '/' : `/${name}`;
    router.navigate(path as any);
  };
  // `away`: slide the whole menu off the screen instead of shrinking it (the recipe page).
  return <FloatingBar tabs={tabs} active={menuOpen ? MENU_TAB : null} compact={away ? false : hidden} hidden={away ? hidden : false} gold={false} onPick={go} />;
}

/**
 * Tracks scroll direction: true while the person scrolls down (to hide bars).
 * With `whileReading`, the menu stays fully hidden once the page is scrolled
 * at all, and only comes back at the very top or the very end of the page.
 */
export function useHideOnScroll(whileReading = false) {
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
    else if (whileReading) setHidden(true);
    else if (dy > 8) setHidden(true);
    else if (dy < -8) setHidden(false);
    if (Math.abs(dy) > 8 || yNow < 40) last.current = yNow;
    if (timer.current) clearTimeout(timer.current);
    if (!whileReading) timer.current = setTimeout(() => setHidden(false), 1400);
  };
  return { hidden, onScroll };
}
