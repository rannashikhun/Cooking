import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import NetInfo, { useNetInfo } from '@react-native-community/netinfo';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, BackHandler, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../context/ThemeContext';
import { useUi } from '../context/UiContext';
import { cookTimeLabel, splitStepTitle, toBengaliDigits } from '../lib/format';
import { getOfflineRecipe, listOfflineRecipes, OFFLINE_MAX, removeOfflineRecipe, tidyOfflineRecipes, useOfflineIds, type OfflineRecipe } from '../lib/offlineRecipes';
import { CookingMotion } from './AnimatedSplash';
import { BrandMark } from './Brand';
import { AccessBadge } from './RecipeCard';
import { CookMode } from './RecipeDiary';
import { Pic, T } from './ui';

/** True only when the phone says for sure that there is no internet. */
export function useOffline() {
  const net = useNetInfo();
  // In a browser the reachability check is a cross-site request that can fail for reasons
  // unrelated to the connection, so there only the browser's own online flag counts.
  if (Platform.OS === 'web') return net.isConnected === false;
  return net.isConnected === false || (net.isConnected === true && net.isInternetReachable === false);
}

type Mode = { kind: 'page' } | { kind: 'list' } | { kind: 'recipe'; id: string };

const OFF = { bg: '#FBEFEA', ring: '#F6DCD3', icon: '#D4563A', title: '#8E2F1A' };
const ON = { bg: '#E9F6EC', ring: '#CBE7D2', icon: '#1E7B34', title: '#145A26' };

/**
 * When the internet goes, the offline page covers the app at once. From it the
 * person can open the recipes they saved with the download button; nothing
 * else opens until the internet is back. When it comes back the page turns green
 * and closes by itself.
 */
export function OfflineGate() {
  const offline = useOffline();
  const { closeMenu } = useUi();
  const [shown, setShown] = useState(false);
  const [back, setBack] = useState(false);
  const [mode, setMode] = useState<Mode>({ kind: 'page' });
  const tint = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (offline) {
      closeMenu();
      setShown(true);
      setBack(false);
      setMode({ kind: 'page' });
      tint.setValue(0);
      return;
    }
    if (!shown) return;
    setBack(true);
    Animated.timing(tint, { toValue: 1, duration: 500, useNativeDriver: false }).start();
    if (mode.kind === 'page') {
      const t = setTimeout(() => setShown(false), 2200);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offline]);

  useEffect(() => {
    if (!shown) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (mode.kind === 'recipe') setMode({ kind: 'list' });
      else if (mode.kind === 'list') setMode({ kind: 'page' });
      else if (back) setShown(false);
      return true;
    });
    return () => sub.remove();
  }, [shown, mode, back]);

  if (!shown) return null;
  const close = () => setShown(false);
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 900 }}>
      {mode.kind === 'page' ? (
        <OfflinePage tint={tint} back={back} onFavorites={() => setMode({ kind: 'list' })} onContinue={close} />
      ) : mode.kind === 'list' ? (
        <OfflineList back={back} onBack={() => setMode({ kind: 'page' })} onOpen={(id) => setMode({ kind: 'recipe', id })} onContinue={close} />
      ) : (
        <OfflineReader id={mode.id} back={back} onBack={() => setMode({ kind: 'list' })} onContinue={close} />
      )}
    </View>
  );
}

function OfflinePage({ tint, back, onFavorites, onContinue }: { tint: Animated.Value; back: boolean; onFavorites: () => void; onContinue: () => void }) {
  const insets = useSafeAreaInsets();
  const [checking, setChecking] = useState(false);
  const saved = useOfflineIds().length;
  const retry = async () => {
    setChecking(true);
    await NetInfo.refresh().catch(() => {});
    setTimeout(() => setChecking(false), 900);
  };
  const bg = tint.interpolate({ inputRange: [0, 1], outputRange: [OFF.bg, ON.bg] });
  const ring = tint.interpolate({ inputRange: [0, 1], outputRange: [OFF.ring, ON.ring] });
  const c = back ? ON : OFF;
  return (
    <Animated.View style={{ flex: 1, backgroundColor: bg, paddingTop: insets.top + 18, paddingBottom: insets.bottom + 18, paddingHorizontal: 26 }}>
      <View style={{ alignItems: 'center' }}>
        <BrandMark compact />
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        <Animated.View style={{ width: 116, height: 116, borderRadius: 58, backgroundColor: ring, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', paddingTop: 6 }}>
            <CookingMotion width={74} />
          </View>
        </Animated.View>
        <T bold size={21} center color={c.title}>
          {back ? 'ইন্টারনেট ফিরে এসেছে' : 'ইন্টারনেট সংযোগ নেই'}
        </T>
        <T center size={14.5} color="#5A5044" style={{ lineHeight: 24 }}>
          {back
            ? 'এখনই অ্যাপে ফিরিয়ে নেওয়া হচ্ছে...'
            : 'নতুন রান্না শিখতে ইন্টারনেট লাগবে। ওয়াই-ফাই বা মোবাইল ডাটা চালু আছে কি না দেখে আবার চেষ্টা করুন।'}
        </T>
        {back ? (
          <Pressable onPress={onContinue} style={({ pressed }) => ({ marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: ON.icon, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 999, opacity: pressed ? 0.85 : 1 })}>
            <Ionicons name="arrow-forward" size={18} color="#FFF" />
            <T bold color="#FFF">অ্যাপে ফিরে যান</T>
          </Pressable>
        ) : (
          <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 8 }}>
            <Pressable
              onPress={onFavorites}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: OFF.ring, padding: 14, opacity: pressed ? 0.9 : 1 })}
            >
              <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: '#E9F6EC', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="cloud-download" size={21} color="#1E7B34" />
              </View>
              <View style={{ flex: 1 }}>
                <T bold size={15}>অফলাইন রেসিপি দেখুন</T>
                <T muted size={12}>{saved ? `${toBengaliDigits(saved)}/${toBengaliDigits(OFFLINE_MAX)}টি রেসিপি ফোনে রাখা আছে` : 'অফলাইনে রাখা রেসিপি নেট ছাড়াই পড়ুন'}</T>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#C9C2B6" />
            </Pressable>
            <Pressable
              onPress={retry}
              disabled={checking}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: OFF.icon, paddingVertical: 13, borderRadius: 999, opacity: pressed ? 0.85 : 1 })}
            >
              {checking ? <ActivityIndicator size="small" color="#FFF" /> : <Ionicons name="refresh" size={18} color="#FFF" />}
              <T bold color="#FFF">আবার চেষ্টা করুন</T>
            </Pressable>
          </View>
        )}
      </View>
      <T center size={12} color="#938C82">
        সংযোগ ফিরলে অ্যাপ নিজে থেকেই চালু হবে
      </T>
    </Animated.View>
  );
}

function TopBar({ title, onBack, back, onContinue }: { title: string; onBack: () => void; back: boolean; onContinue: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#EFEDE8' }}>
      <View style={{ height: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 }}>
        <Pressable onPress={onBack} hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="arrow-back" size={23} color="#1F2937" />
        </Pressable>
        <T bold size={17} lines={1} style={{ flex: 1 }}>{title}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 10, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: back ? ON.bg : OFF.bg }}>
          <Ionicons name={back ? 'wifi' : 'cloud-offline-outline'} size={13} color={back ? ON.icon : OFF.icon} />
          <T bold size={11} color={back ? ON.icon : OFF.icon}>{back ? 'অনলাইন' : 'অফলাইন'}</T>
        </View>
      </View>
      {back ? (
        <Pressable onPress={onContinue} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: ON.icon, paddingVertical: 9 }}>
          <Ionicons name="wifi" size={15} color="#FFF" />
          <T bold size={13} color="#FFF">ইন্টারনেট ফিরে এসেছে · অ্যাপে ফিরে যান</T>
        </Pressable>
      ) : null}
    </View>
  );
}

function OfflineList({ back, onBack, onOpen, onContinue }: { back: boolean; onBack: () => void; onOpen: (id: string) => void; onContinue: () => void }) {
  const { colors } = useAppTheme();
  const ids = useOfflineIds();
  const list = useMemo(() => listOfflineRecipes(), [ids.join(',')]);
  const [askId, setAskId] = useState<string | null>(null);
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title="অফলাইন রেসিপি" onBack={onBack} back={back} onContinue={onContinue} />
      <ScrollView contentContainerStyle={{ paddingVertical: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingBottom: 12 }}>
          <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: '#E9F6EC', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="cloud-download" size={16} color="#1E7B34" />
          </View>
          <T bold size={17} style={{ flex: 1 }}>ফোনে রাখা রেসিপি</T>
          <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: '#E9F6EC' }}>
            <T bold size={12.5} color="#145A26">{toBengaliDigits(list.length)}/{toBengaliDigits(OFFLINE_MAX)} রেসিপি</T>
          </View>
        </View>
        {list.length ? (
          list.map((x) => {
            const asking = askId === x.recipe.id;
            return (
            <View key={x.recipe.id} style={{ marginHorizontal: 16, marginBottom: 12, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: asking ? '#F0C9BC' : '#EFE9DF', overflow: 'hidden' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Pressable
                  onPress={() => onOpen(x.recipe.id)}
                  style={({ pressed }) => ({ flex: 1, flexDirection: 'row', padding: 9, gap: 12, opacity: pressed ? 0.9 : 1 })}
                >
                  <View style={{ width: 120, aspectRatio: 16 / 9, alignSelf: 'center', borderRadius: 12, overflow: 'hidden', backgroundColor: '#EFE6DA' }}>
                    <Pic uri={x.recipe.imageUrl} style={{ width: '100%', height: '100%' }} />
                    <View style={{ position: 'absolute', top: 5, left: 5 }}>
                      <AccessBadge premium={x.recipe.isPremium} id={x.recipe.id} size="sm" />
                    </View>
                  </View>
                  <View style={{ flex: 1, justifyContent: 'center', gap: 4 }}>
                    <T bold size={11} color={colors.primary}>{x.recipe.category}</T>
                    <T bold size={15} lines={2}>{x.recipe.title}</T>
                    <T muted size={12}>{cookTimeLabel(x.recipe.cookTime)}</T>
                  </View>
                </Pressable>
                <Pressable
                  onPress={() => setAskId(asking ? null : x.recipe.id)}
                  hitSlop={8}
                  accessibilityLabel="ফোন থেকে সরান"
                  style={({ pressed }) => ({ width: 36, height: 36, marginRight: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: asking || pressed ? '#FBE3DA' : '#FBEFEA' })}
                >
                  <Ionicons name="trash-outline" size={17} color="#B5412A" />
                </Pressable>
              </View>
              {asking ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: '#FDF4F0', borderTopWidth: 1, borderTopColor: '#F3DDD4' }}>
                  <T size={12.5} color="#7A3322" style={{ flex: 1 }}>ফোন থেকে সরাবেন? পরে আবার ডাউনলোড করা যাবে।</T>
                  <Pressable onPress={() => setAskId(null)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E7DCD5' }}>
                    <T bold size={12} color="#6B645A">না</T>
                  </Pressable>
                  <Pressable
                    onPress={() => { removeOfflineRecipe(x.recipe.id); setAskId(null); }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#B5412A' }}
                  >
                    <Ionicons name="trash" size={12} color="#FFF" />
                    <T bold size={12} color="#FFF">সরান</T>
                  </Pressable>
                </View>
              ) : null}
            </View>
            );
          })
        ) : (
          <View style={{ alignItems: 'center', padding: 30, gap: 10 }}>
            <Ionicons name="cloud-download-outline" size={46} color={colors.muted} />
            <T bold size={16} center>ফোনে কোনো রেসিপি রাখা নেই</T>
            <T muted center>ইন্টারনেট থাকা অবস্থায় ফ্রি রেসিপির পাতার ওপরে ডাউনলোড বোতাম চাপলে সেটা নেট ছাড়াও পড়া যাবে। সর্বোচ্চ ৫টি রাখা যায়।</T>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function OfflineReader({ id, back, onBack, onContinue }: { id: string; back: boolean; onBack: () => void; onContinue: () => void }) {
  const { colors, recipeScale } = useAppTheme();
  const data = useMemo<OfflineRecipe | null>(() => getOfflineRecipe(id), [id]);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [cooking, setCooking] = useState(false);
  const insets = useSafeAreaInsets();
  if (!data) return <OfflineList back={back} onBack={onBack} onOpen={() => {}} onContinue={onContinue} />;
  const { recipe, content } = data;
  const s = recipeScale;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={recipe.title} onBack={onBack} back={back} onContinue={onContinue} />
      <ScrollView contentContainerStyle={{ paddingBottom: content.steps.length ? 110 : 40 }}>
        <View style={{ marginHorizontal: 16, marginTop: 14, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#E4DCC8' }}>
          <Pic uri={recipe.imageUrl} style={{ width: '100%', aspectRatio: 16 / 9 }} />
          <View style={{ position: 'absolute', top: 10, left: 10 }}>
            <AccessBadge premium={recipe.isPremium} id={recipe.id} />
          </View>
        </View>
        <View style={{ marginHorizontal: 16, marginTop: 12, backgroundColor: '#FCF9F2', borderRadius: 16, borderWidth: 1, borderColor: '#E4DCC8', padding: 16, gap: 18 }}>
          <View style={{ gap: 6 }}>
            <T recipe bold size={26} color="#1F1A14" style={{ lineHeight: 26 * s * 1.4 }}>{recipe.title}</T>
          </View>
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 4, height: 20, borderRadius: 2, backgroundColor: colors.accent }} />
              <T recipe bold size={20} color="#1F1A14" style={{ flex: 1 }}>প্রয়োজনীয় উপকরণ</T>
              <T muted size={11.5}>{toBengaliDigits(content.ingredients.length)}টি</T>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 }}>
              {content.ingredients.map((ing, i) => {
                const on = Boolean(checked[i]);
                return (
                  <Pressable
                    key={i}
                    onPress={() => setChecked((p) => ({ ...p, [i]: !p[i] }))}
                    style={{ width: '48.8%', flexDirection: 'row', alignItems: 'flex-start', gap: 7, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 12, borderWidth: 1, backgroundColor: on ? '#EEF6EF' : '#FFFFFF', borderColor: on ? colors.primary + '4D' : '#E4DCC8' }}
                  >
                    <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={17} color={on ? colors.primary : '#A89C88'} style={{ marginTop: 2 * s }} />
                    <T recipe size={15} color={on ? '#8C8070' : '#241E17'} style={{ flex: 1, textDecorationLine: on ? 'line-through' : 'none', lineHeight: 15 * s * 1.45 }}>
                      {ing}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 4, height: 20, borderRadius: 2, backgroundColor: colors.accent }} />
              <T recipe bold size={20} color="#1F1A14" style={{ flex: 1 }}>প্রস্তুত প্রণালী</T>
              <T muted size={11.5}>{toBengaliDigits(content.steps.length)}টি ধাপ</T>
            </View>
            {content.steps.map((raw, i) => {
              const { title, text } = splitStepTitle(raw);
              const img = content.stepImages?.[i];
              return (
                <View key={i} style={{ gap: 8, paddingTop: i ? 12 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: '#E8E0CD' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#E8F5EA', borderWidth: 1, borderColor: '#CFE3D3', alignItems: 'center', justifyContent: 'center' }}>
                      <T bold size={16} color="#1E7B34">{toBengaliDigits(i + 1)}</T>
                    </View>
                    <View style={{ flex: 1 }}>
                      <T size={11} color="#8A7F6E">ধাপ {toBengaliDigits(i + 1)} / {toBengaliDigits(content.steps.length)}</T>
                      <T recipe bold size={18} color="#161616" style={{ lineHeight: 18 * s * 1.35 }}>{title || `ধাপ ${toBengaliDigits(i + 1)}`}</T>
                    </View>
                  </View>
                  {img ? <Pic uri={img} style={{ width: '100%', height: 170, borderRadius: 12 }} /> : null}
                  <T recipe size={16.5} color="#241E17" style={{ lineHeight: 16.5 * s * 1.85 }}>{text}</T>
                </View>
              );
            })}
          </View>
          {content.chefTip ? (
            <View style={{ padding: 14, borderRadius: 14, backgroundColor: '#F1F6EF', gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <MaterialCommunityIcons name="chef-hat" size={17} color={colors.primary} />
                <T recipe bold size={15} color={colors.primary}>শেফের বিশেষ টিপস</T>
              </View>
              <T recipe size={15.5} color="#241E17">{content.chefTip}</T>
            </View>
          ) : null}
        </View>
      </ScrollView>
      {content.steps.length ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 8) + 14, alignItems: 'center' }}>
          <Pressable
            onPress={() => setCooking(true)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 22,
              height: 48,
              borderRadius: 24,
              backgroundColor: pressed ? colors.primaryDark : colors.primary,
              shadowColor: '#000',
              shadowOpacity: 0.2,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 4 },
              elevation: 8,
            })}
          >
            <MaterialCommunityIcons name="chef-hat" size={20} color="#FFF" />
            <T bold size={15} color="#FFF">রান্না শুরু করুন</T>
          </Pressable>
        </View>
      ) : null}
      {cooking ? (
        <CookMode
          title={recipe.title}
          ingredients={content.ingredients}
          steps={content.steps}
          images={content.stepImages || []}
          checked={checked}
          onToggle={(i) => setChecked((p) => ({ ...p, [i]: !p[i] }))}
          onClose={() => setCooking(false)}
        />
      ) : null}
    </View>
  );
}

/** Once per app start: drops premium recipes and anything past the limit kept by older versions. */
export function OfflineTidy() {
  useEffect(() => {
    tidyOfflineRecipes();
  }, []);
  return null;
}
