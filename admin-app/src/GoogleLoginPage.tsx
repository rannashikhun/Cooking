/**
 * Windows app only: opened in the user's normal browser at
 * http://localhost:<port>/index.html?glogin=<state>. Signs in with Google
 * (Google does not allow its sign-in page inside the app window) and hands the
 * one-time Google token back to the app on this computer (electron/main.cjs).
 */
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import {
  HindSiliguri_400Regular,
  HindSiliguri_600SemiBold,
  HindSiliguri_700Bold,
  useFonts,
} from '@expo-google-fonts/hind-siliguri';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, signInWithPopup, signOut } from 'firebase/auth';
import { Btn, C, Card, Muted, T } from './ui/kit';

// Only the Windows app's browser page has a query string; Android has no window.location.
const state =
  typeof window !== 'undefined' && window.location && typeof window.location.search === 'string'
    ? new URLSearchParams(window.location.search).get('glogin') || ''
    : '';

export default function GoogleLoginPage() {
  useFonts({ HindSiliguri_400Regular, HindSiliguri_600SemiBold, HindSiliguri_700Bold });
  const [config, setConfig] = useState<Record<string, string> | null>(null);
  const [purpose, setPurpose] = useState<'signin' | 'access'>('signin');
  const [scopes, setScopes] = useState<string[]>([]);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'working' | 'done' | 'error'>('loading');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch(`/api/login-config?state=${encodeURIComponent(state)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j) => {
        setConfig(j.firebase);
        setPurpose(j.purpose === 'access' ? 'access' : 'signin');
        setScopes(Array.isArray(j.scopes) ? j.scopes.map(String) : []);
        setPhase('ready');
      })
      .catch(() => {
        setPhase('error');
        setMsg('এই পেজটি সফটওয়্যারের "Google দিয়ে লগইন" বাটন থেকে খুলুন। বাটনটা আবার চাপলে নতুন পেজ খুলবে।');
      });
  }, []);

  const login = async () => {
    if (!config) return;
    setPhase('working');
    setMsg('');
    let app: FirebaseApp | null = null;
    try {
      app = initializeApp(config, `glogin-${Date.now()}`);
      const auth = getAuth(app);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: purpose === 'access' ? 'consent' : 'select_account' });
      for (const sc of scopes) provider.addScope(sc);
      const result = await signInWithPopup(auth, provider);
      const cred = GoogleAuthProvider.credentialFromResult(result);
      if (!cred || (!cred.idToken && !cred.accessToken)) throw new Error('no-credential');
      const res = await fetch('/api/google-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state, idToken: cred.idToken || '', accessToken: cred.accessToken || '', email: result.user.email || '' }),
      });
      await signOut(auth).catch(() => {});
      if (!res.ok) {
        setPhase('error');
        setMsg('সফটওয়্যার এই লগইনটি নিতে পারেনি। সফটওয়্যারে আবার "Google দিয়ে লগইন" চাপুন।');
        return;
      }
      setPhase('done');
    } catch (e) {
      const code = (e as { code?: string }).code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setPhase('ready');
        setMsg('লগইন জানালা বন্ধ হয়ে গেছে। আবার চেষ্টা করুন।');
      } else if (code === 'auth/popup-blocked') {
        setPhase('ready');
        setMsg('ব্রাউজার পপআপ আটকে দিয়েছে। পপআপ চালু করে আবার চাপুন।');
      } else if (code === 'auth/unauthorized-domain') {
        setPhase('error');
        setMsg('এই Firebase প্রজেক্টে "localhost" অনুমোদিত নয়। সফটওয়্যারে ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।');
      } else {
        setPhase('error');
        setMsg('Google দিয়ে লগইন করা যায়নি। আবার চেষ্টা করুন।');
      }
    } finally {
      if (app) deleteApp(app).catch(() => {});
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <Card style={{ width: '100%', maxWidth: 420, alignItems: 'center', padding: 28 }}>
        <Image source={require('../assets/icon-tile.png')} style={{ width: 76, height: 76, borderRadius: 20 }} resizeMode="contain" />
        <T size={22} weight="bold" style={{ marginTop: 12 }}>
          রান্না শিখুন অ্যাডমিন
        </T>
        {phase === 'done' ? (
          <T size={15} weight="semibold" color={C.primary} style={{ marginTop: 18, textAlign: 'center' }}>
            {purpose === 'access' ? 'Google অ্যাকাউন্ট যুক্ত হয়েছে।' : 'লগইন হয়েছে।'} এখন সফটওয়্যারে ফিরে যান। এই ট্যাবটি বন্ধ করতে পারেন।
          </T>
        ) : (
          <>
            <Muted style={{ marginTop: 6, textAlign: 'center' }}>
              {purpose === 'access'
                ? 'Blogger-এ পোস্ট, ছবি রাখা আর Firebase-এর খরচ দেখার জন্য Google অ্যাকাউন্ট যুক্ত করতে নিচের বাটনে চাপুন। ব্লগ যে অ্যাকাউন্টে, সেটাই বেছে নিন। Google "Google hasn\'t verified this app" দেখালে "Advanced" চাপুন, তারপর "Go to ranna-shikhun-app", তারপর সব ঘরে টিক দিয়ে "Continue" চাপুন।'
                : 'সফটওয়্যারে লগইন করতে নিচের বাটনে চাপুন এবং আপনার Google অ্যাকাউন্ট বেছে নিন।'}
            </Muted>
            {phase !== 'error' && phase !== 'loading' ? (
              <Btn label={phase === 'working' ? 'অপেক্ষা করুন…' : purpose === 'access' ? 'Google অ্যাকাউন্ট যুক্ত করুন' : 'Google দিয়ে লগইন করুন'} busy={phase === 'working'} onPress={login} style={{ marginTop: 18, alignSelf: 'stretch' }} />
            ) : null}
            {msg ? (
              <T size={13} color={phase === 'error' ? C.accent : C.muted} style={{ marginTop: 14, textAlign: 'center' }}>
                {msg}
              </T>
            ) : null}
          </>
        )}
      </Card>
    </View>
  );
}
