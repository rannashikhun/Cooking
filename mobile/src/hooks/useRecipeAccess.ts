import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useAppTheme } from '../context/ThemeContext';
import { isPermissionError, onReconnect } from '../lib/connection';
import { backupContent } from '../lib/backup';
import { loadContent, saveContent } from '../lib/contentCache';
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

/** load_error: the recipe could not be fetched (connection), not a limit. */
export type LockReason = 'premium' | 'plan_expired' | 'quota_basic' | 'quota_paid' | 'guest_limit' | 'load_error' | null;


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
  // Set by the admin in appConfig/main (guestFreeLimit); after logging in every free recipe is open.
  const guestLimit = useAppTheme().theme.guestFreeLimit;
  const [content, setContent] = useState<RecipeContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [lockReason, setLockReason] = useState<LockReason>(null);
  const [guestTick, setGuestTick] = useState(0);
  // Bumped by the retry button, or when the internet comes back after a failed load.
  const [retryTick, setRetryTick] = useState(0);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (!recipe) return;
    let active = true;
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
    const history = () => {
      if (user) {
        // Every recipe this person opens on this phone, for the profile's counts
        // (the account itself keeps only the last 50).
        saveLocalRecipeRead(recipe.id, `rs_all_reads_${user.uid}`, 3000);
        recordRecipeViewHistory(user.uid, user.viewedHistory || [], recipe.id).then((hist) => {
          if (active) updateUser({ viewedHistory: hist });
        });
      }
    };

    // Reads the recipe from the server, keeps a copy on the phone, and falls back to that
    // copy when the server can't answer (no internet, or the database's daily limit is used up).
    const fetchContent = async (premium: boolean) => {
      try {
        const res = await fetchRecipeContent(recipe.id, premium, true);
        if (res.content) saveContent(recipe.id, res.content);
        return res;
      } catch (e) {
        if (isPermissionError(e)) throw e;
        const kept = await loadContent(recipe.id);
        if (kept) return { content: kept, locked: false };
        // Free recipes are also kept in the GitHub copy (premium ones never are).
        if (!premium) {
          const copy = await backupContent(recipe.id);
          if (copy) {
            saveContent(recipe.id, copy);
            return { content: copy, locked: false };
          }
        }
        throw e;
      }
    };

    const run = async () => {
      if (isAdmin) {
        const res = await fetchContent(recipe.isPremium);
        if (res.locked) return lock('premium');
        show(res.content);
        history();
        return;
      }

      const paidActive = isPaidPlanActive(user);

      if (recipe.isPremium) {
        const currentPremiumIds = getUserPremiumUnlockedIds(user, recipes);
        const totalQuota = getUserPremiumQuota(user, plans, recipes);

        if (currentPremiumIds.includes(recipe.id)) {
          const res = await fetchContent(true);
          if (res.locked) return lock('premium');
          show(res.content);
          history();
          return;
        }
        // Opened earlier by watching an ad (the server checked the reward).
        if (user && adUnlocks.recipeIds.includes(recipe.id)) {
          const res = await fetchContent(true);
          if (res.locked) return lock('premium');
          show(res.content);
          history();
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
        const res = await fetchContent(true);
        if (res.locked) return lock('quota_paid');
        show(res.content);
        history();
        return;
      }

      // Free recipe
      const currentFreeIds = getUserFreeUnlockedIds(user, recipes);
      const already = currentFreeIds.includes(recipe.id);
      // A guest can read guestLimit free recipes; the next new one asks them to log in.
      if (!user && !already && currentFreeIds.length >= guestLimit) {
        lock('guest_limit');
        return;
      }
      // Logged-in members read every free recipe. The site's list of opened free
      // recipes still gets its first 10, as the website counts them.
      if (!already) {
        if (user) {
          if (currentFreeIds.length < FREE_RECIPE_LIMIT) {
            // Only for the website's own count; if saving fails the recipe still opens.
            recordFreeRecipeUnlock(user.uid, currentFreeIds, recipe.id, paidActive)
              .then((updated) => {
                if (active) updateUser({ freeUnlockedRecipeIds: updated });
              })
              .catch(() => {});
          }
        } else {
          saveLocalRecipeRead(recipe.id, GUEST_READS_KEY, Math.max(guestLimit, 25));
          setGuestTick((t) => t + 1);
        }
      }
      const res = await fetchContent(false);
      // Free recipes are open to everyone, so a refusal here is a connection problem, not a limit.
      if (res.locked) return lock('load_error');
      show(res.content);
      history();
    };

    run().catch((e) => {
      if (isPermissionError(e) && recipe.isPremium) return lock(isPaidPlanActive(user) ? 'quota_paid' : 'premium');
      lock('load_error');
    });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe?.id, recipe?.isPremium, isAdmin, user?.uid, user?.subscriptionPlan, user?.subscriptionStatus, user?.premiumRecipeQuota, plans.length, recipe && adUnlocks.recipeIds.includes(recipe.id), guestLimit, retryTick]);

  // After a failed load, try again by itself when the internet or the app comes back.
  useEffect(() => {
    if (lockReason !== 'load_error') return;
    return onReconnect(() => setRetryTick((t) => t + 1));
  }, [lockReason]);

  const retry = () => setRetryTick((t) => t + 1);

  const freeIds = getUserFreeUnlockedIds(user, recipes);
  const premiumIds = getUserPremiumUnlockedIds(user, recipes);
  const paid = isPaidPlanActive(user);
  const premiumQuota = getUserPremiumQuota(user, plans, recipes);
  const freeUsed = freeIds.length;
  const counts: AccessCounts = {
    kind: isAdmin ? 'admin' : !user ? 'guest' : paid ? 'paid' : 'free',
    freeUsed,
    freeLimit: user ? 0 : guestLimit,
    premiumUsed: premiumIds.length,
    premiumQuota,
    premiumLeft: paid ? Math.max(0, premiumQuota - premiumIds.length) : 0,
    alreadyOpen: false,
  };
  return { content, loading, lockReason, freeUsed, guestTick, counts, freeIds, premiumIds, adUnlockedIds: adUnlocks.recipeIds, retry };
}
