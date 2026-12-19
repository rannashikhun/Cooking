// Look and settings for the রান্না শিখুন Android app.
//
// Stored in Firestore at appConfig/main. Anyone can read it (the app reads it
// before sign-in); only admins can write it. The full field list is in
// docs/ANDROID_APP_CONFIG.md, which the Android app follows.
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../../src/firebase';
import { FONT_SIZE_OPTIONS, RECIPE_FONT_OPTIONS } from '../../src/data/seedData';

export const APP_CONFIG_COLLECTION = 'appConfig';
export const APP_CONFIG_DOC = 'main';
export const APP_CONFIG_SCHEMA_VERSION = 1;

export const MAX_BANNERS = 5;
export const MAX_NOTICES = 5;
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

export type AppLinkType = 'none' | 'recipe' | 'category' | 'pricing' | 'tips' | 'blog' | 'url';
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
}

export interface AppConfig {
  schemaVersion: number;
  appName: string;
  tagline: string;
  logoUrl: string;
  colors: AppColors;
  darkModeAllowed: boolean;
  /** Show the app's Google Play membership screens (plans, subscribe buttons, membership tab, plan links). Off by default. */
  purchasesEnabled: boolean;
  /** Show Google ads in the app (banners, full-screen, watch-an-ad unlock) to guests and free members. On by default. */
  adsEnabled: boolean;
  /** Recipe page font key (see RECIPE_FONT_OPTIONS). Empty: the site's mobile recipe font. */
  recipeFont: string;
  /** Recipe text size in percent: '100'…'120'. Empty: the site's mobile recipe size. */
  recipeFontSize: string;
  /** Show the "মেম্বারশিপ" tab in the app's bottom menu. */
  showMembershipTab: boolean;
  /** Show the suggested category chips (home strip above the bottom menu and the floating chips on recipe/category pages). */
  showCategoryBar: boolean;
  homeSections: AppHomeSection[];
  banners: AppBanner[];
  notices: AppNotice[];
  maintenance: { enabled: boolean; message: string };
  appUpdate: { minVersionCode: number; latestVersionCode: number; message: string; storeUrl: string };
}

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
  pricing: 'প্রিমিয়াম প্ল্যান',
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
  purchasesEnabled: false,
  adsEnabled: true,
  recipeFont: '',
  recipeFontSize: '',
  showMembershipTab: true,
  showCategoryBar: true,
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
};

export const RECIPE_FONT_KEYS: string[] = RECIPE_FONT_OPTIONS.map((o) => o.key);
export const RECIPE_SIZE_KEYS: string[] = FONT_SIZE_OPTIONS.map((o) => o.key);

const HEX = /^#[0-9A-Fa-f]{6}$/;
const str = (v: unknown, max: number, fallback = '') => (typeof v === 'string' ? v.slice(0, max) : fallback);
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
const int = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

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
  // A part the saved list doesn't have yet (like 'free', added later) goes right
  // after the part that comes before it in the default order.
  d.homeSections.forEach((s, i) => {
    if (seen.has(s.key)) return;
    const prevKey = i > 0 ? d.homeSections[i - 1].key : null;
    const at = prevKey ? sections.findIndex((x) => x.key === prevKey) : -1;
    if (at >= 0) sections.splice(at + 1, 0, { ...s });
    else if (i === 0) sections.unshift({ ...s });
    else sections.push({ ...s });
    seen.add(s.key);
  });

  const linkTypes = Object.keys(LINK_LABELS) as AppLinkType[];
  const banners: AppBanner[] = Array.isArray(r.banners)
    ? r.banners.slice(0, MAX_BANNERS).map((b: any, i: number) => ({
        id: str(b?.id, 40) || `bnr_${i}`,
        show: bool(b?.show, true),
        imageUrl: str(b?.imageUrl, BANNER_IMAGE_MAX_CHARS),
        title: str(b?.title, 80),
        text: str(b?.text, 160),
        linkType: linkTypes.includes(b?.linkType) ? b.linkType : 'none',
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
      }))
    : [];

  return {
    schemaVersion: APP_CONFIG_SCHEMA_VERSION,
    appName: str(r.appName, 40, d.appName) || d.appName,
    tagline: str(r.tagline, 120, d.tagline),
    logoUrl: str(r.logoUrl, LOGO_MAX_CHARS),
    colors,
    darkModeAllowed: bool(r.darkModeAllowed, d.darkModeAllowed),
    purchasesEnabled: bool(r.purchasesEnabled, false),
    adsEnabled: bool(r.adsEnabled, true),
    recipeFont: RECIPE_FONT_KEYS.includes(r.recipeFont) ? r.recipeFont : '',
    recipeFontSize: RECIPE_SIZE_KEYS.includes(r.recipeFontSize) ? r.recipeFontSize : '',
    showMembershipTab: bool(r.showMembershipTab, true),
    showCategoryBar: bool(r.showCategoryBar, true),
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
  };
}

export type AppConfigLoad =
  | { kind: 'loading' }
  | { kind: 'ready'; config: AppConfig; exists: boolean }
  | { kind: 'blocked' }
  | { kind: 'error' };

export function subscribeAppConfig(cb: (load: AppConfigLoad) => void): () => void {
  return onSnapshot(
    doc(db, APP_CONFIG_COLLECTION, APP_CONFIG_DOC),
    (snap) => cb({ kind: 'ready', config: normalizeAppConfig(snap.exists() ? snap.data() : {}), exists: snap.exists() }),
    (err) => cb((err as { code?: string }).code === 'permission-denied' ? { kind: 'blocked' } : { kind: 'error' })
  );
}

/** Rough size of what will be stored, in bytes. */
export function appConfigSize(config: AppConfig): number {
  return new Blob([JSON.stringify(config)]).size;
}

export async function saveAppConfig(config: AppConfig): Promise<void> {
  const { recipeFont, recipeFontSize, showMembershipTab, showCategoryBar, adsEnabled, ...clean } = normalizeAppConfig(config);
  await setDoc(doc(db, APP_CONFIG_COLLECTION, APP_CONFIG_DOC), {
    ...clean,
    // These five are left out while they hold the app's default, so the app falls
    // back to the site's mobile recipe font/size, shows both menu parts and shows ads. It also
    // keeps saving working with older Firestore rules that don't list them yet.
    ...(recipeFont ? { recipeFont } : {}),
    ...(recipeFontSize ? { recipeFontSize } : {}),
    ...(showMembershipTab ? {} : { showMembershipTab }),
    ...(showCategoryBar ? {} : { showCategoryBar }),
    ...(adsEnabled ? {} : { adsEnabled }),
    updatedBy: auth.currentUser?.uid || '',
    updatedAt: serverTimestamp(),
  });
}
