import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useConnection } from '../context/ConnectionContext';
import { isDefaultConnection } from '../lib/connection';
import { Btn, C, Card, Field, Muted, Note, T } from '../ui/kit';

function loginError(e: unknown): string {
  const code = (e as { code?: string })?.code || '';
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(code)) {
    return 'ইমেইল/ফোন বা পাসওয়ার্ড মেলেনি।';
  }
  if (code === 'auth/network-request-failed') return 'ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না।';
  if (code === 'auth/too-many-requests') return 'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'লগইন জানালা বন্ধ হয়ে গেছে।';
  if (code === 'auth/unauthorized-domain') return 'এই ঠিকানা Firebase-এ অনুমোদিত নয়। ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।';
  const msg = String((e as { message?: string })?.message || '');
  if (code === '10' || msg.includes('DEVELOPER_ERROR')) {
    return 'এই অ্যাপের Google লগইন এখনো Firebase-এ যোগ করা হয়নি। আপাতত ইমেইল/ফোন আর পাসওয়ার্ড দিয়ে লগইন করুন।';
  }
  if (msg.includes('SIGN_IN_CANCELLED') || code === '12501') return 'Google লগইন বাতিল হয়েছে।';
  return /[\u0980-\u09FF]/.test(msg) ? msg : 'লগইন করা যায়নি। আবার চেষ্টা করুন।';
}

export function LoginScreen() {
  const { signInPassword, signInGoogle } = useAuth();
  const { conn } = useConnection();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState<'pw' | 'google' | null>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submit = async () => {
    setError('');
    if (!id.trim() || !pw) {
      setError('ইমেইল বা ফোন নম্বর আর পাসওয়ার্ড দুটোই লিখুন।');
      return;
    }
    setBusy('pw');
    try {
      await signInPassword(id, pw);
    } catch (e) {
      setError(loginError(e));
    } finally {
      setBusy(null);
    }
  };

  const google = async () => {
    setError('');
    setInfo('');
    setBusy('google');
    try {
      await signInGoogle();
      if (Platform.OS === 'web' && (window as unknown as { rsAdmin?: unknown }).rsAdmin) {
        setInfo('ব্রাউজারে Google দিয়ে লগইন শেষ করুন, তারপর এখানে ফিরে আসুন।');
      }
    } catch (e) {
      setError(loginError(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 18 }} keyboardShouldPersistTaps="handled">
        <Card style={{ width: '100%', maxWidth: 420 }} pad={24}>
          <View style={{ alignItems: 'center', marginBottom: 14 }}>
            <Image source={require('../../assets/icon-tile.png')} style={{ width: 84, height: 84, borderRadius: 22 }} resizeMode="contain" />
            <T size={22} weight="bold" style={{ marginTop: 8 }}>
              রান্না শিখুন অ্যাডমিন
            </T>
            <Muted>অ্যাপ চালানো আর সাজানোর জায়গা</Muted>
          </View>
          <Field label="ইমেইল বা ফোন নম্বর" value={id} onChange={setId} keyboard="email-address" placeholder="example@gmail.com" />
          <Field label="পাসওয়ার্ড" value={pw} onChange={setPw} secure placeholder="••••••••" />
          {error ? <Note tone="error" text={error} /> : null}
          {info ? <Note tone="info" text={info} /> : null}
          <Btn label="লগইন" icon="log-in" onPress={submit} busy={busy === 'pw'} />
          <View style={{ height: 10 }} />
          <Btn label="Google দিয়ে লগইন" kind="secondary" icon="chrome" onPress={google} busy={busy === 'google'} />
          {!isDefaultConnection(conn) ? (
            <Muted size={12} style={{ marginTop: 12, textAlign: 'center' }}>
              সংযোগ: {conn.label}
            </Muted>
          ) : null}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function NoAccessScreen() {
  const { user, signOut } = useAuth();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 18, backgroundColor: C.bg }}>
      <Card style={{ width: '100%', maxWidth: 420 }} pad={24}>
        <T size={18} weight="bold">
          এই অ্যাকাউন্টে অ্যাডমিন অনুমতি নেই
        </T>
        <Muted size={14} style={{ marginTop: 6 }}>
          {user?.email || ''} দিয়ে লগইন হয়েছে, কিন্তু এটি অ্যাডমিন বা মডারেটর অ্যাকাউন্ট নয়। অ্যাডমিন অ্যাকাউন্ট দিয়ে আবার লগইন করুন।
        </Muted>
        {user && !user.emailVerified ? (
          <Note tone="warn" text="এই ইমেইল এখনো যাচাই করা হয়নি। অ্যাডমিন হতে হলে ইমেইল যাচাই করা থাকতে হবে।" />
        ) : null}
        <View style={{ height: 12 }} />
        <Btn label="লগআউট" kind="secondary" icon="log-out" onPress={signOut} />
      </Card>
    </View>
  );
}
