import { router } from 'expo-router';
import { Linking } from 'react-native';
import type { AppLinkType } from './appConfig';
import { openRecipe } from './premiumGate';

/** Opens where a banner from the admin software points. */
export function openBannerLink(type: AppLinkType, value: string, purchasesEnabled = false) {
  const v = (value || '').trim();
  switch (type) {
    case 'recipe':
      if (v) openRecipe(v);
      return;
    case 'category':
      if (v) router.push(`/category/${encodeURIComponent(v)}`);
      return;
    case 'pricing':
      if (purchasesEnabled) router.push('/plans');
      return;
    case 'tips':
      router.push('/tips');
      return;
    case 'blog':
      router.push('/blog');
      return;
    case 'url':
      if (/^https:\/\//i.test(v)) Linking.openURL(v).catch(() => {});
      return;
    default:
      return;
  }
}
