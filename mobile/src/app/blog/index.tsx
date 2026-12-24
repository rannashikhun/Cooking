import { Ionicons } from '@expo/vector-icons';
import { router } from '../../lib/nav';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { Empty, Loader, Pic, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { formatBengaliDate, toBengaliDigits } from '../../lib/format';
import { sortByNewestCreatedAt } from '../../lib/service';
import type { BlogPost } from '../../lib/types';
import { AdBanner } from '../../components/AdBanner';
import { FloatingBottomNav, useBottomSpace, useHideOnScroll } from '../../components/BottomBar';
import { Pagination } from '../../components/Pagination';

/** Posts per page; on each page the first post is shown large. */
const PAGE_SIZE = 7;

const CARD = {
  backgroundColor: '#FFFFFF',
  borderWidth: 1,
  borderColor: '#EFEBE5',
  shadowColor: '#000',
  shadowOpacity: 0.05,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
} as const;

function metaLine(p: BlogPost) {
  return [p.readTime, formatBengaliDate(p.createdAt)].filter(Boolean).join(' • ');
}

export default function Blog() {
  const { blogPosts, loaded } = useData();
  const { colors } = useAppTheme();
  const bottomSpace = useBottomSpace();
  const { hidden, onScroll } = useHideOnScroll();
  const [cat, setCat] = useState('সব');
  const [page, setPage] = useState(1);
  const listRef = useRef<FlatList<BlogPost>>(null);
  const sorted = useMemo(() => sortByNewestCreatedAt(blogPosts), [blogPosts]);
  const cats = useMemo(() => [...new Set(sorted.map((p) => p.category).filter(Boolean))], [sorted]);
  const list = cat === 'সব' ? sorted : sorted.filter((p) => p.category === cat);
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
  if (!loaded) return <Loader />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        ref={listRef}
        style={{ flex: 1, backgroundColor: colors.background }}
        onScroll={onScroll}
        scrollEventThrottle={32}
        data={shown}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: bottomSpace, gap: 12 }}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 2 }}>
            <View style={{ borderRadius: 20, backgroundColor: colors.primary, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, overflow: 'hidden' }}>
              <View pointerEvents="none" style={{ position: 'absolute', right: -30, top: -34, width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.08)' }} />
              <View pointerEvents="none" style={{ position: 'absolute', right: 40, bottom: -40, width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.06)' }} />
              <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: '#E8F1FB', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="newspaper" size={23} color="#2E86DE" />
              </View>
              <View style={{ flex: 1 }}>
                <T bold size={18} color="#FFF">
                  রান্নাঘরের গল্প
                </T>
                <T size={12.5} color="rgba(255,255,255,0.85)">
                  {toBengaliDigits(sorted.length)}টি লেখা: খাবারের গল্প, বাজার আর রান্নাঘরের পরামর্শ
                </T>
              </View>
            </View>
            {cats.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
                {['সব', ...cats].map((c) => {
                  const on = cat === c;
                  return (
                    <Pressable
                      key={c}
                      onPress={() => setCat(c)}
                      style={{
                        paddingHorizontal: 12,
                        height: 32,
                        borderRadius: 16,
                        justifyContent: 'center',
                        backgroundColor: on ? colors.primary : '#FFF',
                        borderWidth: 1,
                        borderColor: on ? 'transparent' : '#E9E5DE',
                      }}
                    >
                      <T bold={on} size={12.5} color={on ? '#FFF' : '#4B4339'} style={{ lineHeight: 17 }}>
                        {c === 'সব' ? 'সব লেখা' : c}
                      </T>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </View>
        }
        renderItem={({ item, index }) => (index === 0 ? <FeaturedPost post={item} /> : <PostRow post={item} />)}
        ListFooterComponent={
          <>
            {list.length > 0 ? (
              <View style={{ marginHorizontal: -16 }}>
                <Pagination page={page} totalPages={totalPages} onChange={goPage} total={list.length} unit="লেখা" />
              </View>
            ) : null}
            <AdBanner style={{ marginHorizontal: 0 }} />
          </>
        }
        ListEmptyComponent={<Empty icon="newspaper-outline" title="এখনও কোনো লেখা নেই" />}
      />
      <FloatingBottomNav hidden={hidden} />
    </View>
  );
}

/** The page's first post: a large 16:9 picture with the text under it. */
function FeaturedPost({ post }: { post: BlogPost }) {
  const { colors } = useAppTheme();
  const meta = metaLine(post);
  return (
    <Pressable
      onPress={() => router.push(`/blog/${post.id}`)}
      style={({ pressed }) => ({ ...CARD, borderRadius: 20, overflow: 'hidden', transform: [{ scale: pressed ? 0.985 : 1 }] })}
    >
      <View>
        <Pic uri={post.imageUrl} style={{ width: '100%', aspectRatio: 16 / 9 }} />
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
        {post.excerpt ? (
          <T muted size={13} lines={3} style={{ lineHeight: 20 }}>
            {post.excerpt}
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

/** The other posts: picture on the left, text on the right. */
function PostRow({ post }: { post: BlogPost }) {
  const { colors } = useAppTheme();
  const meta = metaLine(post);
  return (
    <Pressable
      onPress={() => router.push(`/blog/${post.id}`)}
      style={({ pressed }) => ({ ...CARD, borderRadius: 18, padding: 10, flexDirection: 'row', gap: 12, transform: [{ scale: pressed ? 0.985 : 1 }] })}
    >
      <Pic uri={post.imageUrl} style={{ width: 104, height: 96, borderRadius: 14 }} />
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
