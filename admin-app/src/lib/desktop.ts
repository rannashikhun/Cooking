/** Bridge to the Windows app shell (electron/preload.cjs). Missing on Android and in a browser. */
import { Platform } from 'react-native';
import type { FirebaseWebConfig } from './connection';

export interface DesktopBridge {
  openExternal: (url: string) => Promise<boolean>;
  startGoogleLogin: (opts: { firebase: FirebaseWebConfig; purpose?: 'signin' | 'access'; scopes?: string[] }) => Promise<boolean>;
  cancelGoogleLogin: () => Promise<boolean>;
  appInfo: () => Promise<{ version: string }>;
  /**
   * Google permission kept by the app shell (refresh token encrypted by Windows). Resolves null when there is none and
   * interactive is false; with interactive true it opens the browser to ask once.
   */
  googleAccess?: (opts: { clientId: string; clientSecret: string; scopes: string[]; required?: string[]; interactive: boolean; hint?: string }) => Promise<
    | { accessToken: string; expiresIn: number; email: string; scopes?: string[]; error?: undefined; code?: undefined }
    | { error: string; code?: string; accessToken?: undefined; expiresIn?: undefined; email?: undefined; scopes?: undefined }
    | null
  >;
  googleAccessDropToken?: () => Promise<boolean>;
  googleAccessForget?: () => Promise<boolean>;
  onGoogleToken: (cb: (payload: { idToken: string; accessToken: string; purpose?: 'signin' | 'access'; email?: string }) => void) => () => void;
}

export function desktopBridge(): DesktopBridge | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  return ((window as unknown as { rsAdmin?: DesktopBridge }).rsAdmin) ?? null;
}
