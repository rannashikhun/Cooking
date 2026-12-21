/**
 * What the screens use for colours, fonts and the home layout.
 *
 * - Look and home layout: appConfig/main, saved by the Windows admin software
 *   (see appConfig.ts and docs/ANDROID_APP_CONFIG.md).
 * - Until that document exists (or while it can't be read), colours follow the
 *   website's own colours (siteSettings/siteTheme).
 * - Fonts follow the website's mobile font settings in siteSettings/main
 *   (homeFontMobile, homeFontSizeMobile, recipeFontMobile, recipeFontSizeMobile).
 */
import {
  DEFAULT_APP_CONFIG,
  normalizeAppConfig,
  type AppBanner,
  type AppConfig,
  type AppHomeSection,
  type AppNotice,
} from './appConfig';
import type { NormalizedFontSizeKey, RecipeFontKey, SiteSettings } from './types';

export interface ThemeColors {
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
  colors: ThemeColors;
  radius: number;
  font: RecipeFontKey;
  fontSize: NormalizedFontSizeKey;
  recipeFont: RecipeFontKey;
  recipeFontSize: NormalizedFontSizeKey;
  homeSections: AppHomeSection[];
  banners: AppBanner[];
  notices: AppNotice[];
  maintenance: AppConfig['maintenance'];
  appUpdate: AppConfig['appUpdate'];
  adsEnabled: boolean;
  showPremiumTab: boolean;
  bloggerUrl: string;
  catalogRefreshDays: number;
  ads: AppConfig['ads'];
  showCategoryBar: boolean;
  guestFreeLimit: number;
  adUnlocksPerDay: number;
}

const EXTRA_COLORS = { gold: '#D4A017', muted: '#6B7280' };

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const FONT_KEYS: RecipeFontKey[] = [
  'bensen', 'atma', 'alkatra', 'galada', 'tiro-italic', 'noto-serif',
  'tiro', 'hind-siliguri', 'anek-bangla', 'baloo-da-2', 'mina', 'noto-sans',
];
const SIZE_KEYS: NormalizedFontSizeKey[] = ['100', '105', '110', '115', '120'];

const cleanHex = (v: unknown): string | undefined =>
  typeof v === 'string' && HEX_RE.test(v.trim()) ? v.trim().toUpperCase() : undefined;
const cleanFont = (v: unknown): RecipeFontKey =>
  FONT_KEYS.includes(v as RecipeFontKey) ? (v as RecipeFontKey) : 'hind-siliguri';
const cleanSize = (v: unknown): NormalizedFontSizeKey => {
  if (SIZE_KEYS.includes(v as NormalizedFontSizeKey)) return v as NormalizedFontSizeKey;
  if (v === 'lg') return '110';
  if (v === 'xl') return '120';
  return '100';
};

/** The website's colours (siteSettings/siteTheme), used before the software saves app colours. */
export function siteColorsFromDoc(data: Record<string, unknown> | null | undefined): Partial<ThemeColors> {
  if (!data) return {};
  try {
    const parsed = JSON.parse(String(data.robotsTxtExtra || '{}')) as { c?: unknown[] };
    const c = Array.isArray(parsed?.c) ? parsed.c : [];
    const out: Partial<ThemeColors> = {};
    const keys: (keyof ThemeColors)[] = ['primary', 'primaryDark', 'accent', 'gold', 'background'];
    keys.forEach((k, i) => {
      const hex = cleanHex(c[i]);
      if (hex) out[k] = hex;
    });
    return out;
  } catch {
    return {};
  }
}

function fromConfig(config: AppConfig, siteColors: Partial<ThemeColors>, site: SiteSettings | null, hasConfig = false): AppThemeConfig {
  const c = config.colors;
  const colors: ThemeColors = hasConfig
    ? { ...EXTRA_COLORS, gold: siteColors.gold || EXTRA_COLORS.gold, primary: c.primary, primaryDark: c.primaryDark, accent: c.accent, background: c.background, card: c.surface, text: c.text }
    : {
        ...EXTRA_COLORS,
        primary: c.primary,
        primaryDark: c.primaryDark,
        accent: c.accent,
        background: c.background,
        card: c.surface,
        text: c.text,
        ...siteColors,
      };
  return {
    appName: config.appName,
    tagline: config.tagline,
    logoUrl: config.logoUrl,
    colors,
    radius: 16,
    font: cleanFont(site?.homeFontMobile),
    fontSize: cleanSize(site?.homeFontSizeMobile),
    recipeFont: cleanFont(config.recipeFont || site?.recipeFontMobile || 'noto-serif'),
    recipeFontSize: cleanSize(config.recipeFontSize || site?.recipeFontSizeMobile),
    homeSections: config.homeSections,
    banners: config.banners,
    notices: config.notices,
    maintenance: config.maintenance,
    appUpdate: config.appUpdate,
    adsEnabled: config.adsEnabled,
    showPremiumTab: config.showPremiumTab,
    bloggerUrl: config.bloggerUrl,
    catalogRefreshDays: config.catalogRefreshDays,
    ads: config.ads,
    showCategoryBar: config.showCategoryBar,
    guestFreeLimit: config.guestFreeLimit,
    adUnlocksPerDay: config.adUnlocksPerDay,
  };
}

/** Builds the theme from appConfig/main (raw, or null when missing), site colours and site settings. */
export function buildAppTheme(
  rawConfig: Record<string, unknown> | null,
  siteColors: Partial<ThemeColors>,
  site: SiteSettings | null
): AppThemeConfig {
  return fromConfig(normalizeAppConfig(rawConfig || {}), siteColors, site, Boolean(rawConfig));
}

/** Text size multiplier for a size key. */
export function sizeScale(key: NormalizedFontSizeKey): number {
  return Number(key) / 100;
}

export const DEFAULT_APP_THEME: AppThemeConfig = fromConfig(DEFAULT_APP_CONFIG, {}, null);
