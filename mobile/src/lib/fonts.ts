import * as Font from 'expo-font';
import type { RecipeFontKey } from './types';

/**
 * Bangla fonts bundled with the app. Each site font key maps to a regular and
 * a bold face. "bensen" is not on Google Fonts, so it falls back to Hind Siliguri.
 */
type Face = { regular: string; bold: string; files: Record<string, number> };


export const FONT_FACES: Record<RecipeFontKey, Face> = {
  'hind-siliguri': {
    regular: 'HindSiliguri_400Regular',
    bold: 'HindSiliguri_700Bold',
    files: {
      HindSiliguri_400Regular: require('@expo-google-fonts/hind-siliguri/400Regular/HindSiliguri_400Regular.ttf'),
      HindSiliguri_700Bold: require('@expo-google-fonts/hind-siliguri/700Bold/HindSiliguri_700Bold.ttf'),
    },
  },
  // The website's "Bensen Handwriting" falls back to Noto Serif Bengali there too.
  bensen: {
    regular: 'NotoSerifBengali_400Regular',
    bold: 'NotoSerifBengali_700Bold',
    files: {
      NotoSerifBengali_400Regular: require('@expo-google-fonts/noto-serif-bengali/400Regular/NotoSerifBengali_400Regular.ttf'),
      NotoSerifBengali_700Bold: require('@expo-google-fonts/noto-serif-bengali/700Bold/NotoSerifBengali_700Bold.ttf'),
    },
  },
  'anek-bangla': {
    regular: 'AnekBangla_400Regular',
    bold: 'AnekBangla_700Bold',
    files: {
      AnekBangla_400Regular: require('@expo-google-fonts/anek-bangla/400Regular/AnekBangla_400Regular.ttf'),
      AnekBangla_700Bold: require('@expo-google-fonts/anek-bangla/700Bold/AnekBangla_700Bold.ttf'),
    },
  },
  'noto-sans': {
    regular: 'NotoSansBengali_400Regular',
    bold: 'NotoSansBengali_700Bold',
    files: {
      NotoSansBengali_400Regular: require('@expo-google-fonts/noto-sans-bengali/400Regular/NotoSansBengali_400Regular.ttf'),
      NotoSansBengali_700Bold: require('@expo-google-fonts/noto-sans-bengali/700Bold/NotoSansBengali_700Bold.ttf'),
    },
  },
  'noto-serif': {
    regular: 'NotoSerifBengali_400Regular',
    bold: 'NotoSerifBengali_700Bold',
    files: {
      NotoSerifBengali_400Regular: require('@expo-google-fonts/noto-serif-bengali/400Regular/NotoSerifBengali_400Regular.ttf'),
      NotoSerifBengali_700Bold: require('@expo-google-fonts/noto-serif-bengali/700Bold/NotoSerifBengali_700Bold.ttf'),
    },
  },
  'baloo-da-2': {
    regular: 'BalooDa2_400Regular',
    bold: 'BalooDa2_700Bold',
    files: {
      BalooDa2_400Regular: require('@expo-google-fonts/baloo-da-2/400Regular/BalooDa2_400Regular.ttf'),
      BalooDa2_700Bold: require('@expo-google-fonts/baloo-da-2/700Bold/BalooDa2_700Bold.ttf'),
    },
  },
  tiro: {
    regular: 'TiroBangla_400Regular',
    bold: 'TiroBangla_400Regular',
    files: {
      TiroBangla_400Regular: require('@expo-google-fonts/tiro-bangla/400Regular/TiroBangla_400Regular.ttf'),
    },
  },
  'tiro-italic': {
    regular: 'TiroBangla_400Regular_Italic',
    bold: 'TiroBangla_400Regular_Italic',
    files: {
      TiroBangla_400Regular_Italic: require('@expo-google-fonts/tiro-bangla/400Regular_Italic/TiroBangla_400Regular_Italic.ttf'),
    },
  },
  galada: {
    regular: 'Galada_400Regular',
    bold: 'Galada_400Regular',
    files: { Galada_400Regular: require('@expo-google-fonts/galada/400Regular/Galada_400Regular.ttf') },
  },
  atma: {
    regular: 'Atma_400Regular',
    bold: 'Atma_700Bold',
    files: {
      Atma_400Regular: require('@expo-google-fonts/atma/400Regular/Atma_400Regular.ttf'),
      Atma_700Bold: require('@expo-google-fonts/atma/700Bold/Atma_700Bold.ttf'),
    },
  },
  alkatra: {
    regular: 'Alkatra_400Regular',
    bold: 'Alkatra_700Bold',
    files: {
      Alkatra_400Regular: require('@expo-google-fonts/alkatra/400Regular/Alkatra_400Regular.ttf'),
      Alkatra_700Bold: require('@expo-google-fonts/alkatra/700Bold/Alkatra_700Bold.ttf'),
    },
  },
  mina: {
    regular: 'Mina_400Regular',
    bold: 'Mina_700Bold',
    files: {
      Mina_400Regular: require('@expo-google-fonts/mina/400Regular/Mina_400Regular.ttf'),
      Mina_700Bold: require('@expo-google-fonts/mina/700Bold/Mina_700Bold.ttf'),
    },
  },
};

const loaded = new Set<string>();

/** Loads the faces of one font key (Hind Siliguri is always loaded at start-up). */
export async function ensureFontLoaded(key: RecipeFontKey): Promise<boolean> {
  const face = FONT_FACES[key] || FONT_FACES['hind-siliguri'];
  const missing = Object.entries(face.files).filter(([name]) => !loaded.has(name));
  if (missing.length === 0) return true;
  try {
    await Font.loadAsync(Object.fromEntries(missing));
    missing.forEach(([name]) => loaded.add(name));
    return true;
  } catch {
    return false;
  }
}

export function fontFamilies(key: RecipeFontKey, ready: boolean): { regular: string; bold: string } {
  const face = ready ? FONT_FACES[key] || FONT_FACES['hind-siliguri'] : FONT_FACES['hind-siliguri'];
  return { regular: face.regular, bold: face.bold };
}
