import { useSyncExternalStore } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

/**
 * Site look settings (colours, logo, home page sections and banner).
 *
 * They are kept in their own document, siteSettings/siteTheme, so that no
 * database rule change is needed: the document uses the same fields as the
 * other siteSettings documents, and the theme values sit in fields that the
 * main settings document uses for other things:
 *   robotsTxtExtra          -> compact JSON (colours, home sections, banner switches)
 *   seoTitle                -> home recipe list heading
 *   adminPhotoUrl           -> logo picture (data URL)
 *   socialShareImageUrl     -> banner picture (data URL)
 *   socialShareTitle        -> banner title
 *   socialShareDescription  -> banner text
 *   socialShareImageAlt     -> banner button text
 * The admin desktop app writes this document; the site only reads it.
 */
export const SITE_THEME_DOC = 'siteTheme';

export type BannerLinkTarget = 'recipes' | 'pricing' | 'tips' | 'blog' | 'contact';

export interface SiteThemeColors {
  primary: string;
  primaryDark: string;
  accent: string;
  gold: string;
  softBg: string;
}

export interface SiteThemeConfig {
  colors: SiteThemeColors;
  logoUrl: string;
  home: {
    showHero: boolean;
    showPricing: boolean;
    showFeed: boolean;
    pricingFirst: boolean;
    feedTitle: string;
    feedCount: number;
  };
  banner: {
    show: boolean;
    imageUrl: string;
    title: string;
    text: string;
    buttonText: string;
    buttonLink: BannerLinkTarget;
  };
}

export const DEFAULT_SITE_THEME: SiteThemeConfig = {
  colors: {
    primary: '#1B4D24',
    primaryDark: '#143A1B',
    accent: '#B92B27',
    gold: '#D4A017',
    softBg: '#FAFAF8',
  },
  logoUrl: '',
  home: {
    showHero: true,
    showPricing: true,
    showFeed: true,
    pricingFirst: true,
    feedTitle: 'নতুন ও বাছাইকৃত রেসিপি',
    feedCount: 9,
  },
  banner: {
    show: false,
    imageUrl: '',
    title: '',
    text: '',
    buttonText: 'রেসিপি দেখুন',
    buttonLink: 'recipes',
  },
};

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const LINK_TARGETS: BannerLinkTarget[] = ['recipes', 'pricing', 'tips', 'blog', 'contact'];
const CACHE_KEY = 'rs-site-theme-v1';

const cleanHex = (v: unknown, fallback: string): string =>
  typeof v === 'string' && HEX_RE.test(v.trim()) ? v.trim().toUpperCase() : fallback;

const cleanStr = (v: unknown, max: number, fallback = ''): string =>
  typeof v === 'string' ? v.slice(0, max) : fallback;

const cleanBool = (v: unknown, fallback: boolean): boolean =>
  v === 1 || v === true ? true : v === 0 || v === false ? false : fallback;

/** Reads the theme from the raw siteSettings/siteTheme document. */
export function themeFromDoc(data: Record<string, unknown> | undefined | null): SiteThemeConfig {
  const d = DEFAULT_SITE_THEME;
  if (!data) return d;
  let packed: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(String(data.robotsTxtExtra || '{}'));
    if (parsed && typeof parsed === 'object') packed = parsed as Record<string, unknown>;
  } catch {
    packed = {};
  }
  const c = Array.isArray(packed.c) ? (packed.c as unknown[]) : [];
  const h = (packed.h && typeof packed.h === 'object' ? packed.h : {}) as Record<string, unknown>;
  const b = (packed.b && typeof packed.b === 'object' ? packed.b : {}) as Record<string, unknown>;
  const count = Number(h.n);
  const link = String(b.l || '') as BannerLinkTarget;
  const feedTitle = cleanStr(data.seoTitle, 160).trim();
  const buttonText = cleanStr(data.socialShareImageAlt, 200).trim();

  return {
    colors: {
      primary: cleanHex(c[0], d.colors.primary),
      primaryDark: cleanHex(c[1], d.colors.primaryDark),
      accent: cleanHex(c[2], d.colors.accent),
      gold: cleanHex(c[3], d.colors.gold),
      softBg: cleanHex(c[4], d.colors.softBg),
    },
    logoUrl: cleanStr(data.adminPhotoUrl, 160000),
    home: {
      showHero: cleanBool(h.hero, d.home.showHero),
      showPricing: cleanBool(h.pricing, d.home.showPricing),
      showFeed: cleanBool(h.feed, d.home.showFeed),
      pricingFirst: cleanBool(h.pf, d.home.pricingFirst),
      feedTitle: feedTitle || d.home.feedTitle,
      feedCount:
        Number.isFinite(count) && count >= 3 && count <= 30 ? Math.round(count) : d.home.feedCount,
    },
    banner: {
      show: cleanBool(b.on, d.banner.show),
      imageUrl: cleanStr(data.socialShareImageUrl, 750000),
      title: cleanStr(data.socialShareTitle, 160),
      text: cleanStr(data.socialShareDescription, 400),
      buttonText: buttonText || d.banner.buttonText,
      buttonLink: LINK_TARGETS.includes(link) ? link : d.banner.buttonLink,
    },
  };
}

function packTheme(theme: SiteThemeConfig): Record<string, unknown> {
  return {
    robotsTxtExtra: JSON.stringify({
      v: 1,
      c: [
        theme.colors.primary,
        theme.colors.primaryDark,
        theme.colors.accent,
        theme.colors.gold,
        theme.colors.softBg,
      ],
      h: {
        hero: theme.home.showHero ? 1 : 0,
        pricing: theme.home.showPricing ? 1 : 0,
        feed: theme.home.showFeed ? 1 : 0,
        pf: theme.home.pricingFirst ? 1 : 0,
        n: theme.home.feedCount,
      },
      b: { on: theme.banner.show ? 1 : 0, l: theme.banner.buttonLink },
    }),
    seoTitle: theme.home.feedTitle,
    adminPhotoUrl: theme.logoUrl,
    socialShareImageUrl: theme.banner.imageUrl,
    socialShareTitle: theme.banner.title,
    socialShareDescription: theme.banner.text,
    socialShareImageAlt: theme.banner.buttonText,
  };
}

/** Turns the theme into the fields of the siteSettings/siteTheme document. */
export function themeToDoc(theme: SiteThemeConfig): Record<string, unknown> {
  // Read the packed values back once, so every value is cleaned the same way.
  const cleaned = themeFromDoc(packTheme(theme));
  return {
    siteName: 'site-theme',
    tagline: '',
    showAnnouncement: false,
    contactEmail: '',
    contactPhone: '',
    contactAddress: '',
    ...packTheme(cleaned),
  };
}

/** Saves the theme (admins only; used by the desktop app). */
export async function saveSiteTheme(theme: SiteThemeConfig): Promise<void> {
  await setDoc(doc(db, 'siteSettings', SITE_THEME_DOC), {
    ...themeToDoc(theme),
    updatedAt: serverTimestamp(),
  });
}

/** Puts the colours on the page as CSS variables (see index.css). */
export function applyThemeColors(colors: SiteThemeColors, target?: HTMLElement): void {
  if (typeof document === 'undefined') return;
  const el = target || document.documentElement;
  el.style.setProperty('--rs-primary', colors.primary);
  el.style.setProperty('--rs-primary-dark', colors.primaryDark);
  el.style.setProperty('--rs-accent', colors.accent);
  el.style.setProperty('--rs-gold', colors.gold);
  el.style.setProperty('--rs-soft-bg', colors.softBg);
}

// ---- Shared live store (one database listener for the whole page) ----

function readCache(): SiteThemeConfig {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CACHE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SiteThemeConfig>;
      return {
        ...DEFAULT_SITE_THEME,
        ...parsed,
        colors: { ...DEFAULT_SITE_THEME.colors, ...(parsed.colors || {}) },
        home: { ...DEFAULT_SITE_THEME.home, ...(parsed.home || {}) },
        banner: { ...DEFAULT_SITE_THEME.banner, ...(parsed.banner || {}) },
      };
    }
  } catch {
    // ignore broken cache
  }
  return DEFAULT_SITE_THEME;
}

function writeCache(theme: SiteThemeConfig): void {
  try {
    // The banner picture can be large, so it is not cached; it loads with the page data.
    const slim = { ...theme, banner: { ...theme.banner, imageUrl: '' } };
    localStorage.setItem(CACHE_KEY, JSON.stringify(slim));
  } catch {
    // storage full or blocked
  }
}

let currentTheme: SiteThemeConfig = readCache();
let started = false;
let loadedFromServer = false;
const listeners = new Set<() => void>();

function startListening(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  applyThemeColors(currentTheme.colors);
  onSnapshot(
    doc(db, 'siteSettings', SITE_THEME_DOC),
    (snap) => {
      currentTheme = themeFromDoc(snap.exists() ? (snap.data() as Record<string, unknown>) : null);
      loadedFromServer = true;
      applyThemeColors(currentTheme.colors);
      writeCache(currentTheme);
      listeners.forEach((fn) => fn());
    },
    () => {
      // Keep the cached or default look if the document can't be read.
    }
  );
}

function subscribe(fn: () => void): () => void {
  startListening();
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const getSnapshot = (): SiteThemeConfig => currentTheme;

/** Live site look, shared by every component that asks for it. */
export function useSiteTheme(): SiteThemeConfig {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** True once the saved theme has been read from the database (not only from the cache). */
export function isSiteThemeLoaded(): boolean {
  return loadedFromServer;
}
