import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { getAdUnlocksPerDay } from './limits';
import { dhakaDay } from './membership';

/** Day number in Bangladesh time, the same count the Firestore rules use. */
export function dhakaDayNum(now = Date.now()): number {
  return Math.floor((now + 6 * 60 * 60 * 1000) / 86_400_000);
}

/**
 * After a rewarded ad is watched to the end, the app writes adUnlocks/{uid}
 * itself. The rules allow at most appConfig/main.adUnlocksPerDay (default 3)
 * new recipes per day,
 * so nobody can open more than the ads allow.
 */
export async function recordAdUnlock(uid: string, recipeId: string): Promise<boolean> {
  const ref = doc(db, 'adUnlocks', uid);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const today = dhakaDayNum();
      const d = snap.exists() ? (snap.data() as { recipeIds?: string[]; dayNum?: number; dayCount?: number }) : {};
      const ids = Array.isArray(d.recipeIds) ? d.recipeIds : [];
      if (ids.includes(recipeId)) return;
      const count = d.dayNum === today ? (d.dayCount ?? 0) + 1 : 1;
      if (count > getAdUnlocksPerDay()) throw new Error('limit');
      tx.set(ref, { recipeIds: [...ids, recipeId], day: dhakaDay(), dayNum: today, dayCount: count, updatedAt: serverTimestamp() });
    });
    return true;
  } catch {
    return false;
  }
}
