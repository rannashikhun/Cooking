import { router } from '../../lib/nav';
import React from 'react';
import { FlatList, View } from 'react-native';
import { Card, Empty, Loader, Pic, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { sortByNewestCreatedAt } from '../../lib/service';
import { AdBanner } from '../../components/AdBanner';
import { FloatingBottomNav, useBottomSpace, useHideOnScroll } from '../../components/BottomBar';

export default function Blog() {
  const { blogPosts, loaded } = useData();
  const { colors, radius } = useAppTheme();
  const bottomSpace = useBottomSpace();
  const { hidden, onScroll } = useHideOnScroll();
  if (!loaded) return <Loader />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
      style={{ flex: 1, backgroundColor: colors.background }}
      onScroll={onScroll}
      scrollEventThrottle={32}
      data={sortByNewestCreatedAt(blogPosts)}
      keyExtractor={(p) => p.id}
      ListFooterComponent={<AdBanner style={{ marginHorizontal: 0 }} />}
      contentContainerStyle={{ padding: 16, paddingBottom: bottomSpace, gap: 14 }}
      renderItem={({ item }) => (
        <Card onPress={() => router.push(`/blog/${item.id}`)} style={{ padding: 0, overflow: 'hidden' }}>
          <Pic uri={item.imageUrl} style={{ width: '100%', height: 170, borderTopLeftRadius: radius, borderTopRightRadius: radius }} />
          <View style={{ padding: 14, gap: 6 }}>
            <T muted size={12}>
              {[item.category, item.readTime].filter(Boolean).join(' • ')}
            </T>
            <T bold size={16}>
              {item.title}
            </T>
            <T muted size={13} lines={3}>
              {item.excerpt}
            </T>
          </View>
        </Card>
      )}
      ListEmptyComponent={<Empty icon="newspaper-outline" title="এখনও কোনো লেখা নেই" />}
      />
      <FloatingBottomNav hidden={hidden} />
    </View>
  );
}
