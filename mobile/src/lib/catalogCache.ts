import AsyncStorage from '@react-native-async-storage/async-storage';
import { Timestamp } from 'firebase/firestore';
import { Platform } from 'react-native';

/**
 * The recipes, categories, plans, tips, blog posts and site settings, kept on
 * the phone. The app shows them at once on start, and keeps showing them when
 * the server can't answer (no internet, or the database's daily limit is used
 * up), so the screen is never empty because of a server problem.
 *
 * Recipe pictures can be large, so on the phone the copy is a file in the
 * app's own folder, not AsyncStorage (which has a small size limit on Android).
 */
export interface CatalogCache {
  version: 1;
  /** When each collection was last read whole from the server (ms). */
  fullAt: Record<string, number>;
  /** Newest updatedAt seen per collection (ms), for reading only what changed. */
  newest: Record<string, number>;
  lists: Record<string, Array<Record<string, unknown>>>;
  docs: Record<string, Record<string, unknown> | null>;
  /** When the GitHub copy this phone last took in was made (ms). */
  backupAt?: number;
}

const FILE_NAME = 'rs-catalog-v1.json';
const WEB_KEY = 'rs:catalog-v1';

export function emptyCatalog(): CatalogCache {
  return { version: 1, fullAt: {}, newest: {}, lists: {}, docs: {} };
}

export function reviveTimestamps(_key: string, value: unknown): unknown {
  if (value && typeof value === 'object') {
    const v = value as { seconds?: unknown; nanoseconds?: unknown; type?: unknown };
    if (
      typeof v.seconds === 'number' &&
      typeof v.nanoseconds === 'number' &&
      (v.type === 'firestore/timestamp/1.1' || Object.keys(v).length === 2)
    ) {
      try {
        return new Timestamp(v.seconds, v.nanoseconds);
      } catch {
        return value;
      }
    }
  }
  return value;
}

function parse(text: string | null | undefined): CatalogCache | null {
  if (!text) return null;
  try {
    const c = JSON.parse(text, reviveTimestamps) as CatalogCache;
    if (c && c.version === 1 && c.lists && c.docs) return c;
  } catch {
    // a broken copy is ignored and rebuilt from the server
  }
  return null;
}

async function nativeFile() {
  const { File, Paths } = await import('expo-file-system');
  return new File(Paths.document, FILE_NAME);
}

export async function loadCatalog(): Promise<CatalogCache | null> {
  try {
    if (Platform.OS === 'web') return parse(await AsyncStorage.getItem(WEB_KEY));
    const f = await nativeFile();
    if (!f.exists) return null;
    return parse(await f.text());
  } catch {
    return null;
  }
}

let pending: CatalogCache | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Saves a little later, so a burst of updates is written once. */
export function saveCatalog(c: CatalogCache): void {
  pending = c;
  if (timer) return;
  timer = setTimeout(async () => {
    timer = null;
    const data = pending;
    pending = null;
    if (!data) return;
    try {
      const text = JSON.stringify(data);
      if (Platform.OS === 'web') {
        await AsyncStorage.setItem(WEB_KEY, text);
      } else {
        const f = await nativeFile();
        if (!f.exists) f.create();
        await f.write(text);
      }
    } catch {
      // out of space or the browser refused: the app still works from the server
    }
  }, 800);
}
