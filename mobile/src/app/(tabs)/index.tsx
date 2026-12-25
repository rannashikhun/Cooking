import { Ionicons } from '@expo/vector-icons';
import { router } from '../../lib/nav';
import React, { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { AppHeader } from '../../components/AppHeader';
import { useBottomSpace, useTabBarScroll } from '../../components/BottomBar';
import { BlogMini, CategoryCircles, FeaturedCarousel, HomeHero, RecentRow, SectionHead, TipMini, openRecipesWith } from '../../components/HomeParts';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useAuth } from '../../context/AuthContext';
import { getLocalRecipeHistory } from '../../lib/service';
import { MoreCard, RecipeCard } from '../../components/RecipeCard';
import { Pagination } from '../../components/Pagination';
import { DataError } from '../../components/DataError';
import { Empty, Loader, Pic, T } from '../../components/ui';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { useUi } from '../../context/UiContext';
import type { AppBanner, AppHomeSection } from '../../lib/appConfig';
import type { Recipe } from '../../lib/types';
import { openBannerLink } from '../../lib/links';
import { searchRecipes } from '../../lib/interest';
import { localStore } from '../../lib/localStore';
import { toBengaliDigits } from '../../lib/format';
import { LOOK, pageBg } from '../../lib/look';
import { AdBanner } from '../../components/AdBanner';

const DISMISSED_KEY = 'dismissed-notices';

/**
 * The home page, laid out like the website's home: a welcome card with the
 * search, then the sections the admin app turns on, in its order.
 */
export default function Home() {
  const { theme, colors } = useAppTheme();
  const bottomSpace = useBottomSpace(true);
  const onBarScroll = useTabBarScroll();
  const { recipes, categories, tips, blogPosts, loaded, error, reload } = useData();
  const { setFilter, openMenu } = useUi();
  const { width } = useWindowDimensions();
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const results = useMemo(() => (q.trim() ? searchRecipes(recipes, q) : []), [recipes, q]);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const latestY = useRef(0);
  const [latestPage, setLatestPage] = useState(1);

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
  const tipCats = useMemo(() => [...new Set(tips.map((t) => t.category).filter(Boolean))], [tips]);
  const activeCats = categories.filter((c) => c.isActive !== false);
  const { user } = useAuth();
  const recent = useMemo(() => {
    if (!user) return [];
    const seen = new Map<string, number>();
    for (const e of [...(user.viewedHistory || []), ...getLocalRecipeHistory(user.uid)]) {
      if (!e?.recipeId) continue;
      seen.set(e.recipeId, Math.max(seen.get(e.recipeId) || 0, Number(e.viewedAt) || 0));
    }
    return [...seen.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => recipes.find((r) => r.id === id))
      .filter((r): r is Recipe => Boolean(r))
      .slice(0, 8);
  }, [user, recipes]);

  const openAll = (filter: string) => {
    setFilter(filter);
    openRecipesWith('');
  };

  const renderSection = (sec: AppHomeSection) => {
    if (!sec.show) return null;
    const n = sec.count > 0 ? sec.count : 10;
    switch (sec.key) {
      case 'banners':
        return banners.length ? <BannerSlider key={sec.key} banners={banners} width={width} /> : null;
      case 'categories': {
        if (!activeCats.length) return null;
        return (
          <View key={sec.key}>
            <SectionHead title={sec.title} sub="পছন্দের ধরন বেছে নিন" icon="shape-outline" tint="#2E6FD8" soft="#E8F0FD" onAction={() => openMenu('cats')} />
            <CategoryCircles categories={activeCats} recipes={recipes} limit={sec.count} />
          </View>
        );
      }
      case 'featured': {
        const list = recipes.filter((r) => r.isFeatured).slice(0, n);
        if (!list.length) return null;
        return (
          <View key={sec.key}>
            <SectionHead title={sec.title} sub="আজ রান্না করার মতো সেরা কয়েকটি" icon="star-four-points" tint={LOOK.orange} soft={LOOK.orangeSoft} onAction={() => openRecipesWith('popular')} />
            <FeaturedCarousel list={list} width={width} />
          </View>
        );
      }
      case 'premium': {
        const list = recipes.filter((r) => r.isPremium).slice(0, n);
        if (!list.length) return null;
        const more = () => (theme.showPremiumTab ? router.navigate('/premium') : openRecipesWith('premium'));
        return (
          <View key={sec.key} style={{ marginTop: 26, marginHorizontal: 10, borderRadius: 26, backgroundColor: '#2A1C10', borderWidth: 1, borderColor: '#5C4320', overflow: 'hidden', paddingBottom: 18 }}>
            <Svg style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
              <Defs>
                <RadialGradient id="homePremiumGlow" cx="0.95" cy="0" r="0.75">
                  <Stop offset="0" stopColor="#E9B949" stopOpacity="0.32" />
                  <Stop offset="1" stopColor="#E9B949" stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#homePremiumGlow)" />
            </Svg>
            <View style={{ height: 3, backgroundColor: '#E9B949', opacity: 0.85 }} />
            <SectionHead dark title={sec.title} sub="একটি ছোট বিজ্ঞাপন দেখে খুলে নিন" icon="crown" tint="#F3C969" soft="rgba(243,201,105,0.14)" inset={14} onAction={more} />
            <RecipeRow list={list} onMore={more} moreLabel="আরও প্রিমিয়াম রেসিপি" inset={14} gold />
          </View>
        );
      }
      case 'free': {
        const list = recipes.filter((r) => !r.isPremium).slice(0, n);
        if (!list.length) return null;
        return (
          <View key={sec.key}>
            <SectionHead title={sec.title} sub="কোনো বিজ্ঞাপন ছাড়াই সরাসরি দেখুন" icon="leaf" tint="#1E7B34" soft={LOOK.greenSoft} onAction={() => openRecipesWith('free')} />
            <RecipeRow list={list} onMore={() => openRecipesWith('free')} moreLabel="আরও ফ্রি রেসিপি" />
          </View>
        );
      }
      case 'latest': {
        if (!recipes.length) return null;
        // Eleven to a page (their ask, Dec 25): one big card, then five rows of two.
        const size = 11;
        const pages = Math.max(1, Math.ceil(recipes.length / size));
        const page = Math.min(latestPage, pages);
        const list = recipes.slice((page - 1) * size, page * size);
        return (
          <View key={sec.key} onLayout={(e) => (latestY.current = e.nativeEvent.layout.y)}>
            <SectionHead title={sec.title} sub="সবশেষে যোগ হওয়া রেসিপিগুলো" icon="fire" tint="#C2410C" soft="#FDECEA" onAction={() => openAll('সব')} />
            <Grid list={list} width={width} />
            <Pagination
              page={page}
              totalPages={pages}
              total={recipes.length}
              unit="রেসিপি"
              onChange={(p) => {
                setLatestPage(p);
                requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: Math.max(0, latestY.current - 8), animated: true }));
              }}
            />
          </View>
        );
      }
      case 'tips': {
        const list = tips.slice(0, n);
        if (!list.length) return null;
        return (
          <View key={sec.key}>
            <SectionHead title={sec.title} sub="রান্নাঘরের ছোট ছোট কৌশল" icon="lightbulb-on-outline" tint="#C77700" soft="#FFF3D6" action="সব টিপস" onAction={() => router.push('/tips')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 6, gap: 12 }}>
              {list.map((t) => (
                <TipMini key={t.id} tip={t} order={tipCats} />
              ))}
            </ScrollView>
          </View>
        );
      }
      case 'blog': {
        const list = blogPosts.slice(0, n);
        return (
          <View key={sec.key}>
            <SectionHead title={sec.title} sub="রান্না নিয়ে পড়ার মতো লেখা" icon="book-open-page-variant-outline" tint="#B0306A" soft="#FCE8F1" action="সব লেখা" onAction={() => router.push('/blog')} />
            {list.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 6, gap: 12 }}>
                {list.map((p) => (
                  <BlogMini key={p.id} post={p} />
                ))}
              </ScrollView>
            ) : (
              <BlogInvite />
            )}
          </View>
        );
      }
      default:
        return null;
    }
  };

  // The blog row always comes right after the tips row (their ask, Dec 25).
  const homeSections = useMemo(() => {
    const blog = theme.homeSections.find((x) => x.key === 'blog');
    const rest = theme.homeSections.filter((x) => x.key !== 'blog');
    const b: AppHomeSection = { key: 'blog', title: blog?.title || 'রান্নার ব্লগ', show: true, count: blog?.count || 5 };
    const at = rest.findIndex((x) => x.key === 'tips');
    if (at >= 0) rest.splice(at + 1, 0, b);
    else rest.push(b);
    return rest;
  }, [theme.homeSections]);

  const toneColor = (tone: string) => (tone === 'warning' ? colors.accent : tone === 'offer' ? LOOK.gold : colors.primary);

  return (
    <View style={{ flex: 1, backgroundColor: pageBg(colors.background) }}>
      <AppHeader />
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: bottomSpace }}
        onScroll={onBarScroll}
        scrollEventThrottle={32}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); reload(); setTimeout(() => setRefreshing(false), 1200); }} />}
      >
        <HomeHero q={q} onChangeQ={setQ} recipeCount={recipes.length} categoryCount={activeCats.length} tipCount={tips.length} />

        {q.trim() ? (
          <View style={{ paddingTop: 14 }}>
            <T size={13} color={LOOK.muted} style={{ paddingHorizontal: 18, marginBottom: 8 }}>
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
          <DataError />
        ) : (
          <>
            {notices.map((nt) => (
              <View
                key={nt.id}
                style={{ marginHorizontal: 16, marginTop: 14, backgroundColor: '#FFFFFF', borderColor: toneColor(nt.tone) + '40', borderWidth: 1, borderLeftWidth: 4, borderLeftColor: toneColor(nt.tone), borderRadius: 16, padding: 12, flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}
              >
                <Ionicons name={nt.tone === 'warning' ? 'alert-circle' : nt.tone === 'offer' ? 'pricetag' : 'megaphone'} size={18} color={toneColor(nt.tone)} style={{ marginTop: 3 }} />
                <View style={{ flex: 1 }}>
                  {nt.title ? <T bold size={14} color={LOOK.ink}>{nt.title}</T> : null}
                  {nt.text ? <T size={13} color={LOOK.muted}>{nt.text}</T> : null}
                </View>
                <Pressable onPress={() => dismiss(nt.id)} hitSlop={10}>
                  <Ionicons name="close" size={18} color={LOOK.muted} />
                </Pressable>
              </View>
            ))}
            <RecentRow list={recent} />
            {homeSections.map((sec, i) => (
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

/** A sideways row of recipe cards (whole 16:9 thumbnails), ending with a card that opens the rest. */
function RecipeRow({ list, onMore, moreLabel, inset = 16, gold }: { list: Recipe[]; onMore: () => void; moreLabel: string; inset?: number; gold?: boolean }) {
  return (
    <FlatList
      horizontal
      data={list}
      keyExtractor={(r) => r.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: inset, paddingBottom: 8, gap: 12 }}
      renderItem={({ item }) => <RecipeCard recipe={item} width={232} layout="grid" frame={gold ? 'gold' : undefined} />}
      ListFooterComponent={<MoreCard width={124} label={moreLabel} onPress={onMore} dark={gold} />}
      ListFooterComponentStyle={{ marginLeft: 12 }}
    />
  );
}

/**
 * The newest recipes: the first one on each page as a big card, the rest two
 * side by side (three on wide screens). All photos are 16:9, so the whole
 * thumbnail shows.
 */
function Grid({ list, width }: { list: Recipe[]; width: number }) {
  const cols = width >= 720 ? 3 : 2;
  const [lead, ...rest] = list;
  const rows: Recipe[][] = [];
  for (let i = 0; i < rest.length; i += cols) rows.push(rest.slice(i, i + cols));
  return (
    <View>
      {lead ? (
        <View style={{ marginHorizontal: -4 }}>
          <RecipeCard recipe={lead} layout="feature" />
        </View>
      ) : null}
      <View style={{ paddingHorizontal: 12, gap: 12 }}>
        {rows.map((row, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
            {row.map((r) => (
              <RecipeCard key={r.id} recipe={r} layout="tile" />
            ))}
            {row.length < cols ? Array.from({ length: cols - row.length }).map((_, k) => <View key={`e${k}`} style={{ flex: 1 }} />) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

/** The admin's banners, one at a time, with the site's orange dots under them. */
function BannerSlider({ banners, width }: { banners: AppBanner[]; width: number }) {
  const { colors } = useAppTheme();
  const [index, setIndex] = useState(0);
  const w = width - 32;
  const h = Math.round((w * 9) / 16);
  return (
    <View style={{ marginTop: 18 }}>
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
          <Pressable key={b.id} onPress={() => openBannerLink(b.linkType, b.linkValue)} disabled={b.linkType === 'none'}>
            <View style={{ width: w, height: h, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.primary }}>
              {b.imageUrl ? <Pic uri={b.imageUrl} style={{ position: 'absolute', width: w, height: h }} /> : null}
              {b.title || b.text ? (
                <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: b.imageUrl ? 'rgba(20,12,4,0.5)' : 'transparent' }}>
                  {b.title ? (
                    <T display size={19} color="#FFF" lines={2} style={{ lineHeight: 29 }}>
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
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 }}>
          {banners.map((b, i) => (
            <View key={b.id} style={{ width: i === index ? 20 : 7, height: 7, borderRadius: 4, backgroundColor: i === index ? LOOK.orange : '#E8D9C6' }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** When there are no blog posts yet: one card that opens the blog page. */
function BlogInvite() {
  return (
    <Pressable
      onPress={() => router.push('/blog')}
      style={({ pressed }) => ({ marginHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F3D3E2', transform: [{ scale: pressed ? 0.985 : 1 }] })}
    >
      <View style={{ width: 50, height: 50, borderRadius: 17, backgroundColor: '#FCE8F1', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="reader-outline" size={24} color="#B0306A" />
      </View>
      <View style={{ flex: 1 }}>
        <T bold size={15} color={LOOK.ink}>
          রান্নার ব্লগ পড়ুন
        </T>
        <T size={12} color={LOOK.muted}>
          রান্না, বাজার আর ঘরোয়া খাবার নিয়ে লেখা
        </T>
      </View>
      <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#FCE8F1', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="arrow-forward" size={16} color="#B0306A" />
      </View>
    </Pressable>
  );
}
