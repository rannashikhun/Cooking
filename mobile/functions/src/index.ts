/**
 * Server functions for the রান্না শিখুন Android app. Deploy needs the
 * Firebase Blaze plan (see mobile/store/BILLING_AND_ADS.md).
 *
 *  verifyPlayPurchase  - the app sends a Google Play purchase; we check it with
 *                        Google, turn the plan on and acknowledge it.
 *  playBillingEvents   - Google Play's Real-time developer notifications
 *                        (renewals, cancels, refunds, holds) keep the plan right.
 *  admobRewardCheck    - AdMob tells us a rewarded ad was watched; we open that
 *                        premium recipe for the person (up to 3 a day).
 */
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { logger } from 'firebase-functions';
import { verifyReward } from './admob';
import { AD_UNLOCKS_PER_DAY, DATABASE_ID, PRODUCT_TIERS, REGION, RTDN_TOPIC, dhakaDay } from './config';
import { acknowledge, applySubscription, getSubscription, tokenKey } from './play';

initializeApp();
const db = getFirestore(DATABASE_ID);
setGlobalOptions({ region: REGION, maxInstances: 10 });

export const verifyPlayPurchase = onCall(async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'login needed');
  const token = typeof req.data?.purchaseToken === 'string' ? req.data.purchaseToken : '';
  const productId = typeof req.data?.productId === 'string' ? req.data.productId : '';
  if (!token || token.length > 4000 || !PRODUCT_TIERS[productId]) throw new HttpsError('invalid-argument', 'bad purchase');

  // A purchase belongs to the account that first sent it.
  const bound = await db.collection('playPurchases').doc(tokenKey(token)).get();
  if (bound.exists && bound.get('uid') !== uid) throw new HttpsError('permission-denied', 'purchase belongs to another account');

  const sub = await getSubscription(token);
  const owner = sub.externalAccountIdentifiers?.obfuscatedExternalAccountId;
  if (owner && owner !== uid) throw new HttpsError('permission-denied', 'purchase belongs to another account');
  if (sub.lineItems?.[0]?.productId !== productId) throw new HttpsError('invalid-argument', 'product mismatch');

  const result = await applySubscription(db, uid, token, sub);
  if (result.ok && sub.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING') {
    await acknowledge(productId, token).catch((e) => logger.warn('acknowledge failed', e));
  }
  return result;
});

export const playBillingEvents = onMessagePublished(RTDN_TOPIC, async (event) => {
  const msg = event.data.message.json as {
    testNotification?: unknown;
    subscriptionNotification?: { purchaseToken?: string; subscriptionId?: string; notificationType?: number };
  };
  const token = msg?.subscriptionNotification?.purchaseToken;
  if (!token) return;
  const sub = await getSubscription(token);
  const known = await db.collection('playPurchases').doc(tokenKey(token)).get();
  let uid: string | undefined = known.exists ? known.get('uid') : undefined;
  if (!uid && sub.linkedPurchaseToken) {
    const linked = await db.collection('playPurchases').doc(tokenKey(sub.linkedPurchaseToken)).get();
    uid = linked.exists ? linked.get('uid') : undefined;
  }
  uid = uid || sub.externalAccountIdentifiers?.obfuscatedExternalAccountId;
  if (!uid) {
    logger.warn('play event for unknown account', { type: msg.subscriptionNotification?.notificationType });
    return;
  }
  const result = await applySubscription(db, uid, token, sub);
  if (result.ok && sub.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING') {
    const productId = sub.lineItems?.[0]?.productId;
    if (productId) await acknowledge(productId, token).catch(() => {});
  }
});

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
