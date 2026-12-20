import { doc, onSnapshot } from 'firebase/firestore';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { APP_CONFIG_COLLECTION, APP_CONFIG_DOC } from '../lib/appConfig';
import { DEFAULT_APP_THEME, buildAppTheme, siteColorsFromDoc, sizeScale, type AppThemeConfig } from '../lib/appTheme';
import { onReconnect } from '../lib/connection';
import { publicDb as db } from '../lib/firebase';
import { setLimits } from '../lib/limits';
import { ensureFontLoaded, fontFamilies } from '../lib/fonts';
import { localStore } from '../lib/localStore';
import { useData } from './DataContext';

const CACHE_KEY = 'app-config-v2';

export interface ThemeState {
  theme: AppThemeConfig;
  colors: AppThemeConfig['colors'];
  font: { regular: string; bold: string };
  recipeFont: { regular: string; bold: string };
  scale: number;
  recipeScale: number;
  radius: number;
}

const ThemeContext = createContext<ThemeState | null>(null);

type Cached = { config: Record<string, unknown> | null; siteColors: Record<string, string> };

function readCache(): Cached | null {
  try {
    const raw = localStore.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Cached) : null;
  } catch {
    return null;
  }
}

/** Drops big pictures before caching (they come back from Firestore's own cache). */
function slimConfig(config: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!config) return null;
  const banners = Array.isArray(config.banners)
    ? (config.banners as Record<string, unknown>[]).map((b) => ({ ...b, imageUrl: '' }))
    : config.banners;
  const { updatedAt: _u, ...rest } = config;
  return { ...rest, banners };
}

/**
 * Must sit inside DataProvider: fonts come from the website's settings
 * (siteSettings/main), look and home layout from appConfig/main.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { siteSettings } = useData();
  const cached = useMemo(readCache, []);
  const [config, setConfig] = useState<Record<string, unknown> | null | undefined>(cached ? cached.config : undefined);
  const [siteColorDoc, setSiteColorDoc] = useState<Record<string, unknown> | null>(null);
  const [siteColors, setSiteColors] = useState<Record<string, string>>(cached?.siteColors || {});
  const [fontReady, setFontReady] = useState<Record<string, boolean>>({ 'hind-siliguri': true });

  // Read again when the internet or the app comes back (a failed listener does not retry by itself).
  const [round, setRound] = useState(0);
  useEffect(() => onReconnect(() => setRound((r) => r + 1)), []);

  useEffect(() => {
    const u1 = onSnapshot(
      doc(db, APP_CONFIG_COLLECTION, APP_CONFIG_DOC),
      (snap) => setConfig(snap.exists() ? (snap.data() as Record<string, unknown>) : null),
      // Not readable (rules not published yet, or offline with no cache): keep what we have.
      () => setConfig((prev) => (prev === undefined ? null : prev))
    );
    const u2 = onSnapshot(
      doc(db, 'siteSettings', 'siteTheme'),
      (snap) => setSiteColorDoc(snap.exists() ? (snap.data() as Record<string, unknown>) : null),
      () => {}
    );
    return () => {
      u1();
      u2();
    };
  }, [round]);

  useEffect(() => {
    if (siteColorDoc) setSiteColors(siteColorsFromDoc(siteColorDoc) as Record<string, string>);
  }, [siteColorDoc]);

  const theme = useMemo<AppThemeConfig>(() => {
    const t = config === undefined && !siteSettings ? DEFAULT_APP_THEME : buildAppTheme(config ?? null, siteColors, siteSettings);
    // Code outside React (ad unlock, counters) reads the admin's limits from here.
    setLimits(t);
    return t;
  }, [config, siteColors, siteSettings]);

  useEffect(() => {
    if (config === undefined) return;
    try {
      localStore.setItem(CACHE_KEY, JSON.stringify({ config: slimConfig(config), siteColors }));
    } catch {
      // ignore
    }
  }, [config, siteColors]);

  useEffect(() => {
    for (const key of [theme.font, theme.recipeFont]) {
      if (!fontReady[key]) {
        ensureFontLoaded(key).then((ok) => {
          if (ok) setFontReady((prev) => ({ ...prev, [key]: true }));
        });
      }
    }
  }, [theme.font, theme.recipeFont, fontReady]);

  const value = useMemo<ThemeState>(
    () => ({
      theme,
      colors: theme.colors,
      font: fontFamilies(theme.font, Boolean(fontReady[theme.font])),
      recipeFont: fontFamilies(theme.recipeFont, Boolean(fontReady[theme.recipeFont])),
      scale: sizeScale(theme.fontSize),
      recipeScale: sizeScale(theme.recipeFontSize),
      radius: theme.radius,
    }),
    [theme, fontReady]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeState {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useAppTheme must be used inside ThemeProvider');
  return ctx;
}
