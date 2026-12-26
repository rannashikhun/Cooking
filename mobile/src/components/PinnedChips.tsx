import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, type LayoutChangeEvent, type ScrollViewInstance, type ScrollViewProps } from 'react-native';

/**
 * A category chip row that stays at the top while a list scrolls.
 *
 * FlatList's own "sticky header" moves the row only on screen: on Android the
 * chips then stop taking side swipes and taps, so the hidden chips on the left
 * and right can't be reached (the premium, tips and blog lists, Dec 26). Here the
 * row scrolls away with the list as a normal row, and once it reaches the top a
 * second copy is laid over the list, outside it, the way the recipe list keeps
 * its chip row. Both copies share their side position.
 */
export function usePinnedChips() {
  const headerH = useRef(0);
  const pinnedRef = useRef(false);
  const [pinned, setPinned] = useState(false);
  const x = useRef(0);
  const onHeaderLayout = (e: LayoutChangeEvent) => {
    headerH.current = e.nativeEvent.layout.height;
  };
  /** Call from the list's onScroll with the scroll offset. */
  const track = (y: number) => {
    const p = headerH.current > 0 && y >= headerH.current;
    if (p !== pinnedRef.current) {
      pinnedRef.current = p;
      setPinned(p);
    }
  };
  return { pinned, onHeaderLayout, track, x };
}

/** The side-scrolling chip row; `x` keeps the side position shared between the two copies. */
export function ChipScroll({
  x,
  sync,
  selectedX,
  children,
  ...rest
}: ScrollViewProps & { x: React.MutableRefObject<number>; sync?: unknown; selectedX?: number }) {
  const ref = useRef<ScrollViewInstance>(null);
  // While a chosen chip glides into view, the in-between positions are not kept,
  // so the other copy opens on the chosen chip and not halfway there.
  const gliding = useRef(0);
  // Each copy starts where the other one was left.
  useEffect(() => {
    const t = setTimeout(() => ref.current?.scrollTo({ x: x.current, animated: false }), 0);
    return () => clearTimeout(t);
  }, [sync, x]);
  // The chosen chip is brought into view, like on the recipe list.
  useEffect(() => {
    if (selectedX == null) return;
    const to = Math.max(0, selectedX - 60);
    x.current = to;
    gliding.current = Date.now() + 700;
    ref.current?.scrollTo({ x: to, animated: true });
  }, [selectedX, x]);
  return (
    <ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      onScroll={(e) => {
        if (Date.now() > gliding.current) x.current = e.nativeEvent.contentOffset.x;
      }}
      scrollEventThrottle={16}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}
