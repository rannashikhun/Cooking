import { localStore } from './localStore';

/**
 * Browser preview: pushes are phone-only, so everything here does nothing.
 * Same exports as push.ts.
 */
export const PUSH_COLLECTION = 'pushTokens';
export const PUSH_CHANNELS = {
  recipes: { id: 'recipes', name: 'নতুন রেসিপি', description: '' },
  notices: { id: 'notices', name: 'গুরুত্বপূর্ণ নোটিস', description: '' },
  updates: { id: 'updates', name: 'অ্যাপ আপডেট', description: '' },
} as const;
export type PushKind = 'recipe' | 'notice' | 'update' | 'tip' | 'blog';
export interface PushData {
  type?: PushKind;
  recipeId?: string;
  postId?: string;
  url?: string;
  title?: string;
  body?: string;
}
export type PushPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';
export const pushSupported = false;
export const getInstallId = () => '';
export const isPushEnabled = () => true;
export async function configurePush() {}
export async function getPushPermission(): Promise<PushPermission> {
  return 'unsupported';
}
export async function requestPushPermission() {
  return false;
}
export async function savePushToken(_userId: string | null, _opts: { force?: boolean } = {}) {
  return false;
}
export async function setPushEnabled(_on: boolean, _userId: string | null) {
  return false;
}
// The friendly ask card still shows in the preview so its look can be checked.
export function countAppOpen(): number {
  const n = Number(localStore.getItem('push_opens') || '0') + 1;
  localStore.setItem('push_opens', String(n));
  return n;
}
export function shouldShowPushAsk(opens: number): boolean {
  if (opens < 2) return false;
  let asked: { n?: number; at?: number } = {};
  try {
    asked = JSON.parse(localStore.getItem('push_asked') || '{}');
  } catch {
    asked = {};
  }
  if ((asked.n || 0) >= 3) return false;
  return !(asked.at && Date.now() - asked.at < 3 * 24 * 60 * 60 * 1000);
}
export function markPushAsked(final = false): void {
  let asked: { n?: number } = {};
  try {
    asked = JSON.parse(localStore.getItem('push_asked') || '{}');
  } catch {
    asked = {};
  }
  localStore.setItem('push_asked', JSON.stringify({ n: final ? 3 : (asked.n || 0) + 1, at: Date.now() }));
}
export const onPushOpened = (_cb: (d: PushData) => void) => () => {};
export async function getStartingPush(): Promise<PushData | null> {
  return null;
}
