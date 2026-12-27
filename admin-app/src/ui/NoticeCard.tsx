/**
 * How a home notice looks in the app, for the preview in "হোমের নোটিস". The app draws the same designs
 * (handoff/NOTICE_DESIGNS.md and handoff/mobile-NoticeCard.tsx); keep the two in step.
 */
import { Image, Linking, Platform, Pressable, Text, View, type ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import type { AppNotice } from '../lib/appConfig';
import { designOf, noticeColor, parseRich } from '../lib/notices';
import { desktopBridge } from '../lib/desktop';
import { F } from './kit';

const ICON: Record<AppNotice['tone'], keyof typeof Feather.glyphMap> = { info: 'volume-2', offer: 'tag', warning: 'alert-circle' };

function openUrl(url: string) {
  const b = desktopBridge();
  if (b) void b.openExternal(url);
  else void Linking.openURL(url).catch(() => undefined);
}

/** Text with bold parts and links that open when tapped. */
export function RichText({ src, color, linkColor, size = 13.5, live }: { src: string; color: string; linkColor: string; size?: number; live?: boolean }) {
  const parts = parseRich(src);
  return (
    <Text style={{ fontFamily: F.regular, fontSize: size, lineHeight: Math.round(size * 1.6), color }}>
      {parts.map((p, i) =>
        p.url ? (
          <Text
            key={i}
            onPress={live ? () => openUrl(p.url!) : undefined}
            style={{ color: linkColor, textDecorationLine: 'underline', fontFamily: F.semibold }}
          >
            {p.text}
          </Text>
        ) : p.bold ? (
          <Text key={i} style={{ fontFamily: F.bold }}>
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
      <Feather name="x" size={15} color={color} />
    </Pressable>
  );
}

function Button({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingHorizontal: 16, height: 36, borderRadius: 18, backgroundColor: bg }}>
      <Text style={{ fontFamily: F.semibold, fontSize: 13.5, color: fg }}>{label}</Text>
      <Feather name="arrow-right" size={15} color={fg} />
    </View>
  );
}

/** One notice card. `live`: links open when tapped. */
export function NoticeCard({ n, live }: { n: AppNotice; live?: boolean }) {
  const d = designOf(n).key;
  const c = noticeColor(n);
  const body = n.rich || n.text;
  const hasBtn = !!n.linkType && n.linkType !== 'none' && !!(n.buttonLabel || '').trim();
  const title = (size: number, color: string) =>
    n.title ? <Text style={{ fontFamily: F.bold, fontSize: size, lineHeight: Math.round(size * 1.45), color }}>{n.title}</Text> : null;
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
          {body ? <RichText src={body} color="rgba(255,255,255,0.92)" linkColor="#FFE08A" live={live} /> : null}
          {hasBtn ? <Button label={n.buttonLabel!} bg="#fff" fg={c.dark} /> : null}
        </View>
        <View style={{ position: 'absolute', top: 10, right: 10 }}>
          <Close color="#fff" />
        </View>
      </View>
    );
  }

  if (d === 'imageTop' && n.imageUrl) {
    return (
      <View style={[{ borderRadius: 20, overflow: 'hidden', backgroundColor: '#fff' }, shadow]}>
        <Image source={{ uri: n.imageUrl }} style={{ width: '100%', aspectRatio: 2 / 1 }} resizeMode="cover" />
        <View style={{ position: 'absolute', top: 10, right: 10 }}>
          <Close color="#fff" />
        </View>
        <View style={{ padding: 14, borderTopWidth: 3, borderTopColor: c.main }}>
          {title(16, '#1E2421')}
          {body ? <RichText src={body} color="#5C6660" linkColor={c.main} live={live} /> : null}
          {hasBtn ? <Button label={n.buttonLabel!} bg={c.main} fg="#fff" /> : null}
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
            <Close color="#5C6660" />
          </View>
          {body ? <RichText src={body} color="#5C6660" linkColor={c.main} size={13} live={live} /> : null}
          {hasBtn ? <Button label={n.buttonLabel!} bg={c.soft} fg={c.dark} /> : null}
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
            <Feather name={ICON[n.tone]} size={21} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            {title(16.5, '#fff')}
            {body ? <RichText src={body} color="rgba(255,255,255,0.92)" linkColor="#FFE9A8" live={live} /> : null}
            {hasBtn ? <Button label={n.buttonLabel!} bg="#fff" fg={c.dark} /> : null}
          </View>
          <Close color="#fff" />
        </View>
      </View>
    );
  }

  if (d === 'soft') {
    return (
      <View style={{ borderRadius: 20, backgroundColor: c.soft, padding: 16, borderWidth: 1, borderColor: c.main + '33' }}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.main, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name={ICON[n.tone]} size={21} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            {title(16, c.dark)}
            {body ? <RichText src={body} color="#4A534E" linkColor={c.main} live={live} /> : null}
            {hasBtn ? <Button label={n.buttonLabel!} bg={c.main} fg="#fff" /> : null}
          </View>
          <Close color={c.dark} />
        </View>
      </View>
    );
  }

  // classic (also any picture design that has no picture yet)
  return (
    <View style={{ backgroundColor: '#fff', borderColor: c.main + '40', borderWidth: 1, borderLeftWidth: 4, borderLeftColor: c.main, borderRadius: 16, padding: 12, flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <Feather name={ICON[n.tone]} size={18} color={c.main} style={{ marginTop: 3 }} />
      <View style={{ flex: 1 }}>
        {title(14.5, '#1E2421')}
        {body ? <RichText src={body} color="#5C6660" linkColor={c.main} size={13} live={live} /> : null}
        {hasBtn ? <Button label={n.buttonLabel!} bg={c.soft} fg={c.dark} /> : null}
      </View>
      <Feather name="x" size={18} color="#8A928D" />
    </View>
  );
}
