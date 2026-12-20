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

export async function saveAppConfig(config: AppConfig): Promise<void> {
  const { db, paths, auth } = fb();
  const clean = normalizeAppConfig(config);
  await setDoc(doc(db, paths.appConfig[0], paths.appConfig[1]), {
    ...clean,
    updatedBy: auth.currentUser?.uid || '',
    updatedAt: serverTimestamp(),
  });
}
