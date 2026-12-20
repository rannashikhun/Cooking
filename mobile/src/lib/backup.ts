import { reviveTimestamps, type CatalogCache } from './catalogCache';
import type { RecipeContent } from './types';

/**
 * A copy of the public recipe list and the free recipes' text, kept on GitHub
 * and refreshed every few hours by the repository's "App data backup" job.
 * The app uses it when the database can't answer (no reply, or its daily
 * free limit is used up), so recipes are always on screen.
 *
 * Premium recipe text is never in this copy.
 */
const BASE = 'https://raw.githubusercontent.com/rannashikhun/Cooking/app-data';

export interface BackupCatalog extends CatalogCache {
  exportedAt: number;
}

async function get(path: string, ms: number): Promise<string | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(`${BASE}/${path}`, { signal: ctl.signal, cache: 'no-store' });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** When the copy on GitHub was last made (ms), or null if it can't be read. */
export async function backupVersion(): Promise<number | null> {
  const text = await get(`version.json?t=${Math.floor(Date.now() / 60000)}`, 6000);
  if (!text) return null;
  try {
    const v = JSON.parse(text) as { exportedAt?: unknown };
    return typeof v.exportedAt === 'number' ? v.exportedAt : null;
  } catch {
    return null;
  }
}

export async function backupCatalog(): Promise<BackupCatalog | null> {
  const text = await get('catalog.json', 45000);
  if (!text) return null;
  try {
    const c = JSON.parse(text, reviveTimestamps) as BackupCatalog;
    return c && c.lists && c.docs && typeof c.exportedAt === 'number' ? c : null;
  } catch {
    return null;
  }
}

/** A free recipe's text from the copy, or null. */
export async function backupContent(id: string): Promise<RecipeContent | null> {
  const text = await get(`content/${encodeURIComponent(id)}.json`, 15000);
  if (!text) return null;
  try {
    return JSON.parse(text, reviveTimestamps) as RecipeContent;
  } catch {
    return null;
  }
}
