/**
 * Password reset for accounts made with a mobile number.
 *
 * Such accounts sign in to Firebase with a made-up address
 * (p8801XXXXXXXXX@phone.rannashikhun.app) that can't receive mail. On the free
 * Spark plan there is no SMS and no server code, so the person adds a real
 * email instead:
 *   1. The app saves it in phoneLogins/{digits} as pendingEmail and asks
 *      Firebase to send a check link there (verifyBeforeUpdateEmail).
 *   2. When they press that link, Firebase moves the account onto the real
 *      email. The next time they sign in, the app copies it to `email`.
 *   3. Signing in with the mobile number looks up phoneLogins/{digits} and tries
 *      the real email, so the number keeps working.
 *   4. "পাসওয়ার্ড ভুলে গেছেন?" with a number sends Firebase's normal reset email
 *      to the address saved there.
 * The users/{uid} profile keeps the made-up address, so nothing else changes.
 * Only member accounts can do this (staff sign in to the admin apps by number).
 */
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  verifyBeforeUpdateEmail,
  type User,
  type UserCredential,
} from 'firebase/auth';
import { deleteDoc, deleteField, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { PHONE_EMAIL_DOMAIN, isBootstrappedModeratorEmail } from './service';
import type { UserProfile } from './types';

export type PhoneLogin = { uid: string; email?: string; pendingEmail?: string };

const COLLECTION = 'phoneLogins';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NOT_THIS_ACCOUNT = ['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/user-not-found', 'auth/wrong-password'];

export const isPhoneAuthEmail = (e?: string | null) => Boolean(e && e.toLowerCase().endsWith(PHONE_EMAIL_DOMAIN));

/** "p8801712345678@phone.rannashikhun.app" -> "8801712345678" */
export function phoneIdFromAuthEmail(e?: string | null): string | null {
  const m = /^p(\d{7,15})@phone\.rannashikhun\.app$/i.exec((e || '').trim());
  return m ? m[1] : null;
}

export function isValidRecoveryEmail(e: string): boolean {
  const v = e.trim();
  return v.length <= 160 && EMAIL_RE.test(v) && !isPhoneAuthEmail(v);
}

/** rannashikhun@gmail.com -> ra*********@gmail.com */
export function maskEmail(e: string): string {
  const [name, domain] = e.split('@');
  if (!domain) return e;
  const keep = name.length <= 2 ? 1 : 2;
  return `${name.slice(0, keep)}${'*'.repeat(Math.max(3, name.length - keep))}@${domain}`;
}

/** Only ordinary members made with a mobile number get the email option. */
export function canAddRecoveryEmail(profile: UserProfile | null): boolean {
  return Boolean(
    profile &&
      profile.role === 'member' &&
      isPhoneAuthEmail(profile.email) &&
      !isBootstrappedModeratorEmail(profile.email)
  );
}

export async function getPhoneLogin(phoneId: string): Promise<PhoneLogin | null> {
  try {
    const snap = await getDoc(doc(db, COLLECTION, phoneId));
    return snap.exists() ? (snap.data() as PhoneLogin) : null;
  } catch {
    return null;
  }
}

/** After a sign-in, record the real email once Firebase has moved the account onto it. */
export async function syncPhoneLogin(user: User, phoneId: string, link?: PhoneLogin | null): Promise<PhoneLogin | null> {
  const current = link === undefined ? await getPhoneLogin(phoneId) : link;
  const realEmail = user.email && !isPhoneAuthEmail(user.email) ? user.email.toLowerCase() : null;
  if (!current || current.uid !== user.uid || !realEmail || current.email === realEmail) return current;
  const next: PhoneLogin = { uid: current.uid, email: realEmail };
  const patch: Record<string, unknown> = { email: realEmail, updatedAt: serverTimestamp() };
  if (current.pendingEmail && current.pendingEmail.toLowerCase() === realEmail) patch.pendingEmail = deleteField();
  else if (current.pendingEmail) next.pendingEmail = current.pendingEmail;
  await updateDoc(doc(db, COLLECTION, phoneId), patch);
  return next;
}

/**
 * Signs in with a mobile number. Tries the real email saved for the number,
 * then the made-up address, then an email still waiting for its check link.
 * A real email only counts when it opens this same account.
 */
export async function signInWithPhone(authEmail: string, password: string): Promise<UserCredential> {
  const phoneId = phoneIdFromAuthEmail(authEmail);
  const link = phoneId ? await getPhoneLogin(phoneId) : null;
  const tries = Array.from(
    new Set([link?.email, authEmail, link?.pendingEmail].filter((e): e is string => Boolean(e)).map((e) => e.toLowerCase()))
  );
  let lastError: unknown = null;
  for (const email of tries) {
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      if (email !== authEmail.toLowerCase() && link && cred.user.uid !== link.uid) {
        await signOut(auth).catch(() => {});
        lastError = Object.assign(new Error('wrong-account'), { code: 'auth/invalid-credential' });
        continue;
      }
      if (phoneId) syncPhoneLogin(cred.user, phoneId, link).catch(() => {});
      return cred;
    } catch (e) {
      lastError = e;
      const code = (e as { code?: string })?.code || '';
      if (!NOT_THIS_ACCOUNT.includes(code)) throw e;
    }
  }
  throw lastError;
}

/**
 * Sends Firebase's reset email for a mobile-number account.
 * Returns the masked addresses it went to, or [] when no email is saved.
 */
export async function sendPhonePasswordReset(authEmail: string): Promise<string[]> {
  const phoneId = phoneIdFromAuthEmail(authEmail);
  const link = phoneId ? await getPhoneLogin(phoneId) : null;
  const targets = Array.from(
    new Set([link?.email, link?.pendingEmail].filter((e): e is string => Boolean(e)).map((e) => e.toLowerCase()))
  );
  const sent: string[] = [];
  for (const email of targets) {
    try {
      await sendPasswordResetEmail(auth, email);
      sent.push(maskEmail(email));
    } catch (e) {
      const code = (e as { code?: string })?.code || '';
      if (code === 'auth/too-many-requests' || code === 'auth/network-request-failed') throw e;
      // An email that never got its check link has no account behind it: skip it.
    }
  }
  return sent;
}

/**
 * Adds or changes the real email of a mobile-number account. Needs the
 * current password (Firebase asks for a fresh sign-in before an email change).
 * Firebase then mails a check link to the new address.
 */
export async function requestRecoveryEmail(profile: UserProfile, newEmail: string, password: string): Promise<void> {
  const user = auth.currentUser;
  const phoneId = phoneIdFromAuthEmail(profile.email);
  if (!user || user.uid !== profile.uid || !user.email || !phoneId) throw new Error('no-user');
  const email = newEmail.trim().toLowerCase();
  if (password) await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  const ref = doc(db, COLLECTION, phoneId);
  const existing = await getPhoneLogin(phoneId);
  if (existing) await updateDoc(ref, { pendingEmail: email, updatedAt: serverTimestamp() });
  else await setDoc(ref, { uid: user.uid, pendingEmail: email, updatedAt: serverTimestamp() });
  await verifyBeforeUpdateEmail(user, email);
}

/** Checks the current password with Firebase (a fresh sign-in) before an email change. */
export async function checkCurrentPassword(password: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) throw new Error('no-user');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
}

/** Removes the number's lookup entry (used when the account is deleted). */
export async function deletePhoneLogin(profile: UserProfile): Promise<void> {
  const phoneId = phoneIdFromAuthEmail(profile.email);
  if (!phoneId) return;
  const link = await getPhoneLogin(phoneId);
  if (link && link.uid === profile.uid) await deleteDoc(doc(db, COLLECTION, phoneId));
}
