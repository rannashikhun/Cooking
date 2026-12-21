/**
 * Server function for the রান্না শিখুন Android app. Deploy needs the Firebase
 * Blaze plan; the app works without it (the app opens the recipe itself after a
 * rewarded ad, within the daily limit the database rules check).
 *
 *  admobRewardCheck - AdMob tells us a rewarded ad was watched; we open that
 *                     premium recipe for the person (up to 3 a day).
 */
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onRequest } from 'firebase-functions/v2/https';
import { verifyReward } from './admob';
import { AD_UNLOCKS_PER_DAY, DATABASE_ID, REGION, dhakaDay } from './config';

initializeApp();
const db = getFirestore(DATABASE_ID);
setGlobalOptions({ region: REGION, maxInstances: 10 });

export const admobRewardCheck = onRequest(async (req, res) => {
  const raw = req.originalUrl.split('?')[1] || '';
  const params = await verifyReward(raw).catch(() => null);
  if (!params) {
    res.status(400).send('bad signature');
    return;
  }
  const uid = params.get('user_id') || '';
  const recipeId = params.get('custom_data') || '';
  const txId = params.get('transaction_id') || '';
  // AdMob's own test call from the console has no user; answer OK.
  if (!uid || !recipeId || !txId || !/^[A-Za-z0-9_-]{1,128}$/.test(recipeId)) {
    res.status(200).send('ok');
    return;
  }
  const recipe = await db.collection('recipes').doc(recipeId).get();
  if (!recipe.exists || recipe.get('isPremium') !== true) {
    res.status(200).send('ok');
    return;
  }
  const rewardRef = db.collection('adRewards').doc(txId.slice(0, 200));
  const unlockRef = db.collection('adUnlocks').doc(uid);
  await db.runTransaction(async (tx) => {
    const [seen, cur] = await Promise.all([tx.get(rewardRef), tx.get(unlockRef)]);
    if (seen.exists) return;
    const today = dhakaDay();
    const ids: string[] = Array.isArray(cur.get('recipeIds')) ? cur.get('recipeIds') : [];
    const count = cur.get('day') === today ? Number(cur.get('dayCount')) || 0 : 0;
    tx.set(rewardRef, { uid, recipeId, at: FieldValue.serverTimestamp() });
    if (ids.includes(recipeId) || count >= AD_UNLOCKS_PER_DAY) return;
    tx.set(unlockRef, {
      recipeIds: [...ids, recipeId].slice(-2000),
      day: today,
      dayCount: count + 1,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  res.status(200).send('ok');
});
