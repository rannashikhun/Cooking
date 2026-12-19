/**
 * Data functions for the app. Ported from the site's src/services/firestoreService.ts
 * so the app follows exactly the same rules (free 10-recipe limit, premium quota,
 * manual payment orders, comments, notifications). Keep the two in step.
 */
import {
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { updateProfile, type User } from 'firebase/auth';
import { auth, db } from './firebase';
import { localStore } from './localStore';
import { formatBengaliDate } from './format';
import type {
  PlanTier,
  Recipe,
  RecipeContent,
  RecipeHistoryEntry,
  SubscriptionPlan,
  UserProfile,
  UserRole,
} from './types';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  GET = 'get',
  WRITE = 'write',
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const message = error instanceof Error ? error.message : String(error);
  console.warn('Firestore error', operationType, path, message);
  throw new Error(message);
}

export const SUPER_ADMIN_EMAIL = 'rannashikhun@gmail.com';
export const BOOTSTRAPPED_MODERATOR_PHONE = '01764484696';
export const BOOTSTRAPPED_MODERATOR_EMAIL = 'p8801764484696@phone.rannashikhun.app';
export const RECYCLE_BIN_RETENTION_DAYS = 30;
export const FREE_RECIPE_LIMIT = 10;
export const GUEST_READS_KEY = 'rs_guest_free_recipes';
export const getUserLocalReadsKey = (uid: string) => `rs_user_reads_${uid}`;
export const getUserFreeLocalReadsKey = (uid: string) => `rs_user_free_reads_${uid}`;
export const getUserPremiumLocalReadsKey = (uid: string) => `rs_user_premium_reads_${uid}`;
export const getUserHistoryKey = (uid: string) => `rs_recipe_history_${uid}`;

export function isSuperAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase());
}

export function isBootstrappedModeratorEmail(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase() === BOOTSTRAPPED_MODERATOR_EMAIL.toLowerCase());
}

export function canAccessAdminPanel(role?: UserRole | null): boolean {
  return role === 'admin' || role === 'moderator';
}

export function getSubscriptionExpiresMillis(ts: unknown): number | null {
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  if (ts instanceof Timestamp) return ts.toMillis();
  if (ts && typeof (ts as { toMillis?: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (ts && typeof (ts as { seconds?: number }).seconds === 'number') {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return null;
}

export function isPaidPlanActive(user: UserProfile | null): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.subscriptionStatus !== 'active') return false;
  if (user.subscriptionPlan !== 'standard' && user.subscriptionPlan !== 'pro') return false;
  const expMs = getSubscriptionExpiresMillis(user.subscriptionExpiresAt);
  return expMs === null || expMs > Date.now();
}

export function getLocalRecipeReads(key = GUEST_READS_KEY): string[] {
  try {
    const raw = localStore.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? Array.from(new Set(parsed.filter((x): x is string => typeof x === 'string' && x.length > 0)))
      : [];
  } catch {
    return [];
  }
}

export function saveLocalRecipeRead(
  recipeId: string,
  key = GUEST_READS_KEY,
  maxCap = 25
): string[] {
  const current = getLocalRecipeReads(key);
  if (current.includes(recipeId)) return current;
  const next = [...current, recipeId].slice(0, maxCap);
  try {
    localStore.setItem(key, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function syncLocalRecipeReadsList(
  recipeIds: string[],
  key = GUEST_READS_KEY,
  maxCap = 25
): void {
  const clean = Array.from(
    new Set(recipeIds.filter((x): x is string => typeof x === 'string' && x.length > 0))
  ).slice(0, maxCap);
  try {
    localStore.setItem(key, JSON.stringify(clean));
  } catch {
    // Ignore storage errors
  }
}

export function clearUserLocalReads(uid: string): void {
  try {
    localStore.removeItem(getUserLocalReadsKey(uid));
  } catch {
    // Ignore storage errors
  }
}

export function getLocalRecipeHistory(uid: string): RecipeHistoryEntry[] {
  try {
    const raw = localStore.getItem(getUserHistoryKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is RecipeHistoryEntry =>
          Boolean(x && typeof x.recipeId === 'string' && typeof x.viewedAt === 'number')
      )
      .slice(0, 50);
  } catch {
    return [];
  }
}

export function saveLocalRecipeHistory(uid: string, recipeId: string): RecipeHistoryEntry[] {
  const current = getLocalRecipeHistory(uid);
  const now = Math.round(Date.now());
  const next: RecipeHistoryEntry[] = [
    { recipeId, viewedAt: now },
    ...current.filter((item) => item.recipeId !== recipeId),
  ].slice(0, 50);
  try {
    localStore.setItem(getUserHistoryKey(uid), JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

const getInterestSignalsKey = (uid?: string) => `rs_interest_signals_${uid || 'guest'}`;
const getCategoryClicksKey = (uid?: string) => `rs_cat_interest_${uid || 'guest'}`;

export function getRecipeInterestSignals(uid?: string): RecipeHistoryEntry[] {
  try {
    const raw = localStore.getItem(getInterestSignalsKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is RecipeHistoryEntry =>
          Boolean(x && typeof x.recipeId === 'string' && typeof x.viewedAt === 'number')
      )
      .slice(0, 40);
  } catch {
    return [];
  }
}

export function recordRecipeInterestSignal(
  uid: string | undefined,
  recipeId: string
): RecipeHistoryEntry[] {
  const current = getRecipeInterestSignals(uid);
  const now = Math.round(Date.now());
  const next: RecipeHistoryEntry[] = [
    { recipeId, viewedAt: now },
    ...current.filter((item) => item.recipeId !== recipeId),
  ].slice(0, 40);
  try {
    localStore.setItem(getInterestSignalsKey(uid), JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function getCategoryInterestClicks(
  uid?: string
): Array<{ name: string; ts: number }> {
  try {
    const raw = localStore.getItem(getCategoryClicksKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is { name: string; ts: number } =>
          Boolean(x && typeof x.name === 'string' && typeof x.ts === 'number')
      )
      .slice(0, 30);
  } catch {
    return [];
  }
}

export function recordCategoryInterestClick(
  uid: string | undefined,
  categoryName: string
): void {
  if (!categoryName || categoryName === 'সব') return;
  const current = getCategoryInterestClicks(uid);
  const next = [{ name: categoryName, ts: Date.now() }, ...current].slice(0, 30);
  try {
    localStore.setItem(getCategoryClicksKey(uid), JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export function getUserFreeUnlockedIds(
  user: UserProfile | null,
  allRecipes: Recipe[] = []
): string[] {
  if (!user) {
    return getLocalRecipeReads(GUEST_READS_KEY);
  }
  if (user.role === 'admin') {
    return [];
  }
  const recipeMap = new Map<string, Recipe>();
  for (const r of allRecipes) {
    recipeMap.set(r.id, r);
  }

  const serverFreeIds = Array.isArray(user.freeUnlockedRecipeIds) ? user.freeUnlockedRecipeIds : [];
  const legacyIds = Array.isArray(user.unlockedRecipeIds) ? user.unlockedRecipeIds : [];
  const legacyFreeIds = legacyIds.filter((id) => {
    const rec = recipeMap.get(id);
    if (rec) return !rec.isPremium;
    return user.subscriptionPlan === 'basic';
  });

  const userLocalFreeIds = getLocalRecipeReads(getUserFreeLocalReadsKey(user.uid));
  const paidActive = isPaidPlanActive(user);

  if (!paidActive) {
    const guestIds = getLocalRecipeReads(GUEST_READS_KEY);
    return Array.from(new Set([...serverFreeIds, ...legacyFreeIds, ...userLocalFreeIds, ...guestIds]));
  }
  return Array.from(new Set([...serverFreeIds, ...legacyFreeIds, ...userLocalFreeIds]));
}

export function getUserPremiumUnlockedIds(
  user: UserProfile | null,
  allRecipes: Recipe[] = []
): string[] {
  if (!user || user.role === 'admin') {
    return [];
  }
  const recipeMap = new Map<string, Recipe>();
  for (const r of allRecipes) {
    recipeMap.set(r.id, r);
  }

  const serverPremiumIds = Array.isArray(user.premiumUnlockedRecipeIds)
    ? user.premiumUnlockedRecipeIds
    : [];
  const legacyIds = Array.isArray(user.unlockedRecipeIds) ? user.unlockedRecipeIds : [];
  const legacyPremiumIds = legacyIds.filter((id) => recipeMap.get(id)?.isPremium === true);
  const localPremiumIds = getLocalRecipeReads(getUserPremiumLocalReadsKey(user.uid));

  return Array.from(new Set([...serverPremiumIds, ...legacyPremiumIds, ...localPremiumIds]));
}

export function getUserPremiumQuota(
  user: UserProfile | null,
  plans: SubscriptionPlan[] = [],
  allRecipes: Recipe[] = []
): number {
  if (!user) return 0;
  if (user.role === 'admin') return 9999;

  const unlockedCount = getUserPremiumUnlockedIds(user, allRecipes).length;
  const storedQuota =
    typeof user.premiumRecipeQuota === 'number' && user.premiumRecipeQuota > 0
      ? user.premiumRecipeQuota
      : 0;

  if (isPaidPlanActive(user)) {
    if (storedQuota > 0) {
      return Math.max(storedQuota, unlockedCount);
    }
    return Math.max(getRecipeQuotaLimit(user.subscriptionPlan, plans), unlockedCount);
  }

  return Math.max(storedQuota, unlockedCount);
}

export function getRemainingNewPremiumSlots(
  user: UserProfile | null,
  plans: SubscriptionPlan[] = [],
  allRecipes: Recipe[] = []
): number {
  if (!user) return 0;
  if (user.role === 'admin') return 9999;
  if (!isPaidPlanActive(user)) return 0;
  const totalQuota = getUserPremiumQuota(user, plans, allRecipes);
  const used = getUserPremiumUnlockedIds(user, allRecipes).length;
  return Math.max(0, totalQuota - used);
}

export function getEffectiveUsedRecipeIds(
  user: UserProfile | null,
  _plans: SubscriptionPlan[] = [],
  allRecipes: Recipe[] = []
): string[] {
  if (!user) {
    return getLocalRecipeReads(GUEST_READS_KEY);
  }
  if (user.role === 'admin') {
    return [];
  }
  if (isPaidPlanActive(user)) {
    return getUserPremiumUnlockedIds(user, allRecipes);
  }
  return getUserFreeUnlockedIds(user, allRecipes);
}

export const PHONE_EMAIL_DOMAIN = '@phone.rannashikhun.app';

export function resolveAuthIdentifier(rawInput: string): {
  authEmail: string;
  isPhone: boolean;
  phoneNumber?: string;
} {
  const trimmed = rawInput.trim();
  if (trimmed.includes('@')) {
    return {
      authEmail: trimmed.toLowerCase(),
      isPhone: false,
    };
  }
  const bengaliToEnglish = trimmed.replace(/[০-৯]/g, (d) =>
    String('০১২৩৪৫৬৭৮৯'.indexOf(d))
  );
  let digits = bengaliToEnglish.replace(/\D/g, '');
  if (digits.startsWith('01') && digits.length === 11) {
    digits = `88${digits}`;
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  const displayPhone =
    digits.startsWith('8801') && digits.length === 13
      ? `0${digits.slice(3)}`
      : trimmed;

  return {
    authEmail: `p${digits}${PHONE_EMAIL_DOMAIN}`,
    isPhone: true,
    phoneNumber: displayPhone,
  };
}

export function formatUserContact(email: string, phoneNumber?: string): string {
  if (phoneNumber && phoneNumber.trim()) {
    return phoneNumber.trim();
  }
  if (email && email.endsWith(PHONE_EMAIL_DOMAIN)) {
    const raw = email.slice(1, email.length - PHONE_EMAIL_DOMAIN.length);
    if (raw.startsWith('8801') && raw.length === 13) {
      return `0${raw.slice(3)}`;
    }
    return `+${raw}`;
  }
  return email;
}

const pendingUserSyncByUid = new Map<string, Promise<unknown>>();

export async function syncUserProfile(
  firebaseUser: User,
  overrides?: { displayName?: string; phoneNumber?: string }
): Promise<UserProfile> {
  const uid = firebaseUser.uid;
  const previous = pendingUserSyncByUid.get(uid) || Promise.resolve();
  const current = previous
    .catch(() => {})
    .then(() => syncUserProfileInternal(firebaseUser, overrides));
  pendingUserSyncByUid.set(uid, current);
  try {
    return await current;
  } finally {
    if (pendingUserSyncByUid.get(uid) === current) {
      pendingUserSyncByUid.delete(uid);
    }
  }
}

async function syncUserProfileInternal(
  firebaseUser: User,
  overrides?: { displayName?: string; phoneNumber?: string }
): Promise<UserProfile> {
  const userRef = doc(db, 'users', firebaseUser.uid);
  const adminCheck = isSuperAdminEmail(firebaseUser.email);
  const isVerifiedSuperAdmin = adminCheck && firebaseUser.emailVerified;
  const isBootstrappedMod = isBootstrappedModeratorEmail(firebaseUser.email);

  if (firebaseUser.emailVerified) {
    try {
      await firebaseUser.getIdToken(true);
    } catch {
      // Proceed with existing token if force refresh fails offline
    }
  }

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
  }

  const derivedPhone =
    overrides?.phoneNumber ||
    (firebaseUser.email?.endsWith(PHONE_EMAIL_DOMAIN)
      ? formatUserContact(firebaseUser.email)
      : undefined);

  if (!snap.exists()) {
    const carriedGuestReads = isVerifiedSuperAdmin
      ? []
      : Array.from(
          new Set([
            ...getLocalRecipeReads(GUEST_READS_KEY),
            ...getLocalRecipeReads(getUserLocalReadsKey(firebaseUser.uid)),
          ])
        ).slice(0, 10);

    const resolvedName =
      overrides?.displayName ||
      firebaseUser.displayName ||
      (derivedPhone ? `সদস্য (${derivedPhone})` : firebaseUser.email?.split('@')[0]) ||
      'অতিথি রাঁধুনি';

    const initialRole: UserRole = isVerifiedSuperAdmin
      ? 'admin'
      : isBootstrappedMod
        ? 'moderator'
        : 'member';

    const newProfile: Record<string, unknown> = {
      uid: firebaseUser.uid,
      displayName: resolvedName,
      email: firebaseUser.email || '',
      role: initialRole,
      subscriptionPlan: isVerifiedSuperAdmin ? 'pro' : 'basic',
      subscriptionStatus: 'active',
      favoriteRecipeIds: [],
      unlockedRecipeIds: carriedGuestReads,
      freeUnlockedRecipeIds: carriedGuestReads,
      premiumUnlockedRecipeIds: [],
      premiumRecipeQuota: 0,
      viewedHistory: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (derivedPhone) {
      newProfile.phoneNumber = derivedPhone;
    }
    if (firebaseUser.photoURL) {
      newProfile.photoURL = firebaseUser.photoURL;
    }

    if (!isVerifiedSuperAdmin) {
      syncLocalRecipeReadsList(carriedGuestReads, getUserFreeLocalReadsKey(firebaseUser.uid), FREE_RECIPE_LIMIT);
      syncLocalRecipeReadsList(carriedGuestReads, GUEST_READS_KEY, FREE_RECIPE_LIMIT);
    }

    try {
      await setDoc(userRef, newProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${firebaseUser.uid}`);
    }

    return {
      uid: firebaseUser.uid,
      displayName: resolvedName,
      email: newProfile.email as string,
      phoneNumber: derivedPhone,
      photoURL: firebaseUser.photoURL || undefined,
      role: initialRole,
      subscriptionPlan: isVerifiedSuperAdmin ? 'pro' : 'basic',
      subscriptionStatus: 'active',
      favoriteRecipeIds: [],
      unlockedRecipeIds: carriedGuestReads,
      freeUnlockedRecipeIds: carriedGuestReads,
      premiumUnlockedRecipeIds: [],
      premiumRecipeQuota: 0,
      viewedHistory: [],
    };
  }

  const data = snap.data() as UserProfile;
  let isAdminDoc = false;
  if (firebaseUser.emailVerified) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
      isAdminDoc = adminSnap.exists();
    } catch {
      isAdminDoc = false;
    }
  }

  let isModeratorDoc = false;
  if (!isVerifiedSuperAdmin && !isAdminDoc) {
    try {
      const modSnap = await getDoc(doc(db, 'moderators', firebaseUser.uid));
      isModeratorDoc = modSnap.exists();
    } catch {
      isModeratorDoc = false;
    }
  }

  if (
    isVerifiedSuperAdmin &&
    (data.role !== 'admin' || data.subscriptionPlan !== 'pro' || data.subscriptionStatus !== 'active')
  ) {
    try {
      await updateDoc(userRef, {
        role: 'admin',
        subscriptionPlan: 'pro',
        subscriptionStatus: 'active',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  } else if (isBootstrappedMod && data.role !== 'moderator') {
    try {
      await updateDoc(userRef, {
        role: 'moderator',
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal if rule sync lags; effectiveRole still grants moderator UI access
    }
  }

  const effectiveRole: UserRole =
    isVerifiedSuperAdmin || (firebaseUser.emailVerified && (isAdminDoc || data.role === 'admin'))
      ? 'admin'
      : isBootstrappedMod || isModeratorDoc || data.role === 'moderator'
        ? 'moderator'
        : 'member';

  const existingFreeUnlocked = Array.isArray(data.freeUnlockedRecipeIds)
    ? data.freeUnlockedRecipeIds
    : data.subscriptionPlan === 'basic' && Array.isArray(data.unlockedRecipeIds)
      ? data.unlockedRecipeIds
      : [];
  const existingPremiumUnlocked = Array.isArray(data.premiumUnlockedRecipeIds)
    ? data.premiumUnlockedRecipeIds
    : [];
  let syncedFreeUnlocked = existingFreeUnlocked;

  const paidActiveNow =
    effectiveRole !== 'admin' &&
    data.subscriptionStatus === 'active' &&
    (data.subscriptionPlan === 'standard' || data.subscriptionPlan === 'pro') &&
    (getSubscriptionExpiresMillis(data.subscriptionExpiresAt) === null ||
      (getSubscriptionExpiresMillis(data.subscriptionExpiresAt) as number) > Date.now());

  if (effectiveRole !== 'admin') {
    const localUserFree = getLocalRecipeReads(getUserFreeLocalReadsKey(firebaseUser.uid));
    const guestReads = paidActiveNow ? [] : getLocalRecipeReads(GUEST_READS_KEY);
    const mergedFree =
      existingFreeUnlocked.length >= FREE_RECIPE_LIMIT
        ? existingFreeUnlocked
        : Array.from(new Set([...existingFreeUnlocked, ...localUserFree, ...guestReads])).slice(
            0,
            FREE_RECIPE_LIMIT
          );

    syncedFreeUnlocked = mergedFree;
    syncLocalRecipeReadsList(
      mergedFree,
      getUserFreeLocalReadsKey(firebaseUser.uid),
      Math.max(FREE_RECIPE_LIMIT, mergedFree.length)
    );
    if (!paidActiveNow) {
      syncLocalRecipeReadsList(mergedFree, GUEST_READS_KEY, FREE_RECIPE_LIMIT);
    }

    if (
      mergedFree.length <= FREE_RECIPE_LIMIT &&
      (!Array.isArray(data.freeUnlockedRecipeIds) || mergedFree.length > existingFreeUnlocked.length)
    ) {
      try {
        await updateDoc(userRef, {
          freeUnlockedRecipeIds: mergedFree,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore non-fatal sync update failure
      }
    }
  }

  if (effectiveRole !== 'admin' && existingPremiumUnlocked.length > 0) {
    syncLocalRecipeReadsList(
      existingPremiumUnlocked,
      getUserPremiumLocalReadsKey(firebaseUser.uid),
      500
    );
  }

  const pendingProfilePatches: Record<string, unknown> = {};
  if (overrides?.displayName && overrides.displayName !== data.displayName) {
    pendingProfilePatches.displayName = overrides.displayName;
  }
  if ((overrides?.phoneNumber || derivedPhone) && !data.phoneNumber) {
    pendingProfilePatches.phoneNumber = overrides?.phoneNumber || derivedPhone;
  }
  if (Object.keys(pendingProfilePatches).length > 0) {
    try {
      await updateDoc(userRef, {
        ...pendingProfilePatches,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore non-fatal patch failure
    }
  }

  const mergedHistory =
    Array.isArray(data.viewedHistory) && data.viewedHistory.length > 0
      ? data.viewedHistory
      : getLocalRecipeHistory(firebaseUser.uid);

  return {
    ...data,
    uid: firebaseUser.uid,
    displayName: (pendingProfilePatches.displayName as string) || data.displayName,
    phoneNumber: (pendingProfilePatches.phoneNumber as string) || data.phoneNumber || derivedPhone,
    role: effectiveRole,
    favoriteRecipeIds: Array.isArray(data.favoriteRecipeIds) ? data.favoriteRecipeIds : [],
    unlockedRecipeIds: Array.isArray(data.unlockedRecipeIds) ? data.unlockedRecipeIds : [],
    freeUnlockedRecipeIds: syncedFreeUnlocked,
    premiumUnlockedRecipeIds: existingPremiumUnlocked,
    premiumRecipeQuota: typeof data.premiumRecipeQuota === 'number' ? data.premiumRecipeQuota : 0,
    viewedHistory: mergedHistory,
    subscriptionPlan: isVerifiedSuperAdmin ? 'pro' : data.subscriptionPlan,
    subscriptionStatus: isVerifiedSuperAdmin ? 'active' : data.subscriptionStatus,
  };
}

function getTimestampMillis(ts: unknown, idFallbackPrefix?: string, id?: string): number {
  const obj = ts as { toMillis?: () => number; seconds?: number } | undefined;
  if (obj && typeof obj.toMillis === 'function') return obj.toMillis();
  if (obj && typeof obj.seconds === 'number') return obj.seconds * 1000;
  if (idFallbackPrefix && id && id.startsWith(idFallbackPrefix)) {
    const parsed = Number(id.slice(idFallbackPrefix.length));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 0;
}

export function sortRecipesNewestFirst(list: Recipe[]): Recipe[] {
  return [...list].sort((a, b) => {
    const diff =
      getTimestampMillis(b.createdAt, 'recipe_', b.id) -
      getTimestampMillis(a.createdAt, 'recipe_', a.id);
    if (Math.abs(diff) > 1000) return diff;
    return (b.orderIndex || 0) - (a.orderIndex || 0);
  });
}

export function sortByOrderIndexAsc<T extends { orderIndex?: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999));
}

export function sortByNewestCreatedAt<T extends { id: string; createdAt?: unknown }>(
  list: T[],
  idPrefix?: string
): T[] {
  return [...list].sort((a, b) => {
    const diff =
      getTimestampMillis(b.createdAt, idPrefix, b.id) -
      getTimestampMillis(a.createdAt, idPrefix, a.id);
    return diff;
  });
}


export async function fetchRecipeContent(recipeId: string, isPremium: boolean, hasAccess: boolean): Promise<{ content: RecipeContent | null; locked: boolean }> {
  if (isPremium && !hasAccess) {
    return { content: null, locked: true };
  }

  try {
    const contentRef = doc(db, 'recipes', recipeId, 'content', 'detail');
    let snap;
    try {
      snap = await getDocFromServer(contentRef);
    } catch {
      snap = await getDoc(contentRef);
    }
    if (snap.exists()) {
      return { content: snap.data() as RecipeContent, locked: false };
    }
    return { content: null, locked: false };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Missing or insufficient permissions')) {
      return { content: null, locked: true };
    }
    handleFirestoreError(error, OperationType.GET, `recipes/${recipeId}/content/detail`);
  }
}

export function getRecipeQuotaLimit(planTier: PlanTier, plans: SubscriptionPlan[]): number {
  const matched = plans.find((p) => p.tier === planTier);
  if (matched?.recipeLimit && matched.recipeLimit > 0) {
    return matched.recipeLimit;
  }
  return planTier === 'pro' ? 25 : 10;
}

export async function recordFreeRecipeUnlock(
  uid: string,
  currentFreeIds: string[],
  recipeId: string,
  isPaidActive = false
): Promise<string[]> {
  if (currentFreeIds.includes(recipeId) || currentFreeIds.length >= FREE_RECIPE_LIMIT) {
    return currentFreeIds;
  }
  const deduped = Array.from(new Set([...currentFreeIds, recipeId])).slice(0, FREE_RECIPE_LIMIT);
  syncLocalRecipeReadsList(deduped, getUserFreeLocalReadsKey(uid), FREE_RECIPE_LIMIT);
  if (!isPaidActive) {
    syncLocalRecipeReadsList(deduped, GUEST_READS_KEY, FREE_RECIPE_LIMIT);
  }

  if (!auth.currentUser) {
    return deduped;
  }

  try {
    await updateDoc(doc(db, 'users', uid), {
      freeUnlockedRecipeIds: deduped,
      updatedAt: serverTimestamp(),
    });
    return deduped;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function recordPremiumRecipeUnlock(
  uid: string,
  currentPremiumIds: string[],
  recipeId: string,
  maxPremiumQuota: number
): Promise<string[]> {
  if (currentPremiumIds.includes(recipeId)) {
    return currentPremiumIds;
  }
  const safeCap = Math.min(500, Math.max(maxPremiumQuota, currentPremiumIds.length));
  const deduped = Array.from(new Set([...currentPremiumIds, recipeId])).slice(0, safeCap);
  syncLocalRecipeReadsList(deduped, getUserPremiumLocalReadsKey(uid), 500);

  if (!auth.currentUser) {
    return deduped;
  }

  try {
    await updateDoc(doc(db, 'users', uid), {
      premiumUnlockedRecipeIds: deduped,
      updatedAt: serverTimestamp(),
    });
    return deduped;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function recordRecipeUnlock(
  uid: string,
  unlockedRecipeIds: string[],
  recipeId: string,
  planTier: PlanTier = 'basic'
): Promise<string[]> {
  return recordFreeRecipeUnlock(uid, unlockedRecipeIds, recipeId, planTier !== 'basic');
}

const inMemoryNotifSent = new Set<string>();

export async function ensureUserSystemNotification(
  uid: string,
  notifId: string,
  payload: {
    type: 'free_limit_reached' | 'pro_limit_reached' | 'plan_expiry_reminder';
    title: string;
    message: string;
    recipeId?: string;
  }
): Promise<boolean> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return false;
  const cacheKey = `rs_sys_notif_${uid}_${notifId}`;
  if (inMemoryNotifSent.has(cacheKey)) return false;
  try {
    if (localStore.getItem(cacheKey) === '1') {
      inMemoryNotifSent.add(cacheKey);
      return false;
    }
  } catch {
    // ignore storage errors
  }

  const notifRef = doc(db, 'users', uid, 'notifications', notifId);
  try {
    const existingSnap = await getDoc(notifRef);
    if (existingSnap.exists()) {
      inMemoryNotifSent.add(cacheKey);
      try {
        localStore.setItem(cacheKey, '1');
      } catch {
        // ignore
      }
      return false;
    }

    const docData: Record<string, unknown> = {
      type: payload.type,
      title: payload.title.slice(0, 140),
      message: payload.message.slice(0, 400),
      isRead: false,
      createdAt: serverTimestamp(),
    };
    if (payload.recipeId) {
      docData.recipeId = payload.recipeId;
    }

    await setDoc(notifRef, docData);
    inMemoryNotifSent.add(cacheKey);
    try {
      localStore.setItem(cacheKey, '1');
    } catch {
      // ignore
    }
    return true;
  } catch {
    return false;
  }
}

/** `buy` = the desktop software's buying switch; when off, the texts don't ask anyone to buy. */
export async function notifyFreeLimitReached(uid: string, buy = false): Promise<boolean> {
  return ensureUserSystemNotification(uid, 'ntf_free_limit_10', {
    type: 'free_limit_reached',
    title: 'ফ্রি রেসিপির লিমিট শেষ হয়েছে',
    message: buy
      ? 'আপনার সর্বোচ্চ ১০টি ফ্রি রেসিপি দেখার লিমিট শেষ হয়ে গেছে। নতুন প্রিমিয়াম রেসিপি দেখতে প্ল্যান কিনুন বা আপগ্রেড করুন। (প্ল্যান আপগ্রেড করলে শুধু প্রিমিয়াম রেসিপির কোটা বাড়ে; ফ্রি রেসিপি সর্বোচ্চ ১০টিই দেখা যায়।)'
      : 'আপনার সর্বোচ্চ ১০টি ফ্রি রেসিপি দেখার লিমিট শেষ হয়ে গেছে। আগে দেখা রেসিপিগুলো সবসময় খোলা থাকবে।',
  });
}

export async function notifyProLimitReached(uid: string, totalQuota: number, buy = false): Promise<boolean> {
  const safeQuota = Math.max(1, Math.round(totalQuota));
  return ensureUserSystemNotification(uid, `ntf_pro_limit_${safeQuota}`, {
    type: 'pro_limit_reached',
    title: 'প্রো প্ল্যানের রেসিপি লিমিট শেষ হয়েছে',
    message: buy
      ? 'আপনার প্রো প্ল্যানের নির্ধারিত সব প্রিমিয়াম রেসিপি দেখার লিমিট শেষ হয়ে গেছে। আরও নতুন প্রিমিয়াম রেসিপি দেখতে প্ল্যান আপগ্রেড করুন বা নতুন প্যাক কিনুন। (আগে দেখা প্রিমিয়াম রেসিপিগুলো সবসময় আনলক থাকবে।)'
      : 'আপনার প্রো প্ল্যানের নির্ধারিত সব প্রিমিয়াম রেসিপি দেখার লিমিট শেষ হয়ে গেছে। আগে দেখা প্রিমিয়াম রেসিপিগুলো সবসময় আনলক থাকবে।',
  });
}

export async function checkAndNotifyPlanExpiry(
  user: UserProfile | null,
  buy = false
): Promise<{ notified: boolean; isExpired: boolean; isExpiringSoon: boolean; message?: string }> {
  if (!user || user.role === 'admin') {
    return { notified: false, isExpired: false, isExpiringSoon: false };
  }
  if (user.subscriptionPlan !== 'standard' && user.subscriptionPlan !== 'pro') {
    return { notified: false, isExpired: false, isExpiringSoon: false };
  }
  const expMs = getSubscriptionExpiresMillis(user.subscriptionExpiresAt);
  if (expMs === null) {
    return { notified: false, isExpired: false, isExpiringSoon: false };
  }

  const remainingMs = expMs - Date.now();
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  if (remainingMs > ONE_DAY_MS) {
    return { notified: false, isExpired: false, isExpiringSoon: false };
  }

  const isExpired = remainingMs <= 0;
  const dayBucket = Math.floor(expMs / ONE_DAY_MS);
  const notifId = isExpired ? `ntf_plan_expired_${dayBucket}` : `ntf_plan_expiring_${dayBucket}`;
  const planLabel = user.subscriptionPlan === 'pro' ? 'প্রো' : 'স্ট্যান্ডার্ড';
  const expDateLabel = formatBengaliDate(expMs);

  const title = isExpired
    ? buy
      ? `${planLabel} প্ল্যানের মেয়াদ শেষ হয়েছে — রিনিউ করুন`
      : `${planLabel} প্ল্যানের মেয়াদ শেষ হয়েছে`
    : `${planLabel} প্ল্যানের মেয়াদ ১ দিনের মধ্যে শেষ হবে`;

  const message = isExpired
    ? buy
      ? `আপনার ${planLabel} প্ল্যানের ১ মাসের মেয়াদ শেষ হয়ে গেছে। নতুন প্রিমিয়াম রেসিপি দেখতে অনুগ্রহ করে প্ল্যান রিনিউ করুন। আপনার আগে দেখা প্রিমিয়াম রেসিপিগুলো সবসময় আনলক থাকবে।`
      : `আপনার ${planLabel} প্ল্যানের ১ মাসের মেয়াদ শেষ হয়ে গেছে। আপনার আগে দেখা প্রিমিয়াম রেসিপিগুলো সবসময় আনলক থাকবে।`
    : buy
    ? `আপনার ${planLabel} প্ল্যানের ১ মাসের মেয়াদ আগামী ১ দিনের মধ্যে (${expDateLabel}) শেষ হয়ে যাবে। নিরবচ্ছিন্নভাবে নতুন রেসিপি দেখতে এখনই প্ল্যান রিনিউ করুন।`
    : `আপনার ${planLabel} প্ল্যানের ১ মাসের মেয়াদ আগামী ১ দিনের মধ্যে (${expDateLabel}) শেষ হয়ে যাবে। আগে দেখা প্রিমিয়াম রেসিপিগুলো খোলাই থাকবে।`;

  const notified = await ensureUserSystemNotification(user.uid, notifId, {
    type: 'plan_expiry_reminder',
    title,
    message,
  });

  return {
    notified,
    isExpired,
    isExpiringSoon: !isExpired,
    message: notified ? title : undefined,
  };
}


export async function updateUserProfilePhoto(uid: string, photoURL: string): Promise<void> {
  if (!photoURL || photoURL.length > 158000) {
    throw new Error('ছবির সাইজ অনুমোদিত সীমার চেয়ে বড়। অনুগ্রহ করে অন্য ছবি দিন।');
  }
  try {
    await updateDoc(doc(db, 'users', uid), {
      photoURL,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateUserProfileDetails(
  uid: string,
  payload: {
    displayName?: string;
    address?: string;
    age?: number | null;
    photoURL?: string;
  }
): Promise<{
  displayName?: string;
  address?: string;
  age?: number;
  photoURL?: string;
}> {
  const updates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  const result: {
    displayName?: string;
    address?: string;
    age?: number;
    photoURL?: string;
  } = {};

  if (payload.displayName !== undefined) {
    const cleanName = payload.displayName.trim().slice(0, 100);
    if (cleanName.length < 1) {
      throw new Error('অনুগ্রহ করে আপনার সঠিক নাম লিখুন।');
    }
    updates.displayName = cleanName;
    result.displayName = cleanName;
  }

  if (payload.address !== undefined) {
    const cleanAddress = payload.address.trim().slice(0, 240);
    if (cleanAddress.length > 0) {
      updates.address = cleanAddress;
      result.address = cleanAddress;
    } else {
      updates.address = deleteField();
      result.address = undefined;
    }
  }

  if (payload.age !== undefined) {
    if (payload.age === null) {
      updates.age = deleteField();
      result.age = undefined;
    } else {
      const parsedAge = Math.round(Number(payload.age));
      if (!Number.isFinite(parsedAge) || parsedAge < 1 || parsedAge > 120) {
        throw new Error('বয়স ১ থেকে ১২০ এর মধ্যে লিখুন।');
      }
      updates.age = parsedAge;
      result.age = parsedAge;
    }
  }

  if (payload.photoURL !== undefined) {
    if (!payload.photoURL || payload.photoURL.length > 158000) {
      throw new Error('ছবির সাইজ অনুমোদিত সীমার চেয়ে বড়।');
    }
    updates.photoURL = payload.photoURL;
    result.photoURL = payload.photoURL;
  }

  try {
    await updateDoc(doc(db, 'users', uid), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  if (result.displayName && auth.currentUser && auth.currentUser.uid === uid) {
    try {
      await updateProfile(auth.currentUser, { displayName: result.displayName });
    } catch {
      // Non-fatal if auth profile sync fails while Firestore succeeded
    }
  }

  return result;
}

export async function toggleFavoriteRecipe(uid: string, favoriteRecipeIds: string[], recipeId: string): Promise<string[]> {
  const exists = favoriteRecipeIds.includes(recipeId);
  const updated = exists
    ? favoriteRecipeIds.filter((id) => id !== recipeId)
    : [...favoriteRecipeIds, recipeId].slice(0, 100);

  try {
    await updateDoc(doc(db, 'users', uid), {
      favoriteRecipeIds: updated,
      updatedAt: serverTimestamp(),
    });
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function recordRecipeViewHistory(
  uid: string,
  currentHistory: RecipeHistoryEntry[] = [],
  recipeId: string
): Promise<RecipeHistoryEntry[]> {
  const existingTop = currentHistory[0];
  const now = Math.round(Date.now());
  if (existingTop && existingTop.recipeId === recipeId && now - existingTop.viewedAt < 60000) {
    return currentHistory;
  }

  saveLocalRecipeHistory(uid, recipeId);
  const next: RecipeHistoryEntry[] = [
    { recipeId, viewedAt: now },
    ...currentHistory.filter((item) => item.recipeId !== recipeId),
  ].slice(0, 50);

  if (!auth.currentUser) {
    return next;
  }

  try {
    await updateDoc(doc(db, 'users', uid), {
      viewedHistory: next,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if offline or guest preview
  }
  return next;
}

export async function addRecipeComment(
  recipeId: string,
  user: UserProfile,
  text: string,
  replyOptions?: {
    recipeTitle?: string;
    parentCommentId: string;
    replyToUid: string;
    replyToName: string;
  },
  imageDataUrl?: string
): Promise<void> {
  const commentId = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanText = text.trim().slice(0, 1000);
  const payload: Record<string, unknown> = {
    authorUid: user.uid,
    authorName: user.displayName || 'সদস্য',
    text: cleanText,
    createdAt: serverTimestamp(),
  };
  if (user.photoURL) {
    payload.authorPhotoUrl = user.photoURL;
  }
  if (replyOptions) {
    payload.parentCommentId = replyOptions.parentCommentId;
    payload.replyToUid = replyOptions.replyToUid;
    payload.replyToName = replyOptions.replyToName.slice(0, 100);
  }
  if (imageDataUrl && /^data:image\/(jpeg|png|webp);base64,/.test(imageDataUrl)) {
    payload.imageUrl = imageDataUrl;
  }

  try {
    await setDoc(doc(db, 'recipes', recipeId, 'comments', commentId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `recipes/${recipeId}/comments/${commentId}`);
  }

  if (replyOptions && replyOptions.replyToUid && replyOptions.replyToUid !== user.uid) {
    const notifId = `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const senderName = (user.displayName || 'একজন রাঁধুনি').slice(0, 80);
    const dishLabel = (replyOptions.recipeTitle || 'একটি রেসিপি').slice(0, 70);
    const preview = (cleanText || '📷 ছবি').slice(0, 120);
    try {
      await setDoc(doc(db, 'users', replyOptions.replyToUid, 'notifications', notifId), {
        type: 'comment_reply',
        title: 'আপনার মন্তব্যে নতুন রিপ্লাই এসেছে',
        message: `${senderName} "${dishLabel}"-এ আপনার মন্তব্যের উত্তর দিয়েছেন: "${preview}"`,
        recipeId,
        senderUid: user.uid,
        senderName,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal if recipe doc was not yet seeded to Firestore
    }
  }
}

export async function deleteRecipeComment(recipeId: string, commentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'recipes', recipeId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `recipes/${recipeId}/comments/${commentId}`);
  }
}

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
      isRead: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(uid: string, unreadIds: string[]): Promise<void> {
  if (unreadIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of unreadIds.slice(0, 100)) {
      batch.update(doc(db, 'users', uid, 'notifications', id), { isRead: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/notifications`);
  }
}

export async function submitSubscriptionOrder(params: {
  user: UserProfile;
  plan: SubscriptionPlan;
  paymentMethod: 'বিকাশ' | 'নগদ' | 'রকেট' | 'ব্যাংক' | 'ফ্রি';
  senderNumber: string;
  transactionId: string;
}): Promise<{ status: 'active' | 'pending'; orderId: string }> {
  const { user, plan, paymentMethod, senderNumber, transactionId } = params;
  const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const isFree = plan.tier === 'basic' && plan.priceAmount === 0;

  try {
    const orderRecipeLimit =
      plan.recipeLimit && plan.recipeLimit > 0
        ? Math.round(plan.recipeLimit)
        : plan.tier === 'pro'
          ? 25
          : 10;

    if (isFree) {
      const expiresAt = Timestamp.fromDate(
        new Date(Date.now() + plan.durationDays * 24 * 60 * 60 * 1000)
      );
      const batch = writeBatch(db);
      batch.set(doc(db, 'subscriptionOrders', orderId), {
        userId: user.uid,
        userEmail: user.email,
        userName: user.displayName,
        planId: plan.id,
        planName: plan.name,
        planTier: plan.tier,
        durationDays: plan.durationDays,
        recipeLimit: orderRecipeLimit,
        amount: 0,
        paymentMethod: 'ফ্রি',
        senderNumber: '-',
        transactionId: `FREE_${Date.now()}`,
        status: 'active',
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', user.uid), {
        subscriptionPlan: 'basic',
        subscriptionStatus: 'active',
        subscriptionExpiresAt: expiresAt,
        lastOrderId: orderId,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { status: 'active', orderId };
    }

    const notifId = `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const cleanSender = senderNumber.trim();
    const cleanTxId = transactionId.trim();
    const proofParts: string[] = [];
    if (cleanSender) proofParts.push(`প্রেরক: ${cleanSender}`);
    if (cleanTxId) proofParts.push(`TxID: ${cleanTxId}`);
    const proofSummary = proofParts.join(' · ') || 'ভেরিফিকেশন তথ্য';

    const batch = writeBatch(db);
    batch.set(doc(db, 'subscriptionOrders', orderId), {
      userId: user.uid,
      userEmail: user.email,
      userName: user.displayName,
      planId: plan.id,
      planName: plan.name,
      planTier: plan.tier,
      durationDays: plan.durationDays,
      recipeLimit: orderRecipeLimit,
      amount: plan.priceAmount,
      paymentMethod,
      senderNumber: cleanSender,
      transactionId: cleanTxId,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'notifications', notifId), {
      type: 'payment_pending',
      title: 'পেমেন্ট যাচাইয়ের জন্য জমা হয়েছে',
      message: `${plan.name} প্ল্যান (${plan.priceAmount} টাকা) — ${proofSummary} এডমিন যাচাইয়ের জন্য অপেক্ষমাণ আছে।`,
      orderId,
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { status: 'pending', orderId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `subscriptionOrders/${orderId}`);
  }
}

export async function sendDirectMessageAsUser(params: {
  user: Pick<UserProfile, 'uid' | 'displayName' | 'email' | 'phoneNumber' | 'photoURL'>;
  text: string;
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, 1000);
  if (!cleanText) return;

  const userId = params.user.uid;
  const msgId = `dm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const threadRef = doc(db, 'directThreads', userId);

  try {
    let prevUnreadByAdmin = 0;
    try {
      const existingSnap = await getDoc(threadRef);
      if (existingSnap.exists()) {
        const d = existingSnap.data();
        if (typeof d.unreadByAdmin === 'number' && d.unreadByAdmin >= 0) {
          prevUnreadByAdmin = Math.min(9999, Math.round(d.unreadByAdmin));
        }
      }
    } catch {
      // Treat as new thread
    }

    const senderName = (params.user.displayName || 'সদস্য').slice(0, 100);
    const threadPayload: Record<string, unknown> = {
      userId,
      userName: senderName,
      userContact: formatUserContact(params.user.email, params.user.phoneNumber).slice(0, 160),
      lastMessage: cleanText,
      lastSenderRole: 'user',
      unreadByAdmin: prevUnreadByAdmin + 1,
      unreadByUser: 0,
      updatedAt: serverTimestamp(),
    };
    if (params.user.photoURL && params.user.photoURL.length <= 160000) {
      threadPayload.userPhotoURL = params.user.photoURL;
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'directThreads', userId, 'messages', msgId), {
      senderUid: userId,
      senderName,
      senderRole: 'user',
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    batch.set(threadRef, threadPayload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `directThreads/${userId}/messages/${msgId}`);
  }
}

export async function markDirectThreadRead(
  userId: string,
  reader: 'admin' | 'user'
): Promise<void> {
  if (!userId) return;
  try {
    const threadRef = doc(db, 'directThreads', userId);
    const snap = await getDoc(threadRef);
    if (!snap.exists()) return;
    const data = snap.data();
    if (reader === 'admin' && (Number(data.unreadByAdmin) || 0) > 0) {
      await updateDoc(threadRef, { unreadByAdmin: 0 });
    } else if (reader === 'user' && (Number(data.unreadByUser) || 0) > 0) {
      await updateDoc(threadRef, { unreadByUser: 0 });
    }
  } catch {
    // Non-fatal
  }
}


/**
 * Free recipes read as a guest on this phone count towards the person's
 * 10 free recipes once they log in (new accounts get them when created).
 */
export async function mergeGuestFreeReads(user: UserProfile): Promise<string[] | null> {
  if (!user || user.role === 'admin' || !auth.currentUser || auth.currentUser.uid !== user.uid) return null;
  const server = Array.isArray(user.freeUnlockedRecipeIds) ? user.freeUnlockedRecipeIds : [];
  const guest = getLocalRecipeReads(GUEST_READS_KEY);
  if (!guest.length) return null;
  const merged = Array.from(new Set([...server, ...guest])).slice(0, Math.max(FREE_RECIPE_LIMIT, server.length));
  if (merged.length <= server.length || merged.length > FREE_RECIPE_LIMIT) return null;
  try {
    await updateDoc(doc(db, 'users', user.uid), { freeUnlockedRecipeIds: merged, updatedAt: serverTimestamp() });
    syncLocalRecipeReadsList(merged, getUserFreeLocalReadsKey(user.uid), FREE_RECIPE_LIMIT);
    return merged;
  } catch {
    return null;
  }
}
