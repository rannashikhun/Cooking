// Shrinks a picture the user picked so it fits in the site's settings document.

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image'));
    };
    img.src = url;
  });
}

/**
 * Returns a data URL no longer than maxChars, keeping as much quality as fits.
 * Logos stay PNG (keeps a see-through background); photos become JPEG.
 */
export async function fileToDataUrl(
  file: File,
  opts: { maxSide: number; maxChars: number; kind: 'logo' | 'photo' }
): Promise<string> {
  const img = await loadImage(file);
  let side = opts.maxSide;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    if (opts.kind === 'logo') {
      const png = canvas.toDataURL('image/png');
      if (png.length <= opts.maxChars) return png;
      const webp = canvas.toDataURL('image/webp', 0.92);
      if (webp.startsWith('data:image/webp') && webp.length <= opts.maxChars) return webp;
    } else {
      for (const q of [0.9, 0.85, 0.8, 0.72]) {
        const jpg = canvas.toDataURL('image/jpeg', q);
        if (jpg.length <= opts.maxChars) return jpg;
      }
    }
    side = Math.round(side * 0.8);
  }
  throw new Error('too-big');
}
