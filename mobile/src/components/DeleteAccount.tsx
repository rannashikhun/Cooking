import { Ionicons } from '@expo/vector-icons';
import { router } from '../lib/nav';
import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, TextInput, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { deleteMyAccount, isRecentLogin, reauthWithGoogle, reauthWithPassword, signInMethod, type DeleteStep } from '../lib/account';
import { T } from './ui';

const STEP_TEXT: Record<DeleteStep, string> = {
  comments: 'আপনার কমেন্ট মুছছি...',
  notifications: 'নোটিফিকেশন মুছছি...',
  profile: 'প্রোফাইল ও প্রিয় তালিকা মুছছি...',
  account: 'লগইন একাউন্ট মুছছি...',
};

/** Confirms and deletes the person's account right inside the app. */
export function DeleteAccountModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors, font } = useAppTheme();
  const { user, firebaseUser } = useAuth();
  const { recipes } = useData();
  const toast = useToast();
  const method = signInMethod(firebaseUser);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const close = () => {
    if (busy) return;
    setPassword('');
    setError('');
    onClose();
  };

  const run = async () => {
    if (!user) return;
    setError('');
    try {
      if (!isRecentLogin(firebaseUser)) {
        setBusy('নিশ্চিত করছি...');
        if (method === 'google') await reauthWithGoogle();
        else {
          if (!password) {
            setBusy(null);
            setError('পাসওয়ার্ড লিখুন।');
            return;
          }
          await reauthWithPassword(password);
        }
      }
      const res = await deleteMyAccount(user, recipes, (s) => setBusy(STEP_TEXT[s]));
      setBusy(null);
      setPassword('');
      onClose();
      toast(res.profileDeleted ? 'আপনার একাউন্ট মুছে ফেলা হয়েছে।' : 'একাউন্ট মুছে ফেলা হয়েছে। বাকি তথ্য এডমিন মুছে দেবেন।');
      router.replace('/');
    } catch (e) {
      setBusy(null);
      const code = (e as { code?: string })?.code || (e as Error)?.message || '';
      if (/wrong-password|invalid-credential|invalid-login/.test(code)) setError('পাসওয়ার্ড মেলেনি। আবার চেষ্টা করুন।');
      else if (/requires-recent-login/.test(code)) setError('নিরাপত্তার জন্য আবার নিশ্চিত করতে হবে। পাসওয়ার্ড দিয়ে আবার চেষ্টা করুন।');
      else if (/google-cancelled|SIGN_IN_CANCELLED|cancel/i.test(code)) setError('Google দিয়ে নিশ্চিত করা হয়নি।');
      else if (/network/i.test(code)) setError('ইন্টারনেট সংযোগ নেই। সংযোগ চালু করে আবার চেষ্টা করুন।');
      else setError('একাউন্ট মুছে ফেলা যায়নি। একটু পরে আবার চেষ্টা করুন।');
    }
  };

  const needsPassword = method !== 'google' && !isRecentLogin(firebaseUser);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 22 }}>
        <View style={{ backgroundColor: '#FFF', borderRadius: 24, padding: 22, gap: 12 }}>
          <View style={{ alignItems: 'center', gap: 10 }}>
            <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#FDECEA', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="trash-outline" size={28} color="#C0392B" />
            </View>
            <T bold size={18} center>
              একাউন্ট স্থায়ীভাবে মুছে ফেলবেন?
            </T>
          </View>
          <View style={{ backgroundColor: '#FBF8F2', borderRadius: 14, padding: 12, gap: 6 }}>
            {['প্রোফাইল, ছবি ও ঠিকানা', 'প্রিয় তালিকা ও দেখা রেসিপির হিসাব', 'আপনার কমেন্ট ও নোটিফিকেশন', 'প্রিমিয়াম অ্যাক্সেস আর আনলক করা রেসিপি'].map((t) => (
              <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="close-circle" size={16} color="#C0392B" />
                <T size={13.5}>{t}</T>
              </View>
            ))}
            <T size={12} color="#7A746B" style={{ marginTop: 4, lineHeight: 19 }}>
              এটা আর ফেরানো যাবে না। পরে আবার এলে নতুন একাউন্ট খুলতে হবে।
            </T>
          </View>

          {needsPassword ? (
            <View style={{ gap: 6 }}>
              <T size={13} color="#4B5563">
                নিশ্চিত করতে আপনার পাসওয়ার্ড লিখুন
              </T>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                placeholder="পাসওয়ার্ড"
                placeholderTextColor="#A39C92"
                editable={!busy}
                style={{ height: 46, borderRadius: 12, borderWidth: 1, borderColor: '#E5E1DA', paddingHorizontal: 14, fontFamily: font.regular, fontSize: 15, color: colors.text }}
              />
            </View>
          ) : method === 'google' && !isRecentLogin(firebaseUser) ? (
            <T size={12.5} color="#4B5563">
              নিশ্চিত করতে আপনার Google একাউন্ট আবার বেছে নিতে বলা হবে।
            </T>
          ) : null}

          {error ? (
            <T size={13} color="#C0392B">
              {error}
            </T>
          ) : null}
          {busy ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ActivityIndicator size="small" color="#C0392B" />
              <T size={13} color="#4B5563">
                {busy}
              </T>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
            <Pressable onPress={close} disabled={Boolean(busy)} style={{ flex: 1, height: 46, borderRadius: 999, borderWidth: 1, borderColor: '#E5E1DA', alignItems: 'center', justifyContent: 'center' }}>
              <T bold color="#374151">
                থাক
              </T>
            </Pressable>
            <Pressable onPress={run} disabled={Boolean(busy)} style={{ flex: 1.3, height: 46, borderRadius: 999, backgroundColor: '#C0392B', alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.6 : 1 }}>
              <T bold color="#FFF">
                {method === 'google' && !isRecentLogin(firebaseUser) ? 'Google দিয়ে মুছুন' : 'স্থায়ীভাবে মুছুন'}
              </T>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
