import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { fb } from '../lib/firebase';
import { BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_MODERATOR_EMAIL } from '../lib/schema';
import { desktopBridge } from '../lib/desktop';

export type Role = 'admin' | 'moderator' | 'none';

interface AuthState {
  loading: boolean;
  user: User | null;
  role: Role;
  signInPassword: (identifier: string, password: string) => Promise<void>;
  signInGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

/** Email, or a phone number turned into the site's phone-login address. */
export function resolveIdentifier(raw: string): string {
  const t = raw.trim();
  if (t.includes('@')) return t.toLowerCase();
  let digits = t.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/\D/g, '');
  if (digits.startsWith('01') && digits.length === 11) digits = `88${digits}`;
  else if (digits.startsWith('00')) digits = digits.slice(2);
  return `p${digits}@phone.rannashikhun.app`;
}

async function resolveRole(user: User): Promise<Role> {
  const { db, paths } = fb();
  const email = (user.email || '').toLowerCase();
  if (paths.schema === 'v2') {
    try {
      const snap = await getDoc(doc(db, paths.roles, user.uid));
      const r = snap.exists() ? snap.get('role') : null;
      if (r === 'admin' && user.emailVerified) return 'admin';
      if (r === 'moderator') return 'moderator';
    } catch {
      /* fall through to the bootstrapped accounts */
    }
    if (email === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified) return 'admin';
    return 'none';
  }
  if (email === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified) return 'admin';
  if (user.emailVerified) {
    try {
      if ((await getDoc(doc(db, paths.admins, user.uid))).exists()) return 'admin';
    } catch {
      /* not an admin, or the rules hide the list */
    }
  }
  if (email === BOOTSTRAP_MODERATOR_EMAIL) return 'moderator';
  try {
    if ((await getDoc(doc(db, paths.moderators, user.uid))).exists()) return 'moderator';
  } catch {
    /* not a moderator */
  }
  return 'none';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role>('none');

  useEffect(() => {
    const { auth } = fb();
    return onAuthStateChanged(auth, async (u) => {
      setLoading(true);
      setUser(u);
      setRole(u ? await resolveRole(u) : 'none');
      setLoading(false);
    });
  }, []);

  // Google sign-in that finished in the normal browser (Windows app).
  useEffect(() => {
    const bridge = desktopBridge();
    if (!bridge) return;
    return bridge.onGoogleToken(async ({ idToken, accessToken, purpose }) => {
      if (purpose === 'access') return; // a Google permission for Blogger/Drive/usage, handled in lib/googleAccess
      await signInWithCredential(fb().auth, GoogleAuthProvider.credential(idToken || null, accessToken || null));
    });
  }, []);

  const signInPassword = async (identifier: string, password: string) => {
    await signInWithEmailAndPassword(fb().auth, resolveIdentifier(identifier), password);
  };

  const signInGoogle = async () => {
    const { auth, conn } = fb();
    const bridge = desktopBridge();
    if (bridge) {
      // Google doesn't allow its sign-in page inside the app window; the normal
      // browser signs in and hands the token back (see electron/main.cjs).
      await bridge.startGoogleLogin({ firebase: conn.firebase });
      return;
    }
    if (Platform.OS === 'web') {
      await signInWithPopup(auth, new GoogleAuthProvider());
      return;
    }
    const { GoogleSignin, isSuccessResponse } = await import('@react-native-google-signin/google-signin');
    GoogleSignin.configure({ webClientId: conn.googleWebClientId });
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const res = await GoogleSignin.signIn();
    if (!isSuccessResponse(res)) return;
    const idToken = res.data.idToken;
    if (!idToken) throw new Error('Google থেকে লগইনের তথ্য পাওয়া যায়নি।');
    await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  };

  const signOut = async () => {
    if (Platform.OS !== 'web') {
      try {
        const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
        await GoogleSignin.signOut();
      } catch {
        /* not signed in with Google */
      }
    }
    await fbSignOut(fb().auth);
  };

  return (
    <Ctx.Provider value={{ loading, user, role, signInPassword, signInGoogle, signOut }}>{children}</Ctx.Provider>
  );
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

/**
 * Only for the automatic phone test (layout-check?show=shell): draws the admin pages as a made-up
 * admin, without signing in. The database still decides what can be read, so most pages show their
 * "could not read" state; nothing is written.
 */
export function AuthTestProvider({ children }: { children: ReactNode }) {
  const fake = { uid: 'layout-check', email: 'test@example.com', displayName: 'রান্না শিখুন', emailVerified: true, phoneNumber: null, photoURL: null } as unknown as User;
  const no = async () => undefined;
  return <Ctx.Provider value={{ loading: false, user: fake, role: 'admin', signInPassword: no, signInGoogle: no, signOut: no }}>{children}</Ctx.Provider>;
}
