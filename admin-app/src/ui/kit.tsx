/**
 * Small set of building blocks every screen uses, so both the Windows app and
 * the Android app look the same.
 */
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * True in the Android admin app (and on the web with ?phone=1, for testing). The phone gets its own
 * design (bottom tabs, bigger touch targets, rounder cards); the Windows software keeps its look.
 */
export const PHONE = Platform.OS !== 'web' || (typeof window !== 'undefined' && /[?&]phone=1/.test(window.location?.search || ''));

export const C = {
  bg: PHONE ? '#F4F2EC' : '#F6F4EE',
  surface: '#FFFFFF',
  primary: '#17462A',
  primaryDark: '#0F2F1C',
  primarySoft: '#E6F0E8',
  accent: '#B4322C',
  accentSoft: '#FBECEA',
  gold: '#B8862B',
  goldSoft: '#FBF2DF',
  blue: '#2D5BD0',
  blueSoft: '#EAF0FC',
  text: '#1E2A22',
  muted: '#68716B',
  faint: '#A3AAA5',
  border: PHONE ? '#ECE7DC' : '#E8E4DA',
  sidebar: '#0F2F1C',
};

/** Soft shadow for cards: works on web (boxShadow) and Android (elevation). */
const SHADOW: ViewStyle =
  Platform.OS === 'web'
    ? ({ boxShadow: '0 1px 2px rgba(23,70,42,0.05), 0 6px 18px rgba(23,70,42,0.06)' } as ViewStyle)
    : { elevation: PHONE ? 1.5 : 2, shadowColor: '#17462A', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } };

export const F = {
  regular: 'HindSiliguri_400Regular',
  medium: 'HindSiliguri_500Medium',
  semibold: 'HindSiliguri_600SemiBold',
  bold: 'HindSiliguri_700Bold',
};

export type IconName = keyof typeof Feather.glyphMap;

export function useWide() {
  const { width } = useWindowDimensions();
  return width >= 900;
}

// ---------- Text ----------

export function T({
  children,
  style,
  size = 15,
  weight = 'regular',
  color = C.text,
  numberOfLines,
  selectable,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  size?: number;
  weight?: keyof typeof F;
  color?: string;
  numberOfLines?: number;
  selectable?: boolean;
}) {
  return (
    <Text
      selectable={selectable}
      numberOfLines={numberOfLines}
      style={[{ fontFamily: F[weight], fontSize: size, color, lineHeight: Math.round(size * 1.55) }, style]}
    >
      {children}
    </Text>
  );
}

export const H1 = ({ children }: { children: ReactNode }) => (
  <T size={26} weight="bold" style={{ marginBottom: 2, letterSpacing: 0.2 }}>
    {children}
  </T>
);
export const H2 = ({ children, right, icon, tone = 'green' }: { children: ReactNode; right?: ReactNode; icon?: IconName; tone?: StatTone }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 }}>
      {icon ? (
        <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: TILE[tone].soft, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name={icon} size={15} color={TILE[tone].bg} />
        </View>
      ) : null}
      <T size={17} weight="bold" style={{ flexShrink: 1 }}>
        {children}
      </T>
    </View>
    {right}
  </View>
);
export const Muted = ({ children, size = 13, style, numberOfLines }: { children: ReactNode; size?: number; style?: StyleProp<TextStyle>; numberOfLines?: number }) => (
  <T size={size} color={C.muted} style={style} numberOfLines={numberOfLines}>
    {children}
  </T>
);

// ---------- Layout ----------

export function Page({ title, subtitle, right, children }: { title: string; subtitle?: string; right?: ReactNode; children: ReactNode }) {
  const wide = useWide();
  if (PHONE) {
    // On the phone the screen's name is in the top bar, so the page opens with its short note and its action.
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: C.bg }}
        contentContainerStyle={{ padding: 16, paddingTop: 14, paddingBottom: 56, maxWidth: 900, width: '100%', alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
      >
        {subtitle || right ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
            {subtitle ? (
              <T size={13} color={C.muted} style={{ flex: 1, minWidth: 170 }}>
                {subtitle}
              </T>
            ) : (
              <View style={{ flex: 1 }} />
            )}
            {right}
          </View>
        ) : null}
        {children}
      </ScrollView>
    );
  }
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{ padding: wide ? 28 : 14, paddingBottom: 80, maxWidth: 1240, width: '100%', alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'flex-end' : 'stretch', gap: 10, marginBottom: 20 }}>
        <View style={{ flex: 1 }}>
          <View style={{ width: 34, height: 4, borderRadius: 2, backgroundColor: C.gold, marginBottom: 10 }} />
          <H1>{title}</H1>
          {subtitle ? <Muted size={14}>{subtitle}</Muted> : null}
        </View>
        {right}
      </View>
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, pad = 16 }: { children: ReactNode; style?: StyleProp<ViewStyle>; pad?: number }) {
  return <View style={[s.card, { padding: pad }, style]}>{children}</View>;
}

/** Puts children side by side on a wide screen, one under another on a phone. */
export function Grid({ children, min = 260, gap = 12 }: { children: ReactNode; min?: number; gap?: number }) {
  const [w, setW] = useState(0);
  const cols = w ? Math.max(1, Math.min(4, Math.floor((w + gap) / (min + gap)))) : 1;
  const items = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -gap / 2 }}>
      {items.map((ch, i) => (
        <View key={i} style={{ width: `${100 / cols}%`, paddingHorizontal: gap / 2, marginBottom: gap }}>
          {ch}
        </View>
      ))}
    </View>
  );
}

export const Row = ({ children, gap = 8, style, wrap }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>
);

export const Divider = () => <View style={{ height: 1, backgroundColor: C.border, marginVertical: 12 }} />;

// ---------- Controls ----------

type BtnKind = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Btn({
  label,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  busy,
  small,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: BtnKind;
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const bg = { primary: C.primary, secondary: C.surface, danger: C.accent, ghost: 'transparent' }[kind];
  const fg = kind === 'primary' || kind === 'danger' ? '#fff' : kind === 'ghost' ? C.primary : C.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: bg, borderColor: kind === 'secondary' ? C.border : bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : icon ? <Feather name={icon} size={small ? 14 : PHONE ? 17 : 16} color={fg} /> : null}
      <T size={small ? 13 : PHONE ? 14.5 : 14} weight="semibold" color={fg}>
        {label}
      </T>
    </Pressable>
  );
}

export function IconBtn({ icon, onPress, color = C.muted, disabled, label }: { icon: IconName; onPress: () => void; color?: string; disabled?: boolean; label?: string }) {
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => [s.iconBtn, { opacity: disabled ? 0.3 : pressed ? 0.6 : 1 }]}
    >
      <Feather name={icon} size={17} color={color} />
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline,
  keyboard,
  hint,
  max,
  secure,
  style,
  autoCapitalize = 'none',
  minHeight = 86,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboard?: 'default' | 'numeric' | 'email-address' | 'phone-pad';
  hint?: string;
  max?: number;
  secure?: boolean;
  style?: StyleProp<ViewStyle>;
  autoCapitalize?: 'none' | 'sentences';
  /** Height of a multiline box. */
  minHeight?: number;
}) {
  return (
    <View style={[{ marginBottom: 12 }, style]}>
      {label ? (
        <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <T size={13} weight="semibold" color={C.text}>
            {label}
          </T>
          {max ? (
            <T size={11} color={value.length > max ? C.accent : C.faint}>
              {value.length}/{max}
            </T>
          ) : null}
        </Row>
      ) : null}
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={C.faint}
        multiline={multiline}
        keyboardType={keyboard}
        secureTextEntry={secure}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        style={[s.input, multiline && { minHeight, textAlignVertical: 'top', paddingTop: 10 }]}
      />
      {hint ? <Muted size={12}>{hint}</Muted> : null}
    </View>
  );
}

export function NumField({
  label,
  value,
  onChange,
  min = 0,
  max = 1_000_000,
  hint,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  hint?: string;
}) {
  const [text, setText] = useState(String(value));
  const last = useRef(value);
  if (last.current !== value && Number(text) !== value) {
    last.current = value;
    setText(String(value));
  }
  return (
    <Field
      label={label}
      value={text}
      keyboard="numeric"
      hint={hint}
      onChange={(t) => {
        const clean = t.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/[^0-9]/g, '');
        setText(clean);
        const n = Math.min(max, Math.max(min, Number(clean) || 0));
        last.current = n;
        onChange(n);
      }}
    />
  );
}

export function Toggle({ label, value, onChange, hint, disabled }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string; disabled?: boolean }) {
  return (
    <Pressable onPress={() => !disabled && onChange(!value)} style={s.toggleRow}>
      <View style={{ flex: 1, paddingRight: 10 }}>
        <T size={14} weight="semibold">
          {label}
        </T>
        {hint ? <Muted size={12}>{hint}</Muted> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: '#8DB89A', false: '#D6D3CA' }}
        thumbColor={value ? C.primary : '#fff'}
        {...(Platform.OS === 'web' ? ({ activeThumbColor: C.primary } as object) : {})}
      />
    </Pressable>
  );
}

/** Tabs for splitting a long page. Scrolls sideways on a phone. */
export function Tabs<K extends string>({ tabs, value, onChange }: { tabs: { key: K; label: string; icon: IconName }[]; value: K; onChange: (k: K) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 16 }} contentContainerStyle={s.tabs}>
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <Pressable key={t.key} onPress={() => onChange(t.key)} style={({ pressed }) => [s.tab, on && s.tabOn, { opacity: pressed ? 0.85 : 1 }]}>
            <Feather name={t.icon} size={15} color={on ? '#fff' : C.muted} />
            <T size={14} weight="semibold" color={on ? '#fff' : C.text}>
              {t.label}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** `count` shows a small number beside a chip's name (for example how many recipes are in a category). */
export function Chips<K extends string>({ options, value, onChange, scroll }: { options: { key: K; label: string; count?: number | null }[]; value: K; onChange: (k: K) => void; scroll?: boolean }) {
  const chips = options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} onPress={() => onChange(o.key)} style={[s.chip, { flexDirection: 'row', alignItems: 'center', gap: 6 }, on && { backgroundColor: C.primary, borderColor: C.primary }]}>
            <T size={13} weight="semibold" color={on ? '#fff' : C.text}>
              {o.label}
            </T>
            {typeof o.count === 'number' ? (
              <View style={{ minWidth: 20, paddingHorizontal: 5, borderRadius: 999, backgroundColor: on ? 'rgba(255,255,255,0.22)' : C.primarySoft, alignItems: 'center' }}>
                <T size={11} weight="bold" color={on ? '#fff' : C.primary} style={{ lineHeight: 17 }}>
                  {toBnDigits(o.count)}
                </T>
              </View>
            ) : null}
          </Pressable>
        );
      });
  // On the phone a long row slides sideways instead of taking many lines.
  if (scroll && PHONE) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingRight: 8 }}>
        {chips}
      </ScrollView>
    );
  }
  return (
    <Row wrap gap={6}>
      {chips}
    </Row>
  );
}

export function Badge({ label, tone = 'green' }: { label: string; tone?: 'green' | 'red' | 'gold' | 'blue' | 'gray' }) {
  const map = {
    green: [C.primarySoft, C.primary],
    red: [C.accentSoft, C.accent],
    gold: [C.goldSoft, C.gold],
    blue: [C.blueSoft, C.blue],
    gray: ['#F3F4F6', C.muted],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={{ backgroundColor: bg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, alignSelf: 'flex-start' }}>
      <T size={11} weight="semibold" color={fg}>
        {label}
      </T>
    </View>
  );
}

export function Note({ text, tone = 'info' }: { text: string; tone?: 'info' | 'warn' | 'error' | 'ok' }) {
  const map = { info: [C.blueSoft, C.blue, 'info'], warn: [C.goldSoft, C.gold, 'alert-triangle'], error: [C.accentSoft, C.accent, 'alert-circle'], ok: [C.primarySoft, C.primary, 'check-circle'] } as const;
  const [bg, fg, icon] = map[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: 12, padding: 12, flexDirection: 'row', gap: 10, marginBottom: 12 }}>
      <Feather name={icon} size={17} color={fg} style={{ marginTop: 2 }} />
      <T size={13} color={C.text} style={{ flex: 1 }}>
        {text}
      </T>
    </View>
  );
}

export type StatTone = 'green' | 'red' | 'gold' | 'blue' | 'purple' | 'teal' | 'pink' | 'orange';

/** Colours of the stat tiles: a deep main colour and a lighter one for the soft circles. */
export const TILE: Record<StatTone, { bg: string; deep: string; soft: string }> = {
  green: { bg: '#1F7A4A', deep: '#135533', soft: '#E6F0E8' },
  red: { bg: '#D2473F', deep: '#9C2B25', soft: '#FBECEA' },
  gold: { bg: '#D69A26', deep: '#9E6C12', soft: '#FBF2DF' },
  blue: { bg: '#2F6BE0', deep: '#1D47A3', soft: '#EAF0FC' },
  purple: { bg: '#7A4BD6', deep: '#54309E', soft: '#F1EBFB' },
  teal: { bg: '#11908A', deep: '#0A6560', soft: '#E3F5F3' },
  pink: { bg: '#D9488A', deep: '#A12C62', soft: '#FCE9F2' },
  orange: { bg: '#E46A2E', deep: '#A9471A', soft: '#FDEDE4' },
};

/**
 * A number card: white card, the icon in a soft round tile of its colour, the number big and one short line under it.
 * Every card has the same height (each text line is cut to one line), so cards in a row always line up.
 * `compact` for the Windows dashboard's row of cards. `up` shows a small up arrow before `sub` (a rise).
 */
export function Stat({
  label,
  value,
  icon,
  tone = 'green',
  sub,
  up,
  onPress,
  compact,
}: {
  label: string;
  value: string;
  icon: IconName;
  tone?: StatTone;
  sub?: string;
  up?: boolean;
  onPress?: () => void;
  compact?: boolean;
}) {
  const t = TILE[tone];
  const subLine = sub ? (
    <Row gap={3} style={{ marginTop: PHONE ? 1 : 0 }}>
      {up ? <Feather name="arrow-up" size={12} color={t.bg} /> : null}
      <T size={11.5} weight="medium" color={up ? t.bg : C.muted} numberOfLines={1} style={{ flexShrink: 1 }}>
        {sub}
      </T>
    </Row>
  ) : null;
  if (PHONE) {
    // Every phone card has the same height: icon on top, the number and its name at the bottom.
    return (
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        style={({ pressed }) => [s.card, { height: 140, padding: 14, borderRadius: 22, justifyContent: 'space-between', opacity: pressed ? 0.85 : 1 }]}
      >
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name={icon} size={19} color={t.bg} />
          </View>
          {onPress ? <Feather name="chevron-right" size={17} color={C.faint} /> : null}
        </Row>
        <View>
          <T size={22} weight="bold" numberOfLines={1} style={{ lineHeight: 30 }}>
            {value}
          </T>
          <T size={12.5} weight="medium" color={C.text} numberOfLines={1} style={{ lineHeight: 18 }}>
            {label}
          </T>
          {subLine || <T size={11.5}> </T>}
        </View>
      </Pressable>
    );
  }
  if (compact) {
    // The Windows dashboard's number cards: icon and name on top, the number, then a small line under it.
    return (
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
          s.card,
          { height: 118, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 18, justifyContent: 'space-between' },
          hovered && onPress ? { borderColor: t.bg + '66', transform: [{ translateY: -1 }] } : null,
          { opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Row gap={12}>
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name={icon} size={21} color={t.bg} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={13} weight="medium" color={C.muted} numberOfLines={1}>
              {label}
            </T>
            <T size={23} weight="bold" numberOfLines={1} style={{ lineHeight: 31 }}>
              {value}
            </T>
          </View>
        </Row>
        {subLine || <T size={11.5}> </T>}
      </Pressable>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        s.card,
        { height: 104, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 18 },
        hovered && onPress ? { borderColor: t.bg + '66' } : null,
        { opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={icon} size={21} color={t.bg} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={13} weight="medium" color={C.muted} numberOfLines={1}>
          {label}
        </T>
        <T size={22} weight="bold" numberOfLines={1} style={{ lineHeight: 30 }}>
          {value}
        </T>
        {subLine}
      </View>
    </Pressable>
  );
}

export function Loading({ text = 'লোড হচ্ছে…' }: { text?: string }) {
  return (
    <View style={{ padding: 30, alignItems: 'center', gap: 8 }}>
      <ActivityIndicator color={C.primary} />
      <Muted>{text}</Muted>
    </View>
  );
}

export function Thumb({ uri, size = 56, radius = 10 }: { uri?: string; size?: number; radius?: number }) {
  if (!uri) {
    return (
      <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: '#EEF0EC', alignItems: 'center', justifyContent: 'center' }}>
        <Feather name="image" size={size * 0.35} color={C.faint} />
      </View>
    );
  }
  return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: radius, backgroundColor: '#EEF0EC' }} resizeMode="cover" />;
}

// ---------- Dialogs and toasts ----------

interface ConfirmOpts {
  title: string;
  message?: string;
  ok?: string;
  danger?: boolean;
}

export interface UiApi {
  toast: (text: string, tone?: 'ok' | 'error') => void;
  confirm: (o: ConfirmOpts) => Promise<boolean>;
}

const UiCtx = createContext<UiApi | null>(null);

export function UiProvider({ children }: { children: ReactNode }) {
  const [toastMsg, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();
  const [dlg, setDlg] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);

  const toast = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3500);
  }, []);
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setDlg({ ...o, resolve })), []);
  const close = (v: boolean) => {
    dlg?.resolve(v);
    setDlg(null);
  };

  return (
    <UiCtx.Provider value={{ toast, confirm }}>
      {children}
      {toastMsg ? (
        <View pointerEvents="none" style={s.toastWrap}>
          <View style={[s.toast, { backgroundColor: toastMsg.tone === 'ok' ? C.primaryDark : C.accent }]}>
            <Feather name={toastMsg.tone === 'ok' ? 'check-circle' : 'alert-circle'} size={16} color="#fff" />
            <T size={14} weight="medium" color="#fff" style={{ flexShrink: 1 }}>
              {toastMsg.text}
            </T>
          </View>
        </View>
      ) : null}
      {/* On the web (the Windows app) a Modal's layer is added to the page when the Modal is first drawn, and a later
          layer covers an earlier one. Kept drawn from the start, this question box sat under any sheet opened after it
          (the recipe editor, "সাইট ও অ্যাপে পাঠান"): it was invisible but still caught every click, so the window
          looked frozen. Drawing it only while a question is open puts it on top. */}
      {dlg || Platform.OS !== 'web' ? (
      <Modal visible={!!dlg} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => close(false)}>
        <View style={[s.backdrop, { paddingTop: 16 + insets.top, paddingBottom: 16 + insets.bottom }]}>
          <View style={[s.card, { padding: PHONE ? 22 : 20, width: '100%', maxWidth: 420 }, PHONE && { borderRadius: 26 }]}>
            <T size={17} weight="bold">
              {dlg?.title}
            </T>
            {dlg?.message ? <T size={14} color={C.muted} style={{ marginTop: 6 }}>{dlg.message}</T> : null}
            <Row style={{ justifyContent: 'flex-end', marginTop: 18 }}>
              <Btn label="বাতিল" kind="secondary" onPress={() => close(false)} style={PHONE ? { flex: 1 } : undefined} />
              <Btn label={dlg?.ok || 'হ্যাঁ'} kind={dlg?.danger ? 'danger' : 'primary'} onPress={() => close(true)} style={PHONE ? { flex: 1 } : undefined} />
            </Row>
          </View>
        </View>
      </Modal>
      ) : null}
    </UiCtx.Provider>
  );
}

export function useUi(): UiApi {
  const v = useContext(UiCtx);
  if (!v) throw new Error('useUi outside UiProvider');
  return v;
}

/** A full-screen sheet for editing one thing (a recipe, a category…). */
export function Sheet({
  visible,
  title,
  onClose,
  children,
  footer,
  stickBottom,
  head,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Keeps the newest part (the bottom) in view, as in a chat. */
  stickBottom?: boolean;
  /** Something small beside the title (a picture). */
  head?: ReactNode;
}) {
  const wide = useWide();
  const scroller = useRef<{ scrollToEnd: (o?: { animated?: boolean }) => void } | null>(null);
  // A Modal draws over the whole screen on Android (edge to edge), so keep its content clear of the
  // status bar at the top and the navigation buttons or gesture bar at the bottom.
  const insets = useSafeAreaInsets();
  // On the PC (web) a Modal's layer joins the page when it is first drawn, even while hidden, and
  // later layers cover earlier ones. A sheet drawn early but opened later would then open behind
  // whatever sheet is open now, unseen, and the window would seem stuck. So on the PC a sheet is
  // only drawn while it is open, which puts it on top.
  if (!visible && Platform.OS === 'web') return null;
  return (
    <Modal visible={visible} animationType={wide ? 'fade' : 'slide'} transparent={wide} statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView
        enabled={!!stickBottom && Platform.OS !== 'web'}
        behavior="padding"
        style={
          wide
            ? [s.backdrop, { paddingTop: 16 + insets.top, paddingBottom: 16 + insets.bottom }]
            : { flex: 1, backgroundColor: C.surface, paddingTop: insets.top, paddingBottom: footer ? insets.bottom : 0, paddingLeft: insets.left, paddingRight: insets.right }
        }
      >
        <View style={[{ backgroundColor: C.bg, flex: 1, width: '100%' }, wide && { maxWidth: 980, maxHeight: '94%', borderRadius: 18, overflow: 'hidden' }]}>
          <View style={s.sheetHead}>
            <IconBtn icon={PHONE && !wide ? 'arrow-left' : 'x'} onPress={onClose} color={C.text} label="বন্ধ" />
            {head}
            <T size={PHONE ? 18 : 17} weight="bold" style={{ flex: 1 }} numberOfLines={1}>
              {title}
            </T>
          </View>
          <ScrollView
            ref={scroller as never}
            onContentSizeChange={stickBottom ? () => scroller.current?.scrollToEnd({ animated: false }) : undefined}
            contentContainerStyle={{ padding: wide ? 22 : PHONE ? 16 : 14, paddingBottom: 40 + (footer || wide ? 0 : insets.bottom) }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {footer ? <View style={s.sheetFoot}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export const s = StyleSheet.create({
  card: {
    backgroundColor: C.surface,
    borderRadius: PHONE ? 22 : 18,
    borderWidth: 1,
    borderColor: PHONE ? '#EEEAE2' : C.border,
    ...SHADOW,
  },
  tabs: { flexDirection: 'row', gap: 6, padding: 5, backgroundColor: PHONE ? '#EAE6DB' : '#ECE8DD', borderRadius: PHONE ? 18 : 14 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, height: PHONE ? 40 : 38, borderRadius: PHONE ? 14 : 10 },
  tabOn: { backgroundColor: C.primary, ...SHADOW },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: PHONE ? 18 : 16,
    height: PHONE ? 46 : 42,
    borderRadius: PHONE ? 15 : 12,
    borderWidth: 1,
  },
  btnSmall: { height: PHONE ? 36 : 34, paddingHorizontal: PHONE ? 13 : 11, borderRadius: PHONE ? 12 : 9 },
  iconBtn: { width: PHONE ? 38 : 34, height: PHONE ? 38 : 34, alignItems: 'center', justifyContent: 'center', borderRadius: PHONE ? 19 : 9 },
  input: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: PHONE ? 14 : 10,
    paddingHorizontal: PHONE ? 14 : 12,
    paddingVertical: Platform.OS === 'web' ? (PHONE ? 12 : 10) : 10,
    minHeight: PHONE ? 48 : undefined,
    fontFamily: F.regular,
    fontSize: 15,
    color: C.text,
    backgroundColor: PHONE ? '#FBFAF7' : '#FDFCF9',
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: PHONE ? 12 : 10, borderBottomWidth: 1, borderBottomColor: '#F1F2EF' },
  chip: { paddingHorizontal: PHONE ? 14 : 12, paddingVertical: PHONE ? 8 : 6, borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: PHONE ? 104 : 28, alignItems: 'center', paddingHorizontal: 16 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: PHONE ? 13 : 11, borderRadius: PHONE ? 16 : 12, maxWidth: 520 },
  backdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.45)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: PHONE ? 12 : 10, backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.border },
  sheetFoot: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, padding: 12, backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.border },
});

// ---------- "আরও দেখুন" ----------

/**
 * Shows a long list a part at a time: the first `step` items, then `step` more each time "আরও দেখুন" is pressed.
 * The count starts again when `resetKey` changes (a new filter or search).
 */
export function useMore<X>(list: X[] | null | undefined, step = 12, resetKey: unknown = ''): { shown: X[]; more: number; showMore: () => void } {
  const [n, setN] = useState(step);
  const last = useRef(resetKey);
  if (last.current !== resetKey) {
    last.current = resetKey;
    if (n !== step) setN(step);
  }
  const all = list || [];
  return { shown: all.slice(0, n), more: Math.max(0, all.length - n), showMore: () => setN((x) => x + step) };
}

/** The "আরও দেখুন" button under a list. `left` is how many are still hidden (0 hides the button); -1 = unknown (more come from the database). */
export function MoreBtn({ left, onPress, busy }: { left: number; onPress: () => void; busy?: boolean }) {
  if (!left) return null;
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          alignSelf: 'center',
          marginTop: 14,
          marginBottom: 4,
          paddingHorizontal: 22,
          height: PHONE ? 46 : 42,
          borderRadius: 999,
          backgroundColor: C.primarySoft,
          borderWidth: 1,
          borderColor: '#CFE2D4',
          opacity: pressed || busy ? 0.75 : 1,
        },
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={C.primary} /> : <Feather name="chevrons-down" size={17} color={C.primary} />}
      <T size={14} weight="semibold" color={C.primary}>
        {left > 0 ? `আরও দেখুন (${toBnDigits(left)}টি বাকি)` : 'আরও দেখুন'}
      </T>
    </Pressable>
  );
}

const toBnDigits = (n: number) => String(n).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

/** A round picture of a person (or the first letter when there is no picture). */
export function Avatar({ uri, name, size = 40, bg = C.primary }: { uri?: string; name?: string; size?: number; bg?: string }) {
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#EEF0EC' }} resizeMode="cover" />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <T size={size * 0.42} weight="bold" color="#fff" style={{ lineHeight: Math.round(size * 0.6) }}>
        {(name || 'অ').trim().charAt(0).toUpperCase()}
      </T>
    </View>
  );
}
