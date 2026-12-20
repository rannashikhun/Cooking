import { Platform } from 'react-native';
import type { RecipeContent } from './types';

/**
 * The steps and ingredients of recipes this phone has already opened, so a
 * recipe the person is allowed to read still opens when the server can't
 * answer. Only used after the app has decided the person may read it.
 * Kept as one small file per recipe in the app's own folder (not on web).
 */
const DIR = 'rs-content';

async function fileFor(id: string, create = false) {
  const { Directory, File, Paths } = await import('expo-file-system');
  const dir = new Directory(Paths.document, DIR);
  if (create && !dir.exists) dir.create({ idempotent: true });
  return new File(dir, `${id.replace(/[^A-Za-z0-9_-]/g, '_')}.json`);
}

export async function saveContent(id: string, content: RecipeContent | null): Promise<void> {
  if (Platform.OS === 'web' || !content) return;
  try {
    const f = await fileFor(id, true);
    if (!f.exists) f.create();
    await f.write(JSON.stringify(content));
  } catch {
    // no space: the recipe still opens from the server next time
  }
}

export async function loadContent(id: string): Promise<RecipeContent | null> {
  if (Platform.OS === 'web') return null;
  try {
    const f = await fileFor(id);
    if (!f.exists) return null;
    return JSON.parse(await f.text()) as RecipeContent;
  } catch {
    return null;
  }
}
