import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_APP_THEME, buildAppTheme, siteColorsFromDoc, sizeScale, type AppThemeConfig } from '../lib/appTheme';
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
  const notices = Array.isArray(config.notices)
    ? (config.notices as Record<string, unknown>[]).map((n) => ({ ...n, imageUrl: '' }))
    : config.notices;
  const { updatedAt: _u, ...rest } = config;
  return { ...rest, banners, notices };
}

/**
 * Must sit inside DataProvider: fonts come from the website's settings
 * (siteSettings/main), look and home layout from appConfig/main.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // appConfig/main and the website colours are read by DataProvider (kept on the phone,
  // read again at most twice a day), so the theme costs no extra database reads.
  const { siteSettings, appConfigRaw, siteThemeDoc } = useData();
  const cached = useMemo(readCache, []);
  const config = appConfigRaw === undefined ? (cached ? cached.config : undefined) : appConfigRaw;
  const siteColorDoc = siteThemeDoc ?? null;
  const [siteColors, setSiteColors] = useState<Record<string, string>>(cached?.siteColors || {});
  const [fontReady, setFontReady] = useState<Record<string, boolean>>({ 'hind-siliguri': true });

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
