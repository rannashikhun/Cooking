import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * A small key/value store that can be read synchronously, like the site's
 * localStorage. Everything is loaded into memory once at start-up
 * (loadLocalStore) and every write is also saved to AsyncStorage.
 */
const PREFIX = 'rs:';
const memory = new Map<string, string>();
let loaded = false;

export async function loadLocalStore(): Promise<void> {
  if (loaded) return;
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
    const pairs = await AsyncStorage.multiGet(keys);
    for (const [k, v] of pairs) {
      if (v != null) memory.set(k.slice(PREFIX.length), v);
    }
  } catch {
    // start empty
  }
  loaded = true;
}

export const localStore = {
  getItem(key: string): string | null {
    return memory.has(key) ? (memory.get(key) as string) : null;
  },
  setItem(key: string, value: string): void {
    memory.set(key, value);
    AsyncStorage.setItem(PREFIX + key, value).catch(() => {});
  },
  removeItem(key: string): void {
    memory.delete(key);
    AsyncStorage.removeItem(PREFIX + key).catch(() => {});
  },
};
