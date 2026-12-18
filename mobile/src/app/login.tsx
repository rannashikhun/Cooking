import { Ionicons } from '@expo/vector-icons';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { router } from 'expo-router';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { Button, Card, Input, T } from '../components/ui';
import { useAppTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { PRIVACY_URL } from '../lib/config';
import { auth } from '../lib/firebase';
import { friendlyAuthError } from '../lib/format';
import { resolveAuthIdentifier, syncUserProfile } from '../lib/service';

export default function Login() {
  const { colors, theme } = useAppTheme();
  const toast = useToast();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState<'form' | 'google' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const done = () => {
    toast('স্বাগতম!');
    if (router.canGoBack()) router.back();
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
        if (!isPhone) sendEmailVerification(cred.user).catch(() => {});
        await syncUserProfile(cred.user, { displayName: cleanName, phoneNumber });
      } else {
        const cred = await signInWithEmailAndPassword(auth, authEmail, password);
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
    const raw = identifier.trim();
    if (!raw.includes('@')) {
      setError('পাসওয়ার্ড ভুলে গেলে ইমেইল লিখে আবার চাপুন। মোবাইল নম্বরের একাউন্টের জন্য এডমিনের সাথে যোগাযোগ করুন।');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, raw.toLowerCase());
      toast('পাসওয়ার্ড বদলানোর লিংক আপনার ইমেইলে পাঠানো হয়েছে।');
    } catch (e) {
      setError(friendlyAuthError(e));
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: 6, marginTop: 8 }}>
          <View style={{ width: 70, height: 70, borderRadius: 35, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="restaurant" size={34} color="#FFF" />
          </View>
          <T bold size={22}>{theme.appName}</T>
          <T muted center>{mode === 'login' ? 'আপনার একাউন্টে লগইন করুন' : 'নতুন একাউন্ট খুলুন, একদম ফ্রি'}</T>
        </View>

        <View style={{ flexDirection: 'row', backgroundColor: '#E5E7EB', borderRadius: 12, padding: 4 }}>
          {(['login', 'signup'] as const).map((m) => (
            <Pressable key={m} onPress={() => { setMode(m); setError(null); }} style={{ flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: mode === m ? colors.card : 'transparent', alignItems: 'center' }}>
              <T bold color={mode === m ? colors.primary : colors.muted}>{m === 'login' ? 'লগইন' : 'নতুন একাউন্ট'}</T>
            </Pressable>
          ))}
        </View>

        <Card style={{ padding: 16, gap: 14 }}>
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
            <Pressable onPress={() => setShowPass((s) => !s)} style={{ position: 'absolute', right: 12, bottom: 12 }} hitSlop={10}>
              <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
            </Pressable>
          </View>
          {error ? <T size={13} color={colors.accent}>{error}</T> : null}
          <Button title={mode === 'login' ? 'লগইন করুন' : 'একাউন্ট খুলুন'} onPress={submit} loading={busy === 'form'} disabled={busy !== null} />
          {mode === 'login' ? (
            <Pressable onPress={forgot} style={{ alignSelf: 'center' }}>
              <T size={13} color={colors.primary}>পাসওয়ার্ড ভুলে গেছেন?</T>
            </Pressable>
          ) : null}
        </Card>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: '#E5E7EB' }} />
          <T muted size={12}>অথবা</T>
          <View style={{ flex: 1, height: 1, backgroundColor: '#E5E7EB' }} />
        </View>
        <Button title="Google দিয়ে চালিয়ে যান" icon="logo-google" variant="outline" onPress={google} loading={busy === 'google'} disabled={busy !== null} />

        <T muted size={12} center>
          চালিয়ে গেলে আপনি আমাদের গোপনীয়তা নীতি মেনে নিচ্ছেন।
        </T>
        <Button title="গোপনীয়তা নীতি পড়ুন" variant="ghost" small onPress={() => Linking.openURL(PRIVACY_URL)} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
