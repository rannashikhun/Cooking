import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlanCard } from '../../components/PlanCard';
import { CategoryBubble, RecipeCard } from '../../components/RecipeCard';
import { Button, Card, Empty, Loader, Pic, SectionTitle, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import type { HomeSectionKey } from '../../lib/appTheme';
import { openAppLink } from '../../lib/links';

export default function Home() {
  const { theme, colors, radius } = useAppTheme();
  const { recipes, categories, plans, tips, loaded, error } = useData();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [refreshing, setRefreshing] = useState(false);

  const featured = useMemo(() => recipes.filter((r) => r.isFeatured).slice(0, 8), [recipes]);
  const premium = useMemo(() => recipes.filter((r) => r.isPremium).slice(0, 10), [recipes]);
  const popular = useMemo(
    () => [...recipes].sort((a, b) => (b.ratingCount || 0) - (a.ratingCount || 0)).slice(0, 10),
    [recipes]
  );
  const latest = recipes.slice(0, theme.home.feedCount);
  const cardW = (width - 16 * 2 - 12) / 2;

  const renderSection = (key: HomeSectionKey) => {
    switch (key) {
      case 'notice':
        if (!theme.notice.show || !theme.notice.text) return null;
        return (
          <View key={key} style={{ marginHorizontal: 16, marginTop: 14, backgroundColor: colors.gold + '22', borderColor: colors.gold, borderWidth: 1, borderRadius: radius, padding: 12, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Ionicons name="megaphone" size={18} color={colors.gold} />
            <T size={13} style={{ flex: 1 }}>
              {theme.notice.text}
            </T>
          </View>
        );
      case 'banner':
        if (!theme.banner.show) return null;
        return (
          <Card key={key} style={{ marginHorizontal: 16, marginTop: 14, overflow: 'hidden' }}>
            {theme.banner.imageUrl ? <Pic uri={theme.banner.imageUrl} style={{ width: '100%', height: 160 }} /> : null}
            <View style={{ padding: 14, gap: 6 }}>
              {theme.banner.title ? <T bold size={18}>{theme.banner.title}</T> : null}
              {theme.banner.text ? <T muted>{theme.banner.text}</T> : null}
              <Button title={theme.banner.buttonText} small style={{ alignSelf: 'flex-start', marginTop: 4 }} onPress={() => openAppLink(theme.banner.link)} />
            </View>
          </Card>
        );
      case 'categories':
        if (categories.length === 0) return null;
        return (
          <View key={key}>
            <SectionTitle title="ক্যাটাগরি" action="সব রেসিপি" onAction={() => router.push('/recipes')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 10, gap: 4 }}>
              {categories.map((c) => (
                <CategoryBubble key={c.id} category={c} onPress={() => router.push(`/category/${encodeURIComponent(c.name)}`)} />
              ))}
            </ScrollView>
          </View>
        );
      case 'featured':
        return featured.length ? <Row key={key} title="বাছাইকৃত রেসিপি" list={featured} wide /> : null;
      case 'premium':
        return premium.length ? <Row key={key} title="প্রিমিয়াম রেসিপি" list={premium} /> : null;
      case 'popular':
        return popular.length ? <Row key={key} title="জনপ্রিয় রেসিপি" list={popular} /> : null;
      case 'new':
        if (!latest.length) return null;
        return (
          <View key={key}>
            <SectionTitle title={theme.home.feedTitle} action="আরও" onAction={() => router.push('/recipes')} />
            {theme.home.cardStyle === 'list' ? (
              latest.map((r) => <RecipeCard key={r.id} recipe={r} layout="list" />)
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: 16 }}>
                {latest.map((r) => (
                  <RecipeCard key={r.id} recipe={r} width={cardW} />
                ))}
              </View>
            )}
          </View>
        );
      case 'tips':
        if (!tips.length) return null;
        return (
          <View key={key}>
            <SectionTitle title="রান্নার টিপস" action="সব টিপস" onAction={() => router.push('/tips')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
              {tips.slice(0, 8).map((t) => (
                <Card key={t.id} onPress={() => router.push(`/tips/${t.id}`)} style={{ width: 230, padding: 14, gap: 6 }}>
                  <T bold size={12} color={colors.accent}>
                    {t.category}
                  </T>
                  <T bold lines={2}>
                    {t.title}
                  </T>
                  <T muted size={13} lines={3}>
                    {t.summary}
                  </T>
                </Card>
              ))}
            </ScrollView>
          </View>
        );
      case 'plans':
        if (!plans.length) return null;
        return (
          <View key={key}>
            <SectionTitle title="প্ল্যান ও মূল্য" action="বিস্তারিত" onAction={() => router.push('/plans')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
              {plans.map((p) => (
                <PlanCard key={p.id} plan={p} compact />
              ))}
            </ScrollView>
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: 30 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); setTimeout(() => setRefreshing(false), 800); }} />}
    >
      <View style={{ backgroundColor: colors.primary, paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 18, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {theme.logoUrl ? (
            <Pic uri={theme.logoUrl} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFF' }} contentFit="contain" />
          ) : (
            <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF22', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="restaurant" size={22} color="#FFF" />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <T bold size={20} color="#FFF">
              {theme.appName}
            </T>
            {theme.tagline ? (
              <T size={12} color="#FFFFFFCC" lines={1}>
                {theme.tagline}
              </T>
            ) : null}
          </View>
          {!user ? (
            <Pressable onPress={() => router.push('/login')} style={{ backgroundColor: '#FFFFFF22', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}>
              <T bold size={12} color="#FFF">
                লগইন
              </T>
            </Pressable>
          ) : null}
        </View>
        <Pressable
          onPress={() => router.push('/recipes')}
          style={{ marginTop: 14, backgroundColor: '#FFF', borderRadius: 14, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, gap: 8 }}
        >
          <Ionicons name="search" size={18} color={colors.muted} />
          <T muted>কোন রেসিপি খুঁজছেন?</T>
        </Pressable>
      </View>

      {!loaded ? (
        <Loader label="রেসিপি আসছে..." />
      ) : error && recipes.length === 0 ? (
        <Empty icon="cloud-offline-outline" title="ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না" text="সংযোগ চালু করে আবার চেষ্টা করুন।" />
      ) : (
        theme.home.sections.map(renderSection)
      )}
    </ScrollView>
  );
}

function Row({ title, list, wide }: { title: string; list: import('../../lib/types').Recipe[]; wide?: boolean }) {
  return (
    <View>
      <SectionTitle title={title} />
      <FlatList
        horizontal
        data={list}
        keyExtractor={(r) => r.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        renderItem={({ item }) => <RecipeCard recipe={item} width={wide ? 260 : 170} layout={wide ? 'wide' : 'grid'} />}
      />
    </View>
  );
}
