import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, useWindowDimensions, View } from 'react-native';
import { Comments } from '../../components/Comments';
import { RecipeCard } from '../../components/RecipeCard';
import { Badge, Button, Card, Empty, Loader, Pic, T } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAppTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { useRecipeAccess, type LockReason } from '../../hooks/useRecipeAccess';
import { SITE_URL } from '../../lib/config';
import { splitStepTitle, toBengaliDigits } from '../../lib/format';
import { FREE_RECIPE_LIMIT, isPaidPlanActive, toggleFavoriteRecipe } from '../../lib/service';

export default function RecipeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { recipes, loaded } = useData();
  const { user, updateUser } = useAuth();
  const { colors, radius, theme } = useAppTheme();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const recipe = recipes.find((r) => r.id === id);
  const { content, loading, lockReason, freeUsed } = useRecipeAccess(recipe, toast, theme.purchasesEnabled);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [favBusy, setFavBusy] = useState(false);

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

  return (
    <>
      <Stack.Screen
        options={{
          title: recipe.title,
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 18 }}>
              <Pressable onPress={share} hitSlop={10}>
                <Ionicons name="share-social" size={22} color="#FFF" />
              </Pressable>
              <Pressable onPress={toggleFav} disabled={favBusy} hitSlop={10}>
                <Ionicons name={isFav ? 'heart' : 'heart-outline'} size={23} color="#FFF" />
              </Pressable>
            </View>
          ),
        }}
      />
      <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: 40 }}>
        <Pic uri={recipe.imageUrl} style={{ width, height: width * 0.65 }} />
        <View style={{ padding: 16, gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {recipe.isPremium ? <Badge label="প্রিমিয়াম" color={colors.gold} icon="star" /> : <Badge label="ফ্রি" color={colors.primary} />}
            <Badge label={recipe.category} color={colors.primaryDark} />
            <Badge label={recipe.dietType} color={recipe.dietType === 'ভেজ' ? '#16A34A' : colors.accent} />
          </View>
          <T bold size={22}>{recipe.title}</T>
          {recipe.subtitle ? <T muted>{recipe.subtitle}</T> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
            <Info icon="time-outline" label="রান্না" value={recipe.cookTime} />
            {recipe.prepTime ? <Info icon="hourglass-outline" label="প্রস্তুতি" value={recipe.prepTime} /> : null}
            {recipe.servings ? <Info icon="people-outline" label="পরিবেশন" value={recipe.servings} /> : null}
            <Info icon="speedometer-outline" label="কঠিনতা" value={recipe.difficulty} />
            <Info icon="star" label="রেটিং" value={`${toBengaliDigits((recipe.rating || 0).toFixed(1))} (${toBengaliDigits(recipe.ratingCount || 0)})`} />
          </View>
        </View>

        {loading ? (
          <Loader label="রেসিপি খোলা হচ্ছে..." />
        ) : lockReason ? (
          <LockCard reason={lockReason} freeUsed={freeUsed} />
        ) : content ? (
          <>
            {!recipe.isPremium && user?.role !== 'admin' && !isPaidPlanActive(user) ? (
              <T muted size={12} center style={{ marginBottom: 4 }}>
                ফ্রি রেসিপি দেখা হয়েছে: {toBengaliDigits(Math.min(freeUsed, FREE_RECIPE_LIMIT))} / {toBengaliDigits(FREE_RECIPE_LIMIT)}টি
              </T>
            ) : null}
            <Card style={{ marginHorizontal: 16, padding: 16 }}>
              <T bold size={18} style={{ marginBottom: 8 }}>উপকরণ</T>
              {content.ingredients.map((ing, i) => (
                <Pressable key={i} onPress={() => setChecked((p) => ({ ...p, [i]: !p[i] }))} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6, alignItems: 'flex-start' }}>
                  <Ionicons name={checked[i] ? 'checkbox' : 'square-outline'} size={20} color={colors.primary} style={{ marginTop: 3 }} />
                  <T recipe style={{ flex: 1, textDecorationLine: checked[i] ? 'line-through' : 'none', opacity: checked[i] ? 0.55 : 1 }}>
                    {ing}
                  </T>
                </Pressable>
              ))}
            </Card>

            <T bold size={18} style={{ marginHorizontal: 16, marginTop: 20, marginBottom: 6 }}>রান্নার ধাপ</T>
            {content.steps.map((step, i) => {
              const { title, text } = splitStepTitle(step);
              return (
                <Card key={i} style={{ marginHorizontal: 16, marginTop: 10, overflow: 'hidden' }}>
                  {stepImages[i] ? <Pic uri={stepImages[i]} style={{ width: '100%', height: (width - 32) * 0.6 }} /> : null}
                  <View style={{ padding: 14, flexDirection: 'row', gap: 12 }}>
                    <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                      <T bold size={14} color="#FFF">{toBengaliDigits(i + 1)}</T>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      {title ? <T bold recipe size={16}>{title}</T> : null}
                      <T recipe>{text}</T>
                    </View>
                  </View>
                </Card>
              );
            })}

            {content.chefTip ? (
              <View style={{ margin: 16, marginBottom: 0, padding: 14, borderRadius: radius, backgroundColor: colors.gold + '22', borderLeftWidth: 4, borderLeftColor: colors.gold, gap: 4 }}>
                <T bold color={colors.primaryDark}>শেফের টিপস</T>
                <T recipe>{content.chefTip}</T>
              </View>
            ) : null}
          </>
        ) : (
          <Empty title="রেসিপির বিস্তারিত এখনও যোগ হয়নি" />
        )}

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
    </>
  );
}

function Info({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  const { colors, radius } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.card, borderRadius: Math.min(radius, 12), paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: '#E5E7EB' }}>
      <Ionicons name={icon} size={15} color={colors.primary} />
      <T muted size={12}>{label}:</T>
      <T bold size={12}>{value}</T>
    </View>
  );
}

function LockCard({ reason, freeUsed }: { reason: NonNullable<LockReason>; freeUsed: number }) {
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
    <Card style={{ marginHorizontal: 16, padding: 20, alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: colors.gold }}>
      <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: colors.gold + '33', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="lock-closed" size={28} color={colors.gold} />
      </View>
      <T bold size={18} center>{t.title}</T>
      <T muted center>{t.body}</T>
      {user ? (
        buy ? (
          <Button title="প্ল্যান দেখুন" icon="diamond" variant="gold" onPress={() => router.push('/plans')} style={{ alignSelf: 'stretch' }} />
        ) : null
      ) : (
        <>
          <Button title="লগইন / একাউন্ট খুলুন" icon="log-in" onPress={() => router.push('/login')} style={{ alignSelf: 'stretch' }} />
          {buy ? (
            <Button title="প্ল্যান দেখুন" variant="outline" onPress={() => router.push('/plans')} style={{ alignSelf: 'stretch' }} />
          ) : null}
        </>
      )}
    </Card>
  );
}
