/**
 * The admin's public profile: the name and picture the app shows beside the admin's comment replies and chat
 * messages. Kept in appConfig/adminProfile, shaped like an appConfig document (appName = the name, logoUrl = the
 * picture), so today's database rules accept it (they check every appConfig document the same way) and both admin
 * apps share it. Nothing set yet: the name is "রান্না শিখুন" and the picture is the app's logo.
 */
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { fb } from '../firebase';
import { APP_LOGO_DATA_URL } from '../logoData';
import { readAppConfig } from './appConfigData';

export const ADMIN_PROFILE_DOC = 'adminProfile';
export const DEFAULT_ADMIN_NAME = 'রান্না শিখুন';
/** Small enough for a comment's authorPhotoUrl (the rules allow 160,000) and a chat list. */
export const ADMIN_PHOTO_MAX = 90_000;

export interface AdminProfile {
  name: string;
  /** https address or data:image URL; '' = use the app's logo. */
  photo: string;
  /** The picture actually shown: photo, else the logo from অ্যাপ কাস্টমাইজ, else the bundled logo. */
  shownPhoto: string;
  /** Where shownPhoto came from. */
  from: 'own' | 'logo';
}

export const photoOk = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= 160_000 && /^(https:\/\/|data:image\/(jpeg|png|webp);base64,)/i.test(v);

let cache: AdminProfile | null = null;
const listeners = new Set<(p: AdminProfile) => void>();

/** Called with the profile now and whenever it is saved in this app. */
export function onAdminProfile(cb: (p: AdminProfile) => void): () => void {
  listeners.add(cb);
  if (cache) cb(cache);
  else void loadAdminProfile().catch(() => undefined);
  return () => listeners.delete(cb);
}

function publish(p: AdminProfile) {
  cache = p;
  listeners.forEach((l) => l(p));
}

async function appLogo(): Promise<string> {
  try {
    const c = await readAppConfig();
    if (photoOk(c.logoUrl) && c.logoUrl.length <= 160_000) return c.logoUrl;
  } catch {
    // Use the bundled logo.
  }
  return APP_LOGO_DATA_URL;
}

export async function loadAdminProfile(force = false): Promise<AdminProfile> {
  if (cache && !force) return cache;
  const { db, paths } = fb();
  let name = DEFAULT_ADMIN_NAME;
  let photo = '';
  try {
    const snap = await getDoc(doc(db, paths.appConfig[0], ADMIN_PROFILE_DOC));
    if (snap.exists()) {
      const n = String(snap.get('appName') || '').trim();
      if (n) name = n.slice(0, 40);
      const p = snap.get('logoUrl');
      if (photoOk(p)) photo = p;
    }
  } catch {
    // Not readable: the defaults.
  }
  const p: AdminProfile = photo ? { name, photo, shownPhoto: photo, from: 'own' } : { name, photo: '', shownPhoto: await appLogo(), from: 'logo' };
  publish(p);
  return p;
}

/** Saves the name and picture ('' picture = back to the app's logo). */
export async function saveAdminProfile(name: string, photo: string): Promise<AdminProfile> {
  const { db, paths, auth } = fb();
  const clean = name.trim().slice(0, 40) || DEFAULT_ADMIN_NAME;
  if (photo && !photoOk(photo)) throw new Error('ছবিটা ব্যবহার করা যাচ্ছে না, অন্য একটা ছবি বেছে নিন।');
  if (photo.length > ADMIN_PHOTO_MAX) throw new Error('ছবিটা বেশি বড়, ছোট একটা ছবি বেছে নিন।');
  await setDoc(doc(db, paths.appConfig[0], ADMIN_PROFILE_DOC), {
    appName: clean,
    tagline: 'অ্যাডমিন প্রোফাইল',
    logoUrl: photo,
    colors: {},
    homeSections: [],
    updatedBy: auth.currentUser?.uid || '',
    updatedAt: serverTimestamp(),
  });
  cache = null;
  return loadAdminProfile(true);
}
