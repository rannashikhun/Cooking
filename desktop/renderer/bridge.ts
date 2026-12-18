// Bridge to the app shell (see desktop/electron/preload.cjs).
export interface DesktopBridge {
  openExternal: (url: string) => Promise<boolean>;
  openSite: (sitePath?: string) => Promise<boolean>;
  startGoogleLogin: () => Promise<boolean>;
  cancelGoogleLogin: () => Promise<boolean>;
  appInfo: () => Promise<{ version: string; siteUrl: string }>;
  onGoogleToken: (cb: (payload: { idToken: string; accessToken: string }) => void) => () => void;
}

declare global {
  interface Window {
    rsDesktop?: DesktopBridge;
  }
}

export const LIVE_SITE_URL = 'https://rannashikhun.github.io/Cooking/';

/** Opens a page of the live site in the normal browser. */
export function openSite(sitePath = ''): void {
  if (window.rsDesktop) {
    window.rsDesktop.openSite(sitePath);
  } else {
    window.open(LIVE_SITE_URL + sitePath.replace(/^\/+/, ''), '_blank', 'noopener');
  }
}

export const toBn = (val: string | number): string =>
  String(val).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
