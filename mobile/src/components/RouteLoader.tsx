import { usePathname } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { setRouteLoaderListener } from '../lib/nav';
import { CookingMotion } from './AnimatedSplash';
import { T } from './ui';

/** Shown at least this long, so it never flickers. */
const MIN_MS = 280;
/** Never longer than this, even if the page doesn't report it has drawn. */
const MAX_MS = 6000;

/**
 * The page loader: the app's tossing pan on a soft card, shown while a new
 * page or recipe opens. It covers the screen so a second tap doesn't open the
 * page twice.
 */
export function RouteLoader() {
  const pathname = usePathname();
  const [on, setOn] = useState(false);
  const fade = useRef(new Animated.Value(0)).current;
  const shownAt = useRef(0);
  const startPath = useRef(pathname);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const hide = () => {
    clear();
    const wait = Math.max(0, MIN_MS - (Date.now() - shownAt.current));
    timers.current.push(
      setTimeout(() => {
        Animated.timing(fade, { toValue: 0, duration: 160, useNativeDriver: true }).start(({ finished }) => {
          if (finished) setOn(false);
        });
      }, wait)
    );
  };

  useEffect(() => {
    setRouteLoaderListener((show) => {
      if (!show) return hide();
      clear();
      startPath.current = pathnameRef.current;
      shownAt.current = Date.now();
      setOn(true);
      fade.setValue(0);
      Animated.timing(fade, { toValue: 1, duration: 120, useNativeDriver: true }).start();
      // Same page again (nothing changes) or a page that takes too long: hide anyway.
      timers.current.push(setTimeout(hide, 900));
      timers.current.push(setTimeout(hide, MAX_MS));
    });
    return () => {
      setRouteLoaderListener(null);
      clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  // The new page is on screen: hide once it has finished drawing.
  useEffect(() => {
    if (!on || pathname === startPath.current) return;
    clear();
    let stop = false;
    // Two frames after the new page commits, it has drawn.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!stop) timers.current.push(setTimeout(hide, 120));
      })
    );
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, on]);

  if (!on) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 50, elevation: 50 }]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(252,251,248,0.72)' }]} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View
          style={{
            backgroundColor: '#FFFDF8',
            borderRadius: 22,
            paddingHorizontal: 26,
            paddingTop: 18,
            paddingBottom: 14,
            alignItems: 'center',
            gap: 8,
            borderWidth: 1,
            borderColor: '#EFE5CF',
            shadowColor: '#2C1108',
            shadowOpacity: 0.12,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 6 },
            elevation: 6,
          }}
        >
          <CookingMotion width={92} />
          <T size={12.5} color="#7A6F60">
            একটু অপেক্ষা করুন...
          </T>
        </View>
      </View>
    </Animated.View>
  );
}
