import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, Share, View } from 'react-native';
import { router } from '../lib/nav';
import { toBengaliDigits } from '../lib/format';
import { FloatingBottomNav, useBottomSpace, useHideOnScroll } from './BottomBar';
import { T } from './ui';

/**
 * The reading page for a tip or a blog post, laid out like the website's
 * tip and blog pages (their ask, Dec 25): a cream card with a coloured
 * badge, a big title, the short summary, small pills for category, reading
 * time and writer, then the text in a large, airy font. Numbered points sit
 * in soft cards with a round number, short lines become headings with a
 * small diamond, and the closing note after the points sits in a green box.
 * The app's own 16:9 thumbnail stays across the top, and the other posts
 * follow one under another.
 */

export type PostKind = 'tip' | 'blog';

const KIND = {
  tip: { label: 'টিপস', icon: 'bulb-outline', ink: '#9A6A00', soft: '#FFF3D6', mark: '#E5A23A', share: 'টিপসটি কাজে লাগলে শেয়ার করুন', all: 'সব টিপস', more: 'আরও টিপস', moreCat: 'এই বিভাগের আরও টিপস দেখুন', path: '/tips' },
  blog: { label: 'ব্লগ', icon: 'create-outline', ink: '#5B3FA0', soft: '#EFE9FB', mark: '#7B5CC4', share: 'লেখাটি ভালো লাগলে শেয়ার করুন', all: 'সব লেখা', more: 'আরও পোস্ট', moreCat: 'এই বিভাগের আরও লেখা দেখুন', path: '/blog' },
} as const;

/** Site reading colours. */
const PAGE = '#F4F1EA';
const CARD = '#FBF8F2';
const LINE = '#ECE4D4';
const INK = '#1E1B16';
const BODY = '#2A2620';
const SOFT_TEXT = '#5E574C';
const PILL = '#F0EADD';

export type RelatedPost = { id: string; title: string; readTime?: string; category?: string; thumb: React.ReactNode };

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; text: string }
  | { kind: 'step'; n: string; text: string; title?: string }
  | { kind: 'note'; text: string };

const STEP = /^\s*([০-৯0-9]{1,2})\s*[.)।:-]\s+/;
const ENDS = /[।.!?:;,"”'’)]$/;

/** Splits the plain text into paragraphs, headings and numbered points. */
export function parsePost(content: string): Block[] {
  const out: Block[] = [];
  const chunks = (content || '').replace(/\r/g, '').split(/\n\s*\n/).map((c) => c.trim()).filter(Boolean);
  for (const chunk of chunks) {
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
    // A short first line with no full stop is a heading; the rest is its text.
    if (lines.length > 1 && lines[0].length <= 70 && !ENDS.test(lines[0]) && !STEP.test(lines[0])) {
      out.push({ kind: 'h', text: lines[0] });
      lines.splice(0, 1);
    } else if (lines.length === 1 && lines[0].length <= 50 && !ENDS.test(lines[0]) && !STEP.test(lines[0])) {
      out.push({ kind: 'h', text: lines[0] });
      continue;
    }
    // Numbered points may come one per line inside the same chunk.
    let para: string[] = [];
    const flush = () => {
      if (para.length) out.push({ kind: 'p', text: para.join('\n') });
      para = [];
    };
    let inStep = false;
    for (const line of lines) {
      const m = line.match(STEP);
      if (m) {
        flush();
        out.push({ kind: 'step', n: m[1], text: line.slice(m[0].length) });
        inStep = true;
      } else if (inStep) {
        // A line right under a point, in the same block, belongs to that point.
        const last = out[out.length - 1] as { kind: 'step'; n: string; text: string; title?: string };
        // A short first line with no full stop is the point's own heading.
        if (last.title === undefined && last.text.length <= 70 && !ENDS.test(last.text)) {
          last.title = last.text;
          last.text = line;
        } else last.text += last.text ? '\n' + line : line;
      } else {
        para.push(line);
      }
    }
    flush();
  }
  // The paragraph that closes a list of points is the green note, as on the site.
  const lastStep = out.map((b) => b.kind).lastIndexOf('step');
  if (lastStep >= 0 && lastStep < out.length - 1) {
    for (let i = lastStep + 1; i < out.length; i++) if (out[i].kind === 'p') out[i] = { kind: 'note', text: (out[i] as { text: string }).text };
  }
  return out;
}

function Pill({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: PILL, borderRadius: 999, paddingHorizontal: 10, height: 28 }}>
      <Ionicons name={icon} size={13} color="#6A6253" />
      <T bold size={12} color="#4A4339" lines={1}>
        {text}
      </T>
    </View>
  );
}

function Body({ blocks, kind }: { blocks: Block[]; kind: PostKind }) {
  const k = KIND[kind];
  return (
    <View style={{ gap: 16 }}>
      {blocks.map((b, i) => {
        if (b.kind === 'h')
          return (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
              <View style={{ width: 9, height: 9, backgroundColor: k.mark, transform: [{ rotate: '45deg' }], borderRadius: 1.5 }} />
              <T recipe bold size={19} color={INK} style={{ flex: 1, lineHeight: 30 }}>
                {b.text}
              </T>
            </View>
          );
        if (b.kind === 'step' && b.title && kind === 'blog')
          // On the blog a titled point reads as a numbered heading with its text under it, as on the site.
          return (
            <View key={i} style={{ gap: 10, marginTop: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <View style={{ width: 9, height: 9, backgroundColor: k.mark, transform: [{ rotate: '45deg' }], borderRadius: 1.5, marginTop: 11 }} />
                <T recipe bold size={19} color={INK} style={{ flex: 1, lineHeight: 30 }}>
                  {toBengaliDigits(b.n)}. {b.title}
                </T>
              </View>
              {b.text.split('\n').map((line, j) => (
                <T key={j} recipe size={18} color={BODY} selectable style={{ lineHeight: 34 }}>
                  {line}
                </T>
              ))}
            </View>
          );
        if (b.kind === 'step')
          return (
            <View key={i} style={{ flexDirection: 'row', gap: 12, backgroundColor: '#FDF6E6', borderWidth: 1, borderColor: '#F2E3BF', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 13 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#E5A23A', alignItems: 'center', justifyContent: 'center', marginTop: 3 }}>
                <T bold size={13} color="#FFFFFF" style={{ lineHeight: 18 }}>
                  {toBengaliDigits(b.n)}
                </T>
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                {b.title ? (
                  <T recipe bold size={17.5} color={INK} style={{ lineHeight: 30 }}>
                    {b.title}
                  </T>
                ) : null}
                {b.text ? (
                  <T recipe size={17} color={BODY} selectable style={{ lineHeight: 31 }}>
                    {b.text}
                  </T>
                ) : null}
              </View>
            </View>
          );
        if (b.kind === 'note')
          return (
            <View key={i} style={{ backgroundColor: '#EBF5EC', borderWidth: 1, borderColor: '#D3E8D5', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 }}>
              <T recipe size={17} color="#24412A" selectable style={{ lineHeight: 31 }}>
                {b.text}
              </T>
            </View>
          );
        return (
          <T key={i} recipe size={18} color={BODY} selectable style={{ lineHeight: 34 }}>
            {b.text}
          </T>
        );
      })}
    </View>
  );
}

export function PostReader({
  kind,
  hero,
  title,
  summary,
  category,
  readTime,
  author,
  date,
  content,
  shareText,
  related,
  onOpenRelated,
}: {
  kind: PostKind;
  hero: React.ReactNode;
  title: string;
  summary?: string;
  category?: string;
  readTime?: string;
  author?: string;
  date?: string;
  content: string;
  shareText: string;
  related: RelatedPost[];
  onOpenRelated: (id: string) => void;
}) {
  const k = KIND[kind];
  const bottomSpace = useBottomSpace();
  // The menu hides while the person reads, as on the recipe page.
  const { hidden, onScroll } = useHideOnScroll(true);
  const blocks = React.useMemo(() => parsePost(content), [content]);
  const share = () => Share.share({ message: shareText }).catch(() => {});
  return (
    <View style={{ flex: 1, backgroundColor: PAGE }}>
      <ScrollView style={{ flex: 1 }} onScroll={onScroll} scrollEventThrottle={32} contentContainerStyle={{ paddingBottom: bottomSpace }}>
        {hero}
        <View style={{ marginTop: -16, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: CARD, borderWidth: 1, borderBottomWidth: 0, borderColor: LINE, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 22 }}>
          <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: k.soft, borderRadius: 999, paddingHorizontal: 11, height: 28 }}>
            <Ionicons name={k.icon} size={14} color={k.ink} />
            <T bold size={12.5} color={k.ink}>
              {k.label}
            </T>
          </View>
          <T bold size={24} color={INK} selectable style={{ marginTop: 12, lineHeight: 38 }}>
            {title}
          </T>
          {summary ? (
            <T size={16.5} color={SOFT_TEXT} selectable style={{ marginTop: 8, lineHeight: 29 }}>
              {summary}
            </T>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            {category ? <Pill icon="pricetag-outline" text={category} /> : null}
            {readTime ? <Pill icon="time-outline" text={readTime} /> : null}
            {author ? <Pill icon="person-outline" text={author} /> : null}
            {date ? <Pill icon="calendar-outline" text={date} /> : null}
          </View>
          <View style={{ height: 1, backgroundColor: LINE, marginVertical: 18 }} />
          <Body blocks={blocks} kind={kind} />

          {/* Share, and a way back to the whole list, like the site's box under the text. */}
          <View style={{ marginTop: 24, borderRadius: 18, borderWidth: 1, borderColor: LINE, backgroundColor: '#FFFFFF', padding: 14, gap: 12 }}>
            <T bold size={14.5} color={INK} center>
              {k.share}
            </T>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={share} style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, borderRadius: 999, backgroundColor: pressed ? '#14391B' : '#1B4D24' })}>
                <Ionicons name="share-social-outline" size={17} color="#FFFFFF" />
                <T bold size={13.5} color="#FFFFFF">
                  শেয়ার করুন
                </T>
              </Pressable>
              <Pressable onPress={() => router.push(k.path as any)} style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, borderRadius: 999, borderWidth: 1, borderColor: LINE, backgroundColor: pressed ? PILL : '#FFFFFF' })}>
                <T bold size={13.5} color={INK}>
                  {k.all}
                </T>
                <Ionicons name="arrow-forward" size={16} color={INK} />
              </Pressable>
            </View>
          </View>
        </View>

        {related.length > 0 ? (
          <View style={{ marginTop: 14, marginHorizontal: 12, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LINE, padding: 14, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="restaurant-outline" size={18} color={k.mark} />
              <T bold size={18} color={INK}>
                {k.more}
              </T>
            </View>
            {/* One post per row, one under another (their ask). */}
            {related.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => onOpenRelated(p.id)}
                style={({ pressed }) => ({ borderRadius: 18, borderWidth: 1, borderColor: LINE, backgroundColor: CARD, overflow: 'hidden', transform: [{ scale: pressed ? 0.985 : 1 }] })}
              >
                <View style={{ width: '100%', aspectRatio: 16 / 9 }}>
                  {p.thumb}
                  <View style={{ position: 'absolute', top: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 9, height: 24 }}>
                    <Ionicons name={k.icon} size={12} color={k.ink} />
                    <T bold size={11} color={k.ink}>
                      {k.label}
                    </T>
                  </View>
                </View>
                <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 12, gap: 6 }}>
                  <T bold size={16} color={INK} lines={2} style={{ lineHeight: 26 }}>
                    {p.title}
                  </T>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: LINE, paddingTop: 8 }}>
                    {p.readTime ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons name="time-outline" size={13} color="#C2621B" />
                        <T size={12} color={SOFT_TEXT}>
                          {p.readTime}
                        </T>
                      </View>
                    ) : null}
                    {p.category ? (
                      <View style={{ backgroundColor: PILL, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 }}>
                        <T size={11} color="#4A4339" lines={1}>
                          {p.category}
                        </T>
                      </View>
                    ) : null}
                    <View style={{ flex: 1 }} />
                    <T bold size={13} color="#C2621B">
                      পড়ুন ›
                    </T>
                  </View>
                </View>
              </Pressable>
            ))}
            {/* Opens the list on this post's category (their ask, Dec 26). */}
            {category ? (
              <Pressable
                onPress={() => router.push({ pathname: k.path as any, params: { cat: category } })}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, paddingHorizontal: 16, borderRadius: 999, backgroundColor: pressed ? k.ink : k.soft, borderWidth: 1, borderColor: k.ink + '33' })}
              >
                {({ pressed }) => (
                  <>
                    <Ionicons name="albums-outline" size={17} color={pressed ? '#FFFFFF' : k.ink} />
                    <T bold size={14} color={pressed ? '#FFFFFF' : k.ink} lines={1} style={{ flexShrink: 1 }}>
                      {k.moreCat}
                    </T>
                    <Ionicons name="arrow-forward" size={16} color={pressed ? '#FFFFFF' : k.ink} />
                  </>
                )}
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      <FloatingBottomNav hidden={hidden} away />
    </View>
  );
}
