import { Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { Empty, Loader, Pic, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { formatBengaliDate } from '../../lib/format';
import { FloatingBottomNav, useBottomSpace, useHideOnScroll } from '../../components/BottomBar';

export default function BlogDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { blogPosts, loaded } = useData();
  const { colors } = useAppTheme();
  const bottomSpace = useBottomSpace();
  const { hidden, onScroll } = useHideOnScroll();
  if (!loaded) return <Loader />;
  const post = blogPosts.find((p) => p.id === id);
  if (!post) return <Empty icon="newspaper-outline" title="লেখাটি পাওয়া যায়নি" />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.card }}>
      <ScrollView style={{ flex: 1 }} onScroll={onScroll} scrollEventThrottle={32} contentContainerStyle={{ paddingBottom: bottomSpace }}>
      <Stack.Screen options={{ title: post.title }} />
      <Pic uri={post.imageUrl} style={{ width: '100%', height: 230 }} />
      <View style={{ padding: 20, gap: 10 }}>
        <T muted size={12}>
          {[post.category, post.authorName, post.readTime, formatBengaliDate(post.createdAt)].filter(Boolean).join(' • ')}
        </T>
        <T bold size={22}>
          {post.title}
        </T>
        <T recipe size={16} selectable>
          {post.content}
        </T>
      </View>
      </ScrollView>
      <FloatingBottomNav hidden={hidden} />
    </View>
  );
}
