import { Ionicons } from '@expo/vector-icons';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { useLocalSearchParams } from 'expo-router';
import { router } from '../lib/nav';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandMark } from '../components/Brand';
import { Button, Input, T } from '../components/ui';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { PRIVACY_URL } from '../lib/config';
import { auth } from '../lib/firebase';
import { friendlyAuthError } from '../lib/format';
import { emailCodeMessage, getEmailCodeUrl, resetPasswordWithCode, sendResetCode } from '../lib/emailCode';
import { phoneIdFromAuthEmail, sendPhonePasswordReset, signInWithPhone } from '../lib/recoveryEmail';
import { resolveAuthIdentifier, syncUserProfile } from '../lib/service';

export default function Login() {
  const { colors, theme } = useAppTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState<'form' | 'google' | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Forgot password by code (mobile-number accounts, when the email-code service is set up).
  const [reset, setReset] = useState<{ phone: string; sentTo: string } | null>(null);
  const [resetCode, setResetCode] = useState('');
  const [newPass, setNewPass] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const { next } = useLocalSearchParams<{ next?: string }>();
  const done = () => {
    toast('স্বাগতম!');
    // Go where the person was heading: their profile, a plan's payment page or a recipe.
    const target = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : null;
    if (target) router.replace(target as never);
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const submit = async () => {
    setError(null);
    const raw = identifier.trim();
    if (!raw.includes('@')) {
      const digits = raw.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/\D/g, '').length;
      if (digits < 7 || digits > 15) return setError('সঠিক ইমেইল অথবা মোবাইল নম্বর লিখুন।');
    }
    if (password.length < 6) return setError('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
    if (mode === 'signup' && name.trim().length < 2) return setError('আপনার নাম লিখুন।');
    const { authEmail, isPhone, phoneNumber } = resolveAuthIdentifier(raw);

    setBusy('form');
    try {
      if (mode === 'signup') {
        const cleanName = name.trim();
        const cred = await createUserWithEmailAndPassword(auth, authEmail, password);
        await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        // No verification email at sign-up (owner's wish, 12-23). A mobile-number account adds an email later from its profile.
        await syncUserProfile(cred.user, { displayName: cleanName, phoneNumber });
      } else {
        const cred = isPhone ? await signInWithPhone(authEmail, password) : await signInWithEmailAndPassword(auth, authEmail, password);
        await syncUserProfile(cred.user, { phoneNumber });
      }
      done();
    } catch (e) {
      setError(friendlyAuthError(e));
    } finally {
      setBusy(null);
    }
  };

  const google = async () => {
    setError(null);
    setBusy('google');
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const res = await GoogleSignin.signIn();
      if (res.type !== 'success') return;
      const idToken = res.data.idToken;
      if (!idToken) throw new Error('no-id-token');
      const cred = await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
      await syncUserProfile(cred.user);
      done();
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code === statusCodes.SIGN_IN_CANCELLED) return;
      setError('Google দিয়ে লগইন হয়নি। ইমেইল/মোবাইল দিয়ে চেষ্টা করুন।');
    } finally {
      setBusy(null);
    }
  };

  const forgot = async () => {
    setError(null);
    const raw = identifier.trim();
    if (!raw) {
      setError('আগে উপরে আপনার ইমেইল অথবা মোবাইল নম্বর লিখুন, তারপর "পাসওয়ার্ড ভুলে গেছেন?" চাপুন।');
      return;
    }
    try {
      if (raw.includes('@')) {
        await sendPasswordResetEmail(auth, raw.toLowerCase());
        toast('পাসওয়ার্ড বদলানোর লিংক আপনার ইমেইলে পাঠানো হয়েছে।');
        return;
      }
      const digits = raw.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/\D/g, '').length;
      if (digits < 7 || digits > 15) {
        setError('সঠিক মোবাইল নম্বর লিখুন।');
        return;
      }
      const authEmail = resolveAuthIdentifier(raw).authEmail;
      const phone = phoneIdFromAuthEmail(authEmail);
      if (phone && (await getEmailCodeUrl())) {
        try {
          const masked = await sendResetCode(phone);
          setReset({ phone, sentTo: masked });
          setResetCode('');
          setNewPass('');
          toast(`${masked} ঠিকানায় একটা কোড পাঠানো হয়েছে।`);
        } catch (e) {
          setError(emailCodeMessage(e));
        }
        return;
      }
      const sentTo = await sendPhonePasswordReset(authEmail);
      if (sentTo.length) {
        toast(`পাসওয়ার্ড বদলানোর লিংক ${sentTo.join(' ও ')} ঠিকানায় পাঠানো হয়েছে। ইনবক্সে না পেলে স্প্যাম ফোল্ডার দেখুন।`);
      } else {
        setError('এই নম্বরের একাউন্টে কোনো ইমেইল যুক্ত নেই, তাই লিংক পাঠানো যাচ্ছে না। এডমিনের সাথে যোগাযোগ করুন।');
      }
    } catch (e) {
      setError(friendlyAuthError(e));
    }
  };

  const finishReset = async () => {
    if (!reset) return;
    setError(null);
    const digits = resetCode.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/\D/g, '');
    if (digits.length !== 6) return setError('ইমেইলে আসা ৬ অঙ্কের কোডটি লিখুন।');
    if (newPass.length < 6) return setError('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
    setResetBusy(true);
    try {
      await resetPasswordWithCode(reset.phone, digits, newPass);
      setPassword(newPass);
      setReset(null);
      toast('পাসওয়ার্ড বদলানো হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।');
    } catch (e) {
      setError(emailCodeMessage(e));
    } finally {
      setResetBusy(false);
    }
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#FCFBF8' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pressable onPress={close} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#F2EFEA', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={22} color="#374151" />
        </Pressable>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 24, gap: 18 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: 6, marginTop: 4 }}>
          <BrandMark />
          <T bold size={22} style={{ marginTop: 14 }}>
            {mode === 'login' ? 'আবার স্বাগতম' : 'নতুন একাউন্ট খুলুন'}
          </T>
          <T muted center size={13.5}>
            {mode === 'login'
              ? 'লগইন করে আপনার প্রিয় রেসিপি ফিরে পান'
              : 'একদম ফ্রি, এক মিনিটেই শেষ'}
          </T>
        </View>

        <View style={{ flexDirection: 'row', backgroundColor: '#F1EEE8', borderRadius: 999, padding: 4 }}>
          {(['login', 'signup'] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => {
                setMode(m);
                setError(null);
              }}
              style={{
                flex: 1,
                paddingVertical: 9,
                borderRadius: 999,
                backgroundColor: mode === m ? '#FFFFFF' : 'transparent',
                alignItems: 'center',
                shadowColor: '#000',
                shadowOpacity: mode === m ? 0.06 : 0,
                shadowRadius: 6,
                elevation: mode === m ? 2 : 0,
              }}
            >
              <T bold size={14} color={mode === m ? '#1F2937' : '#8A847A'}>
                {m === 'login' ? 'লগইন' : 'নতুন একাউন্ট'}
              </T>
            </Pressable>
          ))}
        </View>

        <View style={{ gap: 14 }}>
          {mode === 'signup' ? <Input label="আপনার নাম" icon="person-outline" value={name} onChangeText={setName} placeholder="যেমন: সুমাইয়া আক্তার" /> : null}
          <Input
            label="ইমেইল অথবা মোবাইল নম্বর"
            icon="mail-outline"
            value={identifier}
            onChangeText={setIdentifier}
            placeholder="example@gmail.com বা 01XXXXXXXXX"
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <View>
            <Input label="পাসওয়ার্ড" icon="lock-closed-outline" value={password} onChangeText={setPassword} placeholder="কমপক্ষে ৬ অক্ষর" secureTextEntry={!showPass} autoCapitalize="none" />
            <Pressable onPress={() => setShowPass((v) => !v)} style={{ position: 'absolute', right: 12, bottom: 12 }} hitSlop={10}>
              <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
            </Pressable>
          </View>
          {mode === 'login' && !reset ? (
            <Pressable onPress={forgot} style={{ alignSelf: 'flex-end' }} hitSlop={6}>
              <T size={13} bold color={colors.primary}>
                পাসওয়ার্ড ভুলে গেছেন?
              </T>
            </Pressable>
          ) : null}
          {mode === 'login' && reset ? (
            <View style={{ gap: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.primary + '44', borderRadius: 16, padding: 14 }}>
              <T bold size={14}>
                নতুন পাসওয়ার্ড দিন
              </T>
              <T size={13} color="#4B5563" style={{ lineHeight: 20 }}>
                {reset.sentTo} ঠিকানায় "রান্না শিখুন" থেকে একটা ৬ অঙ্কের কোড গেছে। ইনবক্সে না পেলে স্প্যাম ফোল্ডার দেখুন।
              </T>
              <Input label="কোড" icon="keypad-outline" value={resetCode} onChangeText={(v) => setResetCode(v.slice(0, 7))} placeholder="৬ অঙ্কের কোড" keyboardType="number-pad" autoCapitalize="none" />
              <Input label="নতুন পাসওয়ার্ড" icon="lock-closed-outline" value={newPass} onChangeText={setNewPass} placeholder="কমপক্ষে ৬ অক্ষর" secureTextEntry autoCapitalize="none" />
              <Button title="পাসওয়ার্ড বদলান" icon="checkmark-circle-outline" loading={resetBusy} onPress={finishReset} />
              <Pressable onPress={() => { setReset(null); setError(null); }} style={{ alignSelf: 'center' }} hitSlop={8}>
                <T size={13} muted>
                  বাদ দিন
                </T>
              </Pressable>
            </View>
          ) : null}
          {error ? (
            <View style={{ flexDirection: 'row', gap: 6, backgroundColor: '#FDF0EE', borderRadius: 12, padding: 10 }}>
              <Ionicons name="alert-circle" size={17} color={colors.accent} style={{ marginTop: 2 }} />
              <T size={13} color={colors.accent} style={{ flex: 1 }}>
                {error}
              </T>
            </View>
          ) : null}
          <Button title={mode === 'login' ? 'লগইন করুন' : 'একাউন্ট খুলুন'} onPress={submit} loading={busy === 'form'} disabled={busy !== null} style={{ borderRadius: 999 }} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: '#ECE8E1' }} />
          <T muted size={12}>
            অথবা
          </T>
          <View style={{ flex: 1, height: 1, backgroundColor: '#ECE8E1' }} />
        </View>
        <Pressable
          onPress={google}
          disabled={busy !== null}
          style={({ pressed }) => ({ height: 50, borderRadius: 999, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E5E1DA', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: pressed || busy ? 0.7 : 1 })}
        >
          <Ionicons name="logo-google" size={19} color="#EA4335" />
          <T bold color="#1F2937">
            {busy === 'google' ? 'অপেক্ষা করুন...' : 'Google দিয়ে চালিয়ে যান'}
          </T>
        </Pressable>

        <T muted size={12} center style={{ lineHeight: 20 }}>
          চালিয়ে গেলে আপনি আমাদের{' '}
          <T size={12} bold color={colors.primary} style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL(PRIVACY_URL)}>
            গোপনীয়তা নীতি
          </T>{' '}
          মেনে নিচ্ছেন।
        </T>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
