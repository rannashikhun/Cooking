import { GoogleSignin } from '@react-native-google-signin/google-signin';
import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Button, T } from '../components/ui';
import { AuthProvider } from '../context/AuthContext';
import { DataProvider } from '../context/DataContext';
import { ThemeProvider, useAppTheme } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { GOOGLE_WEB_CLIENT_ID } from '../lib/config';
import { ensureFontLoaded } from '../lib/fonts';
import { loadLocalStore } from '../lib/localStore';

SplashScreen.preventAutoHideAsync().catch(() => {});

try {
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
} catch {
  // Google sign-in is not available in this build (e.g. Expo Go).
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([loadLocalStore(), ensureFontLoaded('hind-siliguri')])
      .catch(() => {})
      .finally(() => {
        setReady(true);
        SplashScreen.hideAsync().catch(() => {});
      });
  }, []);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <DataProvider>
          <AuthProvider>
            <ToastProvider>
              <AppStack />
            </ToastProvider>
          </AuthProvider>
        </DataProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function AppStack() {
  const { colors, font, theme } = useAppTheme();
  const versionCode = Number(Constants.expoConfig?.android?.versionCode || 0);

  if (theme.minVersionCode > 0 && versionCode > 0 && versionCode < theme.minVersionCode) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14, backgroundColor: colors.background }}>
        <T bold size={20} center>
          নতুন ভার্সন এসেছে
        </T>
        <T muted center>
          অ্যাপটি ঠিকমতো চালাতে প্লে স্টোর থেকে আপডেট করে নিন।
        </T>
        <Button
          title="আপডেট করুন"
          icon="logo-google-playstore"
          onPress={() => Linking.openURL(`market://details?id=${Constants.expoConfig?.android?.package || ''}`)}
        />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { fontFamily: font.bold, fontSize: 17 },
          contentStyle: { backgroundColor: colors.background },
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="recipe/[id]" options={{ title: 'রেসিপি' }} />
        <Stack.Screen name="category/[name]" options={{ title: 'ক্যাটাগরি' }} />
        <Stack.Screen name="login" options={{ title: 'লগইন / একাউন্ট খুলুন' }} />
        <Stack.Screen name="plans" options={{ title: 'প্ল্যান ও মূল্য' }} />
        <Stack.Screen name="checkout/[planId]" options={{ title: 'পেমেন্ট' }} />
        <Stack.Screen name="orders" options={{ title: 'আমার অর্ডার' }} />
        <Stack.Screen name="edit-profile" options={{ title: 'প্রোফাইল এডিট' }} />
        <Stack.Screen name="history" options={{ title: 'সম্প্রতি দেখা রেসিপি' }} />
        <Stack.Screen name="messages" options={{ title: 'এডমিনের সাথে কথা' }} />
        <Stack.Screen name="tips/index" options={{ title: 'রান্নার টিপস' }} />
        <Stack.Screen name="tips/[id]" options={{ title: 'টিপস' }} />
        <Stack.Screen name="blog/index" options={{ title: 'ব্লগ' }} />
        <Stack.Screen name="blog/[id]" options={{ title: 'ব্লগ' }} />
        <Stack.Screen name="about" options={{ title: 'যোগাযোগ ও তথ্য' }} />
      </Stack>
    </>
  );
}
