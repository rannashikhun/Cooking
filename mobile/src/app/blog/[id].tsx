import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Avatar, Empty, Loader, Pic, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { formatBengaliDate } from '../../lib/format';
import { router } from '../../lib/nav';
import { sortByNewestCreatedAt } from '../../lib/service';
import { FloatingBottomNav, useBottomSpace, useHideOnScroll } from '../../components/BottomBar';

export default function BlogDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { blogPosts, loaded } = useData();
  const { colors } = useAppTheme();
  const bottomSpace = useBottomSpace();
  const { hidden, onScroll } = useHideOnScroll();
  const { width } = useWindowDimensions();
  const post = blogPosts.find((p) => p.id === id);
  // Up to three more posts to read next: same category first, then the newest.
  const more = useMemo(() => {
    if (!post) return [];
    const others = sortByNewestCreatedAt(blogPosts).filter((p) => p.id !== post.id);
    const same = others.filter((p) => post.category && p.category === post.category);
    return [...same, ...others.filter((p) => !same.includes(p))].slice(0, 3);
  }, [blogPosts, post]);
  if (!loaded) return <Loader />;
  if (!post) return <Empty icon="newspaper-outline" title="লেখাটি পাওয়া যায়নি" />;
  const heroH = Math.min(Math.round((width * 9) / 16), 440);
  const author = post.authorName || 'রান্না শিখুন';
  const meta = [formatBengaliDate(post.createdAt), post.readTime].filter(Boolean).join(' • ');
  return (
    <View style={{ flex: 1, backgroundColor: colors.card }}>
      <ScrollView style={{ flex: 1 }} onScroll={onScroll} scrollEventThrottle={32} contentContainerStyle={{ paddingBottom: bottomSpace }}>
        <Stack.Screen options={{ title: post.title }} />
        <Pic uri={post.imageUrl} style={{ width: '100%', height: heroH }} />
        <View style={{ marginTop: -14, borderTopLeftRadius: 22, borderTopRightRadius: 22, backgroundColor: colors.card, paddingHorizontal: 20, paddingTop: 18, gap: 12 }}>
          {post.category ? (
            <View style={{ alignSelf: 'flex-start', backgroundColor: colors.primary + '14', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
              <T bold size={11.5} color={colors.primary} style={{ lineHeight: 16 }}>
                {post.category}
              </T>
            </View>
          ) : null}
          <T bold size={22} style={{ lineHeight: 32 }}>
            {post.title}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F0ECE6' }}>
            <Avatar name={author} size={34} />
            <View style={{ flex: 1 }}>
              <T bold size={13}>
                {author}
              </T>
              {meta ? (
                <T muted size={11.5}>
                  {meta}
                </T>
              ) : null}
            </View>
          </View>
          {post.excerpt ? (
            <T size={15.5} color="#4B4339" style={{ lineHeight: 25 }}>
              {post.excerpt}
            </T>
          ) : null}
          <T recipe size={16} selectable>
            {post.content}
          </T>
        </View>
        {more.length > 0 ? (
          <View style={{ paddingHorizontal: 20, paddingTop: 26, gap: 10 }}>
            <T bold size={16}>
              আরও পড়ুন
            </T>
            {more.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => router.push(`/blog/${p.id}`)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  gap: 12,
                  alignItems: 'center',
                  padding: 8,
                  borderRadius: 16,
                  backgroundColor: pressed ? '#F6F3EE' : '#FBFAF7',
                  borderWidth: 1,
                  borderColor: '#EFEBE5',
                })}
              >
                <Pic uri={p.imageUrl} style={{ width: 84, height: 64, borderRadius: 12 }} />
                <View style={{ flex: 1, gap: 2 }}>
                  {p.category ? (
                    <T bold size={10.5} color={colors.primary} lines={1}>
                      {p.category}
                    </T>
                  ) : null}
                  <T bold size={13.5} lines={2} style={{ lineHeight: 20 }}>
                    {p.title}
                  </T>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#B8B1A6" />
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
      <FloatingBottomNav hidden={hidden} />
    </View>
  );
}
