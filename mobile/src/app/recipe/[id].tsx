import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { router } from '../../lib/nav';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Keyboard, Modal, Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Svg, { Defs, LinearGradient as SvgGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ModalInsets } from '../../components/ModalInsets';
import { Comments, type CommentBox } from '../../components/Comments';
import { CookMode, D, Dashed, Lined } from '../../components/RecipeDiary';
import { FloatingBottomNav, useHideOnScroll } from '../../components/BottomBar';
import { AccessBadge, MoreCard, RecipeCard } from '../../components/RecipeCard';
import { CategoryIcon } from '../../components/CategoryIcon';
import { Empty, Loader, Pic, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { useUi } from '../../context/UiContext';
import { useRecipeAccess, type AccessCounts, type LockReason } from '../../hooks/useRecipeAccess';
import { listOfflineRecipes, OFFLINE_MAX, removeOfflineRecipe, saveOfflineRecipe, useOfflineIds } from '../../lib/offlineRecipes';
import { useShowAds } from '../../hooks/useShowAds';
import { noteRecipeOpenForAds, showRewardedForRecipe } from '../../lib/ads';
import { adUnlocksLeftToday } from '../../lib/access';
import { SITE_URL } from '../../lib/config';
import { AdBanner } from '../../components/AdBanner';
import { cookTimeLabel, splitStepTitle, toBengaliDigits } from '../../lib/format';
import { FREE_RECIPE_LIMIT, recordRecipeInterestSignal, toggleFavoriteRecipe } from '../../lib/service';
import { noteRecipeView } from '../../lib/visitStats';



export default function RecipeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { recipes, loaded, categories } = useData();
  const { user, updateUser } = useAuth();
  const showAds = useShowAds();
  const { colors, theme, recipeScale } = useAppTheme();
  const { bumpInterest, setFilter } = useUi();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const recipe = recipes.find((r) => r.id === id);
  const { content, loading, lockReason, freeUsed, counts, freeIds, premiumIds, retry } = useRecipeAccess(recipe, toast);
  const { hidden, onScroll } = useHideOnScroll(true);
  // The "রান্না শুরু করুন" button drops down into the menu's place while the menu is hidden.
  const cookDrop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(cookDrop, { toValue: hidden ? 70 : 0, duration: 220, useNativeDriver: true }).start();
  }, [hidden, cookDrop]);
  const insets = useSafeAreaInsets();
  const bottomInset = insets.bottom;
  const scrollY = useRef(new Animated.Value(0)).current;
  const [barSolid, setBarSolid] = useState(false);
  const [cooking, setCooking] = useState(false);
  const [openedBefore, setOpenedBefore] = useState<boolean | null>(null);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [favBusy, setFavBusy] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);
  const [offlineFull, setOfflineFull] = useState(false);
  const offlineIds = useOfflineIds();
  const s = recipeScale;

  // Typing a comment or a reply: the keyboard does not push the page up by itself on phones,
  // so the page scrolls the box above the keyboard, and the floating buttons step aside.
  const scrollRef = useRef<any>(null);
  const offsetY = useRef(0);
  const kbTop = useRef(0);
  const typingBox = useRef<CommentBox | null>(null);
  const [kbH, setKbH] = useState(0);
  const revealBox = (box: CommentBox | null) => {
    if (!box) return;
    box.measureInWindow((_x: number, y: number, _w: number, h: number) => {
      const winH = Dimensions.get('window').height;
      const limit = (kbTop.current > 0 ? Math.min(kbTop.current, winH) : winH) - 16;
      const top = insets.top + 64;
      let move = 0;
      if (y + h > limit) move = y + h - limit;
      if (y - move < top) move = y - top;
      if (Math.abs(move) > 4) scrollRef.current?.scrollTo({ y: Math.max(0, offsetY.current + move), animated: true });
    });
  };
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      kbTop.current = e.endCoordinates.screenY || 0;
      setKbH(e.endCoordinates.height || 0);
      setTimeout(() => revealBox(typingBox.current), 60);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      kbTop.current = 0;
      typingBox.current = null;
      setKbH(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onCommentFocus = (box: CommentBox | null) => {
    typingBox.current = box;
    // Keyboard already open (moving from one box to another): scroll now.
    if (kbTop.current > 0) setTimeout(() => revealBox(box), 60);
  };

  // Opening a recipe counts towards the categories shown above the bottom menu.
  useEffect(() => {
    if (!recipe) return;
    recordRecipeInterestSignal(user?.uid, recipe.id);
    bumpInterest();
    noteRecipeView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe?.id, user?.uid]);

  useEffect(() => {
    if (!recipe || openedBefore !== null) return;
    setOpenedBefore((recipe.isPremium ? premiumIds : freeIds).includes(recipe.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe?.id]);

  // A full-screen ad after every few recipe openings, for people who see ads.
  // Never inside the step viewer: it only runs when a recipe page opens.
  useEffect(() => {
    if (recipe && showAds) noteRecipeOpenForAds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe?.id]);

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

  // Free recipes can be kept on the phone (at most OFFLINE_MAX) with the download button.
  const isOffline = offlineIds.includes(recipe.id);
  const keepOffline = () => {
    if (isOffline) {
      removeOfflineRecipe(recipe.id);
      toast('অফলাইন থেকে সরানো হয়েছে');
      return;
    }
    if (!content) {
      toast('রেসিপিটি পুরো খুলে গেলে তারপর অফলাইনে রাখুন।');
      return;
    }
    const res = saveOfflineRecipe(recipe, content);
    if (res === 'saved') toast(`অফলাইনে রাখা হয়েছে (${toBengaliDigits(offlineIds.length + 1)}/${toBengaliDigits(OFFLINE_MAX)})`);
    else if (res === 'full') setOfflineFull(true);
    else if (res === 'too_big') toast('রেসিপিটি অনেক বড়, তাই ফোনে রাখা গেল না।');
  };
  const swapOffline = (oldId: string) => {
    if (!content) return;
    removeOfflineRecipe(oldId);
    setOfflineFull(false);
    if (saveOfflineRecipe(recipe, content) === 'saved') toast('আগেরটা সরিয়ে এটা অফলাইনে রাখা হয়েছে');
  };

  const share = () =>
    Share.share({ message: `${recipe.title} — রান্না শিখুন\n${recipe.webUrl || `${SITE_URL}recipe/${recipe.id}`}` }).catch(() => {});

  const stepImages = content?.stepImages || [];
  const gallery = (content?.steps || [])
    .map((_, i) => i)
    .filter((i) => Boolean(stepImages[i] && String(stepImages[i]).trim()));

  const isAdmin = user?.role === 'admin';
  const cat = categories.find((c) => c.name === recipe.category);
  const pageW = width - 32;
  // The recipe photo keeps a 16:9 shape (their ask), edge to edge.
  const heroH = Math.min(Math.round((width * 9) / 16), 440);
  const topBarH = insets.top + 56;
  const solid = scrollY.interpolate({ inputRange: [heroH - topBarH - 70, heroH - topBarH - 10], outputRange: [0, 1], extrapolate: 'clamp' });

  return (
    <>
      <Stack.Screen options={{ title: recipe.title, headerShown: false }} />
      <StatusBar style={barSolid ? 'dark' : 'light'} />
      <Animated.ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{ paddingBottom: 60 + Math.max(bottomInset, 8) + 40 + (content ? 60 : 0) + kbH }}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
          useNativeDriver: false,
          listener: (e: any) => {
            offsetY.current = e.nativeEvent.contentOffset.y;
            onScroll(e);
            const solidNow = e.nativeEvent.contentOffset.y > heroH - topBarH - 30;
            if (solidNow !== barSolid) setBarSolid(solidNow);
          },
        })}
        scrollEventThrottle={16}
      >
        {/* Big photo from edge to edge; the top bar sits over it until the page scrolls. */}
        <View style={{ height: heroH, backgroundColor: D.photoBg }}>
          <Pic uri={recipe.imageUrl} style={{ width: '100%', height: heroH }} />
          <TopShade height={topBarH + 16} />
          <View style={{ position: 'absolute', left: 16, bottom: 24 }}>
            <AccessBadge premium={recipe.isPremium} id={recipe.id} />
          </View>
        </View>

        {/* Diary sheet */}
        <View style={{ marginHorizontal: 12, marginTop: -12, backgroundColor: D.sheet, borderRadius: 20, borderWidth: 1, borderColor: D.border, paddingHorizontal: 16, paddingVertical: 22, gap: 20 }}>
          {/* Meta + title + subtitle */}
          <View style={{ gap: 8 }}>
            <T recipe bold size={28} color={D.ink} style={{ lineHeight: 28 * s * 1.4 }}>{recipe.title}</T>
            {recipe.subtitle ? (
              <T recipe size={17} color={D.sub} style={{ lineHeight: 17 * s * 1.85 }}>{recipe.subtitle}</T>
            ) : null}
          </View>

          {/* Time, servings and category in one row of small chips */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <InfoChip icon={<Ionicons name="time-outline" size={15} color={colors.primary} />} value={cookTimeLabel(recipe.cookTime)} />
            <InfoChip icon={<Ionicons name="people-outline" size={15} color={colors.accent} />} value={recipe.servings || '৪ জন'} />
            <InfoChip
              icon={<CategoryIcon iconKey={cat?.iconKey} iconImageUrl={cat?.iconImageUrl} name={recipe.category} size={16} />}
              value={recipe.category}
              onPress={() => {
                setFilter(recipe.category);
                router.navigate('/recipes');
              }}
            />
          </View>

          {/* Quota line */}
          {!isAdmin ? <QuotaBox premium={recipe.isPremium} counts={counts} openedBefore={Boolean(openedBefore)} locked={Boolean(lockReason)} loading={loading} /> : null}

          {loading ? (
            <Loader label="ডায়েরীর পাতা লোড হচ্ছে..." size={104} />
          ) : lockReason ? (
            <LockCard reason={lockReason} freeUsed={freeUsed} recipeId={recipe.id} onRetry={retry} />
          ) : content ? (
            <View style={{ gap: 28 }}>
              {/* Ingredients */}
              <View style={{ gap: 12 }}>
                <SectionHead title="প্রয়োজনীয় উপকরণ" right={`মোট ${toBengaliDigits(content.ingredients.length)}টি উপকরণ`} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 }}>
                  {content.ingredients.map((ing, i) => {
                    const on = Boolean(checked[i]);
                    return (
                      <Pressable
                        key={i}
                        onPress={() => setChecked((p) => ({ ...p, [i]: !p[i] }))}
                        style={{
                          width: '48.8%',
                          flexDirection: 'row',
                          alignItems: 'flex-start',
                          gap: 7,
                          paddingHorizontal: 10,
                          paddingVertical: 9,
                          borderRadius: 12,
                          borderWidth: 1,
                          backgroundColor: on ? D.chipOn : D.chip,
                          borderColor: on ? colors.primary + '4D' : D.border,
                        }}
                      >
                        <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={17} color={on ? colors.primary : '#A89C88'} style={{ marginTop: 2 * s }} />
                        <T recipe size={15} color={on ? '#8C8070' : D.body} style={{ flex: 1, textDecorationLine: on ? 'line-through' : 'none', lineHeight: 15 * s * 1.45 }}>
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
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                          <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#E8F5EA', borderWidth: 1, borderColor: '#CFE3D3', alignItems: 'center', justifyContent: 'center' }}>
                            <T bold size={17} color="#1E7B34">{toBengaliDigits(i + 1)}</T>
                          </View>
                          {title ? (
                            <T recipe bold size={19} color="#161616" style={{ flex: 1, lineHeight: 19 * s * 1.35 }}>{title}</T>
                          ) : null}
                        </View>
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

        {content ? <AdBanner style={{ marginTop: 18 }} /> : null}

        <Comments recipeId={recipe.id} recipeTitle={recipe.title} onInputFocus={onCommentFocus} />

        {related.length ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 22, marginBottom: 10 }}>
              <View style={{ width: 4, height: 22, borderRadius: 2, backgroundColor: colors.accent }} />
              <T bold size={18}>আরও রেসিপি</T>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 6 }}>
              {related.map((r) => (
                <RecipeCard key={r.id} recipe={r} width={170} />
              ))}
              <MoreCard
                width={130}
                label="আরও দেখুন"
                onPress={() => {
                  setFilter(recipe.category);
                  router.navigate('/recipes');
                }}
              />
            </ScrollView>
          </>
        ) : null}
      </Animated.ScrollView>

      {/* Top bar: clear over the photo, white with the title once the page scrolls. */}
      <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: topBarH, paddingTop: insets.top }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF', opacity: solid, borderBottomWidth: 1, borderBottomColor: '#EEECE8' }]} />
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8 }}>
          <TopBtn icon="arrow-back" solid={solid} label="ফিরে যান" onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))} />
          <Animated.View style={{ flex: 1, opacity: solid }}>
            <T bold size={16} color="#1F2937" lines={1}>{recipe.title}</T>
          </Animated.View>
          {!recipe.isPremium ? (
            <TopBtn
              icon={isOffline ? 'cloud-done' : 'cloud-download-outline'}
              tint={isOffline ? '#7BD88F' : undefined}
              tintSolid={isOffline ? '#1E7B34' : undefined}
              solid={solid}
              label={isOffline ? 'অফলাইন থেকে সরান' : 'অফলাইনে রাখুন'}
              onPress={keepOffline}
            />
          ) : null}
          <TopBtn icon="share-social-outline" solid={solid} label="শেয়ার করুন" onPress={share} />
          <TopBtn icon={isFav ? 'heart' : 'heart-outline'} tint={isFav ? D.heart : undefined} solid={solid} label="প্রিয়তে রাখুন" onPress={toggleFav} disabled={favBusy} />
        </View>
      </View>

      {content && content.steps.length && !kbH ? (
        <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(bottomInset, 8) + 8 + 60 + 10, alignItems: 'center', transform: [{ translateY: cookDrop }] }}>
          <Pressable
            onPress={() => setCooking(true)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 20,
              height: 44,
              borderRadius: 22,
              backgroundColor: pressed ? colors.primaryDark : colors.primary,
              shadowColor: '#000',
              shadowOpacity: 0.2,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 4 },
              elevation: 10,
            })}
          >
            <MaterialCommunityIcons name="chef-hat" size={19} color="#FFF" />
            <T bold size={14.5} color="#FFF">রান্না শুরু করুন</T>
          </Pressable>
        </Animated.View>
      ) : null}

      <FloatingBottomNav hidden={hidden || kbH > 0} away />

      <OfflineFullSheet open={offlineFull} onClose={() => setOfflineFull(false)} onSwap={swapOffline} />

      {content && cooking ? (
        <CookMode title={recipe.title} ingredients={content.ingredients} steps={content.steps} images={stepImages} checked={checked} onToggle={(i) => setChecked((p) => ({ ...p, [i]: !p[i] }))} onClose={() => setCooking(false)} />
      ) : null}

      {content ? (
        <StepViewer
          index={viewer}
          gallery={gallery}
          steps={content.steps}
          images={stepImages}
          onChange={setViewer}
        />
      ) : null}
    </>
  );
}

/** How many recipes the person has opened, and what this one did to the count. */
function QuotaBox({
  premium,
  counts,
  openedBefore,
  locked,
  loading,
}: {
  premium: boolean;
  counts: AccessCounts;
  openedBefore: boolean;
  locked: boolean;
  loading: boolean;
}) {
  const { colors } = useAppTheme();
  const bn = toBengaliDigits;
  let label = '';
  let used = 0;
  let total = 0;
  let note = '';
  if (premium) {
    if (counts.kind === 'paid') {
      label = 'প্রিমিয়াম রেসিপি';
      used = counts.premiumUsed;
      total = counts.premiumQuota;
      note = `আরও ${bn(counts.premiumLeft)}টি নতুন প্রিমিয়াম রেসিপি খুলতে পারবেন`;
    } else if (counts.premiumUsed > 0) {
      label = 'খোলা প্রিমিয়াম রেসিপি';
      used = counts.premiumUsed;
      total = counts.premiumUsed;
      note = 'আগে খোলা প্রিমিয়াম রেসিপি সবসময় খোলা থাকবে';
    } else {
      label = '';
    }
  } else if (counts.kind === 'guest') {
    // Logged-in members read every free recipe, so only guests see a count here.
    label = 'অতিথি হিসেবে ফ্রি রেসিপি';
    used = Math.min(counts.freeUsed, counts.freeLimit);
    total = counts.freeLimit;
    const left = Math.max(0, total - used);
    note = left
      ? `আরও ${bn(left)}টি দেখতে পারবেন, লগইন করলে সব ফ্রি রেসিপি`
      : 'লগইন করলে সব ফ্রি রেসিপি দেখতে পারবেন';
  }
  if (!label) return null;
  const pct = total > 0 ? Math.min(1, used / total) : 0;
  const full = total > 0 && used >= total;
  const barColor = full ? '#D4563A' : premium ? '#C99A12' : colors.primary;
  const status = loading ? '' : locked ? '' : openedBefore ? 'এটি আগে দেখা রেসিপি, তাই আবার গোনা হয়নি' : 'এই রেসিপিটি গোনা হয়েছে';
  return (
    <View style={{ backgroundColor: D.quotaBg, borderWidth: 1, borderColor: D.quotaBorder, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, gap: 7 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <MaterialCommunityIcons name={premium ? 'crown-outline' : 'book-open-page-variant-outline'} size={17} color={premium ? '#A66E00' : colors.primary} />
        <T bold size={12.5} color="#4A4136" style={{ flex: 1 }}>{label}</T>
        <T bold size={13} color={full ? '#B3381C' : '#1F1A14'}>{bn(used)} / {bn(total)}টি</T>
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: '#E9E0CB', overflow: 'hidden' }}>
        <View style={{ width: `${Math.round(pct * 100)}%`, height: 6, borderRadius: 3, backgroundColor: barColor }} />
      </View>
      <T size={11.5} color="#6D6254">{note}{status ? ` · ${status}` : ''}</T>
    </View>
  );
}

function Summary({ icon, label, value, onPress }: { icon: React.ReactNode; label: string; value: string; onPress?: () => void }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={{ width: '50%', flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 6 }}>
      {icon}
      <View style={{ flexShrink: 1 }}>
        <T size={11} color={D.label}>{label}</T>
        <T bold size={13.5} color={D.ink} lines={1}>{value}</T>
      </View>
    </Pressable>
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



/** Full-screen diary page for a step photo, with previous / next like the site. */
function StepViewer({
  index,
  gallery,
  steps,
  images,
  onChange,
}: {
  index: number | null;
  gallery: number[];
  steps: string[];
  images: string[];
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
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => onChange(null)} statusBarTranslucent navigationBarTranslucent>
      <ModalInsets>
      {(insets) => (
      <View style={{ flex: 1, backgroundColor: 'rgba(20,16,10,0.72)', justifyContent: 'center', paddingHorizontal: 12, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }}>
        <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} onPress={() => onChange(null)} />
        {open ? (
          <View style={{ backgroundColor: D.sheet, borderRadius: 18, borderWidth: 1, borderColor: D.border, overflow: 'hidden', maxHeight: '100%', alignSelf: 'center', width: Math.min(width - 24, 640) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#EAE2CF' }}>
              <View style={{ paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999, backgroundColor: colors.primary + '1A', borderWidth: 1, borderColor: colors.primary + '33' }}>
                <T bold size={12} color={colors.primary}>ধাপ {toBengaliDigits((index as number) + 1)}</T>
              </View>
              <T recipe bold size={15} color="#4A4136" lines={2} style={{ flex: 1 }}>
                {splitStepTitle(steps[index as number] || '').title || 'ধাপের বিবরণ'}
              </T>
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
      )}
      </ModalInsets>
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
  recipeId,
  onRetry,
}: {
  reason: NonNullable<LockReason>;
  freeUsed: number;
  recipeId: string;
  onRetry: () => void;
}) {
  const { user, adUnlocks } = useAuth();
  const { colors, theme } = useAppTheme();
  const toast = useToast();
  const [adBusy, setAdBusy] = useState<'' | 'ad' | 'wait'>('');
  // Free members may open a premium recipe by watching an ad, a few times a day.
  const adOffer = theme.adsEnabled && theme.adUnlocksPerDay > 0 && (reason === 'premium' || reason === 'plan_expired' || reason === 'quota_paid');
  const adLeft = adUnlocksLeftToday(adUnlocks);
  const adOpened = adUnlocks.recipeIds.includes(recipeId);
  useEffect(() => {
    if (adBusy !== 'wait') return;
    if (adOpened) return setAdBusy('');
    const t = setTimeout(() => {
      setAdBusy('');
      toast('বিজ্ঞাপনটি এখনো যাচাই হয়নি। একটু পরে পাতাটি আবার খুলে দেখুন।');
    }, 20_000);
    return () => clearTimeout(t);
  }, [adBusy, adOpened, toast]);
  const watchAd = async () => {
    if (!user) return router.push({ pathname: '/login', params: { next: `/recipe/${recipeId}` } });
    if (adLeft <= 0 || adBusy) return;
    setAdBusy('ad');
    const r = await showRewardedForRecipe(user.uid, recipeId);
    if (r === 'earned') return setAdBusy('wait');
    setAdBusy('');
    if (r === 'preview') toast('প্রিভিউতে রেসিপি খোলে না। অ্যাপে বিজ্ঞাপন শেষ হলে রেসিপিটি খুলে যাবে।');
    else if (r === 'closed') toast('বিজ্ঞাপনটি শেষ পর্যন্ত দেখলে রেসিপিটি খুলবে।');
    else if (r === 'not_saved') toast('বিজ্ঞাপন দেখা হয়েছে, কিন্তু রেসিপিটি খোলা যায়নি। একটু পরে আবার চেষ্টা করুন।');
    else toast('এখন কোনো বিজ্ঞাপন পাওয়া যায়নি। একটু পরে আবার চেষ্টা করুন।');
  };
  const text: Record<NonNullable<LockReason>, { title: string; body: string }> = {
    premium: {
      title: 'এটি একটি প্রিমিয়াম রেসিপি',
      body: user
        ? 'একবার খুললে রেসিপিটি সবসময় আপনার কাছে খোলা থাকবে।'
        : 'প্রিমিয়াম রেসিপি দেখতে লগইন করুন।',
    },
    plan_expired: {
      title: 'প্রিমিয়াম অ্যাক্সেসের মেয়াদ শেষ',
      body: 'আগে খোলা রেসিপিগুলো খোলাই থাকবে।',
    },
    quota_paid: {
      title: 'প্রিমিয়াম রেসিপির লিমিট শেষ',
      body: 'আপনার অ্যাকাউন্টের সব প্রিমিয়াম রেসিপি খোলা হয়ে গেছে। আগে খোলা রেসিপিগুলো খোলাই থাকবে।',
    },
    quota_basic: {
      title: `১০টি ফ্রি রেসিপি দেখা শেষ (${toBengaliDigits(Math.min(freeUsed, FREE_RECIPE_LIMIT))}/১০)`,
      body: 'সর্বোচ্চ ১০টি রেসিপি দেখা যায়। আগে দেখা রেসিপিগুলো খোলাই থাকবে।',
    },
    load_error: {
      title: 'রেসিপিটি আনা যায়নি',
      body: 'এই মুহূর্তে সার্ভার থেকে রেসিপিটি আনা যাচ্ছে না। একটু পরে নিজে থেকেই আবার চেষ্টা হবে, অথবা নিচের বোতামে চাপুন।',
    },
    guest_limit: {
      title: `অতিথি হিসেবে ${toBengaliDigits(theme.guestFreeLimit)}টি রেসিপি দেখা শেষ`,
      body: 'লগইন করুন বা নতুন একাউন্ট খুলুন, তাহলে সব ফ্রি রেসিপি কোনো সীমা ছাড়াই দেখতে পারবেন।',
    },
  };
  const t = text[reason];
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: '#E5B83B80', backgroundColor: '#FFFDF6', padding: 22, alignItems: 'center', gap: 10 }}>
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#E5B83B33', alignItems: 'center', justifyContent: 'center' }}>
        <MaterialCommunityIcons name={reason === 'load_error' ? 'wifi-refresh' : reason === 'guest_limit' ? 'account-lock-outline' : reason === 'quota_basic' ? 'lock-outline' : 'crown'} size={26} color="#9A6E04" />
      </View>
      <T bold size={18} center color={D.ink}>{t.title}</T>
      <T size={13.5} center color="#5A5044">{t.body}</T>
      <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 4 }}>
        {reason === 'load_error' ? (
          <Pressable onPress={onRetry} style={{ backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
            <Ionicons name="refresh" size={18} color="#FFF" />
            <T bold color="#FFF">আবার চেষ্টা করুন</T>
          </Pressable>
        ) : null}
        {!user && reason !== 'load_error' ? (
          <Pressable onPress={() => router.push({ pathname: '/login', params: { next: `/recipe/${recipeId}` } })} style={{ backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
            <Ionicons name="log-in-outline" size={18} color="#FFF" />
            <T bold color="#FFF">লগইন / একাউন্ট খুলুন</T>
          </Pressable>
        ) : null}
        {adOffer ? (
          <Pressable
            onPress={watchAd}
            disabled={Boolean(adBusy) || (Boolean(user) && adLeft <= 0)}
            style={{ backgroundColor: '#FFF', borderWidth: 1.5, borderColor: colors.primary, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 12, alignItems: 'center', gap: 2, opacity: user && adLeft <= 0 ? 0.6 : 1 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <MaterialCommunityIcons name="play-circle-outline" size={19} color={colors.primary} />
              <T bold color={colors.primary}>
                {adBusy === 'ad' ? 'বিজ্ঞাপন আসছে...' : adBusy === 'wait' ? 'রেসিপি খুলছে...' : 'বিজ্ঞাপন দেখে রেসিপিটি খুলুন'}
              </T>
            </View>
            <T size={11.5} color="#6B6256">
              {!user
                ? `লগইন করলে দিনে ${toBengaliDigits(theme.adUnlocksPerDay)}টি প্রিমিয়াম রেসিপি এভাবে খোলা যায়`
                : adLeft > 0
                  ? `আজ আরও ${toBengaliDigits(adLeft)}টি খোলা যাবে (দিনে ${toBengaliDigits(theme.adUnlocksPerDay)}টি)`
                  : `আজকের ${toBengaliDigits(theme.adUnlocksPerDay)}টি খোলা হয়ে গেছে, কাল আবার পারবেন`}
            </T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}


function InfoChip({ icon, value, onPress }: { icon: React.ReactNode; value: string; onPress?: () => void }) {
  if (!value) return null;
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, height: 32, borderRadius: 16, backgroundColor: D.chip, borderWidth: 1, borderColor: D.border }}
    >
      {icon}
      <T bold size={12.5} color={D.ink} lines={1}>{value}</T>
      {onPress ? <Ionicons name="chevron-forward" size={12} color={D.label} /> : null}
    </Pressable>
  );
}

/** A round button in the top bar: white on a dark circle over the photo, dark once the bar turns white. */
function TopBtn({
  icon,
  solid,
  onPress,
  label,
  tint,
  tintSolid,
  disabled,
}: {
  icon: string;
  solid: Animated.AnimatedInterpolation<number>;
  onPress: () => void;
  label: string;
  tint?: string;
  tintSolid?: string;
  disabled?: boolean;
}) {
  const clear = solid.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6} accessibilityLabel={label} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.38)', opacity: clear }]} />
      <Animated.View style={{ position: 'absolute', opacity: clear }}>
        <Ionicons name={icon as any} size={22} color={tint || '#FFFFFF'} />
      </Animated.View>
      <Animated.View style={{ opacity: solid }}>
        <Ionicons name={icon as any} size={22} color={tintSolid || tint || '#1F2937'} />
      </Animated.View>
    </Pressable>
  );
}


/** A light fade at the very top of the photo, only behind the top bar's buttons. */
function TopShade({ height }: { height: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height }}>
      <Svg width="100%" height="100%">
        <Defs>
          <SvgGradient id="topShade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000" stopOpacity="0.22" />
            <Stop offset="1" stopColor="#000" stopOpacity="0" />
          </SvgGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#topShade)" />
      </Svg>
    </View>
  );
}

/** Shown when five recipes are already kept: pick one to remove so this one fits. */
function OfflineFullSheet({ open, onClose, onSwap }: { open: boolean; onClose: () => void; onSwap: (id: string) => void }) {
  const insets = useSafeAreaInsets();
  const ids = useOfflineIds();
  const list = useMemo(() => (open ? listOfflineRecipes() : []), [open, ids.join(',')]);
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <ModalInsets>
      {(insets) => (
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: D.sheet, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 18, paddingHorizontal: 16, paddingBottom: insets.bottom + 18, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#E9F6EC', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="cloud-download" size={20} color="#1E7B34" />
            </View>
            <View style={{ flex: 1 }}>
              <T bold size={16.5} color={D.ink}>অফলাইনে {toBengaliDigits(OFFLINE_MAX)}টি রেসিপি রাখা আছে</T>
              <T size={12.5} color={D.label}>একটা সরালে এই রেসিপিটা তার জায়গায় রাখা হবে</T>
            </View>
            <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="বন্ধ করুন">
              <Ionicons name="close" size={22} color={D.label} />
            </Pressable>
          </View>
          {list.map((x) => (
            <View key={x.recipe.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: D.border }}>
              <Pic uri={x.recipe.imageUrl} style={{ width: 72, height: 40.5, borderRadius: 8 }} />
              <T bold size={14} lines={2} color={D.ink} style={{ flex: 1 }}>{x.recipe.title}</T>
              <Pressable
                onPress={() => onSwap(x.recipe.id)}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 11, height: 32, borderRadius: 16, backgroundColor: pressed ? '#F6DCD3' : '#FBEFEA' })}
              >
                <Ionicons name="trash-outline" size={14} color="#B5412A" />
                <T bold size={12.5} color="#B5412A">সরান</T>
              </Pressable>
            </View>
          ))}
        </Pressable>
      </Pressable>
      )}
      </ModalInsets>
    </Modal>
  );
}
