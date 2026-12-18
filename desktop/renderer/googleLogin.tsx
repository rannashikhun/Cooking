// Opened in the user's normal browser by the desktop app. Signs in with Google
// and hands the Google token back to the app running on this computer.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../../src/firebase';
import { GoogleMark } from './GoogleMark';
import './desktop.css';

const state = new URLSearchParams(window.location.search).get('state') || '';

function GoogleLoginPage() {
  const [phase, setPhase] = useState<'ready' | 'working' | 'done' | 'error'>(
    state ? 'ready' : 'error'
  );
  const [message, setMessage] = useState(
    state ? '' : 'এই পেজটি সফটওয়্যারের "Google দিয়ে লগইন" বাটন থেকে খুলুন।'
  );

  const handleLogin = async () => {
    setPhase('working');
    setMessage('');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const cred = GoogleAuthProvider.credentialFromResult(result);
      if (!cred || (!cred.idToken && !cred.accessToken)) {
        throw new Error('no-credential');
      }
      const res = await fetch('/api/google-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          state,
          idToken: cred.idToken || '',
          accessToken: cred.accessToken || '',
        }),
      });
      // The app keeps its own sign-in; this browser tab doesn't need one.
      await signOut(auth).catch(() => {});
      if (!res.ok) {
        setPhase('error');
        setMessage(
          'সফটওয়্যার এই লগইনটি নিতে পারেনি। সফটওয়্যারে আবার "Google দিয়ে লগইন" চাপুন, তারপর নতুন খোলা পেজ থেকে চেষ্টা করুন।'
        );
        return;
      }
      setPhase('done');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      setPhase('error');
      if (code === 'auth/unauthorized-domain') {
        setMessage(
          'Firebase-এ "localhost" অনুমোদিত নয়। Firebase কনসোলে Authentication → Settings → Authorized domains-এ localhost যোগ করুন, তারপর আবার চেষ্টা করুন। অথবা সফটওয়্যারে ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।'
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setPhase('ready');
        setMessage('লগইন জানালা বন্ধ হয়ে গেছে। আবার চেষ্টা করুন।');
      } else if (code === 'auth/popup-blocked') {
        setPhase('ready');
        setMessage('ব্রাউজার পপআপ আটকে দিয়েছে। পপআপ চালু করে আবার চাপুন।');
      } else {
        setMessage('Google দিয়ে লগইন করা যায়নি। আবার চেষ্টা করুন।');
      }
    }
  };

  return (
    <div className="min-h-full flex items-center justify-center p-6 overflow-auto h-full">
      <div className="w-full max-w-md bg-white rounded-3xl border border-gray-200 shadow-sm p-8 text-center">
        <img src="./logo-icon.png" alt="" className="h-14 w-auto mx-auto" />
        <h1 className="mt-4 font-display-bn text-2xl font-bold text-[#1A1A1A]">
          রান্না শিখুন অ্যাডমিন
        </h1>

        {phase === 'done' ? (
          <>
            <div className="mt-6 rounded-2xl bg-[#EEF6EF] text-[color:var(--rs-primary)] px-4 py-4 text-sm font-semibold">
              লগইন হয়েছে। এখন সফটওয়্যারে ফিরে যান। এই ট্যাবটি বন্ধ করতে পারেন।
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-gray-600">
              সফটওয়্যারে লগইন করতে নিচের বাটনে চাপুন এবং আপনার Google অ্যাকাউন্ট বেছে নিন।
            </p>
            {state && (
              <button
                type="button"
                onClick={handleLogin}
                disabled={phase === 'working'}
                className="mt-6 w-full inline-flex items-center justify-center gap-3 px-5 py-3.5 rounded-2xl border border-gray-300 bg-white hover:bg-gray-50 text-[15px] font-bold text-[#1A1A1A] cursor-pointer disabled:opacity-60"
              >
                <GoogleMark />
                {phase === 'working' ? 'অপেক্ষা করুন…' : 'Google দিয়ে লগইন করুন'}
              </button>
            )}
            {message && (
              <p
                className={`mt-4 text-sm leading-relaxed ${
                  phase === 'error' ? 'text-[color:var(--rs-accent)]' : 'text-gray-600'
                }`}
              >
                {message}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<GoogleLoginPage />);
