/**
 * Home notice card for the main app (রান্না শিখুন), from the admin apps' "হোমের নোটিস" composer.
 * Copy to mobile/src/components/NoticeCard.tsx. Field spec: admin-app/handoff/NOTICE_DESIGNS.md.
 * The admin apps draw the same designs in admin-app/src/ui/NoticeCard.tsx; keep the two in step.
 */
import { Image, Platform, Pressable, Text, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { AppNotice } from '../lib/appConfig';

type Tone = 'info' | 'offer' | 'warning';
const ICON: Record<Tone, keyof typeof Ionicons.glyphMap> = { info: 'megaphone', offer: 'pricetag', warning: 'alert-circle' };

export type NoticeDesign = 'classic' | 'soft' | 'bold' | 'banner' | 'imageTop' | 'imageSide';
export type NoticeColor = 'green' | 'gold' | 'red' | 'blue' | 'purple' | 'pink' | 'dark';

export const NOTICE_DESIGNS: { key: NoticeDesign; label: string; about: string; image: boolean }[] = [
  { key: 'classic', label: 'সাধারণ', about: 'সাদা কার্ড, পাশে রঙের দাগ', image: false },
  { key: 'soft', label: 'হালকা রঙ', about: 'হালকা রঙের কার্ড, বড় আইকন', image: false },
  { key: 'bold', label: 'গাঢ় রঙ', about: 'গাঢ় রঙের কার্ড, সাদা লেখা', image: false },
  { key: 'banner', label: 'ছবির ব্যানার', about: 'পুরো ছবির ওপর লেখা আর বাটন', image: true },
  { key: 'imageTop', label: 'ওপরে ছবি', about: 'ওপরে ছবি, নিচে লেখা', image: true },
  { key: 'imageSide', label: 'পাশে ছবি', about: 'বাঁ পাশে ছোট ছবি, ডানে লেখা', image: true },
];

/** [main colour, soft background, dark shade] */
export const NOTICE_COLORS: Record<NoticeColor, { label: string; main: string; soft: string; dark: string }> = {
  green: { label: 'সবুজ', main: '#1F7A45', soft: '#E7F4EC', dark: '#145530' },
  gold: { label: 'সোনালি', main: '#C08A1E', soft: '#FDF3DC', dark: '#8A6212' },
  red: { label: 'লাল', main: '#C2382F', soft: '#FDECEA', dark: '#8E231C' },
  blue: { label: 'নীল', main: '#2563EB', soft: '#E8F0FE', dark: '#1D4AB0' },
  purple: { label: 'বেগুনি', main: '#7C3AED', soft: '#F1EAFE', dark: '#5A22B8' },
  pink: { label: 'গোলাপি', main: '#D6336C', soft: '#FDEAF1', dark: '#A21F50' },
  dark: { label: 'কালো', main: '#1F2937', soft: '#EEF0F3', dark: '#0F1620' },
};

export const TONE_COLOR: Record<Tone, NoticeColor> = { info: 'green', offer: 'gold', warning: 'red' };

export interface RichPart {
  text: string;
  url?: string;
  bold?: boolean;
}

const LINK_RE = /\[([^\]\n]{1,120})\]\((https:\/\/[^\s)]{1,400})\)|\*\*([^*\n]{1,200})\*\*|(https:\/\/[^\s)\]]{3,400})/g;

/** Splits rich text into plain, bold and link parts. Only https links count. */
export function parseRich(src: string): RichPart[] {
  const out: RichPart[] = [];
  let last = 0;
  for (const m of src.matchAll(LINK_RE)) {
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

export const noticeColor = (n: { color?: string; tone: Tone }) => NOTICE_COLORS[(n.color as NoticeColor) || TONE_COLOR[n.tone]] || NOTICE_COLORS.green;

export function designOf(n: { design?: string }) {
  return NOTICE_DESIGNS.find((d) => d.key === n.design) || NOTICE_DESIGNS[0];
}

/** Today in Bangladesh time, YYYY-MM-DD. */
export function dhakaToday(now = Date.now()): string {
  return new Date(now + 6 * 3600_000).toISOString().slice(0, 10);
}

export function addDays(days: number, now = Date.now()): string {
  return dhakaToday(now + days * 86_400_000);
}

export const isExpired = (n: { endsAt?: string }, now = Date.now()) => !!n.endsAt && n.endsAt < dhakaToday(now);

/** What stops a notice from being saved (empty list = fine). */

/** Text with bold parts and links. Only https links are made; they open through onLink. */
function RichText({ src, color, linkColor, size = 13.5, onLink }: { src: string; color: string; linkColor: string; size?: number; onLink: (url: string) => void }) {
  return (
    <Text style={{ fontSize: size, lineHeight: Math.round(size * 1.6), color }}>
      {parseRich(src).map((p, i) =>
        p.url ? (
          <Text key={i} onPress={() => onLink(p.url!)} style={{ color: linkColor, textDecorationLine: 'underline', fontWeight: '600' }}>
            {p.text}
          </Text>
        ) : p.bold ? (
          <Text key={i} style={{ fontWeight: '700' }}>
            {p.text}
          </Text>
        ) : (
          <Text key={i}>{p.text}</Text>
        )
      )}
    </Text>
  );
}

function Close({ color, onPress }: { color: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.12)' }}>
      <Ionicons name="close" size={15} color={color} />
    </Pressable>
  );
}

function Button({ label, bg, fg, onPress }: { label: string; bg: string; fg: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingHorizontal: 16, height: 36, borderRadius: 18, backgroundColor: bg }}>
      <Text style={{ fontWeight: '600', fontSize: 13.5, color: fg }}>{label}</Text>
      <Ionicons name="arrow-forward" size={15} color={fg} />
    </Pressable>
  );
}

/** One notice card. Links in the text open through onLink; the button runs onButton; ✕ runs onClose. */
export function NoticeCard({ n, onClose, onButton, onLink }: { n: AppNotice; onClose: () => void; onButton: () => void; onLink: (url: string) => void }) {
  const d = designOf(n).key;
  const c = noticeColor(n);
  const body = n.rich || n.text;
  const hasBtn = !!n.linkType && n.linkType !== 'none' && !!(n.buttonLabel || '').trim();
  const title = (size: number, color: string) =>
    n.title ? <Text style={{ fontWeight: '700', fontSize: size, lineHeight: Math.round(size * 1.45), color }}>{n.title}</Text> : null;
  const shadow = (Platform.OS === 'web' ? { boxShadow: '0 6px 18px rgba(20,30,25,0.10)' } : { elevation: 3, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }) as ViewStyle;

  if (d === 'banner' && n.imageUrl) {
    return (
      <View style={[{ borderRadius: 20, overflow: 'hidden', backgroundColor: c.dark }, shadow]}>
        <Image source={{ uri: n.imageUrl }} style={{ width: '100%', aspectRatio: 16 / 9 }} resizeMode="cover" />
        {/* A soft dark shade from the middle down, so the white text reads on any picture. */}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: 0 }}>
          {[0, 0.08, 0.2, 0.36, 0.52, 0.66].map((o, i) => (
            <View key={i} style={{ flex: 1, backgroundColor: `rgba(0,0,0,${o})` }} />
          ))}
        </View>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16 }}>
          {title(18, '#fff')}
          {body ? <RichText src={body} color="rgba(255,255,255,0.92)" linkColor="#FFE08A" onLink={onLink} /> : null}
          {hasBtn ? <Button onPress={onButton} label={n.buttonLabel!} bg="#fff" fg={c.dark} /> : null}
        </View>
        <View style={{ position: 'absolute', top: 10, right: 10 }}>
          <Close onPress={onClose} color="#fff" />
        </View>
      </View>
    );
  }

  if (d === 'imageTop' && n.imageUrl) {
    return (
      <View style={[{ borderRadius: 20, overflow: 'hidden', backgroundColor: '#fff' }, shadow]}>
        <Image source={{ uri: n.imageUrl }} style={{ width: '100%', aspectRatio: 2 / 1 }} resizeMode="cover" />
        <View style={{ position: 'absolute', top: 10, right: 10 }}>
          <Close onPress={onClose} color="#fff" />
        </View>
        <View style={{ padding: 14, borderTopWidth: 3, borderTopColor: c.main }}>
          {title(16, '#1E2421')}
          {body ? <RichText src={body} color="#5C6660" linkColor={c.main} onLink={onLink} /> : null}
          {hasBtn ? <Button onPress={onButton} label={n.buttonLabel!} bg={c.main} fg="#fff" /> : null}
        </View>
      </View>
    );
  }

  if (d === 'imageSide' && n.imageUrl) {
    return (
      <View style={[{ borderRadius: 18, overflow: 'hidden', backgroundColor: '#fff', flexDirection: 'row' }, shadow]}>
        <Image source={{ uri: n.imageUrl }} style={{ width: 110, minHeight: 110 }} resizeMode="cover" />
        <View style={{ flex: 1, padding: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>{title(15, '#1E2421')}</View>
            <Close onPress={onClose} color="#5C6660" />
          </View>
          {body ? <RichText src={body} color="#5C6660" linkColor={c.main} size={13} onLink={onLink} /> : null}
          {hasBtn ? <Button onPress={onButton} label={n.buttonLabel!} bg={c.soft} fg={c.dark} /> : null}
        </View>
      </View>
    );
  }

  if (d === 'bold') {
    return (
      <View style={[{ borderRadius: 20, overflow: 'hidden', backgroundColor: c.main, padding: 16 }, shadow]}>
        <View pointerEvents="none" style={{ position: 'absolute', width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.10)', top: -60, right: -40 }} />
        <View pointerEvents="none" style={{ position: 'absolute', width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(0,0,0,0.10)', bottom: -45, left: -20 }} />
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={ICON[n.tone]} size={21} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            {title(16.5, '#fff')}
            {body ? <RichText src={body} color="rgba(255,255,255,0.92)" linkColor="#FFE9A8" onLink={onLink} /> : null}
            {hasBtn ? <Button onPress={onButton} label={n.buttonLabel!} bg="#fff" fg={c.dark} /> : null}
          </View>
          <Close onPress={onClose} color="#fff" />
        </View>
      </View>
    );
  }

  if (d === 'soft') {
    return (
      <View style={{ borderRadius: 20, backgroundColor: c.soft, padding: 16, borderWidth: 1, borderColor: c.main + '33' }}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.main, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={ICON[n.tone]} size={21} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            {title(16, c.dark)}
            {body ? <RichText src={body} color="#4A534E" linkColor={c.main} onLink={onLink} /> : null}
            {hasBtn ? <Button onPress={onButton} label={n.buttonLabel!} bg={c.main} fg="#fff" /> : null}
          </View>
          <Close onPress={onClose} color={c.dark} />
        </View>
      </View>
    );
  }

  // classic (also any picture design that has no picture yet)
  return (
    <View style={{ backgroundColor: '#fff', borderColor: c.main + '40', borderWidth: 1, borderLeftWidth: 4, borderLeftColor: c.main, borderRadius: 16, padding: 12, flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <Ionicons name={ICON[n.tone]} size={18} color={c.main} style={{ marginTop: 3 }} />
      <View style={{ flex: 1 }}>
        {title(14.5, '#1E2421')}
        {body ? <RichText src={body} color="#5C6660" linkColor={c.main} size={13} onLink={onLink} /> : null}
        {hasBtn ? <Button onPress={onButton} label={n.buttonLabel!} bg={c.soft} fg={c.dark} /> : null}
      </View>
      <Pressable onPress={onClose} hitSlop={10}>
        <Ionicons name="close" size={18} color="#8A928D" />
      </Pressable>
    </View>
  );
}
