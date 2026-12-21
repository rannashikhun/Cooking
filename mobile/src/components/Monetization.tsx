import { useEffect } from 'react';
import { useAppTheme } from '../context/ThemeContext';
import { useShowAds } from '../hooks/useShowAds';
import { initAds } from '../lib/ads';
import { setAdSettings } from '../lib/adSettings';

/**
 * Keeps the ad settings from the admin app in use, and starts ads for people
 * who see them (never for premium accounts, so they get no consent form either).
 */
export function MonetizationBridge() {
  const showAds = useShowAds();
  const { theme } = useAppTheme();

  setAdSettings(theme.ads);
  useEffect(() => {
    setAdSettings(theme.ads);
  }, [theme.ads]);

  useEffect(() => {
    if (showAds) initAds().catch(() => {});
  }, [showAds]);

  return null;
}
