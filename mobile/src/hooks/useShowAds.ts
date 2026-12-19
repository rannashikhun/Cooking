import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { memberTier } from '../lib/membership';

/** Ads show to guests and free members only; paid members and admins get the app without ads. */
export function useShowAds(): boolean {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  if (!theme.adsEnabled) return false;
  const t = memberTier(user);
  return t === 'guest' || t === 'free';
}
