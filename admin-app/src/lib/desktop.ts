/** Bridge to the Windows app shell (electron/preload.cjs). Missing on Android and in a browser. */
import { Platform } from 'react-native';
import type { FirebaseWebConfig } from './connection';

export interface DesktopBridge {
  openExternal: (url: string) => Promise<boolean>;
  startGoogleLogin: (opts: { firebase: FirebaseWebConfig; purpose?: 'signin' | 'access'; scopes?: string[] }) => Promise<boolean>;
  cancelGoogleLogin: () => Promise<boolean>;
  appInfo: () => Promise<{ version: string }>;
  onGoogleToken: (cb: (payload: { idToken: string; accessToken: string; purpose?: 'signin' | 'access'; email?: string }) => void) => () => void;
}

export function desktopBridge(): DesktopBridge | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  return ((window as unknown as { rsAdmin?: DesktopBridge }).rsAdmin) ?? null;
}
