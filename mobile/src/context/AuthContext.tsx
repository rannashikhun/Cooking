import { onAuthStateChanged, signOut as fbSignOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAppTheme } from './ThemeContext';
import { backoff, isPermissionError, onReconnect } from '../lib/connection';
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
  /** Premium recipes this person opened by watching an ad (written by the server). */
  adUnlocks: AdUnlocks;
  /** Their Google Play membership, as the server last saw it (null if none). */
  playMembership: PlayMembership | null;
  updateUser: (patch: Partial<UserProfile>) => void;
  signOut: () => Promise<void>;
  sessionEnded: boolean;
  clearSessionEnded: () => void;
}

export interface AdUnlocks {
  recipeIds: string[];
  /** Day (Asia/Dhaka, YYYY-MM-DD) that dayCount belongs to. */
  day: string;
  dayCount: number;
}

export interface PlayMembership {
  tier: 'standard' | 'pro';
  period: 'monthly' | 'yearly';
  state: string;
  autoRenewing: boolean;
  inTrial: boolean;
  expiresAtMs: number;
  productId: string;
}

/** Sign-in errors that mean the saved sign-in is no longer valid (not just a bad connection). */
const DEAD_SESSION_CODES = new Set(['auth/user-token-expired', 'auth/invalid-user-token', 'auth/user-disabled', 'auth/user-not-found']);

const EMPTY_AD_UNLOCKS: AdUnlocks = { recipeIds: [], day: '', dayCount: 0 };

function readAdUnlocks(data: Record<string, unknown> | undefined): AdUnlocks {
  if (!data) return EMPTY_AD_UNLOCKS;
  return {
    recipeIds: Array.isArray(data.recipeIds) ? data.recipeIds.filter((x): x is string => typeof x === 'string') : [],
    day: typeof data.day === 'string' ? data.day : '',
    dayCount: typeof data.dayCount === 'number' ? data.dayCount : 0,
  };
}

function readPlayMembership(data: Record<string, unknown> | undefined): PlayMembership | null {
  if (!data || (data.tier !== 'standard' && data.tier !== 'pro')) return null;
  const exp = data.expiresAt as { toMillis?: () => number } | number | undefined;
  return {
    tier: data.tier,
    period: data.period === 'yearly' ? 'yearly' : 'monthly',
    state: typeof data.state === 'string' ? data.state : '',
    autoRenewing: data.autoRenewing === true,
    inTrial: data.inTrial === true,
    expiresAtMs: typeof exp === 'number' ? exp : typeof exp?.toMillis === 'function' ? exp.toMillis() : 0,
    productId: typeof data.productId === 'string' ? data.productId : '',
  };
}

/** Notices about the website's manual payment orders are not shown in the app. */
const HIDDEN_NOTIFICATION_TYPES = new Set(['admin_message', 'payment_approved', 'payment_rejected', 'payment_pending']);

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
  const [adUnlocks, setAdUnlocks] = useState<AdUnlocks>(EMPTY_AD_UNLOCKS);
  const [playMembership, setPlayMembership] = useState<PlayMembership | null>(null);
  /** True after the app signed the person out because their saved sign-in stopped working. */
  const [sessionEnded, setSessionEnded] = useState(false);
  // The desktop software's buying switch, read when writing the plan-expiry notice.
  const { theme } = useAppTheme();
  const buyRef = useRef(theme.purchasesEnabled);
  buyRef.current = theme.purchasesEnabled;

  useEffect(() => {
    let userDocUnsub: (() => void) | null = null;
    let notifUnsub: (() => void) | null = null;
    let threadUnsub: (() => void) | null = null;
    let adUnsub: (() => void) | null = null;
    let playUnsub: (() => void) | null = null;
    const stopAll = () => {
      userDocUnsub?.();
      notifUnsub?.();
      threadUnsub?.();
      adUnsub?.();
      playUnsub?.();
      userDocUnsub = notifUnsub = threadUnsub = adUnsub = playUnsub = null;
    };

    let current: User | null = null;
    let healthy = false;
    let failures = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const clearRetry = () => {
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = null;
    };
    const scheduleRetry = (fbUser: User) => {
      healthy = false;
      if (retryTimer || current !== fbUser) return;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        if (current !== fbUser) return;
        stopAll();
        attach(fbUser, readCachedProfile(fbUser.uid));
      }, backoff(failures));
      failures += 1;
    };
    /** A sign-in that Firebase no longer accepts would keep every read failing: sign out instead. */
    const checkSession = async (fbUser: User) => {
      try {
        await fbUser.getIdToken(true);
      } catch (e) {
        const code = (e as { code?: string } | null)?.code || '';
        if (DEAD_SESSION_CODES.has(code) && current === fbUser) {
          setSessionEnded(true);
          await fbSignOut(auth).catch(() => {});
        }
      }
    };
    let generation = 0;
    const attach = async (fbUser: User, cached: UserProfile | null) => {
      const mine = ++generation;
      try {
        const profile = await syncUserProfile(fbUser);
        // A newer attempt (or a sign-out) started while this one waited.
        if (mine !== generation || current !== fbUser) return;
        setUser(profile);
        checkAndNotifyPlanExpiry(profile, buyRef.current).catch(() => {});
        mergeGuestFreeReads(profile)
          .then((merged) => {
            if (merged) setUser((prev) => (prev && prev.uid === profile.uid ? { ...prev, freeUnlockedRecipeIds: merged } : prev));
          })
          .catch(() => {});

        notifUnsub = onSnapshot(
          query(collection(db, 'users', fbUser.uid, 'notifications'), orderBy('createdAt', 'desc'), limit(40)),
          (snap) =>
            setNotifications(
              snap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<UserNotification, 'id'>) }))
                .filter((n) => !HIDDEN_NOTIFICATION_TYPES.has(n.type) && !n.orderId)
            ),
          () => setNotifications([])
        );

        // adUnlocks is written by the app after a rewarded ad (the rules cap it at 3 a day);
        // appMemberships only by the server's Google Play check.
        adUnsub = onSnapshot(
          doc(db, 'adUnlocks', fbUser.uid),
          (snap) => setAdUnlocks(readAdUnlocks(snap.exists() ? snap.data() : undefined)),
          () => setAdUnlocks(EMPTY_AD_UNLOCKS)
        );
        playUnsub = onSnapshot(
          doc(db, 'appMemberships', fbUser.uid),
          (snap) => setPlayMembership(readPlayMembership(snap.exists() ? snap.data() : undefined)),
          () => setPlayMembership(null)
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
            if (!snap.metadata.fromCache) {
              healthy = true;
              failures = 0;
            }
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
          (e) => {
            // A dropped connection or a stale sign-in: subscribe again a little later.
            if (!isPermissionError(e)) scheduleRetry(fbUser);
          }
        );
      } catch {
        if (mine !== generation || current !== fbUser) return;
        // Firestore could not be reached: stay signed in with what we know, and try again soon.
        setUser((prev) => (prev && prev.uid === fbUser.uid ? prev : cached || fallbackProfile(fbUser)));
        scheduleRetry(fbUser);
        checkSession(fbUser);
      } finally {
        setReady(true);
      }
    };

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      stopAll();
      clearRetry();
      generation += 1;
      current = fbUser;
      failures = 0;
      healthy = false;
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUser(null);
        setNotifications([]);
        setUnreadMessages(0);
        setLastThread(null);
        setAdUnlocks(EMPTY_AD_UNLOCKS);
        setPlayMembership(null);
        setReady(true);
        return;
      }
      const cached = readCachedProfile(fbUser.uid);
      if (cached) {
        setUser(cached);
        setReady(true);
      }
      await attach(fbUser, cached);
    });

    // When the internet or the app comes back, and the profile listener is not live, start it again.
    const unsubReconnect = onReconnect(() => {
      if (current && !healthy) {
        clearRetry();
        stopAll();
        attach(current, readCachedProfile(current.uid));
      }
    });
    return () => {
      unsubAuth();
      unsubReconnect();
      clearRetry();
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

  const clearSessionEnded = useCallback(() => setSessionEnded(false), []);

  const value = useMemo<AuthState>(
    () => ({
      ready,
      firebaseUser,
      user,
      notifications,
      adUnlocks,
      playMembership,
      unreadCount: notifications.filter((n) => !n.isRead).length,
      unreadMessages,
      lastThread,
      updateUser,
      signOut,
      sessionEnded,
      clearSessionEnded,
    }),
    [ready, firebaseUser, user, notifications, adUnlocks, playMembership, unreadMessages, lastThread, updateUser, signOut, sessionEnded, clearSessionEnded]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
