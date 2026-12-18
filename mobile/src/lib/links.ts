import { router } from 'expo-router';
import { Linking } from 'react-native';

/** Opens a link saved in the app settings (banner button etc.). */
export function openAppLink(link: string) {
  if (link.startsWith('category:')) return router.push(`/category/${encodeURIComponent(link.slice(9))}`);
  if (link.startsWith('recipe:')) return router.push(`/recipe/${link.slice(7)}`);
  if (link.startsWith('url:')) return Linking.openURL(link.slice(4));
  switch (link) {
    case 'pricing':
      return router.push('/plans');
    case 'tips':
      return router.push('/tips');
    case 'blog':
      return router.push('/blog');
    case 'favorites':
      return router.push('/favorites');
    default:
      return router.push('/recipes');
  }
}
