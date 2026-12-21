import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { hasPremiumAccess } from '../lib/access';

/** Ads show to guests and free accounts only; premium accounts and admins get the app without ads. */
export function useShowAds(): boolean {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  if (!theme.adsEnabled) return false;
  return !hasPremiumAccess(user);
}
