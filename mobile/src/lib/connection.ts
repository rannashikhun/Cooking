import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';

/**
 * One signal for "try the database again": the internet came back, the app came
 * back to the front, a listener failed, or the person pulled to refresh.
 * The data and sign-in listeners subscribe again when it fires, so a dropped
 * connection never leaves the app stuck on "no internet".
 */
type Fn = () => void;
const listeners = new Set<Fn>();
let started = false;
let lastFire = 0;

function fire() {
  const now = Date.now();
  if (now - lastFire < 1500) return;
  lastFire = now;
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore
    }
  });
}

function start() {
  if (started) return;
  started = true;
  let wasOnline: boolean | null = null;
  NetInfo.addEventListener((s) => {
    const online = Boolean(s.isConnected) && s.isInternetReachable !== false;
    if (wasOnline === false && online) fire();
    wasOnline = online;
  });
  let prev = AppState.currentState;
  AppState.addEventListener('change', (next) => {
    if (/inactive|background/.test(String(prev)) && next === 'active') fire();
    prev = next;
  });
}

export function onReconnect(fn: Fn): () => void {
  start();
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Ask every listener to subscribe again now (pull to refresh, a retry button). */
export function requestReconnect() {
  lastFire = 0;
  fire();
}

/** Wait times after a failed listener: 3 s, 6 s, 12 s ... up to a minute. */
export function backoff(attempt: number): number {
  return Math.min(60000, 3000 * 2 ** Math.max(0, attempt));
}

/** True when a Firestore error means "not allowed", which trying again won't fix. */
export function isPermissionError(e: unknown): boolean {
  const code = (e as { code?: string } | null)?.code || '';
  const msg = e instanceof Error ? e.message : String(e ?? '');
  return code === 'permission-denied' || /permission|insufficient/i.test(msg);
}

/**
 * What kind of failure a Firestore error is:
 * - 'busy': the database refused because its daily limit is used up (or it is overloaded),
 * - 'offline': the phone could not reach the server,
 * - 'other': anything else.
 */
export function errorKind(e: unknown): 'busy' | 'offline' | 'other' {
  const code = (e as { code?: string } | null)?.code || '';
  const msg = e instanceof Error ? e.message : String(e ?? '');
  if (code === 'resource-exhausted' || /quota|resource.?exhausted|429/i.test(msg)) return 'busy';
  if (code === 'unavailable' || code === 'deadline-exceeded' || /offline|network|unavailable|failed to get/i.test(msg))
    return 'offline';
  return 'other';
}
