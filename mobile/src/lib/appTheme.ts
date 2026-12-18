/**
 * App look & content settings, changed from the Windows admin software.
 *
 * They live in Firestore at siteSettings/appTheme. Like the site's own
 * siteSettings/siteTheme, the document reuses the field names the existing
 * Firestore rules already allow for siteSettings documents, so no rules change
 * is needed. The full field list is in mobile/APP_SETTINGS.md.
 *
 * Plain fields:
 *   siteName                 -> app name (header)
 *   tagline                  -> line under the app name
 *   showAnnouncement         -> show the notice bar on the home screen
 *   announcementText         -> notice bar text
 *   adminPhotoUrl            -> logo picture (https URL or data URL)
 *   socialShareImageUrl      -> home banner picture
 *   socialShareTitle         -> home banner title
 *   socialShareDescription   -> home banner text
 *   socialShareImageAlt      -> home banner button text
 *   seoTitle                 -> heading of the "new recipes" section
 *   homeFontMobile           -> app font
 *   homeFontSizeMobile       -> app text size ('100'..'120')
 *   recipeFontMobile         -> recipe steps/ingredients font
 *   recipeFontSizeMobile     -> recipe steps/ingredients text size
 *   contactEmail / contactPhone / contactAddress -> "যোগাযোগ" in the profile tab
 *   footerNote               -> short "about" text on the profile tab
 *   robotsTxtExtra           -> compact JSON with colours, home sections, banner link etc.
 */
import type { NormalizedFontSizeKey, RecipeFontKey } from './types';

export const APP_THEME_DOC = 'appTheme';

export type HomeSectionKey =
  | 'notice'
  | 'banner'
  | 'categories'
  | 'featured'
  | 'new'
  | 'premium'
  | 'popular'
  | 'tips'
  | 'plans';

export const ALL_HOME_SECTIONS: HomeSectionKey[] = [
  'notice',
  'banner',
  'categories',
  'featured',
  'new',
  'premium',
  'popular',
  'tips',
  'plans',
];

export interface AppColors {
  primary: string;
  primaryDark: string;
  accent: string;
  gold: string;
  background: string;
  card: string;
  text: string;
  muted: string;
}

export interface AppThemeConfig {
  appName: string;
  tagline: string;
  logoUrl: string;
  colors: AppColors;
  radius: number;
  font: RecipeFontKey;
  fontSize: NormalizedFontSizeKey;
  recipeFont: RecipeFontKey;
  recipeFontSize: NormalizedFontSizeKey;
  notice: { show: boolean; text: string };
  home: {
    sections: HomeSectionKey[];
    feedTitle: string;
    feedCount: number;
    cardStyle: 'grid' | 'list';
  };
  banner: {
    show: boolean;
    imageUrl: string;
    title: string;
    text: string;
    buttonText: string;
    /** recipes | pricing | tips | blog | favorites | category:<name> | recipe:<id> | url:<https link> */
    link: string;
  };
  contact: { email: string; phone: string; address: string };
  aboutText: string;
  /** Lowest Android versionCode allowed; older apps ask the user to update. */
  minVersionCode: number;
}

export const DEFAULT_APP_THEME: AppThemeConfig = {
  appName: 'রান্না শিখুন',
  tagline: 'সহজ ও খাঁটি বাংলা রান্নার বিশ্বস্ত ঠিকানা',
  logoUrl: '',
  colors: {
    primary: '#1B4D24',
    primaryDark: '#143A1B',
    accent: '#B92B27',
    gold: '#D4A017',
    background: '#FAFAF8',
    card: '#FFFFFF',
    text: '#1F2937',
    muted: '#6B7280',
  },
  radius: 16,
  font: 'hind-siliguri',
  fontSize: '100',
  recipeFont: 'hind-siliguri',
  recipeFontSize: '100',
  notice: { show: false, text: '' },
  home: {
    sections: ['notice', 'banner', 'categories', 'featured', 'new', 'premium', 'tips', 'plans'],
    feedTitle: 'নতুন ও বাছাইকৃত রেসিপি',
    feedCount: 10,
    cardStyle: 'grid',
  },
  banner: {
    show: false,
    imageUrl: '',
    title: '',
    text: '',
    buttonText: 'রেসিপি দেখুন',
    link: 'recipes',
  },
  contact: { email: '', phone: '', address: '' },
  aboutText: '',
  minVersionCode: 0,
};

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const FONT_KEYS: RecipeFontKey[] = [
  'bensen', 'atma', 'alkatra', 'galada', 'tiro-italic', 'noto-serif',
  'tiro', 'hind-siliguri', 'anek-bangla', 'baloo-da-2', 'mina', 'noto-sans',
];
const SIZE_KEYS: NormalizedFontSizeKey[] = ['100', '105', '110', '115', '120'];
const LINK_RE = /^(recipes|pricing|tips|blog|favorites|category:.{1,80}|recipe:[a-zA-Z0-9_-]{1,128}|url:https:\/\/.{3,200})$/;

const cleanHex = (v: unknown, fallback: string): string =>
  typeof v === 'string' && HEX_RE.test(v.trim()) ? v.trim().toUpperCase() : fallback;
const cleanStr = (v: unknown, max: number, fallback = ''): string =>
  typeof v === 'string' ? v.slice(0, max) : fallback;
const cleanBool = (v: unknown, fallback: boolean): boolean =>
  v === 1 || v === true ? true : v === 0 || v === false ? false : fallback;
const cleanFont = (v: unknown, fallback: RecipeFontKey): RecipeFontKey =>
  FONT_KEYS.includes(v as RecipeFontKey) ? (v as RecipeFontKey) : fallback;
const cleanSize = (v: unknown, fallback: NormalizedFontSizeKey): NormalizedFontSizeKey => {
  if (SIZE_KEYS.includes(v as NormalizedFontSizeKey)) return v as NormalizedFontSizeKey;
  if (v === 'lg') return '110';
  if (v === 'xl') return '120';
  if (v === 'sm' || v === 'md') return '100';
  return fallback;
};
const cleanNum = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : fallback;
};

/** Colours the site uses (siteSettings/siteTheme), used when the app has none of its own. */
export function siteColorsFromDoc(data: Record<string, unknown> | null | undefined): Partial<AppColors> {
  if (!data) return {};
  try {
    const parsed = JSON.parse(String(data.robotsTxtExtra || '{}')) as { c?: unknown[] };
    const c = Array.isArray(parsed?.c) ? parsed.c : [];
    const d = DEFAULT_APP_THEME.colors;
    return {
      primary: cleanHex(c[0], d.primary),
      primaryDark: cleanHex(c[1], d.primaryDark),
      accent: cleanHex(c[2], d.accent),
      gold: cleanHex(c[3], d.gold),
      background: cleanHex(c[4], d.background),
    };
  } catch {
    return {};
  }
}

/** Reads the app settings from the raw siteSettings/appTheme document. */
export function appThemeFromDoc(
  data: Record<string, unknown> | null | undefined,
  base: AppThemeConfig = DEFAULT_APP_THEME
): AppThemeConfig {
  const d = base;
  if (!data) return d;
  let packed: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(String(data.robotsTxtExtra || '{}'));
    if (parsed && typeof parsed === 'object') packed = parsed as Record<string, unknown>;
  } catch {
    packed = {};
  }
  const c = Array.isArray(packed.c) ? (packed.c as unknown[]) : [];
  const b = (packed.b && typeof packed.b === 'object' ? packed.b : {}) as Record<string, unknown>;
  const rawSections = Array.isArray(packed.s) ? (packed.s as unknown[]) : null;
  const sections = rawSections
    ? (rawSections.filter(
        (x, i, arr) => ALL_HOME_SECTIONS.includes(x as HomeSectionKey) && arr.indexOf(x) === i
      ) as HomeSectionKey[])
    : d.home.sections;
  const link = String(b.l || '');

  return {
    appName: cleanStr(data.siteName, 80).trim() || d.appName,
    tagline: typeof data.tagline === 'string' ? cleanStr(data.tagline, 240) : d.tagline,
    logoUrl: cleanStr(data.adminPhotoUrl, 160000) || d.logoUrl,
    colors: {
      primary: cleanHex(c[0], d.colors.primary),
      primaryDark: cleanHex(c[1], d.colors.primaryDark),
      accent: cleanHex(c[2], d.colors.accent),
      gold: cleanHex(c[3], d.colors.gold),
      background: cleanHex(c[4], d.colors.background),
      card: cleanHex(c[5], d.colors.card),
      text: cleanHex(c[6], d.colors.text),
      muted: cleanHex(c[7], d.colors.muted),
    },
    radius: cleanNum(packed.r, 0, 28, d.radius),
    font: cleanFont(data.homeFontMobile, d.font),
    fontSize: cleanSize(data.homeFontSizeMobile, d.fontSize),
    recipeFont: cleanFont(data.recipeFontMobile, d.recipeFont),
    recipeFontSize: cleanSize(data.recipeFontSizeMobile, d.recipeFontSize),
    notice: {
      show: cleanBool(data.showAnnouncement, d.notice.show),
      text: cleanStr(data.announcementText, 240),
    },
    home: {
      sections,
      feedTitle: cleanStr(data.seoTitle, 160).trim() || d.home.feedTitle,
      feedCount: cleanNum(packed.n, 3, 30, d.home.feedCount),
      cardStyle: packed.cs === 'list' ? 'list' : packed.cs === 'grid' ? 'grid' : d.home.cardStyle,
    },
    banner: {
      show: cleanBool(b.on, d.banner.show),
      imageUrl: cleanStr(data.socialShareImageUrl, 750000),
      title: cleanStr(data.socialShareTitle, 160),
      text: cleanStr(data.socialShareDescription, 400),
      buttonText: cleanStr(data.socialShareImageAlt, 200).trim() || d.banner.buttonText,
      link: LINK_RE.test(link) ? link : d.banner.link,
    },
    contact: {
      email: cleanStr(data.contactEmail, 140),
      phone: cleanStr(data.contactPhone, 60),
      address: cleanStr(data.contactAddress, 240),
    },
    aboutText: cleanStr(data.footerNote, 320),
    minVersionCode: cleanNum(packed.mv, 0, 100000, d.minVersionCode),
  };
}

/**
 * Turns the settings into the fields of the siteSettings/appTheme document.
 * The admin software can copy this function as it is. Save with
 * setDoc(doc(db, 'siteSettings', 'appTheme'), { ...appThemeToDoc(t), updatedAt: serverTimestamp() }).
 */
export function appThemeToDoc(theme: AppThemeConfig): Record<string, unknown> {
  const t = appThemeFromDoc(packAppTheme(theme));
  return packAppTheme(t);
}

function packAppTheme(t: AppThemeConfig): Record<string, unknown> {
  return {
    siteName: (t.appName || DEFAULT_APP_THEME.appName).slice(0, 80),
    tagline: (t.tagline || '').slice(0, 240),
    showAnnouncement: Boolean(t.notice.show),
    announcementText: (t.notice.text || '').slice(0, 240),
    adminPhotoUrl: t.logoUrl || '',
    socialShareImageUrl: t.banner.imageUrl || '',
    socialShareTitle: t.banner.title || '',
    socialShareDescription: t.banner.text || '',
    socialShareImageAlt: t.banner.buttonText || '',
    seoTitle: t.home.feedTitle || '',
    homeFontMobile: t.font,
    homeFontSizeMobile: t.fontSize,
    recipeFontMobile: t.recipeFont,
    recipeFontSizeMobile: t.recipeFontSize,
    contactEmail: t.contact.email || '',
    contactPhone: t.contact.phone || '',
    contactAddress: t.contact.address || '',
    footerNote: (t.aboutText || '').slice(0, 320),
    robotsTxtExtra: JSON.stringify({
      v: 1,
      c: [
        t.colors.primary,
        t.colors.primaryDark,
        t.colors.accent,
        t.colors.gold,
        t.colors.background,
        t.colors.card,
        t.colors.text,
        t.colors.muted,
      ],
      r: t.radius,
      s: t.home.sections,
      n: t.home.feedCount,
      cs: t.home.cardStyle,
      b: { on: t.banner.show ? 1 : 0, l: t.banner.link },
      mv: t.minVersionCode,
    }),
  };
}

/** Text size multiplier for a size key. */
export function sizeScale(key: NormalizedFontSizeKey): number {
  return Number(key) / 100;
}
