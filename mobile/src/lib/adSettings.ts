import { DEFAULT_AD_SETTINGS, type AdSettings } from './appConfig';

/**
 * The ad settings the app runs with right now. They come from appConfig/main
 * (set in the admin app): whether to show Google's test ads, the real ad unit
 * ids, and how often list and full-screen ads appear. Until the admin app sets
 * real ids, only Google's test ads show, which are safe to tap.
 */
let current: AdSettings = DEFAULT_AD_SETTINGS;

export function setAdSettings(s: AdSettings | undefined) {
  if (s) current = s;
}

export function getAdSettings(): AdSettings {
  return current;
}
