import { Ionicons } from '@expo/vector-icons';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AdPreviewHost } from '../components/AdPreviewHost';
import { PremiumGateHost } from '../components/PremiumGate';
import { AnimatedSplash } from '../components/AnimatedSplash';
import { RouteLoader } from '../components/RouteLoader';
import { ScreenTracker } from '../components/ScreenTracker';
import { MonetizationBridge } from '../components/Monetization';
import { OfflineTidy, OfflineGate } from '../components/Offline';
import { PushHost } from '../components/PushHost';
import { SideMenu } from '../components/SideMenu';
import { Button, T } from '../components/ui';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { DataProvider, useData } from '../context/DataContext';
import { ThemeProvider, useAppTheme } from '../context/ThemeContext';
import { ToastProvider, useToast } from '../context/ToastContext';
import { UiProvider } from '../context/UiContext';
import { GOOGLE_WEB_CLIENT_ID } from '../lib/config';
import { ensureFontLoaded, FONT_FACES } from '../lib/fonts';
import { loadLocalStore } from '../lib/localStore';
import { startVisitStats } from '../lib/visitStats';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Web preview only: phones show no scroll bars, so hide the browser's own bars
// and the preview looks like the real app.
if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('no-scrollbars')) {
  const st = document.createElement('style');
  st.id = 'no-scrollbars';
  st.textContent = '*{scrollbar-width:none;-ms-overflow-style:none}*::-webkit-scrollbar{display:none;width:0;height:0}';
  document.head.appendChild(st);
}

try {
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
} catch {
  // Google sign-in is not available in this build (e.g. Expo Go).
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([loadLocalStore(), ensureFontLoaded('hind-siliguri'), ensureFontLoaded('noto-serif')])
      .catch(() => {})
      .finally(() => {
        setReady(true);
        startVisitStats();
        SplashScreen.hideAsync().catch(() => {});
      });
  }, []);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <DataProvider>
        <ThemeProvider>
          <AuthProvider>
            <ToastProvider>
              <UiProvider>
                <AppStack />
                <RouteLoader />
                <ScreenTracker />
                <SessionNotice />
                <PushHost />
                <SideMenu />
                <OfflineTidy />
                <OfflineGate />
                <SplashGate />
              </UiProvider>
            </ToastProvider>
          </AuthProvider>
        </ThemeProvider>
      </DataProvider>
    </SafeAreaProvider>
  );
}

/** Tells the person once when the app had to sign them out because their saved sign-in stopped working. */
function SessionNotice() {
  const { sessionEnded, clearSessionEnded } = useAuth();
  const toast = useToast();
  useEffect(() => {
    if (!sessionEnded) return;
    toast('আপনার লগইনের মেয়াদ শেষ হয়েছে। আবার লগইন করুন।');
    clearSessionEnded();
  }, [sessionEnded, toast, clearSessionEnded]);
  return null;
}

/** The website's loading screen, shown while the first recipes arrive (at least ~3 s so the pan tosses a few times, at most ~6 s). */
function SplashGate() {
  const { loaded } = useData();
  const { theme } = useAppTheme();
  const [minDone, setMinDone] = useState(false);
  const [maxDone, setMaxDone] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setMinDone(true), 2750);
    const b = setTimeout(() => setMaxDone(true), 6000);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);
  const onHidden = useCallback(() => setGone(true), []);
  if (gone) return null;
  return (
    <AnimatedSplash
      visible={!(minDone && (loaded || maxDone))}
      onHidden={onHidden}
      appName={theme.appName}
      fonts={{ brand: FONT_FACES['noto-serif'].bold, text: FONT_FACES['hind-siliguri'].regular }}
    />
  );
}

function AppStack() {
  const { colors, font, theme } = useAppTheme();
  const versionCode = Number(Constants.expoConfig?.android?.versionCode || 0);
  const { minVersionCode, latestVersionCode, message, storeUrl } = theme.appUpdate;
  const openStore = () => {
    const pkg = Constants.expoConfig?.android?.package || '';
    const url = /^https:\/\//.test(storeUrl) ? storeUrl : `market://details?id=${pkg}`;
    Linking.openURL(url).catch(() => Linking.openURL(`https://play.google.com/store/apps/details?id=${pkg}`));
  };

  const [askedUpdate, setAskedUpdate] = useState(false);
  useEffect(() => {
    if (askedUpdate || !latestVersionCode || !versionCode || versionCode >= latestVersionCode) return;
    if (minVersionCode && versionCode < minVersionCode) return;
    setAskedUpdate(true);
    Alert.alert('নতুন সংস্করণ', message || 'অ্যাপের নতুন সংস্করণ এসেছে। আপডেট করে নিন।', [
      { text: 'পরে', style: 'cancel' },
      { text: 'আপডেট করুন', onPress: openStore },
    ]);
  }, [latestVersionCode, minVersionCode, versionCode, askedUpdate]);

  if (theme.maintenance.enabled) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14, backgroundColor: colors.background }}>
        <StatusBar style="dark" />
        <Ionicons name="construct-outline" size={56} color={colors.primary} />
        <T bold size={20} center>
          {theme.appName}
        </T>
        <T muted center>
          {theme.maintenance.message || 'অ্যাপের কাজ চলছে। একটু পরে আবার চেষ্টা করুন।'}
        </T>
      </View>
    );
  }

  if (minVersionCode > 0 && versionCode > 0 && versionCode < minVersionCode) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14, backgroundColor: colors.background }}>
        <StatusBar style="dark" />
        <T bold size={20} center>
          নতুন সংস্করণ এসেছে
        </T>
        <T muted center>
          {message || 'অ্যাপটি চালাতে প্লে স্টোর থেকে আপডেট করে নিন।'}
        </T>
        <Button title="আপডেট করুন" icon="logo-google-playstore" onPress={openStore} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#FFFFFF' },
          headerTintColor: '#1F2937',
          headerTitleStyle: { fontFamily: font.bold, fontSize: 17, color: '#1F2937' },
          headerShadowVisible: true,
          contentStyle: { backgroundColor: colors.background },
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="recipe/[id]" options={{ title: 'রেসিপি' }} />
        <Stack.Screen name="category/[name]" options={{ title: 'ক্যাটাগরি' }} />
        <Stack.Screen name="login" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="notifications" options={{ title: 'নোটিফিকেশন' }} />
        <Stack.Screen name="edit-profile" options={{ title: 'প্রোফাইল এডিট' }} />
        <Stack.Screen name="history" options={{ title: 'সম্প্রতি দেখা রেসিপি' }} />
        <Stack.Screen name="messages" options={{ title: 'এডমিনের সাথে কথা' }} />
        <Stack.Screen name="tips/index" options={{ title: 'রান্নার টিপস' }} />
        <Stack.Screen name="tips/[id]" options={{ title: 'টিপস' }} />
        <Stack.Screen name="blog/index" options={{ title: 'ব্লগ' }} />
        <Stack.Screen name="blog/[id]" options={{ title: 'ব্লগ' }} />
        <Stack.Screen name="about" options={{ title: 'যোগাযোগ ও তথ্য' }} />
      </Stack>
      <MonetizationBridge />
      <PremiumGateHost />
      <AdPreviewHost />
    </>
  );
}
