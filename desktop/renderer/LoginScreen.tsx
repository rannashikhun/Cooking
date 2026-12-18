import { useEffect, useState } from 'react';
import { GoogleAuthProvider, signInWithCredential, signInWithEmailAndPassword } from 'firebase/auth';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { auth } from '../../src/firebase';
import { resolveAuthIdentifier } from '../../src/services/firestoreService';
import { GoogleMark } from './GoogleMark';

interface LoginScreenProps {
  /** Shown when someone signed in but has no admin or moderator access. */
  notice?: string | null;
}

export function LoginScreen({ notice }: LoginScreenProps) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [waitingGoogle, setWaitingGoogle] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Google sign-in finishes in the normal browser; the token comes back here.
  useEffect(() => {
    const bridge = window.rsDesktop;
    if (!bridge) return;
    return bridge.onGoogleToken(async ({ idToken, accessToken }) => {
      setWaitingGoogle(false);
      setLoading(true);
      setError(null);
      try {
        await signInWithCredential(
          auth,
          GoogleAuthProvider.credential(idToken || null, accessToken || null)
        );
      } catch {
        setError('Google দিয়ে লগইন শেষ করা যায়নি। আবার চেষ্টা করুন।');
        setLoading(false);
      }
    });
  }, []);

  const startGoogle = async () => {
    setError(null);
    if (!window.rsDesktop) {
      setError('Google লগইন শুধু ইনস্টল করা সফটওয়্যারে চলে।');
      return;
    }
    setWaitingGoogle(true);
    await window.rsDesktop.startGoogleLogin();
  };

  const cancelGoogle = async () => {
    setWaitingGoogle(false);
    await window.rsDesktop?.cancelGoogleLogin();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const raw = identifier.trim();
    if (!raw || !password) {
      setError('ইমেইল বা ফোন নম্বর আর পাসওয়ার্ড দুটোই লিখুন।');
      return;
    }
    const { authEmail } = resolveAuthIdentifier(raw);
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, authEmail, password);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-email'
      ) {
        setError('ইমেইল/ফোন বা পাসওয়ার্ড মেলেনি।');
      } else if (code === 'auth/network-request-failed') {
        setError('ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না।');
      } else if (code === 'auth/too-many-requests') {
        setError('অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।');
      } else {
        setError('লগইন করা যায়নি। আবার চেষ্টা করুন।');
      }
      setLoading(false);
    }
  };

  return (
    <div className="h-full flex">
      {/* Left: brand panel */}
      <div className="hidden lg:flex w-[44%] bg-[color:var(--rs-primary)] text-white flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-white/5" />
        <div className="absolute -left-16 bottom-10 w-72 h-72 rounded-full bg-white/5" />
        <div className="relative flex items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-white flex items-center justify-center shadow-sm">
            <img src="./logo-icon.png" alt="" className="h-10 w-auto" />
          </div>
          <div>
            <p className="font-display-bn text-2xl font-bold">রান্না শিখুন</p>
            <p className="text-sm text-white/75">অ্যাডমিন সফটওয়্যার</p>
          </div>
        </div>
        <div className="relative">
          <h1 className="font-display-bn text-4xl font-bold leading-tight">
            পুরো সাইট এক জায়গা থেকে
          </h1>
          <ul className="mt-6 space-y-3 text-[15px] text-white/90">
            <li>• রেসিপি, ক্যাটাগরি, টিপস ও ব্লগ</li>
            <li>• সদস্য, পেমেন্ট অনুমোদন ও প্ল্যান</li>
            <li>• বার্তা, SEO, ব্যাকআপ</li>
            <li>• সাইটের রং, লোগো ও হোম পেজ সাজানো</li>
          </ul>
        </div>
        <p className="relative text-xs text-white/60">rannashikhun.github.io/Cooking</p>
      </div>

      {/* Right: sign-in */}
      <div className="flex-1 flex items-center justify-center p-8 overflow-auto rs-scroll">
        <div className="w-full max-w-[420px]">
          <h2 className="font-display-bn text-3xl font-bold text-[#1A1A1A]">লগইন করুন</h2>
          <p className="mt-2 text-sm text-gray-500">
            সাইটের অ্যাডমিন বা মোডারেটর অ্যাকাউন্ট দিয়ে লগইন করুন।
          </p>

          {notice && (
            <div className="mt-5 rounded-2xl border border-[color:var(--rs-accent)]/30 bg-[color:var(--rs-accent)]/8 px-4 py-3 text-sm text-[color:var(--rs-accent)] font-semibold">
              {notice}
            </div>
          )}

          {waitingGoogle ? (
            <div className="mt-7 rounded-2xl border border-gray-200 bg-white p-6 text-center">
              <div className="w-9 h-9 mx-auto rounded-full border-2 border-[color:var(--rs-primary)]/20 border-t-[color:var(--rs-primary)] animate-spin" />
              <p className="mt-4 text-[15px] font-bold text-[#1A1A1A]">ব্রাউজারে লগইন শেষ করুন</p>
              <p className="mt-1.5 text-sm text-gray-500 leading-relaxed">
                আপনার ব্রাউজারে একটি পেজ খুলেছে। সেখানে Google অ্যাকাউন্ট বেছে নিলে এখানে নিজে থেকেই ঢুকে যাবে।
              </p>
              <button
                type="button"
                onClick={cancelGoogle}
                className="mt-5 text-sm font-bold text-gray-600 hover:text-[#1A1A1A] cursor-pointer"
              >
                বাতিল করুন
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={startGoogle}
                disabled={loading}
                className="mt-7 w-full inline-flex items-center justify-center gap-3 px-5 py-3.5 rounded-2xl border border-gray-300 bg-white hover:bg-gray-50 text-[15px] font-bold text-[#1A1A1A] cursor-pointer disabled:opacity-60 shadow-2xs"
              >
                <GoogleMark />
                Google দিয়ে লগইন
              </button>
              <p className="mt-2 text-xs text-gray-400 text-center">
                লগইনের জন্য আপনার ব্রাউজার খুলবে
              </p>

              <div className="my-6 flex items-center gap-3 text-xs text-gray-400">
                <div className="flex-1 h-px bg-gray-200" />
                অথবা
                <div className="flex-1 h-px bg-gray-200" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                    ইমেইল বা ফোন নম্বর
                  </label>
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    autoComplete="username"
                    className="w-full px-4 py-3 rounded-xl border border-gray-300 bg-white text-[15px] focus:outline-none focus:border-[color:var(--rs-primary)] focus:ring-2 focus:ring-[color:var(--rs-primary)]/15"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">পাসওয়ার্ড</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      className="w-full pl-4 pr-11 py-3 rounded-xl border border-gray-300 bg-white text-[15px] focus:outline-none focus:border-[color:var(--rs-primary)] focus:ring-2 focus:ring-[color:var(--rs-primary)]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                      aria-label="পাসওয়ার্ড দেখুন"
                    >
                      {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-[15px] font-bold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <LogIn className="w-4.5 h-4.5" />
                  {loading ? 'লগইন হচ্ছে…' : 'লগইন'}
                </button>
              </form>
            </>
          )}

          {error && (
            <p className="mt-4 text-sm font-semibold text-[color:var(--rs-accent)]">{error}</p>
          )}
        </div>
      </div>
    </div>
  );
}
