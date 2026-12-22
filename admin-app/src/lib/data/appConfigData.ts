import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { fb } from '../firebase';
import { normalizeAppConfig, type AppConfig } from '../appConfig';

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
export const NEWER_FIELDS = ['showPremiumTab', 'bloggerUrl', 'catalogRefreshDays', 'ads'] as const;

/**
 * Saves the whole document. If the database refuses it and the newer fields are
 * the likely reason (rules not published yet), saves again without them and
 * returns 'without-newer', so the screen can say which settings didn't save.
 */
export async function saveAppConfig(config: AppConfig): Promise<'saved' | 'without-newer'> {
  const { db, paths, auth } = fb();
  const clean = normalizeAppConfig(config) as unknown as Record<string, unknown>;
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
