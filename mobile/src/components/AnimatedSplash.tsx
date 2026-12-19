import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, G, Line, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * The website's loading screen (index.html "rs-splash"), drawn natively:
 * a tossing pan with hopping ingredients, the two-colour name, a subtitle
 * and a small gliding bar.
 */
const VB_W = 220;
const VB_H = 156;
const DUR = 1350;

/** Size of the cooking motion: width W, height H, S = W / viewBox width. */
const SizeCtx = React.createContext({ W: 150, S: 150 / VB_W, H: (VB_H * 150) / VB_W });
const useSize = () => React.useContext(SizeCtx);

const PAN =
  'M7.5 24.5C2.8 18.2 7.2 7.2 17.4 6.2C23.5 5.6 31.8 11.4 44.5 21.8C55.6 30.8 63.2 39.2 66.8 44.5C70.2 49.5 76.2 49.8 83.2 48.2C90.6 46.6 97.6 47.4 102.8 50.6C94.2 50.4 84.4 52.8 79.4 58.2C75.8 62.2 77.6 69.2 84.8 76.6C100.6 92.8 128.4 108.4 159.4 115.6C180.6 120.6 198.4 120.2 204.6 112.4C209.6 106.2 206.4 98.4 196.4 90.6C205.8 92.6 216.2 101.4 217.2 111.8C218.2 121.8 207.4 128.2 187.8 128.6C172.2 128.8 153.6 124.2 134.8 116.2C151.6 125.6 171.8 132.4 190.4 133.2C195.8 133.4 201.4 133.2 205.6 132.4C198.2 135.8 187.4 137.4 174.4 136.6C162.8 135.8 151.4 132.8 141.6 128.8C155.8 136.4 173.4 140.4 191.2 140.2C194.6 140.2 198.4 139.8 201.4 139.2C193.6 142.8 181.6 144.4 167.8 143.6C159.8 143 151.8 141.2 144.6 138.8C157.4 144.2 172.4 146.8 186.6 146.4C178.4 148.8 167.4 149.4 154.6 148.2C159.6 149.8 166.2 150.8 172.8 151C160.2 152.6 143.4 150.4 126.4 143.8C91.8 130.4 66.8 103.6 63.2 72.2C61.8 60.4 55.2 52.8 41.2 43.2C27.2 33.6 12.6 31.2 7.5 24.5Z';

type Toss = 'a' | 'b' | 'c' | 'high';
/** Each ingredient is thrown by the pan's upward flick (pan dips 0→0.22, flicks up 0.22→0.44 of the cycle),
 *  turns a full circle in the air (some one way, some the other) and lands back as the pan settles. */
const TOSS: Record<Toss, { start: number; peak: number; end: number; dx: number; dy: number; spin: number; sc: number }> = {
  a: { start: 0.3, peak: 0.55, end: 0.8, dx: 1, dy: -15, spin: -360, sc: 1.05 },
  b: { start: 0.31, peak: 0.57, end: 0.82, dx: -2, dy: -18, spin: 360, sc: 1.06 },
  c: { start: 0.3, peak: 0.56, end: 0.81, dx: 2, dy: -16, spin: -360, sc: 1.05 },
  high: { start: 0.29, peak: 0.58, end: 0.84, dx: 2, dy: -22, spin: 360, sc: 1.07 },
};

const INGREDIENTS: { toss: Toss; delay: number; cx: number; cy: number; paths: { d: string; fill?: string; stroke?: string }[] }[] = [
  { toss: 'a', delay: 40, cx: 133, cy: 85, paths: [{ d: 'M118.5 84.8C123.6 88.6 130.4 87.2 136.8 81.8C141.4 77.8 146.6 77.6 148.6 81.4C150.4 84.8 147.8 89.2 141.8 91.2C132.6 94.2 122.4 92.2 118.5 84.8Z', fill: '#E51C23' }] },
  { toss: 'b', delay: 80, cx: 119, cy: 63, paths: [{ d: 'M109.8 69.8C113.6 60.8 121.6 55.6 128.4 57.2C126.2 60.4 123.6 62.6 121.4 64.4C123.8 63.8 126.8 62.6 129.2 61.6C127.4 68.4 119.2 72.8 109.8 69.8Z', fill: '#8BC53F' }] },
  {
    toss: 'c',
    delay: 120,
    cx: 160,
    cy: 62,
    paths: [
      { d: 'M148.4 61.4C147.8 57.6 153.4 55.6 160.6 55.6C167.6 55.6 172.8 57.4 172.2 61.2C171.4 65.8 166.2 68.4 160.2 68.4C154.2 68.4 149.2 65.6 148.4 61.4Z', fill: '#0F6B36' },
      { d: 'M151.6 59.6C155.2 58.2 164.6 57.8 168.8 59.4M154.2 62.2C157.6 61.2 162.8 61 166.4 61.8', stroke: '#FCFBF8' },
    ],
  },
  { toss: 'b', delay: 160, cx: 149, cy: 44, paths: [{ d: 'M144.6 41.2C146.6 38.2 151.4 38.4 153.6 41.4C155.4 43.8 154.6 47.6 151.8 49.6L149.6 47.2L146.2 49.6L143.6 46.6L146.6 44.2L144.6 41.2Z', fill: '#C4C7CA' }] },
  { toss: 'high', delay: 100, cx: 174, cy: 30, paths: [{ d: 'M168.6 31.4C165.4 30.8 164.2 27.6 166.2 25.4C166.8 22.8 169.8 21.4 172.2 22.4C173.8 19.6 178.4 19.8 179.6 22.8C182.2 23.6 183.2 26.8 181.4 28.8C183.4 31.4 181.2 35.2 177.8 34.8C176.8 34.7 175.8 34.4 175.1 33.9L173.4 39.2L168.6 37.8L170.2 32.8C169.6 32.4 169.1 31.9 168.6 31.4Z', fill: '#2DAE4F' }] },
  { toss: 'a', delay: 60, cx: 178, cy: 86, paths: [{ d: 'M179.4 73.2C171.2 72.4 165.2 78.6 165.4 86.8C165.6 94.8 172.2 100.4 180.4 99.6C182.6 99.4 184 98.2 183.8 96.4L183.2 91.6L190.8 90.2L189.2 80.2L181.6 81.4L181.2 76.2C181 74.4 180.4 73.3 179.4 73.2Z', fill: '#C2B49A' }] },
  { toss: 'c', delay: 140, cx: 198, cy: 60, paths: [{ d: 'M196.2 48.2C202.4 53.6 206.4 63.4 203.8 72.2C201.4 70.4 199.4 67.2 197.8 64.2C197.4 66.8 197.6 69.8 198.2 72.2C191.6 67.6 189.4 57.2 196.2 48.2Z', fill: '#8BC53F' }] },
];

const SPICES: Record<'a' | 'b' | 'c', { delay: number; dots: [number, number, number, string][] }> = {
  a: { delay: 50, dots: [[96.5, 60.5, 2.1, '#E51C23'], [190.2, 29.4, 1.8, '#F39C12'], [160.2, 96.4, 2.1, '#F39C12'], [162.4, 19.8, 1.7, '#2DAE4F']] },
  b: { delay: 180, dots: [[130.5, 39.5, 2.1, '#E51C23'], [165.6, 48.2, 2, '#F39C12'], [191.8, 106.2, 1.7, '#2DAE4F'], [143.2, 96.8, 1.9, '#E2E5E9']] },
  c: { delay: 280, dots: [[184.5, 54.8, 2.1, '#E51C23'], [199.6, 79.2, 2, '#F39C12'], [140.4, 70.8, 2, '#2DAE4F']] },
};

/** A 0→1 value that repeats every `duration` ms, starting after `delay`, until the view goes away.
 *  (Restarted by hand: Animated.loop with the native driver played only once on web.) */
function useLoop(duration: number, delay = 0, easing: (v: number) => number = Easing.linear) {
  const v = useRef(new Animated.Value(0)).current;
  const ease = useRef(easing).current;
  useEffect(() => {
    let alive = true;
    let anim: Animated.CompositeAnimation | null = null;
    const run = () => {
      if (!alive) return;
      v.setValue(0);
      anim = Animated.timing(v, { toValue: 1, duration, easing: ease, useNativeDriver: Platform.OS !== 'web' });
      anim.start(({ finished }) => {
        if (finished && alive) run();
      });
    };
    const t = setTimeout(run, delay);
    return () => {
      alive = false;
      clearTimeout(t);
      anim?.stop();
    };
  }, [v, duration, delay, ease]);
  return v;
}

const Layer = ({ children }: { children: React.ReactNode }) => {
  const { W, H } = useSize();
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${VB_W} ${VB_H}`} style={StyleSheet.absoluteFill}>
      {children}
    </Svg>
  );
};

function Ingredient({ item, t }: { item: (typeof INGREDIENTS)[number]; t: Animated.Value }) {
  const { S } = useSize();
  const k = TOSS[item.toss];
  const up = k.start + (k.peak - k.start) * 0.5;
  const down = k.peak + (k.end - k.peak) * 0.5;
  const input = [0, k.start, up, k.peak, down, k.end, 1];
  const ty = t.interpolate({ inputRange: input, outputRange: [0, 0, k.dy * 0.78, k.dy, k.dy * 0.72, 0, 0].map((n) => n * S) });
  const tx = t.interpolate({ inputRange: input, outputRange: [0, 0, k.dx * 0.6, k.dx, k.dx * 0.6, 0, 0].map((n) => n * S) });
  const rot = t.interpolate({ inputRange: input, outputRange: ['0deg', '0deg', `${k.spin * 0.3}deg`, `${k.spin * 0.55}deg`, `${k.spin * 0.8}deg`, `${k.spin}deg`, `${k.spin}deg`] });
  const sc = t.interpolate({ inputRange: [0, k.start, k.peak, k.end, 1], outputRange: [1, 1, k.sc, 1, 1] });
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { transformOrigin: `${item.cx * S}px ${item.cy * S}px`, transform: [{ translateX: tx }, { translateY: ty }, { rotate: rot }, { scale: sc }] } as any]}
    >
      <Layer>
        {item.paths.map((p, i) => (
          <Path key={i} d={p.d} fill={p.fill || 'none'} stroke={p.stroke} strokeWidth={p.stroke ? 1.3 : undefined} strokeLinecap="round" />
        ))}
      </Layer>
    </Animated.View>
  );
}

function Spices({ group, t }: { group: 'a' | 'b' | 'c'; t: Animated.Value }) {
  const { S } = useSize();
  const g = SPICES[group];
  const lag = g.delay / 4000;
  const input = [0, 0.3 + lag, 0.56 + lag, 0.84, 1];
  const ty = t.interpolate({ inputRange: input, outputRange: [0, 0, -9 * S, 0, 0] });
  const op = t.interpolate({ inputRange: input, outputRange: [0.85, 0.85, 1, 0.85, 0.85] });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: op, transform: [{ translateY: ty }] }]}>
      <Layer>
        {g.dots.map(([cx, cy, r, fill], i) => (
          <Circle key={i} cx={cx} cy={cy} r={r} fill={fill} />
        ))}
      </Layer>
    </Animated.View>
  );
}

/** The loading screen's tossing pan, at any width (used on the offline page too). */
export function CookingMotion({ width = 150 }: { width?: number }) {
  const value = React.useMemo(() => ({ W: width, S: width / VB_W, H: (VB_H * width) / VB_W }), [width]);
  return (
    <SizeCtx.Provider value={value}>
      <Logo />
    </SizeCtx.Provider>
  );
}

function Logo() {
  const { W, H, S } = useSize();
  const t = useLoop(DUR, 0, Easing.bezier(0.45, 0.05, 0.55, 0.95));
  const input = [0, 0.22, 0.44, 0.72, 1];
  const rot = t.interpolate({ inputRange: input, outputRange: ['0deg', '4.2deg', '-6.2deg', '0.8deg', '0deg'] });
  const ty = t.interpolate({ inputRange: input, outputRange: [0, 2 * S, -3 * S, 0.5 * S, 0] });
  const sh = t.interpolate({ inputRange: [0, 0.22, 0.48, 1], outputRange: [1, 1.04, 0.92, 1] });
  const shOp = t.interpolate({ inputRange: [0, 0.22, 0.48, 1], outputRange: [0.72, 0.8, 0.54, 0.72] });
  return (
    <View style={{ width: W, height: H }}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: shOp, transformOrigin: `${78 * S}px ${133 * S}px`, transform: [{ scaleX: sh }] } as any]}>
        <Layer>
          <Ellipse cx={78} cy={133} rx={74} ry={16} fill="#E6E7EA" />
        </Layer>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: `${34 * S}px ${28 * S}px`, transform: [{ translateY: ty }, { rotate: rot }] } as any]}>
        <Layer>
          <Path d={PAN} fill="#231F1D" />
        </Layer>
      </Animated.View>
      {INGREDIENTS.map((it, i) => (
        <Ingredient key={i} item={it} t={t} />
      ))}
      <Spices group="a" t={t} />
      <Spices group="b" t={t} />
      <Spices group="c" t={t} />
    </View>
  );
}

function GlideBar() {
  const t = useLoop(1200, 0, Easing.bezier(0.4, 0, 0.2, 1));
  const barW = 72 * 0.46;
  const tx = t.interpolate({ inputRange: [0, 1], outputRange: [-1.1 * barW, 2.4 * barW] });
  return (
    <View style={{ marginTop: 22, width: 72, height: 2, borderRadius: 9, backgroundColor: 'rgba(27,77,36,0.09)', overflow: 'hidden' }}>
      <Animated.View style={{ width: barW, height: 2, borderRadius: 9, flexDirection: 'row', overflow: 'hidden', transform: [{ translateX: tx }] }}>
        <View style={{ flex: 1.2, backgroundColor: 'rgba(27,77,36,0.25)' }} />
        <View style={{ flex: 1.6, backgroundColor: '#1B4D24' }} />
        <View style={{ flex: 1, backgroundColor: '#C69214' }} />
      </Animated.View>
    </View>
  );
}

/** The website loader's faint background of small cooking icons (pot, leaf, spoon, chili, bowl, rolling pin, star),
 *  faded out towards the middle so the pan stays clear. */
function CookingBackdrop() {
  const dark = { stroke: '#2C1108', strokeWidth: 1.3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  const green = { ...dark, stroke: '#1B4D24' };
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" style={{ opacity: 0.06 }}>
        <Defs>
          <Pattern id="rsMotif" width={144} height={144} patternUnits="userSpaceOnUse">
            <G {...dark} strokeWidth={1.35}>
              <Path d="M18 28 H38 V37 C38 40 35.5 42 32.5 42 H23.5 C20.5 42 18 40 18 37 Z" />
              <Path d="M15 30 H18 M38 30 H41" />
              <Path d="M21 25 H35 M26 22 H30" />
            </G>
            <G {...green}>
              <Path d="M96 24 C103 18 113 19 114 27 C107 34 97 33 96 24 Z" />
              <Path d="M94 31 L108 23" />
            </G>
            <G {...dark}>
              <Ellipse cx={122} cy={76} rx={5.5} ry={8} transform="rotate(28 122 76)" />
              <Line x1={118} y1={83} x2={108} y2={99} />
            </G>
            <G {...green}>
              <Path d="M30 88 C36 84 44 88 42 97 C40 103 34 107 28 105 C33 100 34 93 30 88 Z" />
              <Path d="M30 88 C28 85 26 84 24 85" />
            </G>
            <G {...dark}>
              <Path d="M62 66 H84 C84 74 79 78 73 78 C67 78 62 74 62 66 Z" />
              <Path d="M69 61 C68 58 70 56 69 54" />
              <Path d="M76 61 C75 58 77 56 76 54" />
            </G>
            <G {...green} strokeWidth={1.25}>
              <Rect x={64} y={118} width={26} height={7} rx={3} transform="rotate(-16 64 118)" />
              <Line x1={59} y1={123} x2={64} y2={121.5} />
              <Line x1={90} y1={114} x2={95} y2={112.5} />
            </G>
            <G {...dark} strokeWidth={1.2}>
              <Path d="M22 128 L24.5 133.5 L30 133.5 L25.5 137 L27.5 142 L22 139 L16.5 142 L18.5 137 L14 133.5 L19.5 133.5 Z" />
            </G>
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#rsMotif)" />
      </Svg>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="rsFade" cx="50%" cy="48%" r="55%">
            <Stop offset="0" stopColor="#FCFBF8" stopOpacity={0.88} />
            <Stop offset="0.95" stopColor="#FCFBF8" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#rsFade)" />
      </Svg>
    </View>
  );
}

export function AnimatedSplash({ visible, onHidden, appName = 'রান্না শিখুন', fonts }: { visible: boolean; onHidden: () => void; appName?: string; fonts: { brand: string; text: string } }) {
  const insets = useSafeAreaInsets();
  const fade = useRef(new Animated.Value(1)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(reveal, { toValue: 1, duration: 480, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }).start();
  }, [reveal]);
  useEffect(() => {
    if (visible) return;
    Animated.timing(fade, { toValue: 0, duration: 320, useNativeDriver: true }).start(() => onHidden());
  }, [visible, fade, onHidden]);

  const [first, ...rest] = appName.trim().split(/\s+/);
  const up = reveal.interpolate({ inputRange: [0, 1], outputRange: [7, 0] });
  return (
    <Animated.View pointerEvents={visible ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { zIndex: 999, backgroundColor: '#FCFBF8', alignItems: 'center', justifyContent: 'center', opacity: fade }]}>
      <CookingBackdrop />
      <Animated.View style={{ alignItems: 'center', marginTop: -20, opacity: reveal, transform: [{ translateY: up }] }}>
        <CookingMotion width={150} />
        <Text style={{ marginTop: 12, fontFamily: fonts.brand, fontSize: 26, lineHeight: 36, color: '#2C1108' }}>
          {first}
          {rest.length ? <Text style={{ color: '#1B4D24' }}> {rest.join(' ')}</Text> : null}
        </Text>
        <Text style={{ marginTop: 2, fontFamily: fonts.text, fontSize: 13, color: '#6B655E' }}>ঘরোয়া স্বাদের বিশ্বস্ত ঠিকানা</Text>
        <GlideBar />
      </Animated.View>
      <Animated.Text style={{ position: 'absolute', bottom: Math.max(26, insets.bottom + 12), fontFamily: fonts.text, fontSize: 11.5, color: '#938C82', opacity: reveal }}>
        সাজানো হচ্ছে আপনার রান্নাঘর...
      </Animated.Text>
    </Animated.View>
  );
}
