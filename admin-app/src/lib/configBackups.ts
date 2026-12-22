/**
 * Copies of the app settings kept on this computer or phone, so a wrong change or a reset can be undone.
 * A copy is kept before every save and before a reset. The newest 3 are kept.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { normalizeAppConfig, type AppConfig } from './appConfig';

const INDEX = 'admin:cfgbak:index';
const KEEP = 3;

export interface ConfigBackup {
  at: number;
  why: string;
}

export async function listBackups(): Promise<ConfigBackup[]> {
  try {
    const raw = JSON.parse((await AsyncStorage.getItem(INDEX)) || '[]');
    return Array.isArray(raw) ? raw.filter((b) => typeof b?.at === 'number').slice(0, KEEP) : [];
  } catch {
    return [];
  }
}

/** Never throws: a full storage only means no copy is kept. */
export async function keepBackup(config: AppConfig, why: string): Promise<void> {
  let list = await listBackups();
  const at = Date.now();
  const body = JSON.stringify(config);
  for (let tries = 0; tries < KEEP + 1; tries++) {
    try {
      await AsyncStorage.setItem(`admin:cfgbak:${at}`, body);
      break;
    } catch {
      const oldest = list.pop();
      if (!oldest) return;
      await AsyncStorage.removeItem(`admin:cfgbak:${oldest.at}`).catch(() => undefined);
      await AsyncStorage.setItem(INDEX, JSON.stringify(list)).catch(() => undefined);
    }
  }
  list = [{ at, why }, ...list];
  for (const old of list.slice(KEEP)) await AsyncStorage.removeItem(`admin:cfgbak:${old.at}`).catch(() => undefined);
  await AsyncStorage.setItem(INDEX, JSON.stringify(list.slice(0, KEEP))).catch(() => undefined);
}

export async function readBackup(at: number): Promise<AppConfig | null> {
  const raw = await AsyncStorage.getItem(`admin:cfgbak:${at}`);
  return raw ? normalizeAppConfig(JSON.parse(raw)) : null;
}
