import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { File as FsFile, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/**
 * Lets the admin pick a picture, then shrinks it (JPEG, or PNG for a logo) step
 * by step until the data URL fits maxChars. Returns null when they cancel.
 */
export async function pickImageDataUrl(opts: { maxChars: number; maxSide?: number; png?: boolean }): Promise<string | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  const w = a.width || 1280;
  const h = a.height || 1280;
  const top = opts.maxSide ?? 1280;
  const steps: [number, number][] = [
    [top, 0.85],
    [top, 0.72],
    [Math.round(top * 0.85), 0.66],
    [Math.round(top * 0.7), 0.6],
    [Math.round(top * 0.58), 0.55],
    [Math.round(top * 0.48), 0.5],
    [Math.round(top * 0.38), 0.45],
    [Math.round(top * 0.3), 0.4],
  ];
  for (const [side, q] of steps) {
    const scale = Math.min(1, side / Math.max(w, h));
    const actions = scale < 1 ? [{ resize: w >= h ? { width: Math.round(w * scale) } : { height: Math.round(h * scale) } }] : [];
    const png = !!opts.png && side <= 512;
    const out = await ImageManipulator.manipulateAsync(a.uri, actions, {
      compress: q,
      format: png ? ImageManipulator.SaveFormat.PNG : ImageManipulator.SaveFormat.JPEG,
      base64: true,
    });
    const url = `data:image/${png ? 'png' : 'jpeg'};base64,${out.base64}`;
    if (url.length <= opts.maxChars) return url;
  }
  throw new Error('ছবিটা যথেষ্ট ছোট করা গেল না। অন্য একটি ছবি দিন।');
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => reject(new Error('ছবিটা পড়া যায়নি।'));
    r.readAsDataURL(blob);
  });
}

/**
 * Downloads a picture from a link and returns it as a JPEG data URL that fits maxChars, shrinking it step by
 * step when needed. A picture that already fits is kept as it is.
 */
export async function shrinkImageUrl(url: string, opts: { maxChars: number; maxSide?: number }): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`ছবি পাওয়া যায়নি (HTTP ${res.status})`);
  let data = await blobToDataUrl(await res.blob());
  if (/^data:application\/octet-stream/i.test(data)) {
    const ext = (url.split('?')[0].split('.').pop() || '').toLowerCase();
    data = data.replace(/^data:application\/octet-stream/i, `data:image/${ext === 'png' ? 'png' : ext === 'webp' ? 'webp' : 'jpeg'}`);
  }
  return shrinkDataUrl(data, opts, url);
}

/**
 * A picture already held as a data: URL, shrunk the same way. fallbackSrc is opened instead when this phone can't
 * read a data: URL (a link or a file:// path of the same picture).
 */
export async function shrinkDataUrl(data: string, opts: { maxChars: number; maxSide?: number }, fallbackSrc = ''): Promise<string> {
  if (!/^data:image\/(jpeg|jpg|png|webp)/i.test(data)) throw new Error('এটা ছবি নয়');
  const top = opts.maxSide ?? 1280;
  let head = await ImageManipulator.manipulateAsync(data, [], {}).catch(() => null);
  if (!head && fallbackSrc) head = await ImageManipulator.manipulateAsync(fallbackSrc, [], {}).catch(() => null);
  const w = head?.width || 0;
  const h = head?.height || 0;
  // Already small enough (or this phone can't measure it): keep it as it is.
  if (data.length <= opts.maxChars && (!head || Math.max(w, h) <= top * 1.6)) return data;
  // Some phones can't open a data: URL here, so fall back to the link or file itself.
  const src = fallbackSrc && Platform.OS !== 'web' ? fallbackSrc : data;
  const steps: [number, number][] = [
    [top, 0.82],
    [top, 0.7],
    [Math.round(top * 0.85), 0.64],
    [Math.round(top * 0.7), 0.58],
    [Math.round(top * 0.55), 0.52],
    [Math.round(top * 0.42), 0.46],
    [Math.round(top * 0.32), 0.4],
  ];
  for (const [side, q] of steps) {
    const big = Math.max(w, h);
    const actions = !big || big > side ? [{ resize: !big || w >= h ? { width: side } : { height: side } }] : [];
    const out = await ImageManipulator.manipulateAsync(src, actions, { compress: q, format: ImageManipulator.SaveFormat.JPEG, base64: true });
    const u = `data:image/jpeg;base64,${out.base64}`;
    if (u.length <= opts.maxChars) return u;
  }
  throw new Error('ছবিটা যথেষ্ট ছোট করা গেল না');
}

const MIME_OF: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** The picture type from a file name ('' when it isn't JPEG, PNG or WebP). */
export const imageMimeOf = (name: string) => MIME_OF[(name.split('.').pop() || '').toLowerCase()] || '';

/** A picture's raw bytes (from a zip file), shrunk the same way. On a phone the bytes go through a cache file. */
export async function shrinkImageBytes(bytes: Uint8Array, mime: string, opts: { maxChars: number; maxSide?: number }): Promise<string> {
  if (Platform.OS === 'web') {
    const data = await blobToDataUrl(new Blob([bytes as BlobPart], { type: mime }));
    return shrinkDataUrl(data.replace(/^data:[^;,]*/i, `data:${mime}`), opts);
  }
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const file = new FsFile(Paths.cache, `zip-img-${Date.now()}-${Math.round(Math.random() * 1e9)}.${ext}`);
  try {
    try {
      file.create({ overwrite: true });
    } catch {
      /* write() makes it */
    }
    file.writeSync(bytes);
    const data = `data:${mime};base64,${await file.base64()}`;
    return await shrinkDataUrl(data, opts, file.uri);
  } finally {
    try {
      file.delete();
    } catch {
      /* already gone */
    }
  }
}

/** Pictures saved on the site as "/Cooking/..." load from the live site. */
export function displayImageUrl(url: string | undefined | null): string {
  const u = (url || '').trim();
  if (!u) return '';
  if (u.startsWith('/')) return `https://rannashikhun.github.io${u}`;
  return u;
}

export const kb = (chars: number) => Math.round((chars * 3) / 4 / 1024);
