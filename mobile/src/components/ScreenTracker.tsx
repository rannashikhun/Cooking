import { useSegments } from 'expo-router';
import { useEffect } from 'react';
import { logScreen } from '../lib/analytics';

/**
 * Turns the open route into a short screen name for Analytics: route groups like "(tabs)" are left
 * out, the home tab is "home", and a recipe page is "recipe/[id]" (the pattern, not the recipe).
 */
export function screenName(segments: string[]): string {
  const parts = segments.filter((s) => !(s.startsWith('(') && s.endsWith(')')));
  if (!parts.length || (parts.length === 1 && parts[0] === 'index')) return 'home';
  return parts.join('/');
}

export function ScreenTracker() {
  const segments = useSegments() as string[];
  const name = screenName(segments);
  useEffect(() => {
    logScreen(name);
  }, [name]);
  return null;
}
