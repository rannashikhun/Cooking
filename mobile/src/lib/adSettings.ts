import { DEFAULT_AD_SETTINGS, type AdSettings } from './appConfig';

/**
 * The ad settings the app runs with right now. They come from appConfig/main
 * (set in the admin app): the ad unit ids (the app's own real units when none
 * are set) and how often list and full-screen ads appear. Release builds always
 * show real ads; never tap your own ads.
 */
let current: AdSettings = DEFAULT_AD_SETTINGS;

export function setAdSettings(s: AdSettings | undefined) {
  if (s) current = s;
}

export function getAdSettings(): AdSettings {
  return current;
}
