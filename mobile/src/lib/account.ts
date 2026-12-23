/**
 * Self-service account deletion (Google Play requires it to work inside the app).
 * Deletes the person's comments, notifications and profile from Firestore,
 * then the sign-in account itself. Needs a recent sign-in; the caller
 * re-authenticates first with reauthWithPassword / reauthWithGoogle.
 */
import {
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  signOut,
  type User,
} from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import { auth, db } from './firebase';
import { clearUserLocalReads, formatUserContact, sendDirectMessageAsUser } from './service';
import type { Recipe, UserProfile } from './types';
import { localStore } from './localStore';
import { deletePhoneLogin } from './recoveryEmail';

export type DeleteStep = 'comments' | 'notifications' | 'profile' | 'account';

/** How the person signed in: 'password' (email or phone) or 'google'. */
export function signInMethod(u: User | null): 'password' | 'google' | 'other' {
  const ids = (u?.providerData || []).map((p) => p.providerId);
  if (ids.includes('password')) return 'password';
  if (ids.includes('google.com')) return 'google';
  return 'other';
}

/** Signed in within the last few minutes, so Firebase will allow a delete. */
export function isRecentLogin(u: User | null, maxMinutes = 4): boolean {
  const t = u?.metadata?.lastSignInTime ? Date.parse(u.metadata.lastSignInTime) : 0;
  return Boolean(t) && Date.now() - t < maxMinutes * 60 * 1000;
}

export async function reauthWithPassword(password: string): Promise<void> {
  const u = auth.currentUser;
  if (!u || !u.email) throw new Error('no-user');
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password));
}

export async function reauthWithGoogle(): Promise<void> {
  const u = auth.currentUser;
  if (!u) throw new Error('no-user');
  const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const res = await GoogleSignin.signIn();
  const idToken = (res as { data?: { idToken?: string | null } })?.data?.idToken;
  if (!idToken) throw new Error('google-cancelled');
  await reauthenticateWithCredential(u, GoogleAuthProvider.credential(idToken));
}

/**
 * Deletes everything the app is allowed to delete for this person, then the
 * sign-in account. Returns whether the profile document itself was removed
 * (if the server rules don't allow that yet, the admin is told to remove it).
 */
export async function deleteMyAccount(
  profile: UserProfile,
  recipes: Recipe[],
  onStep?: (s: DeleteStep) => void
): Promise<{ profileDeleted: boolean }> {
  const u = auth.currentUser;
  if (!u || u.uid !== profile.uid) throw new Error('no-user');
  const uid = u.uid;

  onStep?.('comments');
  for (let i = 0; i < recipes.length; i += 8) {
    await Promise.all(
      recipes.slice(i, i + 8).map(async (r) => {
        try {
          const snap = await getDocs(query(collection(db, 'recipes', r.id, 'comments'), where('authorUid', '==', uid)));
          await Promise.all(snap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
        } catch {
          // skip this recipe
        }
      })
    );
  }

  onStep?.('notifications');
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'notifications'));
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
  } catch {
    // nothing to delete
  }

  onStep?.('profile');
  await deletePhoneLogin(profile).catch(() => {});
  let profileDeleted = true;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch {
    profileDeleted = false;
    // The server rules don't let members delete their own profile yet:
    // ask the admin to finish it, while we can still write as this person.
    await sendDirectMessageAsUser({
      user: profile,
      text: `[একাউন্ট মুছে ফেলা হয়েছে] আমি অ্যাপ থেকে আমার একাউন্ট (${formatUserContact(profile.email, profile.phoneNumber)}) মুছে দিয়েছি। আমার প্রোফাইলের বাকি তথ্য মুছে দিন।`,
    }).catch(() => {});
  }

  onStep?.('account');
  await deleteUser(u);
  try {
    const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
    await GoogleSignin.signOut();
  } catch {
    // not a Google sign-in
  }
  clearUserLocalReads(uid);
  localStore.removeItem('auth-profile-v1');
  await signOut(auth).catch(() => {});
  return { profileDeleted };
}
