import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useAppTheme } from '../context/ThemeContext';
import { resolveImageUrl } from '../lib/format';
import { T } from './ui';

const LOGO = require('../../assets/logo-icon.png');
const LOGO_RATIO = 260 / 169;

/** The website's logo with the two-coloured name, like the site's BrandMark. */
export function BrandMark({ compact, hideName, light }: { compact?: boolean; hideName?: boolean; light?: boolean }) {
  const { theme, colors, font } = useAppTheme();
  const h = compact ? 30 : 38;
  const custom = resolveImageUrl(theme.logoUrl);
  const words = (theme.appName || 'রান্না শিখুন').trim().split(/\s+/);
  const first = words[0];
  const rest = words.slice(1).join(' ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <Image source={custom ? { uri: custom } : LOGO} style={{ height: h, width: custom ? h : h * LOGO_RATIO }} contentFit="contain" />
      {hideName ? null : (
        <T bold size={compact ? 18 : 22} style={{ fontFamily: font.bold, letterSpacing: 0.2 }}>
          <T bold size={compact ? 18 : 22} color={light ? '#FFFFFF' : '#2C1108'}>
            {first}
          </T>
          {rest ? (
            <T bold size={compact ? 18 : 22} color={light ? '#F4C430' : colors.primary}>
              {' '}
              {rest}
            </T>
          ) : null}
        </T>
      )}
    </View>
  );
}

/** A soft two-colour gradient fill, drawn with SVG (no extra native module). */
export function Gradient({ from, to, style, angle = 'diag', radius = 0 }: { from: string; to: string; style?: StyleProp<ViewStyle>; angle?: 'diag' | 'down' | 'right'; radius?: number }) {
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const [x2, y2] = angle === 'down' ? ['0', '1'] : angle === 'right' ? ['1', '0'] : ['1', '1'];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2={x2} y2={y2}>
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
