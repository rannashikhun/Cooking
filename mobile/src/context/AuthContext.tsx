import { onAuthStateChanged, signOut as fbSignOut, type User } from 'firebase/auth';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { auth, db } from '../lib/firebase';
import {
  checkAndNotifyPlanExpiry,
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
  updateUser: (patch: Partial<UserProfile>) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);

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
        setReady(true);
        return;
      }
      try {
        const profile = await syncUserProfile(fbUser);
        setUser(profile);
        checkAndNotifyPlanExpiry(profile).catch(() => {});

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
            const raw = snap.exists() ? snap.data()?.unreadByUser : 0;
            setUnreadMessages(typeof raw === 'number' && raw > 0 ? raw : 0);
          },
          () => setUnreadMessages(0)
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
              clearUserLocalReads(fbUser.uid);
              setUser(null);
              fbSignOut(auth).catch(() => {});
            }
          },
          () => {}
        );
      } catch {
        setUser((prev) => (prev && prev.uid === fbUser.uid ? prev : null));
      } finally {
        setReady(true);
      }
    });

    return () => {
      unsubAuth();
      stopAll();
    };
  }, []);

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
      updateUser,
      signOut,
    }),
    [ready, firebaseUser, user, notifications, unreadMessages, updateUser, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
