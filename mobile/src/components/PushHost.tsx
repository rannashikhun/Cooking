import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, Modal, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { router } from '../lib/nav';
import {
  configurePush,
  countAppOpen,
  getPushPermission,
  getStartingPush,
  markPushAsked,
  onPushOpened,
  requestPushPermission,
  savePushToken,
  shouldShowPushAsk,
  type PushData,
} from '../lib/push';
import { Button, T } from './ui';

/** Opens the Play Store page of this app. */
export function openStorePage() {
  const pkg = Constants.expoConfig?.android?.package || 'com.rannashikhun.app';
  Linking.openURL(`market://details?id=${pkg}`).catch(() =>
    Linking.openURL(`https://play.google.com/store/apps/details?id=${pkg}`).catch(() => {})
  );
}

/** Where a tapped push leads. */
export function openPush(d: PushData) {
  const go = (path: string) => router.push(path as never);
  switch (d.type) {
    case 'recipe':
      if (d.recipeId) go(`/recipe/${encodeURIComponent(d.recipeId)}`);
      return;
    case 'tip':
      go(d.postId ? `/tips/${encodeURIComponent(d.postId)}` : '/tips');
      return;
    case 'blog':
      go(d.postId ? `/blog/${encodeURIComponent(d.postId)}` : '/blog');
      return;
    case 'update':
      if (d.url && /^https:\/\/play\.google\.com\//.test(d.url)) Linking.openURL(d.url).catch(openStorePage);
      else openStorePage();
      return;
    case 'notice':
    default:
      if (d.url && /^https:\/\//.test(d.url)) {
        Linking.openURL(d.url).catch(() => {});
        return;
      }
      if (d.title || d.body) Alert.alert(d.title || 'নোটিস', d.body || '');
  }
}

/**
 * Pushes: saves this phone's push address (silently once Android allows
 * notifications), opens the right page when a push is tapped, and from the
 * second app start shows a friendly card that asks to turn notifications on
 * (Android 13+ asks the person; older Android allows them by default).
 */
export function PushHost() {
  const { user } = useAuth();
  const uid = user?.uid || null;
  const [ask, setAsk] = useState(false);
  const opens = useRef(0);

  // First start: channels, open count, a push that opened the app, the ask card.
  useEffect(() => {
    let off = () => {};
    let timer: ReturnType<typeof setTimeout> | undefined;
    configurePush().catch(() => {});
    opens.current = countAppOpen();
    off = onPushOpened((d) => openPush(d));
    const startTimer = setTimeout(() => {
      getStartingPush().then((d) => d && openPush(d)).catch(() => {});
    }, 900);
    getPushPermission().then((p) => {
      const can = p === 'undetermined' || (Platform.OS === 'web' && p === 'unsupported');
      if (can && shouldShowPushAsk(opens.current)) timer = setTimeout(() => setAsk(true), 6000);
    });
    return () => {
      off();
      clearTimeout(startTimer);
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Save (or refresh) the address, and who is signed in, whenever that changes.
  useEffect(() => {
    savePushToken(uid).catch(() => {});
    // Back from Android settings (notifications turned on there): save the address then.
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') savePushToken(uid).catch(() => {});
    });
    return () => sub.remove();
  }, [uid]);

  return <PushAskCard visible={ask} onClose={() => setAsk(false)} uid={uid} />;
}

function PushAskCard({ visible, onClose, uid }: { visible: boolean; onClose: () => void; uid: string | null }) {
  const { colors } = useAppTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  const later = () => {
    markPushAsked();
    onClose();
  };
  const turnOn = async () => {
    setBusy(true);
    markPushAsked(true);
    if (Platform.OS === 'web') {
      toast('নোটিফিকেশন ফোনের অ্যাপে আসবে।');
    } else {
      const ok = await requestPushPermission();
      if (ok) {
        await savePushToken(uid, { force: true });
        toast('নোটিফিকেশন চালু হয়েছে');
      } else {
        toast('পরে চাইলে নোটিফিকেশন পেজ থেকে চালু করতে পারবেন।');
      }
    }
    setBusy(false);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={later} statusBarTranslucent>
      <Pressable onPress={later} style={{ flex: 1, backgroundColor: 'rgba(17,24,39,0.45)', justifyContent: 'flex-end' }}>
        <Pressable
          onPress={() => {}}
          style={{
            backgroundColor: '#FFFFFF',
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            paddingHorizontal: 22,
            paddingTop: 12,
            paddingBottom: 22 + insets.bottom,
            alignItems: 'center',
            gap: 10,
          }}
        >
          <View style={{ width: 42, height: 5, borderRadius: 3, backgroundColor: '#E5E1DA', marginBottom: 8 }} />
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: 36,
              backgroundColor: colors.primary + '1A',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="notifications" size={36} color={colors.primary} />
          </View>
          <T bold size={19} center>
            নতুন রেসিপির খবর পেতে চান?
          </T>
          <T muted center size={14}>
            নতুন রেসিপি, জরুরি নোটিস আর অ্যাপের নতুন সংস্করণ এলে আপনার ফোনে জানিয়ে দেব।
          </T>
          <View style={{ alignSelf: 'stretch', gap: 6, marginVertical: 6 }}>
            {[
              ['restaurant-outline', 'নতুন রেসিপি এলেই খবর'],
              ['megaphone-outline', 'গুরুত্বপূর্ণ নোটিস'],
              ['arrow-up-circle-outline', 'নতুন ভার্সনের খবর'],
            ].map(([icon, label]) => (
              <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18 }}>
                <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={18} color={colors.primary} />
                <T size={14}>{label}</T>
              </View>
            ))}
          </View>
          <Button title="চালু করুন" icon="notifications-outline" onPress={turnOn} loading={busy} style={{ alignSelf: 'stretch' }} />
          <Button title="এখন না" variant="ghost" onPress={later} style={{ alignSelf: 'stretch' }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
