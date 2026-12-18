import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { AppHeader } from '../../components/AppHeader';
import { CategoryStrip } from '../../components/CategoryStrip';
import { RecipeCard } from '../../components/RecipeCard';
import { SearchBox } from '../../components/SearchBox';
import { Card, Empty, Loader, Pic, SectionTitle, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import type { AppBanner, AppHomeSection } from '../../lib/appConfig';
import { openBannerLink } from '../../lib/links';
import { searchRecipes } from '../../lib/interest';
import { localStore } from '../../lib/localStore';
import { toBengaliDigits } from '../../lib/format';

const DISMISSED_KEY = 'dismissed-notices';

export default function Home() {
  const { theme, colors, radius } = useAppTheme();
  const { recipes, categories, tips, blogPosts, loaded, error } = useData();
  const { width } = useWindowDimensions();
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const results = useMemo(() => (q.trim() ? searchRecipes(recipes, q) : []), [recipes, q]);

  const [dismissed, setDismissed] = useState<string[]>(() => {
    try {
      return JSON.parse(localStore.getItem(DISMISSED_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const dismiss = (id: string) => {
    const next = [...dismissed, id].slice(-30);
    setDismissed(next);
    localStore.setItem(DISMISSED_KEY, JSON.stringify(next));
  };
  const notices = theme.notices.filter((n) => n.show && (n.title || n.text) && !dismissed.includes(n.id));
  const banners = theme.banners.filter((b) => b.show && (b.imageUrl || b.title || b.text));

  const renderSection = (sec: AppHomeSection) => {
    if (!sec.show) return null;
    const n = sec.count > 0 ? sec.count : 10;
    switch (sec.key) {
      case 'banners':
        return banners.length ? <BannerSlider key={sec.key} banners={banners} width={width} /> : null;
      case 'categories': {
        const list = categories.slice(0, sec.count > 0 ? sec.count : categories.length);
        if (!list.length) return null;
        return (
          <View key={sec.key}>
            <SectionTitle title={sec.title} />
            <CategoryStrip categories={list} />
          </View>
        );
      }
      case 'featured': {
        const list = recipes.filter((r) => r.isFeatured).slice(0, n);
        return list.length ? <Row key={sec.key} title={sec.title} list={list} wide /> : null;
      }
      case 'premium': {
        const list = recipes.filter((r) => r.isPremium).slice(0, n);
        return list.length ? <Row key={sec.key} title={sec.title} list={list} /> : null;
      }
      case 'latest': {
        const list = recipes.slice(0, n);
        return list.length ? <Row key={sec.key} title={sec.title} list={list} more /> : null;
      }
      case 'tips': {
        const list = tips.slice(0, n);
        if (!list.length) return null;
        return (
          <View key={sec.key}>
            <SectionTitle title={sec.title} action="সব টিপস" onAction={() => router.push('/tips')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
              {list.map((t) => (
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
      }
      case 'blog': {
        const list = blogPosts.slice(0, n);
        if (!list.length) return null;
        return (
          <View key={sec.key}>
            <SectionTitle title={sec.title} action="সব লেখা" onAction={() => router.push('/blog')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
              {list.map((p) => (
                <Card key={p.id} onPress={() => router.push(`/blog/${p.id}`)} style={{ width: 240, padding: 0, overflow: 'hidden' }}>
                  <Pic uri={p.imageUrl} style={{ width: '100%', height: 120, borderTopLeftRadius: radius, borderTopRightRadius: radius }} />
                  <View style={{ padding: 12, gap: 4 }}>
                    <T bold lines={2}>
                      {p.title}
                    </T>
                    <T muted size={12} lines={2}>
                      {p.excerpt}
                    </T>
                  </View>
                </Card>
              ))}
            </ScrollView>
          </View>
        );
      }
      default:
        return null;
    }
  };

  const toneColor = (tone: string) => (tone === 'warning' ? colors.accent : tone === 'offer' ? colors.gold : colors.primary);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); setTimeout(() => setRefreshing(false), 800); }} />}
      >
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <SearchBox value={q} onChangeText={setQ} placeholder="কোন রেসিপি খুঁজছেন?" />
        </View>

        {q.trim() ? (
          <View style={{ paddingTop: 12 }}>
            <T muted size={12.5} style={{ paddingHorizontal: 18, marginBottom: 8 }}>
              “{q.trim()}” খুঁজে {toBengaliDigits(results.length)}টি রেসিপি পাওয়া গেছে
            </T>
            {results.length ? (
              results.slice(0, 40).map((r) => <RecipeCard key={r.id} recipe={r} layout="list" />)
            ) : (
              <Empty icon="search-outline" title="কোনো রেসিপি পাওয়া যায়নি" text="অন্য শব্দ দিয়ে খুঁজে দেখুন।" />
            )}
          </View>
        ) : !loaded ? (
          <Loader label="রেসিপি আসছে..." />
        ) : error && recipes.length === 0 ? (
          <Empty icon="cloud-offline-outline" title="ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না" text="সংযোগ চালু করে আবার চেষ্টা করুন।" />
        ) : (
          <>
            {notices.map((nt) => (
              <View
                key={nt.id}
                style={{ marginHorizontal: 16, marginTop: 14, backgroundColor: toneColor(nt.tone) + '14', borderColor: toneColor(nt.tone) + '55', borderWidth: 1, borderRadius: radius, padding: 12, flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}
              >
                <Ionicons name={nt.tone === 'warning' ? 'alert-circle' : nt.tone === 'offer' ? 'pricetag' : 'megaphone'} size={18} color={toneColor(nt.tone)} style={{ marginTop: 3 }} />
                <View style={{ flex: 1 }}>
                  {nt.title ? <T bold size={14}>{nt.title}</T> : null}
                  {nt.text ? <T size={13}>{nt.text}</T> : null}
                </View>
                <Pressable onPress={() => dismiss(nt.id)} hitSlop={10}>
                  <Ionicons name="close" size={18} color={colors.muted} />
                </Pressable>
              </View>
            ))}
            {theme.homeSections.map(renderSection)}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Row({ title, list, wide, more }: { title: string; list: import('../../lib/types').Recipe[]; wide?: boolean; more?: boolean }) {
  return (
    <View>
      <SectionTitle title={title} action={more ? 'আরও' : undefined} onAction={more ? () => router.navigate('/recipes') : undefined} />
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

function BannerSlider({ banners, width }: { banners: AppBanner[]; width: number }) {
  const { colors, radius, theme } = useAppTheme();
  const [index, setIndex] = useState(0);
  const w = width - 32;
  const h = Math.round((w * 9) / 16);
  return (
    <View style={{ marginTop: 14 }}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        snapToInterval={w + 12}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / (w + 12)))}
      >
        {banners.map((b) => (
          <Pressable key={b.id} onPress={() => openBannerLink(b.linkType, b.linkValue, theme.purchasesEnabled)} disabled={b.linkType === 'none'}>
            <View style={{ width: w, height: h, borderRadius: radius, overflow: 'hidden', backgroundColor: colors.primary }}>
              {b.imageUrl ? <Pic uri={b.imageUrl} style={{ position: 'absolute', width: w, height: h }} /> : null}
              {b.title || b.text ? (
                <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: b.imageUrl ? 'rgba(0,0,0,0.42)' : 'transparent' }}>
                  {b.title ? (
                    <T bold size={18} color="#FFF" lines={2}>
                      {b.title}
                    </T>
                  ) : null}
                  {b.text ? (
                    <T size={13} color="#FFFFFFDD" lines={2}>
                      {b.text}
                    </T>
                  ) : null}
                </View>
              ) : null}
            </View>
          </Pressable>
        ))}
      </ScrollView>
      {banners.length > 1 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 }}>
          {banners.map((b, i) => (
            <View key={b.id} style={{ width: i === index ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === index ? colors.primary : '#D1D5DB' }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}
