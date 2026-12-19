import { onAuthStateChanged, signOut as fbSignOut, type User } from 'firebase/auth';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAppTheme } from './ThemeContext';
import { auth, db } from '../lib/firebase';
import { localStore } from '../lib/localStore';
import {
  checkAndNotifyPlanExpiry,
  mergeGuestFreeReads,
  clearUserLocalReads,
  isBootstrappedModeratorEmail,
  isSuperAdminEmail,
  syncUserProfile,
} from '../lib/service';
import type { UserNotification, UserProfile } from '../lib/types';

interface AuthState {
  ready: boolean;
  firebaseUser: User | null;
  user: UserProfile | null;
  notifications: UserNotification[];
  unreadCount: number;
  unreadMessages: number;
  /** The newest message in the person's chat with the admin, if any. */
  lastThread: LastThread | null;
  updateUser: (patch: Partial<UserProfile>) => void;
  signOut: () => Promise<void>;
}

export interface LastThread {
  text: string;
  fromAdmin: boolean;
  unread: number;
  updatedAt?: unknown;
}

const AuthContext = createContext<AuthState | null>(null);

/**
 * The last profile we saw, kept on the phone. When the app starts without a
 * connection (or Firestore is slow), this keeps the person signed in instead of
 * showing them as logged out.
 */
const PROFILE_CACHE_KEY = 'auth-profile-v1';

function readCachedProfile(uid: string): UserProfile | null {
  try {
    const raw = localStore.getItem(PROFILE_CACHE_KEY);
    const p = raw ? (JSON.parse(raw) as UserProfile) : null;
    return p && p.uid === uid ? p : null;
  } catch {
    return null;
  }
}

function writeCachedProfile(p: UserProfile | null) {
  try {
    if (!p) localStore.removeItem(PROFILE_CACHE_KEY);
    else {
      const { createdAt: _c, updatedAt: _u, lastActiveAt: _l, subscriptionExpiresAt, ...rest } = p as UserProfile & Record<string, unknown>;
      const exp = subscriptionExpiresAt as { seconds?: number; toMillis?: () => number } | number | undefined;
      const expMs = typeof exp === 'number' ? exp : exp && typeof exp.toMillis === 'function' ? exp.toMillis() : exp?.seconds ? exp.seconds * 1000 : undefined;
      localStore.setItem(PROFILE_CACHE_KEY, JSON.stringify({ ...rest, ...(expMs ? { subscriptionExpiresAt: expMs } : {}) }));
    }
  } catch {
    // ignore
  }
}

/** A minimal profile from the sign-in itself, used only until Firestore answers. */
function fallbackProfile(fbUser: User): UserProfile {
  return {
    uid: fbUser.uid,
    displayName: fbUser.displayName || 'সদস্য',
    email: fbUser.email || '',
    photoURL: fbUser.photoURL || undefined,
    role: 'member',
    subscriptionPlan: 'basic',
    subscriptionStatus: 'active',
    favoriteRecipeIds: [],
  } as UserProfile;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [lastThread, setLastThread] = useState<LastThread | null>(null);
  // The desktop software's buying switch, read when writing the plan-expiry notice.
  const { theme } = useAppTheme();
  const buyRef = useRef(theme.purchasesEnabled);
  buyRef.current = theme.purchasesEnabled;

  useEffect(() => {
    let userDocUnsub: (() => void) | null = null;
    let notifUnsub: (() => void) | null = null;
    let threadUnsub: (() => void) | null = null;
    const stopAll = () => {
      userDocUnsub?.();
      notifUnsub?.();
      threadUnsub?.();
      userDocUnsub = notifUnsub = threadUnsub = null;
    };

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      stopAll();
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUser(null);
        setNotifications([]);
        setUnreadMessages(0);
        setLastThread(null);
        setReady(true);
        return;
      }
      const cached = readCachedProfile(fbUser.uid);
      if (cached) {
        setUser(cached);
        setReady(true);
      }
      try {
        const profile = await syncUserProfile(fbUser);
        setUser(profile);
        checkAndNotifyPlanExpiry(profile, buyRef.current).catch(() => {});
        mergeGuestFreeReads(profile)
          .then((merged) => {
            if (merged) setUser((prev) => (prev && prev.uid === profile.uid ? { ...prev, freeUnlockedRecipeIds: merged } : prev));
          })
          .catch(() => {});

        notifUnsub = onSnapshot(
          query(collection(db, 'users', fbUser.uid, 'notifications'), orderBy('createdAt', 'desc')),
          (snap) =>
            setNotifications(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<UserNotification, 'id'>) }))
                .filter((n) => n.type !== 'admin_message')
            ),
          () => setNotifications([])
        );

        threadUnsub = onSnapshot(
          doc(db, 'directThreads', fbUser.uid),
          (snap) => {
            const data = snap.exists() ? snap.data() : null;
            const raw = data?.unreadByUser;
            const unread = typeof raw === 'number' && raw > 0 ? raw : 0;
            setUnreadMessages(unread);
            setLastThread(
              data && typeof data.lastMessage === 'string' && data.lastMessage
                ? { text: data.lastMessage, fromAdmin: data.lastSenderRole === 'admin', unread, updatedAt: data.updatedAt }
                : null
            );
          },
          () => {
            setUnreadMessages(0);
            setLastThread(null);
          }
        );

        userDocUnsub = onSnapshot(
          doc(db, 'users', fbUser.uid),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as UserProfile;
              const verifiedAdmin =
                fbUser.emailVerified && (isSuperAdminEmail(fbUser.email) || data.role === 'admin');
              const isMod = isBootstrappedModeratorEmail(fbUser.email) || data.role === 'moderator';
              setUser((prev) => {
                if (
                  prev?.lastOrderId &&
                  data.lastOrderId &&
                  data.lastOrderId !== prev.lastOrderId &&
                  (data.subscriptionPlan === 'standard' || data.subscriptionPlan === 'pro')
                ) {
                  clearUserLocalReads(fbUser.uid);
                }
                return {
                  ...data,
                  uid: fbUser.uid,
                  favoriteRecipeIds: Array.isArray(data.favoriteRecipeIds) ? data.favoriteRecipeIds : [],
                  unlockedRecipeIds: Array.isArray(data.unlockedRecipeIds) ? data.unlockedRecipeIds : [],
                  freeUnlockedRecipeIds: Array.isArray(data.freeUnlockedRecipeIds)
                    ? data.freeUnlockedRecipeIds
                    : prev?.freeUnlockedRecipeIds || [],
                  premiumUnlockedRecipeIds: Array.isArray(data.premiumUnlockedRecipeIds)
                    ? data.premiumUnlockedRecipeIds
                    : prev?.premiumUnlockedRecipeIds || [],
                  premiumRecipeQuota:
                    typeof data.premiumRecipeQuota === 'number'
                      ? data.premiumRecipeQuota
                      : prev?.premiumRecipeQuota || 0,
                  viewedHistory: Array.isArray(data.viewedHistory)
                    ? data.viewedHistory
                    : prev?.viewedHistory || [],
                  role:
                    verifiedAdmin || (fbUser.emailVerified && prev?.role === 'admin')
                      ? 'admin'
                      : isMod || prev?.role === 'moderator'
                        ? 'moderator'
                        : 'member',
                };
              });
            } else if (!snap.metadata.fromCache && !isSuperAdminEmail(fbUser.email)) {
              // The profile document is missing (for example the admin removed it).
              // Make it again instead of signing the person out.
              syncUserProfile(fbUser).then(setUser).catch(() => {});
            }
          },
          () => {}
        );
      } catch {
        // Firestore could not be reached: stay signed in with what we know.
        setUser((prev) => (prev && prev.uid === fbUser.uid ? prev : cached || fallbackProfile(fbUser)));
      } finally {
        setReady(true);
      }
    });

    return () => {
      unsubAuth();
      stopAll();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (user) writeCachedProfile(user);
    else if (!firebaseUser) writeCachedProfile(null);
  }, [user, firebaseUser, ready]);

  const updateUser = useCallback((patch: Partial<UserProfile>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const signOut = useCallback(async () => {
    try {
      const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
      await GoogleSignin.signOut();
    } catch {
      // not signed in with Google
    }
    await fbSignOut(auth);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      ready,
      firebaseUser,
      user,
      notifications,
      unreadCount: notifications.filter((n) => !n.isRead).length,
      unreadMessages,
      lastThread,
      updateUser,
      signOut,
    }),
    [ready, firebaseUser, user, notifications, unreadMessages, lastThread, updateUser, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
