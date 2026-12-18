import { doc, onSnapshot } from 'firebase/firestore';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  APP_THEME_DOC,
  DEFAULT_APP_THEME,
  appThemeFromDoc,
  siteColorsFromDoc,
  sizeScale,
  type AppThemeConfig,
} from '../lib/appTheme';
import { db } from '../lib/firebase';
import { ensureFontLoaded, fontFamilies } from '../lib/fonts';
import { localStore } from '../lib/localStore';

const CACHE_KEY = 'app-theme-v1';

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

function readCache(): AppThemeConfig {
  try {
    const raw = localStore.getItem(CACHE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<AppThemeConfig>;
      const d = DEFAULT_APP_THEME;
      return {
        ...d,
        ...p,
        colors: { ...d.colors, ...(p.colors || {}) },
        notice: { ...d.notice, ...(p.notice || {}) },
        home: { ...d.home, ...(p.home || {}) },
        banner: { ...d.banner, ...(p.banner || {}) },
        contact: { ...d.contact, ...(p.contact || {}) },
      };
    }
  } catch {
    // ignore broken cache
  }
  return DEFAULT_APP_THEME;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<AppThemeConfig>(readCache);
  const [appDoc, setAppDoc] = useState<Record<string, unknown> | null | undefined>(undefined);
  const [siteDoc, setSiteDoc] = useState<Record<string, unknown> | null>(null);
  const [fontReady, setFontReady] = useState<Record<string, boolean>>({ 'hind-siliguri': true });

  useEffect(() => {
    const u1 = onSnapshot(
      doc(db, 'siteSettings', APP_THEME_DOC),
      (snap) => setAppDoc(snap.exists() ? (snap.data() as Record<string, unknown>) : null),
      () => {}
    );
    const u2 = onSnapshot(
      doc(db, 'siteSettings', 'siteTheme'),
      (snap) => setSiteDoc(snap.exists() ? (snap.data() as Record<string, unknown>) : null),
      () => {}
    );
    return () => {
      u1();
      u2();
    };
  }, []);

  useEffect(() => {
    if (appDoc === undefined) return;
    // Until the admin software saves app settings, follow the site's colours.
    const base: AppThemeConfig = {
      ...DEFAULT_APP_THEME,
      colors: { ...DEFAULT_APP_THEME.colors, ...siteColorsFromDoc(siteDoc) },
    };
    const next = appDoc ? appThemeFromDoc(appDoc, base) : base;
    setTheme(next);
    try {
      const slim = { ...next, banner: { ...next.banner, imageUrl: '' } };
      if (slim.logoUrl.startsWith('data:')) slim.logoUrl = '';
      localStore.setItem(CACHE_KEY, JSON.stringify(slim));
    } catch {
      // ignore
    }
  }, [appDoc, siteDoc]);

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
