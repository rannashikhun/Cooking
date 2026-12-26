import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { ChipScroll, usePinnedChips } from './PinnedChips';
import { toBengaliDigits } from '../lib/format';
import { router } from '../lib/nav';
import { AdBanner } from './AdBanner';
import { FloatingBottomNav, useBottomSpace, useHideOnScroll } from './BottomBar';
import { Pagination } from './Pagination';
import { useRecipeView, ViewSwitch, type RecipeView } from './ViewSwitch';
import { Empty, Loader, T } from './ui';
import { useAppTheme } from '../context/ThemeContext';

/**
 * The list page for tips and for blog posts (their ask, Dec 25): a coloured
 * top like the website's, category chips that show how many posts each one
 * has, and the view button (big picture, two to a row, or a list). The chips
 * and the view button stay at the top while the person scrolls.
 */

export type PostItem = {
  id: string;
  title: string;
  summary?: string;
  category?: string;
  readTime?: string;
  /** Date line for the blog's list view, already written out in Bangla. */
  date?: string;
  /** The tip's own colour, used by the tips' list view. */
  tone?: string;
  /** Draws the post's thumbnail in the given box. */
  thumb: (style: StyleProp<ViewStyle>, iconSize: number) => React.ReactNode;
};

// Twelve posts a page (their ask, Dec 26).
const PAGE_SIZE = 12;
const PAGE = '#F4F1EA';
const LINE = '#ECE4D4';
const INK = '#1E1B16';
const SOFT_TEXT = '#5E574C';

const KIND = {
  tip: {
    title: 'রান্নার টিপস',
    sub: 'ছোট ছোট কৌশল, রান্না হবে আরও সহজ',
    icon: 'bulb',
    iconInk: '#E0A21B',
    iconBg: '#FDF5E2',
    top: '#1F5A2A',
    topDeep: '#143F1C',
    accent: '#1F5A2A',
    soft: '#EAF4EA',
    badge: 'টিপস',
    badgeInk: '#9A6A00',
    badgeBg: '#FFF3D6',
    all: 'সব',
    unit: 'টিপস',
    empty: 'এখনও কোনো টিপস নেই',
    emptyIcon: 'bulb-outline',
    path: '/tips',
    viewKey: 'tips:view2',
  },
  blog: {
    title: 'রান্না শিখুন ব্লগ',
    sub: 'খাবারের গল্প, বাজার আর রান্নাঘরের পরামর্শ',
    icon: 'create',
    iconInk: '#6B4FA8',
    iconBg: '#F3EEFB',
    top: '#5B3FA0',
    topDeep: '#432C7C',
    accent: '#5B3FA0',
    soft: '#EFE9FB',
    badge: 'ব্লগ',
    badgeInk: '#5B3FA0',
    badgeBg: '#EFE9FB',
    all: 'সব',
    unit: 'লেখা',
    empty: 'এখনও কোনো লেখা নেই',
    emptyIcon: 'newspaper-outline',
    path: '/blog',
    viewKey: 'blog:view2',
  },
} as const;

type Row = { key: string; kind: 'bar' } | { key: string; kind: 'cards'; items: PostItem[] };

export function PostList({ kind, items, loaded }: { kind: 'tip' | 'blog'; items: PostItem[]; loaded: boolean }) {
  const k = KIND[kind];
  const bottomSpace = useBottomSpace();
  const { hidden, onScroll } = useHideOnScroll();
  // The list view, drawn as these pages were before, is the default (their ask, Dec 26).
  const { view, next } = useRecipeView(k.viewKey, 'list');
  // "এই বিভাগের আরও..." on a post opens this list on that category.
  const { cat: catParam } = useLocalSearchParams<{ cat?: string }>();
  const [cat, setCat] = useState(catParam || 'সব');
  useEffect(() => {
    if (catParam) setCat(catParam);
  }, [catParam]);
  const [page, setPage] = useState(1);
  const listRef = useRef<FlatList<Row>>(null);
  const pin = usePinnedChips();
  const chipX = useRef<Record<string, number>>({});
  const [selX, setSelX] = useState<number>();
  const firstPick = useRef(false);
  // A new view draws the list afresh at the top, so the laid-over chip row goes.
  useEffect(() => pin.track(0), [view]); // eslint-disable-line react-hooks/exhaustive-deps
  // Categories with the most posts first, each with its count.
  const cats = useMemo(() => {
    const n = new Map<string, number>();
    for (const p of items) if (p.category) n.set(p.category, (n.get(p.category) || 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1]);
  }, [items]);
  const list = cat === 'সব' ? items : items.filter((p) => p.category === cat);
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const shown = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  useEffect(() => setPage(1), [cat]);
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  const goPage = (p: number) => {
    setPage(p);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };
  // The view button sits on the right of the top bar (their ask, Dec 26).
  const top = <Stack.Screen options={{ headerRight: () => <View style={{ marginRight: 8 }}><ViewSwitch view={view} onPress={next} compact /></View> }} />;
  if (!loaded)
    return (
      <>
        {top}
        <Loader />
      </>
    );

  const per = view === 'grid' ? 2 : 1;
  const rows: Row[] = items.length ? [{ key: 'bar', kind: 'bar' }] : [];
  for (let i = 0; i < shown.length; i += per) rows.push({ key: shown.slice(i, i + per).map((p) => p.id).join('-'), kind: 'cards', items: shown.slice(i, i + per) });

  const header = (
    <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 }} onLayout={pin.onHeaderLayout}>
      <View style={{ borderRadius: 22, backgroundColor: k.top, padding: 18, overflow: 'hidden' }}>
        <View pointerEvents="none" style={{ position: 'absolute', right: -40, top: -50, width: 160, height: 160, borderRadius: 80, backgroundColor: k.topDeep, opacity: 0.55 }} />
        <View pointerEvents="none" style={{ position: 'absolute', right: 50, bottom: -46, width: 96, height: 96, borderRadius: 48, backgroundColor: 'rgba(255,255,255,0.07)' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 52, height: 52, borderRadius: 17, backgroundColor: k.iconBg, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={k.icon} size={26} color={k.iconInk} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T bold size={20} color="#FFFFFF">
              {k.title}
            </T>
            <T size={12.5} color="rgba(255,255,255,0.86)" style={{ lineHeight: 19 }}>
              {k.sub}
            </T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingHorizontal: 11, height: 28 }}>
            <Ionicons name="document-text-outline" size={13} color="#FFFFFF" />
            <T bold size={12} color="#FFFFFF">
              {toBengaliDigits(items.length)}টি লেখা
            </T>
          </View>
          {cats.length ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingHorizontal: 11, height: 28 }}>
              <Ionicons name="pricetags-outline" size={13} color="#FFFFFF" />
              <T bold size={12} color="#FFFFFF">
                {toBengaliDigits(cats.length)}টি বিভাগ
              </T>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );

  const bar = (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, marginBottom: 12, backgroundColor: PAGE, borderBottomWidth: 1, borderBottomColor: LINE }}>
      <ChipScroll x={pin.x} sync={pin.pinned} selectedX={selX} style={{ flex: 1 }} contentContainerStyle={{ paddingLeft: 16, paddingRight: 8, gap: 8, alignItems: 'center' }}>
        {[['সব', items.length] as [string, number], ...cats].map(([c, n]) => {
          const on = c === cat;
          return (
            <Pressable
              key={c}
              onLayout={(e) => {
                chipX.current[c] = e.nativeEvent.layout.x;
                // Opened on a category from a post: bring its chip into view once.
                if (c === cat && c !== 'সব' && !firstPick.current) {
                  firstPick.current = true;
                  setSelX(e.nativeEvent.layout.x);
                }
              }}
              onPress={() => {
                setCat(c);
                setSelX(chipX.current[c]);
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 13, paddingRight: 6, height: 34, borderRadius: 999, backgroundColor: on ? k.accent : '#FFFFFF', borderWidth: 1, borderColor: on ? k.accent : LINE }}
            >
              <T bold={on} size={12.5} color={on ? '#FFFFFF' : '#3F382E'} style={{ lineHeight: 17 }}>
                {c}
              </T>
              <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? 'rgba(255,255,255,0.22)' : k.soft }}>
                <T bold size={11} color={on ? '#FFFFFF' : k.accent} style={{ lineHeight: 14 }}>
                  {toBengaliDigits(n)}
                </T>
              </View>
            </Pressable>
          );
        })}
      </ChipScroll>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: PAGE }}>
      {top}
      <View style={{ flex: 1 }}>
      <FlatList
        ref={listRef}
        style={{ flex: 1 }}
        data={rows}
        keyExtractor={(r) => r.key}
        onScroll={(e) => {
          pin.track(e.nativeEvent.contentOffset.y);
          onScroll(e);
        }}
        scrollEventThrottle={32}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: bottomSpace }}
        renderItem={({ item }) =>
          item.kind === 'bar' ? (
            bar
          ) : (
            <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginBottom: 12 }}>
              {item.items.map((p) => {
                const at = shown.indexOf(p);
                if (view === 'list') return kind === 'tip' ? <OldTipCard key={p.id} post={p} number={(page - 1) * PAGE_SIZE + at + 1} /> : at === 0 ? <OldFeatured key={p.id} post={p} /> : <OldPostRow key={p.id} post={p} />;
                return <PostCard key={p.id} post={p} view={view} kind={kind} />;
              })}
              {item.items.length < per ? <View style={{ flex: 1 }} /> : null}
            </View>
          )
        }
        ListFooterComponent={
          <>
            {items.length > 0 && list.length === 0 ? <Empty icon={k.emptyIcon} title="এই বিভাগে কোনো লেখা নেই" /> : null}
            {list.length > 0 ? <Pagination page={page} totalPages={totalPages} onChange={goPage} total={list.length} unit={k.unit} /> : null}
            <AdBanner style={{ marginHorizontal: 0 }} />
          </>
        }
        ListEmptyComponent={<Empty icon={k.emptyIcon} title={k.empty} />}
      />
      {pin.pinned && items.length ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
          {bar}
        </View>
      ) : null}
      </View>
      <FloatingBottomNav hidden={hidden} />
    </View>
  );
}

const shadow = { shadowColor: '#3A2A12', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 } as const;

function Badge({ kind }: { kind: 'tip' | 'blog' }) {
  const k = KIND[kind];
  return (
    <View style={{ position: 'absolute', top: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.93)', borderRadius: 999, paddingHorizontal: 9, height: 24 }}>
      <Ionicons name={kind === 'tip' ? 'bulb-outline' : 'create-outline'} size={12} color={k.badgeInk} />
      <T bold size={11} color={k.badgeInk}>
        {k.badge}
      </T>
    </View>
  );
}

function ReadTime({ text, small }: { text?: string; small?: boolean }) {
  if (!text) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name="time-outline" size={small ? 12 : 13} color="#C2621B" />
      <T size={small ? 11 : 12} color={SOFT_TEXT} lines={1}>
        {text}
      </T>
    </View>
  );
}

function PostCard({ post, view, kind }: { post: PostItem; view: RecipeView; kind: 'tip' | 'blog' }) {
  const k = KIND[kind];
  const open = () => router.push(`${k.path}/${post.id}` as any);
  if (view === 'grid')
    return (
      <Pressable onPress={open} style={({ pressed }) => ({ flex: 1, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LINE, overflow: 'hidden', transform: [{ scale: pressed ? 0.985 : 1 }], ...shadow })}>
        <View style={{ width: '100%', aspectRatio: 16 / 9 }}>{post.thumb({ width: '100%', height: '100%' }, 28)}</View>
        <View style={{ padding: 10, gap: 6, flex: 1 }}>
          {post.category ? (
            <T bold size={10.5} color={k.accent} lines={1} style={{ lineHeight: 14 }}>
              {post.category}
            </T>
          ) : null}
          <T bold size={13.5} color={INK} lines={3} style={{ lineHeight: 20 }}>
            {post.title}
          </T>
          <View style={{ flex: 1 }} />
          <ReadTime text={post.readTime} small />
        </View>
      </Pressable>
    );
  return (
    <Pressable onPress={open} style={({ pressed }) => ({ flex: 1, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LINE, overflow: 'hidden', transform: [{ scale: pressed ? 0.985 : 1 }], ...shadow })}>
      <View style={{ width: '100%', aspectRatio: 16 / 9 }}>
        {post.thumb({ width: '100%', height: '100%' }, 48)}
        <Badge kind={kind} />
      </View>
      <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 13, gap: 6 }}>
        <T bold size={17} color={INK} lines={2} style={{ lineHeight: 27 }}>
          {post.title}
        </T>
        {post.summary ? (
          <T size={13.5} color={SOFT_TEXT} lines={2} style={{ lineHeight: 22 }}>
            {post.summary}
          </T>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: LINE, paddingTop: 9, marginTop: 3 }}>
          {post.category ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: k.soft, borderRadius: 999, paddingHorizontal: 9, height: 24, maxWidth: 160 }}>
              <Ionicons name="pricetag-outline" size={11} color={k.accent} />
              <T bold size={11} color={k.accent} lines={1} style={{ flexShrink: 1 }}>
                {post.category}
              </T>
            </View>
          ) : null}
          <ReadTime text={post.readTime} />
          <View style={{ flex: 1 }} />
          <T bold size={12.5} color="#C2621B">
            পড়ুন ›
          </T>
        </View>
      </View>
    </Pressable>
  );
}

/* The list view: the tips' and the blog's own listing as it was before (their ask, Dec 26). */

const OLD_CARD = {
  backgroundColor: '#FFFFFF',
  borderWidth: 1,
  borderColor: '#EFEBE5',
  shadowColor: '#000',
  shadowOpacity: 0.05,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
} as const;

function OldTipCard({ post, number }: { post: PostItem; number: number }) {
  const tone = post.tone || '#1F5A2A';
  return (
    <Pressable
      onPress={() => router.push(`/tips/${post.id}` as any)}
      style={({ pressed }) => ({ ...OLD_CARD, flex: 1, flexDirection: 'row', gap: 13, padding: 13, borderRadius: 18, transform: [{ scale: pressed ? 0.985 : 1 }] })}
    >
      <View style={{ width: 76, alignItems: 'center', gap: 6 }}>
        <View style={{ width: 76, height: 76, borderRadius: 16, overflow: 'hidden' }}>{post.thumb({ width: 76, height: 76, borderRadius: 16 }, 26)}</View>
        <T bold size={11} color={tone} style={{ lineHeight: 14 }}>
          #{toBengaliDigits(String(number).padStart(2, '0'))}
        </T>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        {post.category ? (
          <T bold size={11} color={tone} lines={1} style={{ lineHeight: 15 }}>
            {post.category}
          </T>
        ) : null}
        <T bold size={15.5} lines={2} style={{ lineHeight: 22 }}>
          {post.title}
        </T>
        {post.summary ? (
          <T muted size={12.5} lines={2} style={{ lineHeight: 19 }}>
            {post.summary}
          </T>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 5 }}>
          {post.readTime ? (
            <>
              <Ionicons name="time-outline" size={13} color="#9A9387" />
              <T muted size={11.5} style={{ flex: 1 }}>
                {post.readTime}
              </T>
            </>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          <T bold size={12} color={tone}>
            পড়ুন
          </T>
          <Ionicons name="arrow-forward" size={13} color={tone} />
        </View>
      </View>
    </Pressable>
  );
}

function oldMeta(p: PostItem) {
  return [p.readTime, p.date].filter(Boolean).join(' • ');
}

/** The page's first blog post: a large 16:9 picture with the text under it. */
function OldFeatured({ post }: { post: PostItem }) {
  const { colors } = useAppTheme();
  const meta = oldMeta(post);
  return (
    <Pressable
      onPress={() => router.push(`/blog/${post.id}` as any)}
      style={({ pressed }) => ({ ...OLD_CARD, flex: 1, borderRadius: 20, overflow: 'hidden', transform: [{ scale: pressed ? 0.985 : 1 }] })}
    >
      <View style={{ width: '100%', aspectRatio: 16 / 9 }}>
        {post.thumb({ width: '100%', height: '100%' }, 48)}
        {post.category ? (
          <View style={{ position: 'absolute', left: 12, top: 12, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
            <T bold size={11.5} color={colors.primary} style={{ lineHeight: 16 }}>
              {post.category}
            </T>
          </View>
        ) : null}
      </View>
      <View style={{ padding: 14, gap: 6 }}>
        <T bold size={17.5} lines={2} style={{ lineHeight: 26 }}>
          {post.title}
        </T>
        {post.summary ? (
          <T muted size={13} lines={3} style={{ lineHeight: 20 }}>
            {post.summary}
          </T>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
          {meta ? (
            <>
              <Ionicons name="time-outline" size={13} color="#9A9387" />
              <T muted size={11.5} style={{ flex: 1 }} lines={1}>
                {meta}
              </T>
            </>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          <T bold size={12} color={colors.primary}>
            পুরোটা পড়ুন
          </T>
          <Ionicons name="arrow-forward" size={13} color={colors.primary} />
        </View>
      </View>
    </Pressable>
  );
}

/** The other blog posts: picture on the left, text on the right. */
function OldPostRow({ post }: { post: PostItem }) {
  const { colors } = useAppTheme();
  const meta = oldMeta(post);
  return (
    <Pressable
      onPress={() => router.push(`/blog/${post.id}` as any)}
      style={({ pressed }) => ({ ...OLD_CARD, flex: 1, borderRadius: 18, padding: 10, flexDirection: 'row', gap: 12, transform: [{ scale: pressed ? 0.985 : 1 }] })}
    >
      <View style={{ width: 104, height: 96, borderRadius: 14, overflow: 'hidden' }}>{post.thumb({ width: 104, height: 96, borderRadius: 14 }, 24)}</View>
      <View style={{ flex: 1, gap: 3, paddingVertical: 2 }}>
        {post.category ? (
          <T bold size={11} color={colors.primary} lines={1} style={{ lineHeight: 15 }}>
            {post.category}
          </T>
        ) : null}
        <T bold size={14.5} lines={2} style={{ lineHeight: 21 }}>
          {post.title}
        </T>
        <View style={{ flex: 1 }} />
        {meta ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name="time-outline" size={12} color="#9A9387" />
            <T muted size={11} lines={1} style={{ flex: 1 }}>
              {meta}
            </T>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
