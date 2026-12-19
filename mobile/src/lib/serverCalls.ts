import { getFunctions, httpsCallable } from 'firebase/functions';
import { firebaseApp } from './firebase';

/**
 * Calls to the app's server functions (mobile/functions). They need the
 * Firebase Blaze plan and a deploy; until then every call fails and the app
 * says the check could not be done.
 */
export const FUNCTIONS_REGION = 'asia-south1';

const fns = () => getFunctions(firebaseApp, FUNCTIONS_REGION);

export interface VerifyResult {
  ok: boolean;
  tier?: 'standard' | 'pro';
  state?: string;
  message?: string;
}

/** Sends a Google Play purchase to the server, which checks it with Google and turns the plan on. */
export async function verifyPlayPurchase(purchaseToken: string, productId: string): Promise<VerifyResult> {
  const call = httpsCallable<{ purchaseToken: string; productId: string }, VerifyResult>(fns(), 'verifyPlayPurchase');
  const res = await call({ purchaseToken, productId });
  return res.data;
}
