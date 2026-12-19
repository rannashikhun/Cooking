import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { db } from '../lib/firebase';
import {
  FREE_RECIPE_LIMIT,
  GUEST_READS_KEY,
  fetchRecipeContent,
  getUserFreeUnlockedIds,
  getUserPremiumQuota,
  getUserPremiumUnlockedIds,
  isPaidPlanActive,
  notifyFreeLimitReached,
  notifyProLimitReached,
  recordFreeRecipeUnlock,
  recordPremiumRecipeUnlock,
  recordRecipeViewHistory,
  saveLocalRecipeRead,
} from '../lib/service';
import { toBengaliDigits as toBn } from '../lib/format';
import type { Recipe, RecipeContent } from '../lib/types';

export type LockReason = 'premium' | 'plan_expired' | 'quota_basic' | 'quota_paid' | 'guest_limit' | null;

/** A guest (not logged in) can read this many free recipes; after logging in the total is FREE_RECIPE_LIMIT, counted from the guest's reads. */
export const GUEST_FREE_LIMIT = 5;

export interface AccessCounts {
  kind: 'guest' | 'free' | 'paid' | 'admin';
  freeUsed: number;
  freeLimit: number;
  premiumUsed: number;
  premiumQuota: number;
  premiumLeft: number;
  /** This recipe was opened before, so it did not count again. */
  alreadyOpen: boolean;
}

/**
 * Same access rules as the site's RecipeDetailPage:
 * - admins see everything;
 * - a premium recipe needs an active paid plan with quota left, and once opened stays unlocked;
 * - free recipes: at most 10 different ones per person (guests counted on this phone).
 */
export function useRecipeAccess(recipe: Recipe | undefined, onToast?: (msg: string) => void, purchasesEnabled = false) {
  const { user, updateUser, adUnlocks } = useAuth();
  const { plans, recipes } = useData();
  const [content, setContent] = useState<RecipeContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [lockReason, setLockReason] = useState<LockReason>(null);
  const [guestTick, setGuestTick] = useState(0);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (!recipe) return;
    let active = true;
    let unsubContent: (() => void) | null = null;
    setLoading(true);

    const show = (c: RecipeContent | null) => {
      if (!active) return;
      setContent(c);
      setLockReason(null);
      setLoading(false);
    };
    const lock = (reason: LockReason) => {
      if (!active) return;
      setContent(null);
      setLockReason(reason);
      setLoading(false);
    };
    const live = (fallback: LockReason) => {
      unsubContent = onSnapshot(
        doc(db, 'recipes', recipe.id, 'content', 'detail'),
        (snap) => {
          if (!active) return;
          if (snap.exists()) show(snap.data() as RecipeContent);
        },
        () => lock(fallback)
      );
    };
    const history = () => {
      if (user) {
        recordRecipeViewHistory(user.uid, user.viewedHistory || [], recipe.id).then((hist) => {
          if (active) updateUser({ viewedHistory: hist });
        });
      }
    };

    const run = async () => {
      if (isAdmin) {
        const res = await fetchRecipeContent(recipe.id, recipe.isPremium, true);
        if (res.locked) return lock('premium');
        show(res.content);
        history();
        live('premium');
        return;
      }

      const paidActive = isPaidPlanActive(user);

      if (recipe.isPremium) {
        const currentPremiumIds = getUserPremiumUnlockedIds(user, recipes);
        const totalQuota = getUserPremiumQuota(user, plans, recipes);

        if (currentPremiumIds.includes(recipe.id)) {
          const res = await fetchRecipeContent(recipe.id, true, true);
          if (res.locked) return lock('premium');
          show(res.content);
          history();
          live('premium');
          return;
        }
        // Opened earlier by watching an ad (the server checked the reward).
        if (user && adUnlocks.recipeIds.includes(recipe.id)) {
          const res = await fetchRecipeContent(recipe.id, true, true);
          if (res.locked) return lock('premium');
          show(res.content);
          history();
          live('premium');
          return;
        }
        if (!paidActive || !user) {
          const wasPaid = Boolean(user && (user.subscriptionPlan === 'standard' || user.subscriptionPlan === 'pro'));
          return lock(wasPaid ? 'plan_expired' : 'premium');
        }
        if (currentPremiumIds.length >= totalQuota) {
          lock('quota_paid');
          notifyProLimitReached(user.uid, totalQuota, purchasesEnabled).then((sent) => {
            if (sent) onToast?.(
              purchasesEnabled
                ? 'আপনার প্ল্যানের রেসিপি লিমিট শেষ হয়েছে। আরও দেখতে প্ল্যান আপগ্রেড করুন।'
                : 'আপনার প্ল্যানের রেসিপি লিমিট শেষ হয়েছে।'
            );
          });
          return;
        }
        const updated = await recordPremiumRecipeUnlock(user.uid, currentPremiumIds, recipe.id, totalQuota);
        if (!active) return;
        updateUser({ premiumUnlockedRecipeIds: updated });
        if (updated.length >= totalQuota) {
          notifyProLimitReached(user.uid, totalQuota, purchasesEnabled).catch(() => {});
        }
        const res = await fetchRecipeContent(recipe.id, true, true);
        if (res.locked) return lock('quota_paid');
        show(res.content);
        history();
        live('quota_paid');
        return;
      }

      // Free recipe
      const currentFreeIds = getUserFreeUnlockedIds(user, recipes);
      const already = currentFreeIds.includes(recipe.id);
      if (!user && !already && currentFreeIds.length >= GUEST_FREE_LIMIT) {
        lock('guest_limit');
        onToast?.(`অতিথি হিসেবে ${toBn(GUEST_FREE_LIMIT)}টি ফ্রি রেসিপি দেখা শেষ। লগইন করলে আরও রেসিপি দেখতে পারবেন।`);
        return;
      }
      if (!already && currentFreeIds.length >= FREE_RECIPE_LIMIT) {
        lock('quota_basic');
        if (user) {
          notifyFreeLimitReached(user.uid, purchasesEnabled).then((sent) => {
            if (sent) onToast?.('আপনার ১০টি ফ্রি রেসিপির লিমিট শেষ হয়েছে।');
          });
        }
        return;
      }
      if (!already) {
        if (user) {
          const updated = await recordFreeRecipeUnlock(user.uid, currentFreeIds, recipe.id, paidActive);
          if (!active) return;
          updateUser({ freeUnlockedRecipeIds: updated });
          if (updated.length >= FREE_RECIPE_LIMIT) notifyFreeLimitReached(user.uid, purchasesEnabled).catch(() => {});
        } else {
          const next = saveLocalRecipeRead(recipe.id, GUEST_READS_KEY, FREE_RECIPE_LIMIT);
          setGuestTick((t) => t + 1);
          if (next.length >= GUEST_FREE_LIMIT) {
            onToast?.(`অতিথি হিসেবে আপনার ${toBn(GUEST_FREE_LIMIT)}টি ফ্রি রেসিপি দেখা শেষ। আরও দেখতে লগইন করুন।`);
          }
        }
      }
      const res = await fetchRecipeContent(recipe.id, false, true);
      if (res.locked) return lock('quota_basic');
      show(res.content);
      history();
      live('quota_basic');
    };

    run().catch(() => lock(recipe.isPremium && !isPaidPlanActive(user) ? 'premium' : 'quota_basic'));

    return () => {
      active = false;
      unsubContent?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe?.id, recipe?.isPremium, isAdmin, user?.uid, user?.subscriptionPlan, user?.subscriptionStatus, user?.premiumRecipeQuota, plans.length, recipe && adUnlocks.recipeIds.includes(recipe.id)]);

  const freeIds = getUserFreeUnlockedIds(user, recipes);
  const premiumIds = getUserPremiumUnlockedIds(user, recipes);
  const paid = isPaidPlanActive(user);
  const premiumQuota = getUserPremiumQuota(user, plans, recipes);
  const freeUsed = freeIds.length;
  const counts: AccessCounts = {
    kind: isAdmin ? 'admin' : !user ? 'guest' : paid ? 'paid' : 'free',
    freeUsed,
    freeLimit: user ? FREE_RECIPE_LIMIT : GUEST_FREE_LIMIT,
    premiumUsed: premiumIds.length,
    premiumQuota,
    premiumLeft: paid ? Math.max(0, premiumQuota - premiumIds.length) : 0,
    alreadyOpen: false,
  };
  return { content, loading, lockReason, freeUsed, guestTick, counts, freeIds, premiumIds, adUnlockedIds: adUnlocks.recipeIds };
}
