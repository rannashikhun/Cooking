/**
 * Android app look and home layout, saved by the admin app / Windows admin
 * software in Firestore appConfig/main.
 * Field list: docs/ANDROID_APP_CONFIG.md. This file is the same as the admin
 * app's admin-app/src/lib/appConfig.ts on main (types, defaults and
 * normalizeAppConfig) so both sides read the document the same way. Keep the
 * two in step.
 */
export const APP_CONFIG_COLLECTION = 'appConfig';
export const APP_CONFIG_DOC = 'main';
export const APP_CONFIG_SCHEMA_VERSION = 1;

export const MAX_BANNERS = 5;
export const MAX_NOTICES = 5;
/** A notice picture is a small data: image (Spark plan, no Storage) or an https address. */
export const NOTICE_IMAGE_MAX_CHARS = 115000;
const NOTICE_DESIGN_KEYS = ['classic', 'soft', 'bold', 'banner', 'imageTop', 'imageSide'];
const NOTICE_COLOR_KEYS = ['green', 'gold', 'red', 'blue', 'purple', 'pink', 'dark'];
export const LOGO_MAX_CHARS = 120000;
export const BANNER_IMAGE_MAX_CHARS = 140000;
/** Firestore's limit is 1 MiB per document; keep room for the other fields. */
export const DOC_SOFT_LIMIT = 980000;

export type HomeSectionKey =
  | 'banners'
  | 'featured'
  | 'categories'
  | 'latest'
  | 'premium'
  | 'free'
  | 'tips'
  | 'blog';

export type AppLinkType = 'none' | 'recipe' | 'category' | 'premium' | 'tips' | 'blog' | 'url';
export type NoticeTone = 'info' | 'offer' | 'warning';

export interface AppColors {
  primary: string;
  primaryDark: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
}

export interface AppHomeSection {
  key: HomeSectionKey;
  title: string;
  show: boolean;
  /** How many items to show; ignored for 'banners'. */
  count: number;
}

export interface AppBanner {
  id: string;
  show: boolean;
  imageUrl: string;
  title: string;
  text: string;
  linkType: AppLinkType;
  /** Recipe id, category name or https address, depending on linkType. */
  linkValue: string;
}

export interface AppNotice {
  id: string;
  show: boolean;
  title: string;
  text: string;
  tone: NoticeTone;
  /** Card design from the admin apps; missing = 'classic' (the old look). */
  design?: string;
  /** One of the admin apps' colours; empty = from tone. */
  color?: string;
  /** Picture for the banner / imageTop / imageSide designs (data: or https). */
  imageUrl?: string;
  /** Text with **bold** and [links](https://…); missing = text. */
  rich?: string;
  buttonLabel?: string;
  linkType?: AppLinkType;
  linkValue?: string;
  /** Last day it shows (Bangladesh date, YYYY-MM-DD); empty = no end. */
  endsAt?: string;
}

export interface AppConfig {
  schemaVersion: number;
  appName: string;
  tagline: string;
  logoUrl: string;
  colors: AppColors;
  darkModeAllowed: boolean;
  homeSections: AppHomeSection[];
  banners: AppBanner[];
  notices: AppNotice[];
  maintenance: { enabled: boolean; message: string };
  appUpdate: { minVersionCode: number; latestVersionCode: number; message: string; storeUrl: string };
  /** Show Google ads (banners, full-screen, watch-an-ad unlock) to guests and free members. */
  adsEnabled: boolean;
  /** Recipe page font key (same keys as the website's fonts); '' = follow the website's mobile recipe font. */
  recipeFont: string;
  /** Recipe page text size '100'..'120' (percent); '' = follow the website. */
  recipeFontSize: string;
  /** Show the প্রিমিয়াম tab (all premium recipes) in the bottom bar. */
  showPremiumTab: boolean;
  /** Show the small personalised category strip above the bottom bar. */
  showCategoryBar: boolean;
  /** Free recipes a guest (not logged in) can read before being asked to log in. */
  guestFreeLimit: number;
  /** Premium recipes a free member can open by watching an ad, per day (Asia/Dhaka). */
  adUnlocksPerDay: number;
  /** The Blogger site the free recipes (and premium teasers) are read from. */
  bloggerUrl: string;
  /** Days between whole reads of categories, tips, blog posts and the premium list from Firestore. */
  catalogRefreshDays: number;
  /** Raised by the admin app's "অ্যাপে এখনই পাঠান": phones read the catalog again when it is newer than their copy. */
  catalogVersion: number;
  /** Google AdMob: ad unit ids and how often ads show. Empty ids = the app's own real units. */
  ads: AdSettings;
}

export interface AdSettings {
  /** Old switch, no longer used: release builds always show real ads (test ads only in dev builds). */
  useTestAds: boolean;
  bannerId: string;
  interstitialId: string;
  rewardedId: string;
  nativeId: string;
  /** One native ad after every this-many recipe cards in a list (0 = none). */
  nativeEvery: number;
  /** A full-screen ad after every this-many recipe openings (0 = none). */
  interstitialEvery: number;
}

/** The app's real AdMob ad units (AdMob app ca-app-pub-5367396735645443~2051795606). */
export const REAL_AD_UNITS = {
  bannerId: 'ca-app-pub-5367396735645443/4313474354',
  interstitialId: 'ca-app-pub-5367396735645443/4345263946',
  rewardedId: 'ca-app-pub-5367396735645443/6915761972',
  nativeId: 'ca-app-pub-5367396735645443/6337002460',
} as const;

export const DEFAULT_AD_SETTINGS: AdSettings = {
  useTestAds: false,
  ...REAL_AD_UNITS,
  nativeEvery: 8,
  interstitialEvery: 3,
};

export const RECIPE_FONT_KEYS = [
  'bensen', 'atma', 'alkatra', 'galada', 'tiro-italic', 'noto-serif',
  'tiro', 'hind-siliguri', 'anek-bangla', 'baloo-da-2', 'mina', 'noto-sans',
] as const;
export const RECIPE_FONT_SIZE_KEYS = ['100', '105', '110', '115', '120'] as const;

export const HOME_SECTION_LABELS: Record<HomeSectionKey, string> = {
  banners: 'ব্যানার স্লাইড',
  featured: 'বাছাই করা রেসিপি',
  categories: 'ক্যাটাগরি',
  latest: 'নতুন রেসিপি',
  premium: 'প্রিমিয়াম রেসিপি',
  free: 'ফ্রি রেসিপি',
  tips: 'রান্নার টিপস',
  blog: 'ব্লগ',
};

export const LINK_LABELS: Record<AppLinkType, string> = {
  none: 'কোথাও যাবে না',
  recipe: 'একটা রেসিপি',
  category: 'একটা ক্যাটাগরি',
  premium: 'প্রিমিয়াম রেসিপি',
  tips: 'রান্নার টিপস',
  blog: 'ব্লগ',
  url: 'ওয়েব ঠিকানা',
};

export const DEFAULT_APP_CONFIG: AppConfig = {
  schemaVersion: APP_CONFIG_SCHEMA_VERSION,
  appName: 'রান্না শিখুন',
  tagline: 'ঘরে বসে সহজে রান্না শিখুন',
  logoUrl: '',
  colors: {
    primary: '#1B4D24',
    primaryDark: '#143A1B',
    accent: '#B92B27',
    background: '#FAFAF8',
    surface: '#FFFFFF',
    text: '#1F2937',
  },
  darkModeAllowed: true,
  homeSections: [
    { key: 'banners', title: HOME_SECTION_LABELS.banners, show: true, count: 0 },
    { key: 'featured', title: HOME_SECTION_LABELS.featured, show: true, count: 5 },
    { key: 'categories', title: HOME_SECTION_LABELS.categories, show: true, count: 12 },
    { key: 'premium', title: HOME_SECTION_LABELS.premium, show: true, count: 10 },
    { key: 'free', title: HOME_SECTION_LABELS.free, show: true, count: 10 },
    { key: 'latest', title: HOME_SECTION_LABELS.latest, show: true, count: 10 },
    { key: 'tips', title: HOME_SECTION_LABELS.tips, show: true, count: 5 },
    { key: 'blog', title: HOME_SECTION_LABELS.blog, show: false, count: 5 },
  ],
  banners: [],
  notices: [],
  maintenance: { enabled: false, message: 'অ্যাপের কাজ চলছে। একটু পরে আবার চেষ্টা করুন।' },
  appUpdate: { minVersionCode: 0, latestVersionCode: 0, message: 'অ্যাপের নতুন সংস্করণ এসেছে। আপডেট করে নিন।', storeUrl: '' },
  adsEnabled: true,
  recipeFont: '',
  recipeFontSize: '',
  showPremiumTab: true,
  showCategoryBar: true,
  guestFreeLimit: 10,
  adUnlocksPerDay: 3,
  bloggerUrl: 'https://www.rannashikhun.com',
  catalogRefreshDays: 7,
  catalogVersion: 0,
  ads: DEFAULT_AD_SETTINGS,
};

const HEX = /^#[0-9A-Fa-f]{6}$/;
const str = (v: unknown, max: number, fallback = '') => (typeof v === 'string' ? v.slice(0, max) : fallback);
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
const int = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

/** AdMob ad unit ids look like ca-app-pub-1234567890123456/1234567890. */
const adId = (v: unknown) => (typeof v === 'string' && /^ca-app-pub-\d{10,20}\/\d{6,12}$/.test(v.trim()) ? v.trim() : '');

/** Turns whatever is stored into a complete, safe config (missing parts get defaults). */
export function normalizeAppConfig(raw: unknown): AppConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const d = DEFAULT_APP_CONFIG;
  const colors = { ...d.colors };
  (Object.keys(colors) as (keyof AppColors)[]).forEach((k) => {
    const v = r.colors?.[k];
    if (typeof v === 'string' && HEX.test(v)) colors[k] = v.toUpperCase();
  });

  const seen = new Set<HomeSectionKey>();
  const sections: AppHomeSection[] = [];
  if (Array.isArray(r.homeSections)) {
    for (const s of r.homeSections) {
      const key = s?.key as HomeSectionKey;
      if (!(key in HOME_SECTION_LABELS) || seen.has(key)) continue;
      seen.add(key);
      sections.push({
        key,
        title: str(s.title, 60, HOME_SECTION_LABELS[key]) || HOME_SECTION_LABELS[key],
        show: bool(s.show, true),
        count: int(s.count, 0, 50, 10),
      });
    }
  }
  // The order the software saved before the "free recipes" row existed is the old
  // default; use the new default order for it, keeping its titles and switches.
  const OLD_DEFAULT_ORDER = 'banners,featured,categories,latest,premium,tips,blog';
  if (sections.map((s) => s.key).join(',') === OLD_DEFAULT_ORDER) {
    const byKey = new Map(sections.map((s) => [s.key, s]));
    sections.splice(0, sections.length, ...d.homeSections.filter((s) => byKey.has(s.key)).map((s) => byKey.get(s.key)!));
  }
  d.homeSections.forEach((s) => {
    if (seen.has(s.key)) return;
    // A new row goes right after its neighbour in the default order.
    const di = d.homeSections.findIndex((x) => x.key === s.key);
    const prevKey = di > 0 ? d.homeSections[di - 1].key : null;
    const at = prevKey ? sections.findIndex((x) => x.key === prevKey) : -1;
    if (at >= 0) sections.splice(at + 1, 0, { ...s });
    else sections.push({ ...s });
  });

  const linkTypes = Object.keys(LINK_LABELS) as AppLinkType[];
  const banners: AppBanner[] = Array.isArray(r.banners)
    ? r.banners.slice(0, MAX_BANNERS).map((b: any, i: number) => ({
        id: str(b?.id, 40) || `bnr_${i}`,
        show: bool(b?.show, true),
        imageUrl: str(b?.imageUrl, BANNER_IMAGE_MAX_CHARS),
        title: str(b?.title, 80),
        text: str(b?.text, 160),
        // 'pricing' is the old name of the premium-recipes link.
        linkType: b?.linkType === 'pricing' ? 'premium' : linkTypes.includes(b?.linkType) ? b.linkType : 'none',
        linkValue: str(b?.linkValue, 300),
      }))
    : [];

  const tones: NoticeTone[] = ['info', 'offer', 'warning'];
  const notices: AppNotice[] = Array.isArray(r.notices)
    ? r.notices.slice(0, MAX_NOTICES).map((n: any, i: number) => ({
        id: str(n?.id, 40) || `ntc_${i}`,
        show: bool(n?.show, true),
        title: str(n?.title, 80),
        text: str(n?.text, 300),
        tone: tones.includes(n?.tone) ? n.tone : 'info',
        design: NOTICE_DESIGN_KEYS.includes(n?.design) ? n.design : 'classic',
        color: NOTICE_COLOR_KEYS.includes(n?.color) ? n.color : '',
        imageUrl:
          typeof n?.imageUrl === 'string' &&
          n.imageUrl.length <= NOTICE_IMAGE_MAX_CHARS &&
          /^(https:\/\/|data:image\/(jpeg|png|webp);base64,)/i.test(n.imageUrl)
            ? n.imageUrl
            : '',
        rich: str(n?.rich, 600),
        buttonLabel: str(n?.buttonLabel, 30),
        linkType: n?.linkType === 'pricing' ? 'premium' : linkTypes.includes(n?.linkType) ? n.linkType : 'none',
        linkValue: str(n?.linkValue, 400),
        endsAt: /^\d{4}-\d{2}-\d{2}$/.test(str(n?.endsAt, 10)) ? str(n?.endsAt, 10) : '',
      }))
    : [];

  return {
    schemaVersion: APP_CONFIG_SCHEMA_VERSION,
    appName: str(r.appName, 40, d.appName) || d.appName,
    tagline: str(r.tagline, 120, d.tagline),
    logoUrl: str(r.logoUrl, LOGO_MAX_CHARS),
    colors,
    darkModeAllowed: bool(r.darkModeAllowed, d.darkModeAllowed),
    homeSections: sections,
    banners,
    notices,
    maintenance: {
      enabled: bool(r.maintenance?.enabled, false),
      message: str(r.maintenance?.message, 300, d.maintenance.message),
    },
    appUpdate: {
      minVersionCode: int(r.appUpdate?.minVersionCode, 0, 1000000, 0),
      latestVersionCode: int(r.appUpdate?.latestVersionCode, 0, 1000000, 0),
      message: str(r.appUpdate?.message, 300, d.appUpdate.message),
      storeUrl: str(r.appUpdate?.storeUrl, 300),
    },
    adsEnabled: bool(r.adsEnabled, true),
    recipeFont: (RECIPE_FONT_KEYS as readonly string[]).includes(r.recipeFont) ? r.recipeFont : '',
    recipeFontSize: (RECIPE_FONT_SIZE_KEYS as readonly string[]).includes(r.recipeFontSize) ? r.recipeFontSize : '',
    showPremiumTab: bool(r.showPremiumTab, true),
    showCategoryBar: bool(r.showCategoryBar, true),
    guestFreeLimit: int(r.guestFreeLimit, 0, 100, d.guestFreeLimit),
    adUnlocksPerDay: int(r.adUnlocksPerDay, 0, 20, d.adUnlocksPerDay),
    bloggerUrl: /^https:\/\/[a-z0-9.-]+(\/[^\s]*)?$/i.test(str(r.bloggerUrl, 200)) ? str(r.bloggerUrl, 200).replace(/\/+$/, '') : d.bloggerUrl,
    catalogRefreshDays: int(r.catalogRefreshDays, 1, 30, d.catalogRefreshDays),
    catalogVersion: typeof r.catalogVersion === 'number' && Number.isInteger(r.catalogVersion) && r.catalogVersion > 0 ? r.catalogVersion : 0,
    ads: {
      useTestAds: false,
      bannerId: adId(r.ads?.bannerId) || REAL_AD_UNITS.bannerId,
      interstitialId: adId(r.ads?.interstitialId) || REAL_AD_UNITS.interstitialId,
      rewardedId: adId(r.ads?.rewardedId) || REAL_AD_UNITS.rewardedId,
      nativeId: adId(r.ads?.nativeId) || REAL_AD_UNITS.nativeId,
      nativeEvery: int(r.ads?.nativeEvery, 0, 50, DEFAULT_AD_SETTINGS.nativeEvery),
      interstitialEvery: int(r.ads?.interstitialEvery, 0, 50, DEFAULT_AD_SETTINGS.interstitialEvery),
    },
  };
}
