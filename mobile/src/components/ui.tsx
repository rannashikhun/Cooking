import { CookingMotion } from './AnimatedSplash';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useAppTheme } from '../context/ThemeContext';
import { resolveImageUrl } from '../lib/format';

type TProps = {
  children?: React.ReactNode;
  size?: number;
  bold?: boolean;
  color?: string;
  muted?: boolean;
  recipe?: boolean;
  /** Heading font of the website (Noto Serif Bengali, bold). */
  display?: boolean;
  center?: boolean;
  lines?: number;
  style?: StyleProp<TextStyle>;
  selectable?: boolean;
  onPress?: () => void;
};

/** App text: uses the font and size chosen in the admin software. */
export function T({ children, size = 15, bold, color, muted, recipe, display, center, lines, style, selectable, onPress }: TProps) {
  const th = useAppTheme();
  const fam = recipe ? th.recipeFont : th.font;
  const scale = recipe ? th.recipeScale : th.scale;
  return (
    <Text
      numberOfLines={lines}
      selectable={selectable}
      onPress={onPress}
      style={[
        {
          fontFamily: display ? 'NotoSerifBengali_700Bold' : bold ? fam.bold : fam.regular,
          fontSize: size * scale,
          lineHeight: size * scale * 1.55,
          color: color || (muted ? th.colors.muted : th.colors.text),
          textAlign: center ? 'center' : undefined,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

type BtnProps = {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'accent' | 'outline' | 'ghost' | 'gold';
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style, small }: BtnProps) {
  const { colors, radius } = useAppTheme();
  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'accent'
        ? colors.accent
        : variant === 'gold'
          ? colors.gold
          : 'transparent';
  const fg = variant === 'outline' || variant === 'ghost' ? colors.primary : '#FFFFFF';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderRadius: Math.min(radius, 14),
          paddingVertical: small ? 8 : 13,
          paddingHorizontal: small ? 14 : 18,
          borderWidth: variant === 'outline' ? 1.5 : 0,
          borderColor: colors.primary,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 19} color={fg} /> : null}
          <T bold size={small ? 13 : 15} color={fg}>
            {title}
          </T>
        </>
      )}
    </Pressable>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const { colors, radius } = useAppTheme();
  const base: ViewStyle = {
    backgroundColor: colors.card,
    borderRadius: radius,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  };
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [base, { opacity: pressed ? 0.9 : 1 }, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[base, style]}>{children}</View>;
}

export function Input(props: TextInputProps & { label?: string; icon?: keyof typeof Ionicons.glyphMap }) {
  const { colors, font, scale, radius } = useAppTheme();
  const { label, icon, style, ...rest } = props;
  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <T bold size={13}>
          {label}
        </T>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: props.multiline ? 'flex-start' : 'center',
          borderWidth: 1,
          borderColor: '#D1D5DB',
          borderRadius: Math.min(radius, 12),
          backgroundColor: colors.card,
          paddingHorizontal: 12,
          gap: 8,
        }}
      >
        {icon ? <Ionicons name={icon} size={18} color={colors.muted} style={{ marginTop: props.multiline ? 12 : 0 }} /> : null}
        <TextInput
          placeholderTextColor="#9CA3AF"
          {...rest}
          style={[
            {
              flex: 1,
              fontFamily: font.regular,
              fontSize: 15 * scale,
              color: colors.text,
              paddingVertical: 11,
              minHeight: props.multiline ? 90 : undefined,
              textAlignVertical: props.multiline ? 'top' : 'center',
            },
            style,
          ]}
        />
      </View>
    </View>
  );
}

/** The app's loader: the tossing pan from the loading screen. */
export function Loader({ label, size = 110 }: { label?: string; size?: number }) {
  return (
    <View style={{ paddingVertical: 34, paddingHorizontal: 20, alignItems: 'center', gap: 10 }}>
      <CookingMotion width={size} />
      {label ? <T muted size={13}>{label}</T> : null}
    </View>
  );
}

export function Empty({ icon = 'restaurant-outline', title, text, action }: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={{ padding: 32, alignItems: 'center', gap: 10 }}>
      <Ionicons name={icon} size={48} color={colors.muted} />
      <T bold size={17} center>
        {title}
      </T>
      {text ? (
        <T muted center>
          {text}
        </T>
      ) : null}
      {action}
    </View>
  );
}

export function SectionTitle({ title, action, onAction, bar }: { title: string; action?: string; onAction?: () => void; bar?: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 22, marginBottom: 10, gap: 10 }}>
      {bar ? <View style={{ width: 4, height: 22, borderRadius: 2, backgroundColor: bar }} /> : null}
      <T bold size={18} style={{ flex: 1 }}>
        {title}
      </T>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <T bold size={13} color={colors.primary}>
            {action} ›
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Badge({ label, color, icon }: { label: string; color: string; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: color, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
      {icon ? <Ionicons name={icon} size={12} color="#FFF" /> : null}
      <T bold size={11} color="#FFF">
        {label}
      </T>
    </View>
  );
}

export function Pic({ uri, style, contentFit = 'cover' }: { uri?: string; style?: StyleProp<any>; contentFit?: 'cover' | 'contain' }) {
  const src = resolveImageUrl(uri);
  return (
    <Image
      source={src ? { uri: src } : require('../../assets/placeholder.png')}
      style={[{ backgroundColor: '#EEE' }, style]}
      contentFit={contentFit}
      transition={200}
      cachePolicy="memory-disk"
    />
  );
}

export function Avatar({ uri, name, size = 40 }: { uri?: string; name?: string; size?: number }) {
  const { colors } = useAppTheme();
  const src = resolveImageUrl(uri);
  // If the picture can't load (e.g. an old Google photo link), show the first letter instead of an empty circle.
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => setFailed(false), [src]);
  if (src && !failed)
    return <Image source={{ uri: src }} onError={() => setFailed(true)} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#EEE' }} cachePolicy="memory-disk" />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
      <T bold size={size * 0.4} color="#FFF">
        {(name || '?').trim().charAt(0)}
      </T>
    </View>
  );
}
