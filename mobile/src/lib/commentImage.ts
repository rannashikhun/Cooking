import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/** Same limit the site uses for comment photos (Firestore rule allows up to 300000). */
export const MAX_COMMENT_IMAGE_CHARS = 240000;

/**
 * Lets the person pick any photo from the phone, then shrinks it (longest side
 * at most 1280px, JPEG) step by step until it fits the comment size limit.
 * Returns null when they cancel.
 */
export async function pickCommentImage(): Promise<string | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  const w = a.width || 1280;
  const h = a.height || 1280;
  for (const [side, q] of [
    [1280, 0.82],
    [1280, 0.7],
    [1080, 0.65],
    [900, 0.6],
    [760, 0.55],
    [640, 0.5],
    [520, 0.45],
  ] as const) {
    const scale = Math.min(1, side / Math.max(w, h));
    const actions = scale < 1 ? [{ resize: w >= h ? { width: Math.round(w * scale) } : { height: Math.round(h * scale) } }] : [];
    const out = await ImageManipulator.manipulateAsync(a.uri, actions, {
      compress: q,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    });
    const url = `data:image/jpeg;base64,${out.base64}`;
    if (url.length <= MAX_COMMENT_IMAGE_CHARS) return url;
  }
  throw new Error('ছবিটা ছোট করা গেল না, অন্য একটি ছবি দিন।');
}
