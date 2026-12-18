import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Share, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Comments } from '../../components/Comments';
import { RecipeCard } from '../../components/RecipeCard';
import { Empty, Loader, Pic, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { useUi } from '../../context/UiContext';
import { useRecipeAccess, type LockReason } from '../../hooks/useRecipeAccess';
import { SITE_URL } from '../../lib/config';
import { splitStepTitle, toBengaliDigits } from '../../lib/format';
import {
  FREE_RECIPE_LIMIT,
  getRemainingNewPremiumSlots,
  getUserPremiumQuota,
  getUserPremiumUnlockedIds,
  isPaidPlanActive,
  recordRecipeInterestSignal,
  toggleFavoriteRecipe,
} from '../../lib/service';

/** Colours of the site's recipe "diary page". */
const D = {
  sheet: '#FCF9F2',
  border: '#E4DCC8',
  photoBg: '#F3EDE0',
  meta: '#6D6254',
  dot: '#C7BFA9',
  ink: '#1F1A14',
  sub: '#453C32',
  body: '#241E17',
  label: '#7A6F60',
  rule: '#E8E0CD',
  dash: '#DFD6C0',
  stepDash: '#E3DBC6',
  line: '#EFE8D6',
  chip: '#F6F1E4',
  chipOn: '#EEF5EF',
  quotaBg: '#F5EFE1',
  quotaBorder: '#E6DEC8',
  tipBg: '#F1F6EF',
  star: '#E5B83B',
  gold: '#B8860B',
  btnBorder: '#E2DAC6',
  heart: '#E0245E',
};

export default function RecipeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { recipes, plans, loaded } = useData();
  const { user, updateUser } = useAuth();
  const { colors, theme, recipeScale } = useAppTheme();
  const { bumpInterest, setFilter } = useUi();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const recipe = recipes.find((r) => r.id === id);
  const { content, loading, lockReason, freeUsed } = useRecipeAccess(recipe, toast, theme.purchasesEnabled);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [favBusy, setFavBusy] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);
  const s = recipeScale;

  // Opening a recipe counts towards the categories shown above the bottom menu.
  useEffect(() => {
    if (!recipe) return;
    recordRecipeInterestSignal(user?.uid, recipe.id);
    bumpInterest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe?.id, user?.uid]);

  const related = useMemo(() => {
    if (!recipe) return [];
    const same = recipes.filter((r) => r.id !== recipe.id && r.category === recipe.category);
    const others = recipes.filter((r) => r.id !== recipe.id && r.category !== recipe.category);
    return [...same, ...others].slice(0, 6);
  }, [recipe, recipes]);

  if (!recipe) {
    return loaded ? <Empty title="রেসিপিটি পাওয়া যায়নি" text="হয়তো এটি সরিয়ে ফেলা হয়েছে।" /> : <Loader />;
  }

  const isFav = Boolean(user?.favoriteRecipeIds?.includes(recipe.id));
  const toggleFav = async () => {
    if (!user) return router.push('/login');
    setFavBusy(true);
    try {
      const updated = await toggleFavoriteRecipe(user.uid, user.favoriteRecipeIds || [], recipe.id);
      updateUser({ favoriteRecipeIds: updated });
      toast(updated.includes(recipe.id) ? 'প্রিয় তালিকায় যোগ হয়েছে' : 'প্রিয় তালিকা থেকে সরানো হয়েছে');
    } catch {
      toast('সংরক্ষণ করা যায়নি।');
    } finally {
      setFavBusy(false);
    }
  };

  const share = () =>
    Share.share({ message: `${recipe.title} — রান্না শিখুন\n${SITE_URL}recipe/${recipe.id}` }).catch(() => {});

  const stepImages = content?.stepImages || [];
  const gallery = (content?.steps || [])
    .map((_, i) => i)
    .filter((i) => Boolean(stepImages[i] && String(stepImages[i]).trim()));

  const isAdmin = user?.role === 'admin';
  const paidActive = isPaidPlanActive(user);
  const showPlans = theme.showMembershipTab || theme.purchasesEnabled;
  const openPlans = () => router.push(theme.showMembershipTab ? '/membership' : '/plans');
  const rating = `${toBengaliDigits((recipe.rating || 0).toFixed(1))} (${toBengaliDigits(recipe.ratingCount || 0)})`;
  const pageW = width - 32;

  return (
    <>
      <Stack.Screen
        options={{
          title: recipe.title,
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 18 }}>
              <Pressable onPress={share} hitSlop={10}>
                <Ionicons name="share-social-outline" size={22} color="#1F2937" />
              </Pressable>
              <Pressable onPress={toggleFav} disabled={favBusy} hitSlop={10}>
                <Ionicons name={isFav ? 'heart' : 'heart-outline'} size={23} color={isFav ? D.heart : '#1F2937'} />
              </Pressable>
            </View>
          ),
        }}
      />
      <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Thumbnail stays on top, sized like the site's (h-44). */}
        <View style={{ marginHorizontal: 16, marginTop: 14, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: D.border, backgroundColor: D.photoBg }}>
          <Pic uri={recipe.imageUrl} style={{ width: '100%', height: 176 * Math.max(1, Math.min(s, 1.15)) }} />
        </View>

        {/* Share + favourite, like the site's top row */}
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginHorizontal: 16, marginTop: 12 }}>
          <Pressable onPress={share} style={pill(D.sheet, D.btnBorder)}>
            <Ionicons name="share-social-outline" size={15} color={colors.primary} />
            <T bold size={12} color="#3D352B">শেয়ার করুন</T>
          </Pressable>
          <Pressable onPress={toggleFav} disabled={favBusy} style={pill(isFav ? '#FDECF1' : D.sheet, isFav ? '#F4B7C9' : D.btnBorder)}>
            <Ionicons name={isFav ? 'heart' : 'heart-outline'} size={16} color={D.heart} />
            <T bold size={12} color={isFav ? D.heart : '#3D352B'}>{isFav ? 'প্রিয় তালিকায় আছে' : 'প্রিয়তে রাখুন'}</T>
          </Pressable>
        </View>

        {/* Diary sheet */}
        <View style={{ marginHorizontal: 16, marginTop: 12, backgroundColor: D.sheet, borderRadius: 16, borderWidth: 1, borderColor: D.border, paddingHorizontal: 16, paddingVertical: 22, gap: 20 }}>
          {/* Meta + title + subtitle */}
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 2 }}>
              <T bold size={12} color={colors.primary} onPress={() => {
                setFilter(recipe.category);
                router.navigate('/recipes');
              }}>
                {recipe.category}
              </T>
              <T size={12} color={D.dot}>·</T>
              <T bold size={12} color={recipe.isPremium ? '#A66E00' : colors.primary}>{recipe.isPremium ? 'প্রিমিয়াম' : 'বিনামূল্যে'}</T>
              <T size={12} color={D.dot}>·</T>
              <T bold size={12} color={D.meta}>{recipe.cuisine || 'বাঙ্গালি'}</T>
              <T size={12} color={D.dot}>·</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Ionicons name="star" size={13} color={D.star} />
                <T bold size={12} color="#4A4136">{rating}</T>
              </View>
            </View>
            <T recipe bold size={28} color={D.ink} style={{ lineHeight: 28 * s * 1.4 }}>{recipe.title}</T>
            {recipe.subtitle ? (
              <T recipe size={17} color={D.sub} style={{ lineHeight: 17 * s * 1.85 }}>{recipe.subtitle}</T>
            ) : null}
          </View>

          {/* Summary strip */}
          <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: D.rule, paddingVertical: 12, flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
            <Summary icon={<Ionicons name="time-outline" size={17} color={colors.primary} />} label="রান্নার সময়" value={recipe.cookTime} />
            <Summary icon={<Ionicons name="people-outline" size={17} color={colors.accent} />} label="পরিবেশন" value={recipe.servings || '৪ জন'} />
            <Summary icon={<MaterialCommunityIcons name="chef-hat" size={17} color={D.gold} />} label="কঠিন্য" value={recipe.difficulty} />
            <Summary icon={<Ionicons name="star" size={16} color={D.star} />} label="পাঠক রেটিং" value={rating} />
          </View>

          {/* Quota line */}
          {!isAdmin ? (
            <View style={{ backgroundColor: D.quotaBg, borderWidth: 1, borderColor: D.quotaBorder, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, gap: 4 }}>
              <T size={12} color="#4A4136">
                {recipe.isPremium ? (
                  <>
                    প্রিমিয়াম কোটা:{' '}
                    <T bold size={12} color={colors.primary}>
                      {toBengaliDigits(getUserPremiumUnlockedIds(user, recipes).length)} / {toBengaliDigits(getUserPremiumQuota(user, plans, recipes))}টি
                    </T>{' '}
                    আনলকড
                    {paidActive ? ` (বাকি ${toBengaliDigits(getRemainingNewPremiumSlots(user, plans, recipes))}টি)` : ''}
                  </>
                ) : (
                  <>
                    ফ্রি রেসিপি কোটা:{' '}
                    <T bold size={12} color={colors.primary}>
                      {toBengaliDigits(Math.min(freeUsed, FREE_RECIPE_LIMIT))} / {toBengaliDigits(FREE_RECIPE_LIMIT)}টি
                    </T>{' '}
                    দেখা হয়েছে
                    {paidActive
                      ? ` · প্রিমিয়াম বাকি ${toBengaliDigits(getRemainingNewPremiumSlots(user, plans, recipes))}টি`
                      : ' (একই রেসিপি বারবার দেখলেও ১ বারই গণনা হয়)'}
                  </>
                )}
              </T>
              {showPlans ? (
                <T bold size={12} color={colors.accent} onPress={openPlans}>
                  {paidActive ? 'কোটা বাড়ান / আপগ্রেড →' : 'প্রো প্ল্যান দেখুন →'}
                </T>
              ) : null}
            </View>
          ) : null}

          {loading ? (
            <View style={{ paddingVertical: 30 }}>
              <T center size={13} color={D.label}>ডায়েরীর পাতা লোড হচ্ছে...</T>
            </View>
          ) : lockReason ? (
            <LockCard reason={lockReason} freeUsed={freeUsed} showPlans={showPlans} openPlans={openPlans} />
          ) : content ? (
            <View style={{ gap: 28 }}>
              {/* Ingredients */}
              <View style={{ gap: 12 }}>
                <SectionHead title="প্রয়োজনীয় উপকরণ" right={`মোট ${toBengaliDigits(content.ingredients.length)}টি উপকরণ`} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {content.ingredients.map((ing, i) => {
                    const on = Boolean(checked[i]);
                    return (
                      <Pressable
                        key={i}
                        onPress={() => setChecked((p) => ({ ...p, [i]: !p[i] }))}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'flex-start',
                          gap: 8,
                          maxWidth: '100%',
                          paddingHorizontal: 12,
                          paddingVertical: 8,
                          borderRadius: 12,
                          borderWidth: 1,
                          backgroundColor: on ? D.chipOn : D.chip,
                          borderColor: on ? colors.primary + '4D' : D.border,
                        }}
                      >
                        <Ionicons name={on ? 'checkbox' : 'square-outline'} size={17} color={on ? colors.primary : '#8C8070'} style={{ marginTop: 3 * s }} />
                        <T recipe size={16} color={on ? '#8C8070' : D.body} style={{ flexShrink: 1, textDecorationLine: on ? 'line-through' : 'none', lineHeight: 16 * s * 1.45 }}>
                          {ing}
                        </T>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Steps */}
              <View style={{ gap: 4 }}>
                <SectionHead title="প্রস্তুত প্রণালী (ধাপে ধাপে)" right={`${toBengaliDigits(content.steps.length)}টি ধাপ`} />
                {content.steps.map((raw, i) => {
                  const { title, text } = splitStepTitle(raw);
                  const img = stepImages[i] && String(stepImages[i]).trim();
                  return (
                    <View key={i}>
                      {i > 0 ? <Dashed color={D.stepDash} /> : null}
                      <View style={{ paddingTop: i === 0 ? 8 : 22, paddingBottom: 22, gap: 14 }}>
                        <T recipe bold size={17} color={colors.primary}>ধাপ {toBengaliDigits(i + 1)}{title ? ` · ${title}` : ''}</T>
                        {img ? (
                          <Pressable onPress={() => setViewer(i)} style={{ borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: D.border, backgroundColor: D.photoBg }}>
                            <Pic uri={img} style={{ width: '100%', height: (pageW - 32) * 0.5625 }} />
                            <View style={{ position: 'absolute', right: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                              <Ionicons name="expand-outline" size={12} color="#FFF" />
                              <T bold size={11} color="#FFF">ভিউ</T>
                            </View>
                          </Pressable>
                        ) : null}
                        <Lined text={text} size={17.5} lineHeight={34} color={D.body} />
                      </View>
                    </View>
                  );
                })}
              </View>

              {/* Chef tip */}
              {content.chefTip ? (
                <View style={{ padding: 18, borderRadius: 16, backgroundColor: D.tipBg, borderWidth: 1, borderColor: colors.primary + '33', gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <MaterialCommunityIcons name="chef-hat" size={18} color={colors.primary} />
                    <T recipe bold size={16} color={colors.primary}>শেফের বিশেষ টিপস</T>
                  </View>
                  <T recipe size={16.5} color={D.body} style={{ lineHeight: 16.5 * s * 1.85 }}>{content.chefTip}</T>
                </View>
              ) : null}
            </View>
          ) : (
            <Empty title="রেসিপির বিস্তারিত এখনও যোগ হয়নি" />
          )}
        </View>

        <Comments recipeId={recipe.id} recipeTitle={recipe.title} />

        {related.length ? (
          <>
            <T bold size={18} style={{ marginHorizontal: 16, marginTop: 22, marginBottom: 10 }}>আরও রেসিপি</T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
              {related.map((r) => (
                <RecipeCard key={r.id} recipe={r} width={170} />
              ))}
            </ScrollView>
          </>
        ) : null}
      </ScrollView>

      {content ? (
        <StepViewer
          index={viewer}
          gallery={gallery}
          steps={content.steps}
          images={stepImages}
          recipeTitle={recipe.title}
          onChange={setViewer}
        />
      ) : null}
    </>
  );
}

const pill = (bg: string, border: string) => ({
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: 6,
  paddingHorizontal: 14,
  paddingVertical: 8,
  borderRadius: 12,
  borderWidth: 1,
  backgroundColor: bg,
  borderColor: border,
});

function Summary({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <View style={{ width: '50%', flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 6 }}>
      {icon}
      <View style={{ flexShrink: 1 }}>
        <T size={11} color={D.label}>{label}</T>
        <T bold size={13.5} color={D.ink}>{value}</T>
      </View>
    </View>
  );
}

function SectionHead({ title, right }: { title: string; right: string }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
        <T recipe bold size={22} color={D.ink} style={{ flexShrink: 1 }}>{title}</T>
        <T size={12} color={D.label} style={{ marginBottom: 4 }}>{right}</T>
      </View>
      <Dashed color={D.dash} />
    </View>
  );
}

/** A dashed hairline that renders the same on Android and iOS. */
function Dashed({ color }: { color: string }) {
  return (
    <View style={{ height: 1, overflow: 'hidden' }}>
      <View style={{ height: 2, borderWidth: 1, borderColor: color, borderStyle: 'dashed' }} />
    </View>
  );
}

/** Step text written on ruled diary paper (a faint line every lineHeight). */
function Lined({ text, size, lineHeight, color }: { text: string; size: number; lineHeight: number; color: string }) {
  const { recipeScale } = useAppTheme();
  const lh = lineHeight * recipeScale;
  const [h, setH] = useState(0);
  const lines = Math.max(0, Math.floor(h / lh));
  return (
    <View onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      {Array.from({ length: lines }).map((_, i) => (
        <View key={i} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: (i + 1) * lh - 1, height: 1, backgroundColor: D.line }} />
      ))}
      <T recipe size={size} color={color} style={{ lineHeight: lh }}>{text}</T>
    </View>
  );
}

/** Full-screen diary page for a step photo, with previous / next like the site. */
function StepViewer({
  index,
  gallery,
  steps,
  images,
  recipeTitle,
  onChange,
}: {
  index: number | null;
  gallery: number[];
  steps: string[];
  images: string[];
  recipeTitle: string;
  onChange: (i: number | null) => void;
}) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const open = index !== null && gallery.includes(index);
  const pos = open ? gallery.indexOf(index as number) : -1;
  const go = (d: 1 | -1) => {
    if (pos < 0 || gallery.length < 2) return;
    onChange(gallery[(pos + d + gallery.length) % gallery.length]);
  };
  const frameW = Math.min(width, 640) - 24 - 36;
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => onChange(null)} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: 'rgba(20,16,10,0.72)', justifyContent: 'center', paddingHorizontal: 12, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }}>
        <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} onPress={() => onChange(null)} />
        {open ? (
          <View style={{ backgroundColor: D.sheet, borderRadius: 18, borderWidth: 1, borderColor: D.border, overflow: 'hidden', maxHeight: '100%', alignSelf: 'center', width: Math.min(width - 24, 640) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#EAE2CF' }}>
              <View style={{ paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999, backgroundColor: colors.primary + '1A', borderWidth: 1, borderColor: colors.primary + '33' }}>
                <T bold size={12} color={colors.primary}>ধাপ {toBengaliDigits((index as number) + 1)}</T>
              </View>
              <T recipe bold size={15} color="#4A4136" lines={1} style={{ flex: 1 }}>{recipeTitle}</T>
              <Pressable onPress={() => onChange(null)} hitSlop={8} style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: D.btnBorder, backgroundColor: '#FFFFFFD9', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={17} color="#3D352B" />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingVertical: 16, gap: 14 }}>
              <View style={{ borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: D.border, backgroundColor: D.photoBg }}>
                <Pic uri={images[index as number]} style={{ width: '100%', height: frameW * 0.5625 }} />
                {gallery.length > 1 ? (
                  <>
                    <ArrowBtn side="left" onPress={() => go(-1)} />
                    <ArrowBtn side="right" onPress={() => go(1)} />
                  </>
                ) : null}
              </View>
              <View style={{ gap: 8 }}>
                <Dashed color={D.btnBorder} />
                <Lined text={splitStepTitle(steps[index as number] || '').text} size={16} lineHeight={30} color="#2D2720" />
              </View>
              {gallery.length > 1 ? (
                <View style={{ borderTopWidth: 1, borderTopColor: '#EAE2CF', paddingTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Pressable onPress={() => go(-1)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                    <Ionicons name="chevron-back" size={15} color="#5E5448" />
                    <T bold size={12} color="#5E5448">আগের পাতা</T>
                  </Pressable>
                  <T size={11} color={D.label}>পাতা {toBengaliDigits(pos + 1)} / {toBengaliDigits(gallery.length)}</T>
                  <Pressable onPress={() => go(1)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                    <T bold size={12} color="#5E5448">পরের পাতা</T>
                    <Ionicons name="chevron-forward" size={15} color="#5E5448" />
                  </Pressable>
                </View>
              ) : null}
            </ScrollView>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

function ArrowBtn({ side, onPress }: { side: 'left' | 'right'; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={{
        position: 'absolute',
        top: '50%',
        marginTop: -18,
        [side]: 10,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#FCF9F2E6',
        borderWidth: 1,
        borderColor: D.btnBorder,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={side === 'left' ? 'chevron-back' : 'chevron-forward'} size={17} color="#2D2720" />
    </Pressable>
  );
}

function LockCard({
  reason,
  freeUsed,
  showPlans,
  openPlans,
}: {
  reason: NonNullable<LockReason>;
  freeUsed: number;
  showPlans: boolean;
  openPlans: () => void;
}) {
  const { user } = useAuth();
  const { colors, theme } = useAppTheme();
  const buy = theme.purchasesEnabled;
  const text: Record<NonNullable<LockReason>, { title: string; body: string }> = {
    premium: {
      title: 'এটি একটি প্রিমিয়াম রেসিপি',
      body: !buy
        ? user
          ? 'এই রেসিপিটি প্রিমিয়াম সদস্যদের জন্য। একবার খুললে রেসিপিটি সবসময় আপনার কাছে খোলা থাকবে।'
          : 'প্রিমিয়াম সদস্য হলে লগইন করে রেসিপিটি দেখুন।'
        : user
        ? 'স্ট্যান্ডার্ড বা প্রো প্ল্যান নিলে প্রিমিয়াম রেসিপি আনলক হবে। একবার খুললে রেসিপিটি সবসময় আপনার কাছে খোলা থাকবে।'
        : 'প্রিমিয়াম রেসিপি দেখতে লগইন করে একটি প্ল্যান নিন।',
    },
    plan_expired: {
      title: 'আপনার প্ল্যানের মেয়াদ শেষ',
      body: buy
        ? 'নতুন প্রিমিয়াম রেসিপি দেখতে প্ল্যান রিনিউ করুন। আগে খোলা রেসিপিগুলো খোলাই থাকবে।'
        : 'আগে খোলা রেসিপিগুলো খোলাই থাকবে।',
    },
    quota_paid: {
      title: 'প্ল্যানের রেসিপি লিমিট শেষ',
      body: buy
        ? 'আপনার প্ল্যানের সব প্রিমিয়াম রেসিপি খোলা হয়ে গেছে। আরও দেখতে নতুন প্যাক নিন।'
        : 'আপনার প্ল্যানের সব প্রিমিয়াম রেসিপি খোলা হয়ে গেছে। আগে খোলা রেসিপিগুলো খোলাই থাকবে।',
    },
    quota_basic: {
      title: `১০টি ফ্রি রেসিপি দেখা শেষ (${toBengaliDigits(Math.min(freeUsed, FREE_RECIPE_LIMIT))}/১০)`,
      body: buy ? 'ফ্রিতে সর্বোচ্চ ১০টি রেসিপি দেখা যায়। আরও রেসিপি শিখতে একটি প্ল্যান নিন।' : 'ফ্রিতে সর্বোচ্চ ১০টি রেসিপি দেখা যায়।',
    },
  };
  const t = text[reason];
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: '#E5B83B80', backgroundColor: '#FFFDF6', padding: 22, alignItems: 'center', gap: 10 }}>
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#E5B83B33', alignItems: 'center', justifyContent: 'center' }}>
        <MaterialCommunityIcons name="crown" size={26} color="#9A6E04" />
      </View>
      <T bold size={18} center color={D.ink}>{t.title}</T>
      <T size={13.5} center color="#5A5044">{t.body}</T>
      <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 4 }}>
        {!user ? (
          <Pressable onPress={() => router.push('/login')} style={{ backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
            <Ionicons name="log-in-outline" size={18} color="#FFF" />
            <T bold color="#FFF">লগইন / একাউন্ট খুলুন</T>
          </Pressable>
        ) : null}
        {showPlans ? (
          <Pressable onPress={openPlans} style={{ backgroundColor: '#F4C430', borderRadius: 12, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
            <MaterialCommunityIcons name="crown-outline" size={18} color="#1A1A1A" />
            <T bold color="#1A1A1A">মেম্বারশিপ প্ল্যান দেখুন</T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
