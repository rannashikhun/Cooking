import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { PixelRatio, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useUi } from '../context/UiContext';
import { toBengaliDigits } from '../lib/format';
import { LOOK, SOFT_TINTS } from '../lib/look';
import { router } from '../lib/nav';
import { recordCategoryInterestClick } from '../lib/service';
import type { BlogPost, CookingTip, Recipe, RecipeCategory } from '../lib/types';
import { CategoryIcon } from './CategoryIcon';
import { RecipeCard } from './RecipeCard';
import { TipThumb, tipToneFor } from './TipLook';
import { Pic, T } from './ui';

type MciName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Opens the রেসিপি tab with one of its own chips turned on. */
export function openRecipesWith(opt: 'quick' | 'free' | 'premium' | 'popular' | 'new' | '') {
  router.navigate({ pathname: '/recipes', params: { opt, t: String(Date.now()) } });
}

/**
 * A home section's heading, like the website's: a small coloured icon tile,
 * the name in the site's heading font, an optional line under it, and a
 * "সব দেখুন ›" pill on the right.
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
}: {
  title: string;
  sub?: string;
  icon: MciName;
  tint: string;
  soft: string;
  action?: string;
  onAction?: () => void;
  inset?: number;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: inset, marginTop: 26, marginBottom: 12, gap: 10 }}>
      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: soft, alignItems: 'center', justifyContent: 'center' }}>
        <MaterialCommunityIcons name={icon} size={20} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <T display size={18.5} color={LOOK.ink} lines={1} style={{ lineHeight: 28 }}>
          {title}
        </T>
        {sub ? (
          <T size={12} color={LOOK.muted} lines={1} style={{ marginTop: -2 }}>
            {sub}
          </T>
        ) : null}
      </View>
      {onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 12, paddingRight: 8, height: 30, borderRadius: 999, backgroundColor: pressed ? '#FFE3CC' : LOOK.orangeSoft })}
        >
          <T bold size={12.5} color={LOOK.orange}>
            {action}
          </T>
          <Ionicons name="chevron-forward" size={14} color={LOOK.orange} />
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
function HeroAsk({ text }: { text: string }) {
  const FULL = 21;
  const [box, setBox] = useState(0);
  const [natural, setNatural] = useState(0);
  let size = FULL;
  if (box > 0 && natural > 0) {
    const room = box * 0.96 - 2;
    const fit = (FULL * room) / natural - 1 / PixelRatio.get();
    size = Math.max(5, Math.min(FULL, Math.floor(fit * 10) / 10));
  }
  const style = { fontFamily: 'NotoSerifBengali_700Bold', color: LOOK.ink } as const;
  return (
    <View style={{ paddingRight: 44 }}>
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
 * The top of the home page, like the site's intro card: a greeting, a
 * question in the heading font, the search field, a few numbers and four
 * quick ways in (quick recipes, free, premium, tips).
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
  const { theme, font } = useAppTheme();
  const g = greeting();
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
    <View
      style={{
        marginHorizontal: 16,
        marginTop: 14,
        borderRadius: 24,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: LOOK.line,
        overflow: 'hidden',
        shadowColor: '#7A5020',
        shadowOpacity: 0.07,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
        elevation: 3,
      }}
    >
      {/* Soft orange glow and a faint pot in the corner */}
      <View style={{ position: 'absolute', right: -70, top: -80, width: 230, height: 230, borderRadius: 115, backgroundColor: LOOK.orangeSoft }} />
      <View style={{ position: 'absolute', right: -20, top: -30, width: 120, height: 120, borderRadius: 60, backgroundColor: '#FFE6D2' }} />
      <MaterialCommunityIcons name="pot-steam-outline" size={64} color="#F5B98C" style={{ position: 'absolute', right: 14, top: 12, opacity: 0.55 }} />

      <View style={{ padding: 16, paddingBottom: 14, gap: 6 }}>
        <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: LOOK.orangeSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderColor: '#FAD6BA' }}>
          <MaterialCommunityIcons name="hand-wave" size={13} color={LOOK.orange} />
          <T bold size={12} color={LOOK.orange}>
            {g.hello}
          </T>
        </View>
        <HeroAsk text={g.ask} />
        <T size={13} color={LOOK.muted} style={{ marginTop: -2, paddingRight: 40 }}>
          {theme.tagline || 'ঘরে বসে সহজে রান্না শিখুন'}
        </T>

        {/* Search */}
        <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', height: 48, borderRadius: 16, backgroundColor: '#FFF7EE', borderWidth: 1, borderColor: LOOK.line, paddingLeft: 14, paddingRight: 5, gap: 8 }}>
          <Ionicons name="search" size={18} color="#B08C6A" />
          <TextInput
            value={q}
            onChangeText={onChangeQ}
            placeholder="যেমন: ডিম, পরোটা, মাছ ভাজা..."
            placeholderTextColor="#B5A48F"
            returnKeyType="search"
            style={{ flex: 1, fontFamily: font.regular, fontSize: 14.5, color: LOOK.ink, paddingVertical: 0, height: 46 }}
          />
          {q ? (
            <Pressable onPress={() => onChangeQ('')} hitSlop={8} accessibilityLabel="খোঁজা মুছুন" style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#F3E9DC', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={18} color={LOOK.muted} />
            </Pressable>
          ) : (
            <View style={{ height: 38, paddingHorizontal: 14, borderRadius: 12, backgroundColor: LOOK.orange, alignItems: 'center', justifyContent: 'center' }}>
              <T bold size={13.5} color="#FFFFFF">
                খুঁজুন
              </T>
            </View>
          )}
        </View>

        {/* Numbers */}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <Stat icon="book-open-page-variant-outline" value={recipeCount} label="রেসিপি" />
          <Stat icon="shape-outline" value={categoryCount} label="ক্যাটাগরি" />
          <Stat icon="lightbulb-on-outline" value={tipCount} label="টিপস" />
        </View>
      </View>

      {/* Quick ways in */}
      <View style={{ borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: LOOK.line, flexDirection: 'row', paddingHorizontal: 8, paddingTop: 12, paddingBottom: 12 }}>
        {quick.map((x) => (
          <Pressable key={x.label} onPress={x.go} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 5, opacity: pressed ? 0.7 : 1 })}>
            <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: x.soft, alignItems: 'center', justifyContent: 'center' }}>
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
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 12, backgroundColor: '#FBF6EF' }}>
      <MaterialCommunityIcons name={icon} size={16} color={LOOK.green} />
      <View style={{ flexShrink: 1 }}>
        <T bold size={13} color={LOOK.ink} lines={1} style={{ lineHeight: 17 }}>
          {toBengaliDigits(value)}টি
        </T>
        <T size={10.5} color={LOOK.muted} lines={1} style={{ lineHeight: 14 }}>
          {label}
        </T>
      </View>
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
 * The categories as round pictures with their names and how many recipes
 * each has, like the website. A tap opens the রেসিপি tab on that category.
 */
export function CategoryCircles({ categories, recipes }: { categories: RecipeCategory[]; recipes: Recipe[] }) {
  const { user } = useAuth();
  const { setFilter, bumpInterest } = useUi();
  const list = categories.filter((c) => c.isActive !== false);
  const count = (name: string) => (name === 'সব' ? recipes.length : recipes.filter((r) => r.category === name).length);
  const pick = (name: string) => {
    if (name !== 'সব') {
      recordCategoryInterestClick(user?.uid, name);
      bumpInterest();
    }
    setFilter(name);
    router.navigate({ pathname: '/recipes', params: { opt: '', t: String(Date.now()) } });
  };
  const items = [{ id: '_all', name: 'সব', iconKey: 'all', iconImageUrl: undefined as string | undefined }, ...list];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, gap: 4 }}>
      {items.map((c, i) => {
        const n = count(c.name);
        return (
          <Pressable key={c.id} onPress={() => pick(c.name)} style={({ pressed }) => ({ width: 84, alignItems: 'center', gap: 5, paddingVertical: 4, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
            <View
              style={{
                width: 66,
                height: 66,
                borderRadius: 33,
                backgroundColor: SOFT_TINTS[i % SOFT_TINTS.length],
                borderWidth: 2,
                borderColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: '#7A5020',
                shadowOpacity: 0.1,
                shadowRadius: 6,
                shadowOffset: { width: 0, height: 3 },
                elevation: 2,
              }}
            >
              <CategoryIcon iconKey={c.iconKey} iconImageUrl={c.iconImageUrl} name={c.name} size={38} />
            </View>
            <T bold size={12} center lines={1} color={LOOK.ink} style={{ lineHeight: 18 }}>
              {c.name === 'সব' ? 'সব রেসিপি' : c.name}
            </T>
            <T size={10.5} center color={LOOK.muted} style={{ lineHeight: 14, marginTop: -3 }}>
              {toBengaliDigits(n)}টি রেসিপি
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
