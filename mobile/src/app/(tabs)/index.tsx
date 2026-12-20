import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from '../../lib/nav';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { AppHeader } from '../../components/AppHeader';
import { CategoryStrip } from '../../components/CategoryStrip';
import { MoreCard, RecipeCard } from '../../components/RecipeCard';
import { RenewNotice } from '../../components/RenewNotice';
import { SearchBox } from '../../components/SearchBox';
import { Card, Empty, Loader, Pic, SectionTitle, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { useUi } from '../../context/UiContext';
import type { AppBanner, AppHomeSection } from '../../lib/appConfig';
import { openBannerLink } from '../../lib/links';
import { searchRecipes } from '../../lib/interest';
import { localStore } from '../../lib/localStore';
import { toBengaliDigits } from '../../lib/format';
import { AdBanner } from '../../components/AdBanner';

const DISMISSED_KEY = 'dismissed-notices';

export default function Home() {
  const { theme, colors, radius } = useAppTheme();
  const { recipes, categories, tips, blogPosts, loaded, error, errorKind, reload } = useData();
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
            <SectionTitle title={sec.title} bar={BAR.categories} />
            <CategoryStrip categories={list} />
          </View>
        );
      }
      case 'featured': {
        const list = recipes.filter((r) => r.isFeatured).slice(0, n);
        return list.length ? <Row key={sec.key} title={sec.title} list={list} wide bar={BAR.featured} /> : null;
      }
      case 'premium': {
        const list = recipes.filter((r) => r.isPremium).slice(0, n);
        return list.length ? <Row key={sec.key} title={sec.title} list={list} moreFilter="প্রিমিয়াম" moreLabel="আরও প্রিমিয়াম রেসিপি" bar={BAR.premium} /> : null;
      }
      case 'free': {
        const list = recipes.filter((r) => !r.isPremium).slice(0, n);
        return list.length ? <Row key={sec.key} title={sec.title} list={list} moreFilter="বিনামূল্যে" moreLabel="আরও ফ্রি রেসিপি" bar={BAR.free} /> : null;
      }
      case 'latest': {
        const list = recipes.slice(0, n);
        return list.length ? <LatestList key={sec.key} title={sec.title} list={list} /> : null;
      }
      case 'tips': {
        const list = tips.slice(0, n);
        if (!list.length) return null;
        return (
          <View key={sec.key}>
            <SectionTitle title={sec.title} bar={BAR.tips} action="সব টিপস" onAction={() => router.push('/tips')} />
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
            <SectionTitle title={sec.title} bar={BAR.blog} action="সব লেখা" onAction={() => router.push('/blog')} />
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); reload(); setTimeout(() => setRefreshing(false), 1200); }} />}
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
          <Empty
            icon={errorKind === 'busy' ? 'time-outline' : 'cloud-offline-outline'}
            title={errorKind === 'busy' ? 'রেসিপি আনতে একটু দেরি হচ্ছে' : 'রেসিপি আনা যাচ্ছে না'}
            text={
              errorKind === 'busy'
                ? 'সার্ভার এই মুহূর্তে ব্যস্ত। কিছুক্ষণ পর নিজে থেকেই আবার চেষ্টা হবে।'
                : 'ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।'
            }
            action={
              <Pressable
                onPress={reload}
                style={{ marginTop: 6, backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <Ionicons name="refresh" size={17} color="#FFF" />
                <T bold color="#FFF">আবার চেষ্টা করুন</T>
              </Pressable>
            }
          />
        ) : (
          <>
            <RenewNotice style={{ marginHorizontal: 16, marginTop: 14 }} />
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
            {theme.homeSections.map((sec, i) => (
              <React.Fragment key={sec.key}>
                {renderSection(sec)}
                {i === 2 ? <AdBanner /> : null}
              </React.Fragment>
            ))}
            <AdBanner />
          </>
        )}
      </ScrollView>
    </View>
  );
}

/** The coloured mark beside each home section's name, one colour per section. */
const BAR = {
  featured: '#E0A21B',
  categories: '#2E86DE',
  premium: '#8E44AD',
  free: '#1E9E4A',
  tips: '#F26B1D',
  blog: '#C2185B',
};

function Row({
  title,
  list,
  wide,
  moreFilter,
  moreLabel,
  bar,
}: {
  bar?: string;
  title: string;
  list: import('../../lib/types').Recipe[];
  wide?: boolean;
  moreFilter?: string;
  moreLabel?: string;
}) {
  const { setFilter } = useUi();
  const w = wide ? 260 : 170;
  const openMore = moreFilter
    ? () => {
        setFilter(moreFilter);
        router.navigate('/recipes');
      }
    : undefined;
  return (
    <View>
      <SectionTitle title={title} bar={bar} action={openMore ? 'সব দেখুন' : undefined} onAction={openMore} />
      <FlatList
        horizontal
        data={list}
        keyExtractor={(r) => r.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 6, gap: 12 }}
        renderItem={({ item }) => <RecipeCard recipe={item} width={w} layout={wide ? 'wide' : 'grid'} />}
        ListFooterComponent={openMore ? <MoreCard width={wide ? 150 : 130} label={moreLabel || 'আরও রেসিপি'} onPress={openMore} /> : undefined}
        ListFooterComponentStyle={{ marginLeft: 12 }}
      />
    </View>
  );
}

/** Newest recipes, one under another, then a button to the full recipe list. */
function LatestList({ title, list }: { title: string; list: import('../../lib/types').Recipe[] }) {
  const { colors } = useAppTheme();
  const { setFilter } = useUi();
  const openAll = () => {
    setFilter('সব');
    router.navigate({ pathname: '/recipes', params: { page: '1' } });
  };
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginTop: 24, marginBottom: 12, gap: 10 }}>
        <View style={{ width: 4, height: 22, borderRadius: 2, backgroundColor: colors.accent }} />
        <View style={{ flex: 1 }}>
          <T bold size={18}>
            {title}
          </T>
          <T muted size={12}>
            সবশেষে যোগ হওয়া রেসিপিগুলো
          </T>
        </View>
        <View style={{ backgroundColor: colors.accent + '14', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
          <T bold size={11.5} color={colors.accent}>
            নতুন
          </T>
        </View>
      </View>
      {list.map((r) => (
        <RecipeCard key={r.id} recipe={r} layout="list" />
      ))}
      <MoreRecipesButton onPress={openAll} />
    </View>
  );
}

/** The button under the newest recipes: a small centred pill between two thin lines. */
function MoreRecipesButton({ onPress }: { onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 8 }}>
      <View style={{ flex: 1, height: 1, backgroundColor: '#E9E5DE' }} />
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          height: 38,
          paddingLeft: 16,
          paddingRight: 5,
          borderRadius: 19,
          borderWidth: 1.5,
          borderColor: colors.primary + '33',
          backgroundColor: pressed ? colors.primary + '10' : '#FFFFFF',
          transform: [{ scale: pressed ? 0.97 : 1 }],
        })}
      >
        <T bold size={13} color={colors.primary} style={{ lineHeight: 18 }}>
          আরও রেসিপি দেখুন
        </T>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="arrow-forward" size={15} color="#FFF" />
        </View>
      </Pressable>
      <View style={{ flex: 1, height: 1, backgroundColor: '#E9E5DE' }} />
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
