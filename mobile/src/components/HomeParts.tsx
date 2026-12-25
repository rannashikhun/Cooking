import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { PixelRatio, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useUi } from '../context/UiContext';
import { toBengaliDigits } from '../lib/format';
import { CARD_SHADOW, LOOK, SOFT_TINTS } from '../lib/look';
import { router } from '../lib/nav';
import { recordCategoryInterestClick } from '../lib/service';
import type { BlogPost, CookingTip, Recipe, RecipeCategory } from '../lib/types';
import { CategoryIcon } from './CategoryIcon';
import { RecipeCard } from './RecipeCard';
import { TipThumb, tipToneFor } from './TipLook';
import { Pic, T } from './ui';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { openRecipe } from '../lib/premiumGate';

type MciName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Opens the রেসিপি tab with one of its own chips turned on. */
export function openRecipesWith(opt: 'quick' | 'free' | 'premium' | 'popular' | 'new' | '') {
  router.navigate({ pathname: '/recipes', params: { opt, t: String(Date.now()) } });
}

/**
 * A home section's heading: a small coloured icon, the name in the site's
 * heading font with a short orange stroke under it, an optional line, and a
 * round arrow on the right that opens the full list. `dark` is for the
 * premium panel.
 */
export function SectionHead({
  title,
  sub,
  icon,
  tint,
  soft,
  action = 'সব দেখুন',
  onAction,
  inset = 16,
  dark,
}: {
  title: string;
  sub?: string;
  icon: MciName;
  tint: string;
  soft: string;
  action?: string;
  onAction?: () => void;
  inset?: number;
  dark?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: inset, marginTop: 28, marginBottom: 14, gap: 11 }}>
      <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: soft, alignItems: 'center', justifyContent: 'center', borderWidth: dark ? 1 : 0, borderColor: tint + '55' }}>
        <MaterialCommunityIcons name={icon} size={21} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <T display size={19} color={dark ? '#FFF4DA' : LOOK.ink} lines={1} style={{ lineHeight: 29 }}>
          {title}
        </T>
        {sub ? (
          <T size={12} color={dark ? '#CDB78F' : LOOK.muted} lines={1} style={{ marginTop: -3 }}>
            {sub}
          </T>
        ) : null}
      </View>
      {onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          accessibilityLabel={`${title}: ${action}`}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.7 : 1 })}
        >
          <T bold size={12.5} color={dark ? '#F3C969' : LOOK.orange}>
            {action}
          </T>
          <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: dark ? '#F3C969' : LOOK.orange, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="arrow-forward" size={14} color={dark ? '#2A1D10' : '#FFFFFF'} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Each question is one line; HeroAsk shrinks it to fit the width, so it never wraps. */
function greeting(): { hello: string; ask: string } {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { hello: 'শুভ সকাল', ask: 'সকালের নাস্তায় আজ কী বানাবেন?' };
  if (h >= 12 && h < 16) return { hello: 'শুভ দুপুর', ask: 'দুপুরের খাবারে আজ কী রান্না হবে?' };
  if (h >= 16 && h < 18) return { hello: 'শুভ বিকেল', ask: 'বিকেলের নাস্তায় মজার কিছু হোক!' };
  if (h >= 18 && h < 21) return { hello: 'শুভ সন্ধ্যা', ask: 'রাতের খাবারে আজ কী রান্না করবেন?' };
  return { hello: 'শুভ রাত্রি', ask: 'কাল কী রান্না করবেন? আজই দেখে রাখুন' };
}

/**
 * The home question on a single line. A hidden copy measures the text at full
 * size, and the shown copy gets a font size that fits the width it has. This
 * works the same on phones and in the browser preview (where
 * adjustsFontSizeToFit does nothing).
 *
 * Two things made the night line lose its last letters on Android, so both are
 * allowed for here:
 * - Android rounds a font's pixel size UP to a whole pixel, so the shown text
 *   can come out a little wider than the measured ratio says. We keep a 4%
 *   margin and one extra pixel for that, and the last Bangla letter's ink.
 * - The old 13px floor ignored the phone's own font size setting: with large
 *   text on a small phone the floor won and the line overflowed. There is no
 *   such floor now (both copies scale alike, so the ratio always fits), and on
 *   phones adjustsFontSizeToFit is a second guard if anything still overflows.
 */
function HeroAsk({ text, color = LOOK.ink, padRight = 44 }: { text: string; color?: string; padRight?: number }) {
  const FULL = 21;
  const [box, setBox] = useState(0);
  const [natural, setNatural] = useState(0);
  let size = FULL;
  if (box > 0 && natural > 0) {
    const room = box * 0.96 - 2;
    const fit = (FULL * room) / natural - 1 / PixelRatio.get();
    size = Math.max(5, Math.min(FULL, Math.floor(fit * 10) / 10));
  }
  const style = { fontFamily: 'NotoSerifBengali_700Bold', color } as const;
  return (
    <View style={{ paddingRight: padRight }}>
      <View style={{ width: '100%' }} onLayout={(e) => setBox(e.nativeEvent.layout.width)}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit={Platform.OS !== 'web'}
          minimumFontScale={0.5}
          style={[style, { fontSize: size, lineHeight: Math.round(size * 1.48), paddingRight: 2 }]}
        >
          {text}
        </Text>
      </View>
      {/* Hidden full-size copy, only to measure the text's natural width */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 2000, opacity: 0 }} aria-hidden>
        <Text
          style={[style, { fontSize: FULL, lineHeight: 31, alignSelf: 'flex-start' }]}
          onLayout={(e) => setNatural(e.nativeEvent.layout.width)}
        >
          {text}
        </Text>
      </View>
    </View>
  );
}

/**
 * The top of the home page: a deep green card in the app's own colours (set
 * in the admin software) with a warm orange glow, the greeting, the
 * time-of-day question in white, the search, and a few numbers. Under it a
 * white card floats half over the green with four quick ways in.
 */
export function HomeHero({
  q,
  onChangeQ,
  recipeCount,
  categoryCount,
  tipCount,
}: {
  q: string;
  onChangeQ: (t: string) => void;
  recipeCount: number;
  categoryCount: number;
  tipCount: number;
}) {
  const { theme, font, colors } = useAppTheme();
  const { user } = useAuth();
  const g = greeting();
  const firstName = (user?.displayName || '').trim().split(/\s+/)[0] || '';
  const top = colors.primary || LOOK.green;
  const bottom = colors.primaryDark || '#143A1B';
  const quick: { label: string; icon: MciName; tint: string; soft: string; go: () => void }[] = [
    { label: '৩০ মিনিটে', icon: 'timer-outline', tint: LOOK.orange, soft: LOOK.orangeSoft, go: () => openRecipesWith('quick') },
    { label: 'ফ্রি রেসিপি', icon: 'leaf', tint: '#1E7B34', soft: LOOK.greenSoft, go: () => openRecipesWith('free') },
    {
      label: 'প্রিমিয়াম',
      icon: 'crown',
      tint: LOOK.gold,
      soft: LOOK.goldSoft,
      go: () => (theme.showPremiumTab ? router.navigate('/premium') : openRecipesWith('premium')),
    },
    { label: 'রান্নার টিপস', icon: 'lightbulb-on-outline', tint: '#2E86DE', soft: '#E8F1FB', go: () => router.push('/tips') },
  ];
  return (
    <View>
      <View style={{ marginHorizontal: 12, marginTop: 12, borderRadius: 28, overflow: 'hidden', backgroundColor: top }}>
        {/* Green fade, an orange glow and faint kitchen things in the background */}
        <Svg style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
          <Defs>
            <LinearGradient id="homeHeroBg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={top} stopOpacity="1" />
              <Stop offset="1" stopColor={bottom} stopOpacity="1" />
            </LinearGradient>
            <RadialGradient id="homeHeroGlow" cx="0.92" cy="0.05" r="0.6">
              <Stop offset="0" stopColor="#F76707" stopOpacity="0.55" />
              <Stop offset="1" stopColor="#F76707" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#homeHeroBg)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#homeHeroGlow)" />
        </Svg>
        <View pointerEvents="none" style={{ position: 'absolute', right: -6, top: 8, opacity: 0.16 }}>
          <MaterialCommunityIcons name="pot-steam-outline" size={78} color="#FFFFFF" />
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', right: 84, top: 64, opacity: 0.1, transform: [{ rotate: '-18deg' }] }}>
          <MaterialCommunityIcons name="chili-mild" size={30} color="#FFFFFF" />
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', left: -14, bottom: 34, opacity: 0.08, transform: [{ rotate: '24deg' }] }}>
          <MaterialCommunityIcons name="leaf" size={64} color="#FFFFFF" />
        </View>

        <View style={{ paddingHorizontal: 18, paddingTop: 16, paddingBottom: 50, gap: 6 }}>
          <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' }}>
            <MaterialCommunityIcons name="hand-wave" size={13} color="#FFD3A8" />
            <T bold size={12} color="#FFE9D2" lines={1}>
              {firstName ? `${g.hello}, ${firstName}` : g.hello}
            </T>
          </View>
          <HeroAsk text={g.ask} color="#FFFFFF" padRight={40} />
          <T size={13} color="rgba(255,255,255,0.8)" style={{ marginTop: -2, paddingRight: 40 }}>
            {theme.tagline || 'ঘরে বসে সহজে রান্না শিখুন'}
          </T>

          {/* Search */}
          <View
            style={{
              marginTop: 10,
              flexDirection: 'row',
              alignItems: 'center',
              height: 52,
              borderRadius: 18,
              backgroundColor: '#FFFFFF',
              paddingLeft: 15,
              paddingRight: 6,
              gap: 8,
              shadowColor: '#000',
              shadowOpacity: 0.18,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 6 },
              elevation: 4,
            }}
          >
            <Ionicons name="search" size={19} color={LOOK.orange} />
            <TextInput
              value={q}
              onChangeText={onChangeQ}
              placeholder="যেমন: ডিম, পরোটা, মাছ ভাজা..."
              placeholderTextColor="#B5A48F"
              returnKeyType="search"
              style={{ flex: 1, fontFamily: font.regular, fontSize: 14.5, color: LOOK.ink, paddingVertical: 0, height: 50 }}
            />
            {q ? (
              <Pressable onPress={() => onChangeQ('')} hitSlop={8} accessibilityLabel="খোঁজা মুছুন" style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: '#F3E9DC', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={18} color={LOOK.muted} />
              </Pressable>
            ) : (
              <View style={{ height: 40, paddingHorizontal: 15, borderRadius: 13, backgroundColor: LOOK.orange, alignItems: 'center', justifyContent: 'center' }}>
                <T bold size={13.5} color="#FFFFFF">
                  খুঁজুন
                </T>
              </View>
            )}
          </View>

          {/* Numbers */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 10 }}>
            <Stat icon="book-open-page-variant-outline" value={recipeCount} label="রেসিপি" />
            <Stat icon="shape-outline" value={categoryCount} label="ক্যাটাগরি" />
            <Stat icon="lightbulb-on-outline" value={tipCount} label="টিপস" />
          </View>
        </View>
      </View>

      {/* Quick ways in, floating half over the green card */}
      <View
        style={[
          {
            marginHorizontal: 24,
            marginTop: -32,
            borderRadius: 22,
            backgroundColor: '#FFFFFF',
            borderWidth: 1,
            borderColor: LOOK.line,
            flexDirection: 'row',
            paddingHorizontal: 4,
            paddingVertical: 12,
          },
          CARD_SHADOW,
        ]}
      >
        {quick.map((x) => (
          <Pressable key={x.label} onPress={x.go} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 5, opacity: pressed ? 0.7 : 1 })}>
            <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: x.soft, alignItems: 'center', justifyContent: 'center' }}>
              <MaterialCommunityIcons name={x.icon} size={23} color={x.tint} />
            </View>
            <T bold size={11.5} color={LOOK.ink} lines={1}>
              {x.label}
            </T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Stat({ icon, value, label }: { icon: MciName; value: number; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4, paddingLeft: 8, paddingRight: 10, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)' }}>
      <MaterialCommunityIcons name={icon} size={14} color="#FFD3A8" />
      <T bold size={12} color="#FFFFFF" lines={1} style={{ lineHeight: 17 }}>
        {toBengaliDigits(value)}টি {label}
      </T>
    </View>
  );
}

/**
 * "আবার দেখুন": the recipes this person opened last, newest first, as small
 * cards in a sideways row. Shown only when there are some.
 */
export function RecentRow({ list }: { list: Recipe[] }) {
  if (!list.length) return null;
  return (
    <View>
      <SectionHead title="আবার দেখুন" sub="সম্প্রতি যে রেসিপিগুলো খুলেছেন" icon="history" tint="#7A4FB5" soft="#F3EAF8" action="সব" onAction={() => router.push('/history')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 6, gap: 10 }}>
        {list.map((r) => (
          <Pressable
            key={r.id}
            onPress={() => openRecipe(r)}
            style={({ pressed }) => ({
              width: 248,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              padding: 6,
              borderRadius: 16,
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: LOOK.line,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            })}
          >
            <View style={{ width: 104, aspectRatio: 16 / 9, borderRadius: 11, overflow: 'hidden', backgroundColor: '#EFE6DA' }}>
              <Pic uri={r.imageUrl} style={{ width: '100%', height: '100%' }} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T bold size={13} lines={2} color={LOOK.ink} style={{ lineHeight: 19 }}>
                {r.title}
              </T>
              <T bold size={11} color={LOOK.orange} lines={1}>
                আবার খুলুন
              </T>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/** "বাছাই করা রেসিপি": big picture cards that slide sideways, with dots under them. */
export function FeaturedCarousel({ list, width }: { list: Recipe[]; width: number }) {
  const [index, setIndex] = useState(0);
  const w = Math.min(width - 48, 520);
  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={w + 12}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 6 }}
        onScroll={(e) => {
          const i = Math.round(e.nativeEvent.contentOffset.x / (w + 12));
          if (i !== index) setIndex(i);
        }}
        scrollEventThrottle={48}
      >
        {list.map((r) => (
          <RecipeCard key={r.id} recipe={r} layout="hero" width={w} />
        ))}
      </ScrollView>
      {list.length > 1 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 8 }}>
          {list.map((r, i) => (
            <View key={r.id} style={{ width: i === index ? 20 : 6, height: 6, borderRadius: 3, backgroundColor: i === index ? LOOK.orange : '#E6D8C5' }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * The categories as soft rounded tiles with their names and how many recipes
 * each has. Like the website's home, the ones with the most recipes come
 * first (the admin's order breaks ties). A tap opens the রেসিপি tab on that
 * category.
 */
export function CategoryCircles({ categories, recipes, limit }: { categories: RecipeCategory[]; recipes: Recipe[]; limit?: number }) {
  const { user } = useAuth();
  const { setFilter, bumpInterest } = useUi();
  const count = (name: string) => (name === 'সব' ? recipes.length : recipes.filter((r) => r.category === name).length);
  const list = categories
    .filter((c) => c.isActive !== false)
    .map((c, i) => ({ c, i, n: count(c.name) }))
    .sort((x, y) => y.n - x.n || x.i - y.i)
    .slice(0, limit && limit > 0 ? limit : undefined);
  const pick = (name: string) => {
    if (name !== 'সব') {
      recordCategoryInterestClick(user?.uid, name);
      bumpInterest();
    }
    setFilter(name);
    router.navigate({ pathname: '/recipes', params: { opt: '', t: String(Date.now()) } });
  };
  const items = [{ c: { id: '_all', name: 'সব', iconKey: 'all', iconImageUrl: undefined as string | undefined }, i: -1, n: recipes.length }, ...list];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, gap: 6 }}>
      {items.map(({ c, n }, i) => {
        const all = c.name === 'সব';
        return (
          <Pressable key={c.id} onPress={() => pick(c.name)} style={({ pressed }) => ({ width: 86, alignItems: 'center', gap: 6, paddingVertical: 4, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
            <View
              style={{
                width: 70,
                height: 70,
                borderRadius: 24,
                backgroundColor: all ? LOOK.orange : SOFT_TINTS[i % SOFT_TINTS.length],
                borderWidth: 1,
                borderColor: all ? LOOK.orange : '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: all ? LOOK.orange : '#7A5020',
                shadowOpacity: all ? 0.3 : 0.1,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 4 },
                elevation: 3,
              }}
            >
              {all ? (
                <MaterialCommunityIcons name="silverware-fork-knife" size={32} color="#FFFFFF" />
              ) : (
                <CategoryIcon iconKey={c.iconKey} iconImageUrl={c.iconImageUrl} name={c.name} size={40} />
              )}
            </View>
            <T bold size={12} center lines={1} color={LOOK.ink} style={{ lineHeight: 18 }}>
              {all ? 'সব রেসিপি' : c.name}
            </T>
            <T size={10.5} center color={n ? LOOK.muted : '#B5A48F'} style={{ lineHeight: 14, marginTop: -4 }}>
              {n ? `${toBengaliDigits(n)}টি রেসিপি` : 'শীঘ্রই আসছে'}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** One tip in the home page's sideways row: its picture, category and name. */
export function TipMini({ tip, order }: { tip: CookingTip; order: string[] }) {
  const tone = tipToneFor(tip.category, order);
  return (
    <Pressable
      onPress={() => router.push(`/tips/${tip.id}`)}
      style={({ pressed }) => ({ width: 230, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LOOK.line, transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      <TipThumb tip={tip} tone={tone} style={{ margin: 6, marginBottom: 0, height: 118, borderRadius: 13 }} iconSize={30} />
      <View style={{ padding: 11, paddingTop: 8, gap: 3 }}>
        <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: tone.soft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 }}>
          <Ionicons name={tone.icon} size={11} color={tone.main} />
          <T bold size={10.5} color={tone.main} lines={1}>
            {tip.category || 'টিপস'}
          </T>
        </View>
        <T bold size={14} lines={2} color={LOOK.ink} style={{ lineHeight: 21, minHeight: 42 }}>
          {tip.title}
        </T>
      </View>
    </Pressable>
  );
}

/** One blog post in the home page's sideways row. */
export function BlogMini({ post }: { post: BlogPost }) {
  return (
    <Pressable
      onPress={() => router.push(`/blog/${post.id}`)}
      style={({ pressed }) => ({ width: 250, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LOOK.line, transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      <View style={{ margin: 6, marginBottom: 0, borderRadius: 13, overflow: 'hidden' }}>
        <Pic uri={post.imageUrl} style={{ width: '100%', aspectRatio: 16 / 9 }} />
      </View>
      <View style={{ padding: 11, paddingTop: 8, gap: 3 }}>
        <T bold size={14} lines={2} color={LOOK.ink} style={{ lineHeight: 21 }}>
          {post.title}
        </T>
        {post.excerpt ? (
          <T size={12} lines={2} color={LOOK.muted} style={{ lineHeight: 18 }}>
            {post.excerpt}
          </T>
        ) : null}
      </View>
    </Pressable>
  );
}
