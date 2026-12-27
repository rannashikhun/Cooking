/**
 * A home notice from the admin apps' "হোমের নোটিস" page, in one of six designs:
 * classic (today's look), soft, bold, banner (text on the picture), imageTop and imageSide.
 * Field list: admin-app/handoff/NOTICE_DESIGNS.md. The admin apps draw the same
 * designs in admin-app/src/ui/NoticeCard.tsx; keep the two in step.
 */
import { Ionicons } from '@expo/vector-icons';
import { Image, Platform, Pressable, Text, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useAppTheme } from '../context/ThemeContext';
import type { AppNotice, NoticeTone } from '../lib/appConfig';
import { LOOK } from '../lib/look';
import { T } from './ui';

const ICON: Record<NoticeTone, keyof typeof Ionicons.glyphMap> = { info: 'megaphone', offer: 'pricetag', warning: 'alert-circle' };

type Shades = { main: string; soft: string; dark: string };

/** The admin apps' seven colours: main, soft background, dark shade. */
export const NOTICE_COLORS: Record<string, Shades> = {
  green: { main: '#1F7A45', soft: '#E7F4EC', dark: '#145530' },
  gold: { main: '#C08A1E', soft: '#FDF3DC', dark: '#8A6212' },
  red: { main: '#C2382F', soft: '#FDECEA', dark: '#8E231C' },
  blue: { main: '#2563EB', soft: '#E8F0FE', dark: '#1D4AB0' },
  purple: { main: '#7C3AED', soft: '#F1EAFE', dark: '#5A22B8' },
  pink: { main: '#D6336C', soft: '#FDEAF1', dark: '#A21F50' },
  dark: { main: '#1F2937', soft: '#EEF0F3', dark: '#0F1620' },
};
const TONE_COLOR: Record<NoticeTone, string> = { info: 'green', offer: 'gold', warning: 'red' };

export interface RichPart {
  text: string;
  url?: string;
  bold?: boolean;
}

const RICH_RE = /\[([^\]\n]{1,120})\]\((https:\/\/[^\s)]{1,400})\)|\*\*([^*\n]{1,200})\*\*|(https:\/\/[^\s)\]]{3,400})/g;

/** Splits notice text into plain, bold and link parts. Only https links become links. */
export function parseRich(src: string): RichPart[] {
  const out: RichPart[] = [];
  let last = 0;
  for (const m of src.matchAll(RICH_RE)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: src.slice(last, at) });
    if (m[1] && m[2]) out.push({ text: m[1], url: m[2] });
    else if (m[3]) out.push({ text: m[3], bold: true });
    else if (m[4]) out.push({ text: m[4], url: m[4] });
    last = at + m[0].length;
  }
  if (last < src.length) out.push({ text: src.slice(last) });
  return out;
}

/** Today in Bangladesh time, YYYY-MM-DD. */
export function dhakaToday(now = Date.now()): string {
  return new Date(now + 6 * 3600_000).toISOString().slice(0, 10);
}

/** True once the notice's last day (Bangladesh date) has passed. */
export const isExpired = (n: { endsAt?: string }, now = Date.now()) => !!n.endsAt && n.endsAt < dhakaToday(now);

/** True when the notice has something to show. */
export const hasContent = (n: AppNotice) => Boolean(n.title || n.text || n.rich || n.imageUrl);

type Props = {
  n: AppNotice;
  onClose: () => void;
  onButton: () => void;
  onLink: (url: string) => void;
};

/** One notice card. Links in the text go to onLink, the button to onButton, ✕ to onClose. */
export function NoticeCard({ n, onClose, onButton, onLink }: Props) {
  const { colors, font } = useAppTheme();
  // No colour chosen: the brand colours today's notices use, so old notices look the same.
  const fromTone: Shades =
    n.tone === 'warning'
      ? { main: colors.accent, soft: '#FDECEA', dark: colors.accent }
      : n.tone === 'offer'
        ? { main: LOOK.gold, soft: LOOK.goldSoft, dark: '#8A6212' }
        : { main: colors.primary, soft: LOOK.greenSoft, dark: colors.primaryDark || colors.primary };
  const c: Shades = (n.color && NOTICE_COLORS[n.color]) || fromTone;
  const vivid: Shades = (n.color && NOTICE_COLORS[n.color]) || NOTICE_COLORS[TONE_COLOR[n.tone]];
  const pic = n.imageUrl || '';
  const design = (n.design === 'banner' || n.design === 'imageTop' || n.design === 'imageSide') && !pic ? 'classic' : n.design || 'classic';
  const body = n.rich || n.text;
  const label = (n.buttonLabel || '').trim();
  const hasBtn = !!label && !!n.linkType && n.linkType !== 'none';
  const shadow = (
    Platform.OS === 'web'
      ? { boxShadow: '0 6px 18px rgba(60,40,20,0.10)' }
      : { elevation: 3, shadowColor: '#7A5020', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }
  ) as ViewStyle;

  const Title = ({ size, color }: { size: number; color: string }) =>
    n.title ? (
      <T bold size={size} color={color}>
        {n.title}
      </T>
    ) : null;

  const Body = ({ color, linkColor, size = 13 }: { color: string; linkColor: string; size?: number }) =>
    body ? (
      <T size={size} color={color}>
        {parseRich(body).map((p, i) =>
          p.url ? (
            <Text key={i} onPress={() => onLink(p.url!)} style={{ color: linkColor, textDecorationLine: 'underline', fontFamily: font.bold }}>
              {p.text}
            </Text>
          ) : p.bold ? (
            <Text key={i} style={{ fontFamily: font.bold }}>
              {p.text}
            </Text>
          ) : (
            <Text key={i}>{p.text}</Text>
          )
        )}
      </T>
    ) : null;

  const Btn = ({ bg, fg }: { bg: string; fg: string }) =>
    hasBtn ? (
      <Pressable
        onPress={onButton}
        style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingHorizontal: 16, height: 36, borderRadius: 18, backgroundColor: bg }}
      >
        <T bold size={13.5} color={fg}>
          {label}
        </T>
        <Ionicons name="arrow-forward" size={15} color={fg} />
      </Pressable>
    ) : null;

  const Close = ({ color, round }: { color: string; round?: boolean }) => (
    <Pressable
      onPress={onClose}
      hitSlop={10}
      accessibilityLabel="নোটিস বন্ধ করুন"
      style={round ? { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.28)' } : undefined}
    >
      <Ionicons name="close" size={round ? 16 : 18} color={color} />
    </Pressable>
  );

  if (design === 'banner') {
    return (
      <View style={[{ borderRadius: 20, overflow: 'hidden', backgroundColor: vivid.dark }, shadow]}>
        <Image source={{ uri: pic }} style={{ width: '100%', aspectRatio: 16 / 9 }} resizeMode="cover" />
        {/* Darker toward the bottom, so the white words read on any picture. */}
        <Svg pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} width="100%" height="100%">
          <Defs>
            <LinearGradient id={`shade_${n.id}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#000" stopOpacity="0" />
              <Stop offset="0.35" stopColor="#000" stopOpacity="0.05" />
              <Stop offset="1" stopColor="#000" stopOpacity="0.72" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#shade_${n.id})`} />
        </Svg>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16 }}>
          <Title size={18} color="#FFFFFF" />
          <Body color="rgba(255,255,255,0.92)" linkColor="#FFE08A" size={13.5} />
          <Btn bg="#FFFFFF" fg={vivid.dark} />
        </View>
        <View style={{ position: 'absolute', top: 10, right: 10 }}>
          <Close color="#FFFFFF" round />
        </View>
      </View>
    );
  }

  if (design === 'imageTop') {
    return (
      <View style={[{ borderRadius: 20, overflow: 'hidden', backgroundColor: '#FFFFFF' }, shadow]}>
        <Image source={{ uri: pic }} style={{ width: '100%', aspectRatio: 2 / 1 }} resizeMode="cover" />
        <View style={{ position: 'absolute', top: 10, right: 10 }}>
          <Close color="#FFFFFF" round />
        </View>
        <View style={{ padding: 14, borderTopWidth: 3, borderTopColor: c.main }}>
          <Title size={16} color={LOOK.ink} />
          <Body color={LOOK.muted} linkColor={c.main} size={13.5} />
          <Btn bg={c.main} fg="#FFFFFF" />
        </View>
      </View>
    );
  }

  if (design === 'imageSide') {
    return (
      <View style={[{ borderRadius: 18, overflow: 'hidden', backgroundColor: '#FFFFFF', flexDirection: 'row' }, shadow]}>
        <Image source={{ uri: pic }} style={{ width: 112, minHeight: 112 }} resizeMode="cover" />
        <View style={{ flex: 1, padding: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Title size={15} color={LOOK.ink} />
            </View>
            <Close color={LOOK.muted} />
          </View>
          <Body color={LOOK.muted} linkColor={c.main} />
          <Btn bg={c.soft} fg={c.dark} />
        </View>
      </View>
    );
  }

  if (design === 'bold') {
    return (
      <View style={[{ borderRadius: 20, overflow: 'hidden', backgroundColor: vivid.main, padding: 16 }, shadow]}>
        <View pointerEvents="none" style={{ position: 'absolute', width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.10)', top: -60, right: -40 }} />
        <View pointerEvents="none" style={{ position: 'absolute', width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(0,0,0,0.10)', bottom: -45, left: -20 }} />
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={ICON[n.tone]} size={21} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Title size={16.5} color="#FFFFFF" />
            <Body color="rgba(255,255,255,0.92)" linkColor="#FFE9A8" size={13.5} />
            <Btn bg="#FFFFFF" fg={vivid.dark} />
          </View>
          <Close color="#FFFFFF" />
        </View>
      </View>
    );
  }

  if (design === 'soft') {
    return (
      <View style={{ borderRadius: 20, backgroundColor: c.soft, padding: 16, borderWidth: 1, borderColor: c.main + '33' }}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.main, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={ICON[n.tone]} size={21} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Title size={16} color={c.dark} />
            <Body color={LOOK.ink} linkColor={c.main} size={13.5} />
            <Btn bg={c.main} fg="#FFFFFF" />
          </View>
          <Close color={c.dark} />
        </View>
      </View>
    );
  }

  // classic: today's card (also a picture design whose picture is missing)
  return (
    <View
      style={{ backgroundColor: '#FFFFFF', borderColor: c.main + '40', borderWidth: 1, borderLeftWidth: 4, borderLeftColor: c.main, borderRadius: 16, padding: 12, flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}
    >
      <Ionicons name={ICON[n.tone]} size={18} color={c.main} style={{ marginTop: 3 }} />
      <View style={{ flex: 1 }}>
        <Title size={14} color={LOOK.ink} />
        <Body color={LOOK.muted} linkColor={c.main} />
        <Btn bg={c.soft} fg={c.dark} />
      </View>
      <Close color={LOOK.muted} />
    </View>
  );
}
