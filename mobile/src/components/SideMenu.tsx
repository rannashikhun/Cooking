import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { router } from '../lib/nav';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ModalInsets } from './ModalInsets';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { useUi } from '../context/UiContext';
import { PRIVACY_URL } from '../lib/config';
import { toBengaliDigits } from '../lib/format';
import { recordCategoryInterestClick } from '../lib/service';
import { BrandMark } from './Brand';
import { CategoryIcon } from './CategoryIcon';
import { Avatar, T } from './ui';

type Item = { icon: keyof typeof Ionicons.glyphMap; label: string; subtitle: string; go: () => void; badge?: number; path?: string };

/** The menu that slides in from the left, like the website's mobile menu. */
export function SideMenu() {
  const { menuOpen, menuTab, closeMenu, setFilter, bumpInterest, filter } = useUi();
  const pathname = usePathname();
  const { colors, theme } = useAppTheme();
  const { user, unreadMessages, signOut } = useAuth();
  const { categories, recipes, tips, blogPosts } = useData();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelW = Math.min(310, width * 0.84);
  const x = useRef(new Animated.Value(-panelW)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const [visible, setVisible] = useState(false);
  const [tab, setTab] = useState<'cats' | 'links'>('cats');

  useEffect(() => {
    if (menuOpen) {
      // Open on the tab that holds the page the person is on.
      setTab(menuTab === 'cats' || pathname === '/recipes' || pathname === '/' ? 'cats' : linkPaths.some((p) => onPath(p)) ? 'links' : 'cats');
      setVisible(true);
      Animated.parallel([
        Animated.timing(x, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else if (visible) {
      Animated.parallel([
        Animated.timing(x, { toValue: -panelW, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start(() => setVisible(false));
    }
  }, [menuOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (fn: () => void) => {
    closeMenu();
    setTimeout(fn, 180);
  };

  const items: Item[] = [
    { icon: 'diamond-outline', label: 'প্রিমিয়াম রেসিপি', subtitle: 'সব প্রিমিয়াম রেসিপি এক জায়গায়', go: () => router.navigate('/premium'), path: '/premium' },
    { icon: 'mail-outline', label: 'যোগাযোগ', subtitle: 'সরাসরি বার্তা ও সহায়তা', go: () => router.push('/about'), path: '/about' },
  ];
  const mine: Item[] = user
    ? [
        { icon: 'chatbubbles-outline', label: 'এডমিনের সাথে কথা', subtitle: 'প্রশ্ন বা সাহায্য', go: () => router.push('/messages'), badge: unreadMessages, path: '/messages' },
        { icon: 'time-outline', label: 'সম্প্রতি দেখা', subtitle: 'যে রেসিপিগুলো দেখেছেন', go: () => router.push('/history'), path: '/history' },
      ]
    : [];
  const onPath = (p: string) => pathname === p || pathname.startsWith(p + '/');
  const linkPaths = [...items, ...mine, { path: '/tips' }, { path: '/blog' }].map((it) => it.path).filter(Boolean) as string[];
  const onRecipes = pathname === '/recipes';

  const count = (name: string) => recipes.filter((r) => r.category === name).length;

  const logout = () =>
    Alert.alert('লগআউট', 'আপনি কি লগআউট করতে চান?', [
      { text: 'না', style: 'cancel' },
      { text: 'হ্যাঁ, লগআউট', style: 'destructive', onPress: () => signOut() },
    ]);

  const Row = ({ it }: { it: Item }) => {
    const on = Boolean(it.path && onPath(it.path));
    return (
    <Pressable
      onPress={() => (on ? closeMenu() : go(it.go))}
      accessibilityState={{ selected: on }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: on ? colors.primary + '55' : '#F0EEEA',
        backgroundColor: on ? colors.primary + '12' : pressed ? '#F3F8F4' : '#FAF9F7',
        overflow: 'hidden',
      })}
    >
      {on ? <ActiveBar color={colors.primary} /> : null}
      <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: on ? colors.primary : '#FFF', borderWidth: 1, borderColor: on ? colors.primary : '#E7E5E0', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={it.icon} size={18} color={on ? '#FFF' : colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <T size={13.5} lines={1} color={on ? colors.primary : '#2B2722'}>
          {it.label}
        </T>
        <T muted size={11} lines={1}>
          {it.subtitle}
        </T>
      </View>
      {it.badge ? (
        <View style={{ minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}>
          <T bold size={10} color="#FFF" style={{ lineHeight: 14 }}>
            {toBengaliDigits(it.badge)}
          </T>
        </View>
      ) : null}
      {on ? <HereTag color={colors.primary} /> : <Ionicons name="chevron-forward" size={16} color="#C9C9C9" />}
    </Pressable>
    );
  };

  if (!visible) return null;

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={closeMenu}>
      <ModalInsets>
      {(insets) => (
      <>
      <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)', opacity: fade }}>
        <Pressable style={{ flex: 1 }} onPress={closeMenu} accessibilityLabel="মেনু বন্ধ করুন" />
      </Animated.View>
      <Animated.View
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          width: panelW,
          backgroundColor: '#FFFFFF',
          transform: [{ translateX: x }],
          shadowColor: '#000',
          shadowOpacity: 0.25,
          shadowRadius: 20,
          elevation: 16,
          borderTopRightRadius: 22,
          borderBottomRightRadius: 22,
          overflow: 'hidden',
        }}
      >
        <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20, paddingHorizontal: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#F1F1F1' }}>
            <BrandMark compact />
            <Pressable onPress={closeMenu} hitSlop={10} style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F5F4' }}>
              <Ionicons name="close" size={20} color="#1A1A1A" />
            </Pressable>
          </View>

          <Pressable
            onPress={() => go(() => (user ? router.navigate('/profile') : router.push({ pathname: '/login', params: { next: '/profile' } })))}
            style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: colors.primary + (pathname === '/profile' ? '1C' : '0F'), borderWidth: pathname === '/profile' ? 1.5 : 1, borderColor: colors.primary + (pathname === '/profile' ? '77' : '22') }}
          >
            {user ? <Avatar uri={user.photoURL} name={user.displayName} size={42} /> : (
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="person" size={20} color="#FFF" />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <T bold size={14.5} lines={1}>
                {user ? user.displayName || 'সদস্য' : 'লগইন / নতুন একাউন্ট'}
              </T>
              <T muted size={12} lines={1}>
                {user ? 'আমার প্রোফাইল দেখুন' : 'প্রিয় রেসিপি সব জায়গায় একসাথে'}
              </T>
            </View>
            {pathname === '/profile' ? <HereTag color={colors.primary} /> : <Ionicons name="chevron-forward" size={18} color={colors.primary} />}
          </Pressable>

          {/* টিপস and ব্লগ, side by side under the profile card, like the website's menu (their ask, Dec 25). */}
          <View style={{ marginTop: 12, flexDirection: 'row', gap: 10 }}>
            {(
              [
                ['/tips', 'টিপস', 'bulb', '#B7791F', '#FFF6E0', '#F3DFAE', tips.length],
                ['/blog', 'ব্লগ', 'create', '#6B4FA8', '#F3EEFB', '#DCD0F2', blogPosts.length],
              ] as const
            ).map(([path, label, icon, ink, soft, line, n]) => {
              const on = onPath(path);
              return (
                <Pressable
                  key={path}
                  onPress={() => (on ? closeMenu() : go(() => router.push(path)))}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={({ pressed }) => ({
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 9,
                    paddingHorizontal: 10,
                    paddingVertical: 10,
                    borderRadius: 16,
                    backgroundColor: on ? ink : pressed ? line : soft,
                    borderWidth: 1,
                    borderColor: on ? ink : line,
                  })}
                >
                  <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: on ? 'rgba(255,255,255,0.2)' : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={icon} size={18} color={on ? '#FFFFFF' : ink} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T bold size={14} color={on ? '#FFFFFF' : '#2B2722'} lines={1}>
                      {label}
                    </T>
                    <T size={10.5} color={on ? 'rgba(255,255,255,0.85)' : ink} lines={1}>
                      {toBengaliDigits(n)}টি লেখা
                    </T>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* Two tabs under the profile: categories, one under another, and useful links */}
          <View style={{ marginTop: 16, flexDirection: 'row', backgroundColor: '#F4F2EE', borderRadius: 14, padding: 4 }}>
            {(
              [
                ['cats', 'ক্যাটাগরি', 'grid-outline'],
                ['links', 'প্রয়োজনীয় লিংক', 'link-outline'],
              ] as const
            ).map(([key, label, icon]) => {
              const on = tab === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setTab(key)}
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, borderRadius: 11, backgroundColor: on ? '#FFF' : 'transparent', elevation: on ? 2 : 0, shadowColor: '#000', shadowOpacity: on ? 0.08 : 0, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } }}
                >
                  <Ionicons name={icon} size={15} color={on ? colors.primary : '#8A8378'} />
                  <T size={12.5} color={on ? colors.primary : '#6B645A'}>{label}</T>
                </Pressable>
              );
            })}
          </View>

          {tab === 'links' ? (
            <View style={{ gap: 8, marginTop: 12 }}>
              {items.map((it) => (
                <Row key={it.label} it={it} />
              ))}
              {mine.map((it) => (
                <Row key={it.label} it={it} />
              ))}
              <Row it={{ icon: 'shield-checkmark-outline', label: 'গোপনীয়তা নীতি', subtitle: 'আপনার তথ্য কীভাবে রাখি', go: () => WebBrowser.openBrowserAsync(PRIVACY_URL) }} />
            </View>
          ) : (
            <View style={{ marginTop: 12, gap: 6 }}>
              <Pressable
                onPress={() =>
                  go(() => {
                    setFilter('সব');
                    router.navigate('/recipes');
                  })
                }
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14, backgroundColor: onRecipes && filter === 'সব' ? colors.primary + '1C' : pressed ? '#F3F8F4' : colors.primary + '0C', borderWidth: onRecipes && filter === 'সব' ? 1.5 : 1, borderColor: colors.primary + (onRecipes && filter === 'সব' ? '77' : '22'), overflow: 'hidden' })}
              >
                {onRecipes && filter === 'সব' ? <ActiveBar color={colors.primary} /> : null}
                <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="restaurant" size={17} color="#FFF" />
                </View>
                <T size={13.5} style={{ flex: 1 }} color="#2B2722">সব রেসিপি</T>
                <T bold size={11} color={colors.primary}>{toBengaliDigits(recipes.length)}টি</T>
                {onRecipes && filter === 'সব' ? <HereTag color={colors.primary} /> : <Ionicons name="chevron-forward" size={16} color={colors.primary} />}
              </Pressable>
              {/* Categories with the most recipes first, as on the recipe page. */}
              {[...categories]
                .map((c, i) => ({ c, i, n: recipes.filter((r) => r.category === c.name).length }))
                .sort((a, b) => b.n - a.n || a.i - b.i)
                .map(({ c }) => {
                const on = onRecipes && filter === c.name;
                return (
                <Pressable
                  key={c.id}
                  accessibilityState={{ selected: on }}
                  onPress={() =>
                    go(() => {
                      recordCategoryInterestClick(user?.uid, c.name);
                      bumpInterest();
                      setFilter(c.name);
                      router.navigate('/recipes');
                    })
                  }
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    borderRadius: 14,
                    borderWidth: on ? 1.5 : 1,
                    borderColor: on ? colors.accent + '88' : pressed ? '#E8C6BD' : '#F1EFEA',
                    backgroundColor: on ? '#FBEDEA' : pressed ? '#FDF4F1' : '#FAF9F7',
                    overflow: 'hidden',
                  })}
                >
                  {on ? <ActiveBar color={colors.accent} /> : null}
                  <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: '#FFF', borderWidth: 1, borderColor: on ? colors.accent + '66' : '#ECEAE5', alignItems: 'center', justifyContent: 'center' }}>
                    <CategoryIcon iconKey={c.iconKey} iconImageUrl={c.iconImageUrl} name={c.name} size={22} />
                  </View>
                  <T size={13.5} lines={1} style={{ flex: 1 }} color={on ? colors.accent : '#2B2722'}>{c.name}</T>
                  <View style={{ backgroundColor: on ? '#FFF' : '#F1EEE8', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 }}>
                    <T bold size={10.5} color={on ? colors.accent : '#6B645A'}>{toBengaliDigits(count(c.name))}টি</T>
                  </View>
                  {on ? <HereTag color={colors.accent} /> : <Ionicons name="chevron-forward" size={15} color="#C9C9C9" />}
                </Pressable>
                );
              })}
              {categories.length === 0 ? <T muted size={12.5} style={{ padding: 8 }}>ক্যাটাগরি লোড হচ্ছে…</T> : null}
            </View>
          )}

          {user ? (
            <Pressable onPress={() => go(logout)} style={{ marginTop: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.accent + '40', backgroundColor: colors.accent + '0A' }}>
              <Ionicons name="log-out-outline" size={18} color={colors.accent} />
              <T size={13.5} color={colors.accent}>
                লগআউট
              </T>
            </Pressable>
          ) : null}
        </ScrollView>
      </Animated.View>
      </>
      )}
      </ModalInsets>
    </Modal>
  );
}

/** A short coloured bar on the left edge of the menu item for the open page. */
function ActiveBar({ color }: { color: string }) {
  return <View style={{ position: 'absolute', left: 0, top: 8, bottom: 8, width: 4, borderTopRightRadius: 3, borderBottomRightRadius: 3, backgroundColor: color }} />;
}

/** "এখানে" mark on the menu item for the page the person is on. */
function HereTag({ color }: { color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: color, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 }}>
      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#FFF' }} />
      <T bold size={9.5} color="#FFF" style={{ lineHeight: 13 }}>এখানে</T>
    </View>
  );
}
