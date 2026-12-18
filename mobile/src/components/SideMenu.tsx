import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

type Item = { icon: keyof typeof Ionicons.glyphMap; label: string; subtitle: string; go: () => void; badge?: number };

/** The menu that slides in from the left, like the website's mobile menu. */
export function SideMenu() {
  const { menuOpen, closeMenu, setFilter, bumpInterest } = useUi();
  const { colors, theme } = useAppTheme();
  const { user, unreadMessages, signOut } = useAuth();
  const { categories, recipes } = useData();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelW = Math.min(310, width * 0.84);
  const x = useRef(new Animated.Value(-panelW)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (menuOpen) {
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
    { icon: 'bulb-outline', label: 'রান্নার টিপস', subtitle: 'ছোট ছোট কাজের কৌশল', go: () => router.push('/tips') },
    ...(theme.showMembershipTab
      ? [{ icon: 'diamond-outline' as const, label: 'সদস্যপদ', subtitle: 'প্ল্যান ও সাবস্ক্রিপশন', go: () => router.navigate('/membership') }]
      : []),
    { icon: 'book-outline', label: 'ব্লগ', subtitle: 'রান্নার গল্প ও টিপস', go: () => router.push('/blog') },
    { icon: 'mail-outline', label: 'যোগাযোগ', subtitle: 'সরাসরি বার্তা ও সহায়তা', go: () => router.push('/about') },
  ];
  const mine: Item[] = user
    ? [
        { icon: 'chatbubbles-outline', label: 'এডমিনের সাথে কথা', subtitle: 'প্রশ্ন বা সাহায্য', go: () => router.push('/messages'), badge: unreadMessages },
        { icon: 'time-outline', label: 'সম্প্রতি দেখা', subtitle: 'যে রেসিপিগুলো দেখেছেন', go: () => router.push('/history') },
        ...(theme.purchasesEnabled ? [{ icon: 'receipt-outline' as const, label: 'আমার অর্ডার', subtitle: 'পেমেন্টের অবস্থা', go: () => router.push('/orders') }] : []),
      ]
    : [];

  const count = (name: string) => recipes.filter((r) => r.category === name).length;

  const logout = () =>
    Alert.alert('লগআউট', 'আপনি কি লগআউট করতে চান?', [
      { text: 'না', style: 'cancel' },
      { text: 'হ্যাঁ, লগআউট', style: 'destructive', onPress: () => signOut() },
    ]);

  const Row = ({ it }: { it: Item }) => (
    <Pressable
      onPress={() => go(it.go)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#F0EEEA',
        backgroundColor: pressed ? '#F3F8F4' : '#FAF9F7',
      })}
    >
      <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E7E5E0', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={it.icon} size={18} color={colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <T bold size={14.5} lines={1}>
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
      <Ionicons name="chevron-forward" size={16} color="#C9C9C9" />
    </Pressable>
  );

  if (!visible) return null;

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={closeMenu}>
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
            onPress={() => go(() => (user ? router.navigate('/profile') : router.push('/login')))}
            style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: colors.primary + '0F', borderWidth: 1, borderColor: colors.primary + '22' }}
          >
            {user ? <Avatar uri={user.photoURL} name={user.displayName} size={42} /> : (
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="person" size={20} color="#FFF" />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <T bold size={15} lines={1}>
                {user ? user.displayName || 'সদস্য' : 'লগইন / নতুন একাউন্ট'}
              </T>
              <T muted size={12} lines={1}>
                {user ? 'আমার প্রোফাইল দেখুন' : 'প্রিয় রেসিপি সব জায়গায় একসাথে'}
              </T>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.primary} />
          </Pressable>

          <T bold size={11} color="#9CA3AF" style={{ marginTop: 18, marginBottom: 8, marginLeft: 4 }}>
            প্রয়োজনীয় লিংক
          </T>
          <View style={{ gap: 8 }}>
            {items.map((it) => (
              <Row key={it.label} it={it} />
            ))}
            {mine.map((it) => (
              <Row key={it.label} it={it} />
            ))}
            <Row it={{ icon: 'shield-checkmark-outline', label: 'গোপনীয়তা নীতি', subtitle: 'আপনার তথ্য কীভাবে রাখি', go: () => WebBrowser.openBrowserAsync(PRIVACY_URL) }} />
          </View>

          {categories.length ? (
            <View style={{ marginTop: 20, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#F1F1F1' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, paddingHorizontal: 4 }}>
                <T bold size={12.5} color="#4B5563">
                  রেসিপি ক্যাটাগরি
                </T>
                <View style={{ backgroundColor: colors.primary + '14', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 }}>
                  <T bold size={11} color={colors.primary}>
                    {toBengaliDigits(categories.length)}টি
                  </T>
                </View>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
                {categories.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() =>
                      go(() => {
                        recordCategoryInterestClick(user?.uid, c.name);
                        bumpInterest();
                        setFilter(c.name);
                        router.navigate('/recipes');
                      })
                    }
                    style={({ pressed }) => ({
                      width: (panelW - 32 - 9) / 2,
                      alignItems: 'center',
                      gap: 6,
                      paddingVertical: 11,
                      paddingHorizontal: 6,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: pressed ? '#E8C6BD' : '#F1EFEA',
                      backgroundColor: pressed ? '#FDF4F1' : '#FAF8F5',
                    })}
                  >
                    <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#ECEAE5', alignItems: 'center', justifyContent: 'center' }}>
                      <CategoryIcon iconKey={c.iconKey} iconImageUrl={c.iconImageUrl} name={c.name} size={26} />
                    </View>
                    <T size={12.5} center lines={2}>
                      {c.name}
                    </T>
                    <T muted size={10.5}>
                      {toBengaliDigits(count(c.name))}টি রেসিপি
                    </T>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {user ? (
            <Pressable onPress={() => go(logout)} style={{ marginTop: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.accent + '40', backgroundColor: colors.accent + '0A' }}>
              <Ionicons name="log-out-outline" size={18} color={colors.accent} />
              <T bold size={14} color={colors.accent}>
                লগআউট
              </T>
            </Pressable>
          ) : null}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}
