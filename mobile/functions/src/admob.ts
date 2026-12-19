import { verify } from 'node:crypto';

/**
 * AdMob server-side verification (SSV) for rewarded ads.
 * Google calls our URL with the reward details; the query string up to
 * "&signature=" is signed with one of Google's published keys.
 * https://developers.google.com/admob/android/ssv
 */
const KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
let cache: { at: number; keys: Map<string, string> } | null = null;

async function keys(): Promise<Map<string, string>> {
  if (cache && Date.now() - cache.at < 6 * 60 * 60 * 1000) return cache.keys;
  const res = await fetch(KEYS_URL);
  const json = (await res.json()) as { keys?: Array<{ keyId: number | string; pem: string }> };
  const map = new Map<string, string>();
  for (const k of json.keys || []) map.set(String(k.keyId), k.pem);
  cache = { at: Date.now(), keys: map };
  return map;
}

/** Returns the reward's parameters when Google's signature checks out, otherwise null. */
export async function verifyReward(rawQuery: string): Promise<URLSearchParams | null> {
  const cut = rawQuery.indexOf('&signature=');
  if (cut < 0) return null;
  const message = rawQuery.slice(0, cut);
  const params = new URLSearchParams(rawQuery);
  const signature = params.get('signature') || '';
  const keyId = params.get('key_id') || '';
  if (!signature || !keyId) return null;
  let pem = (await keys()).get(keyId);
  if (!pem) {
    cache = null;
    pem = (await keys()).get(keyId);
  }
  if (!pem) return null;
  const sig = Buffer.from(signature.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const ok = verify('sha256', Buffer.from(message, 'utf8'), pem, sig);
  return ok ? params : null;
}
