import { collection, doc, getCountFromServer, getDoc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { fb } from '../firebase';
import { canonicalBlogUrl, needsSiteUrlFix, normalizeAppConfig, type AppConfig } from '../appConfig';
import { signalApp } from './appPulse';

export type ConfigState =
  | { kind: 'loading' }
  | { kind: 'ready'; config: AppConfig; exists: boolean }
  | { kind: 'error'; code: string };

export function watchAppConfig(cb: (s: ConfigState) => void): () => void {
  const { db, paths } = fb();
  return onSnapshot(
    doc(db, paths.appConfig[0], paths.appConfig[1]),
    (snap) => cb({ kind: 'ready', config: normalizeAppConfig(snap.exists() ? snap.data() : {}), exists: snap.exists() }),
    (err) => cb({ kind: 'error', code: (err as { code?: string }).code || '' })
  );
}

export async function readAppConfig(): Promise<AppConfig> {
  const { db, paths } = fb();
  const snap = await getDoc(doc(db, paths.appConfig[0], paths.appConfig[1]));
  return normalizeAppConfig(snap.exists() ? snap.data() : {});
}

/** Rough stored size in characters (Firestore allows ~1 MB per document). */
export const appConfigSize = (c: AppConfig) => JSON.stringify(c).length;

/** Fields added on 2026-12-21. Until the new database rules are published, the database refuses them. */
export const NEWER_FIELDS = ['showPremiumTab', 'bloggerUrl', 'catalogRefreshDays', 'catalogVersion', 'ads'] as const;

/**
 * Saves the whole document. If the database refuses it and the newer fields are
 * the likely reason (rules not published yet), saves again without them and
 * returns 'without-newer', so the screen can say which settings didn't save.
 */
export async function saveAppConfig(config: AppConfig): Promise<'saved' | 'without-newer'> {
  const { db, paths, auth } = fb();
  const clean = normalizeAppConfig(config) as unknown as Record<string, unknown>;
  if (!clean.catalogVersion) delete clean.catalogVersion;
  const ref = doc(db, paths.appConfig[0], paths.appConfig[1]);
  const meta = { updatedBy: auth.currentUser?.uid || '', updatedAt: serverTimestamp() };
  try {
    await setDoc(ref, { ...clean, ...meta });
    return 'saved';
  } catch (e) {
    if (!String((e as { code?: string }).code || '').includes('permission-denied')) throw e;
    const older = { ...clean };
    for (const k of NEWER_FIELDS) delete older[k];
    await setDoc(ref, { ...older, ...meta });
    return 'without-newer';
  }
}

/**
 * "অ্যাপে এখনই পাঠান": phones read categories, tips, blog posts and the premium recipe list again, instead of
 * waiting catalogRefreshDays days. Open apps hear it at once through appConfig/pulse (appPulse.ts); older app
 * builds see it the next time they check the settings (about every 15 minutes while open).
 */
export async function pushCatalogToApp(): Promise<number> {
  const { db, paths, auth } = fb();
  const version = Date.now();
  await updateDoc(doc(db, paths.appConfig[0], paths.appConfig[1]), {
    catalogVersion: version,
    updatedBy: auth.currentUser?.uid || '',
    updatedAt: serverTimestamp(),
  });
  await signalApp();
  return version;
}

/** Documents one phone reads when it re-reads the catalog. */
export async function catalogReadsPerPhone(): Promise<number> {
  const { db, paths } = fb();
  const count = async (q: Parameters<typeof getCountFromServer>[0]) => (await getCountFromServer(q)).data().count;
  const [premium, cats, tips, blog] = await Promise.all([
    count(query(collection(db, paths.recipes), where('isPremium', '==', true))),
    count(collection(db, paths.categories)),
    count(collection(db, 'tips')).catch(() => 0),
    count(collection(db, 'blogPosts')).catch(() => 0),
  ]);
  return premium + cats + tips + blog + 2;
}

/**
 * Phones read the site's recipe list from appConfig/main.bloggerUrl. The old blogspot address there forwards through
 * plain http, which Android refuses, so phones never saw new free recipes. When the admin app opens it puts the
 * site's https address there instead (one small read; a write only when it still holds the old address) and tells
 * open apps to read it again. Returns true when it changed something.
 */
export async function fixSiteUrlForApp(): Promise<boolean> {
  try {
    const { db, paths, auth } = fb();
    const ref = doc(db, paths.appConfig[0], paths.appConfig[1]);
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    const raw = snap.get('bloggerUrl');
    if (!needsSiteUrlFix(raw)) return false;
    await updateDoc(ref, {
      bloggerUrl: canonicalBlogUrl(String(raw)),
      updatedBy: auth.currentUser?.uid || '',
      updatedAt: serverTimestamp(),
    });
    await signalApp();
    return true;
  } catch {
    return false;
  }
}
