import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Timestamp, collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  Crown,
  Eye,
  Heart,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  FREE_RECIPE_LIMIT,
  formatUserContact,
  getRemainingNewPremiumSlots,
  getSubscriptionExpiresMillis,
  getUserFreeUnlockedIds,
  getUserPremiumQuota,
  getUserPremiumUnlockedIds,
  isPaidPlanActive,
  updateUserProfilePhoto,
} from '../services/firestoreService';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { MobileProfile } from './MobileProfile';
import { getResponsiveTypographyClass } from '../utils/typography';
import type {
  PageRoute,
  Recipe,
  SiteSettings,
  SubscriptionOrder,
  SubscriptionPlan,
  UserProfile,
} from '../types';

interface ProfileViewProps {
  user: UserProfile | null;
  recipes: Recipe[];
  plans?: SubscriptionPlan[];
  siteSettings?: SiteSettings;
  onLogout: () => void;
  onNavigate: (route: PageRoute) => void;
  onPhotoUpdated?: (photoURL: string) => void;
}

const toBengaliDigits = (val: string | number): string => {
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(val).replace(/\d/g, (d) => digits[Number(d)]);
};

const PLAN_LABELS: Record<string, string> = {
  basic: 'বেসিক (বিনামূল্যে)',
  standard: 'স্ট্যান্ডার্ড মেম্বার',
  pro: 'প্রো মেম্বার',
};

const STATUS_LABELS: Record<string, string> = {
  active: 'সক্রিয় / অনুমোদিত',
  pending: 'যাচাইয়ের অপেক্ষায় (Pending)',
  rejected: 'বাতিল হয়েছে',
  revoked: 'স্থগিত',
};

function getRemainingSubscriptionDays(user: UserProfile): {
  daysLeft: number | null;
  hoursLeft: number | null;
  isExpiringSoon: boolean;
  isExpired: boolean;
  expiresDateLabel: string | null;
} {
  const isPaidTier = user.subscriptionPlan === 'standard' || user.subscriptionPlan === 'pro';
  let expMs = getSubscriptionExpiresMillis(user.subscriptionExpiresAt);
  if (!expMs && user.subscriptionPlan === 'basic') {
    const createdMs = getSubscriptionExpiresMillis(user.createdAt);
    if (createdMs) {
      expMs = createdMs + 30 * 24 * 60 * 60 * 1000;
    }
  }
  if (!expMs) {
    return {
      daysLeft: user.subscriptionStatus === 'active' ? 30 : 0,
      hoursLeft: null,
      isExpiringSoon: false,
      isExpired: user.subscriptionStatus === 'expired',
      expiresDateLabel: null,
    };
  }
  const diffMs = expMs - Date.now();
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  const isExpired = diffMs <= 0 || user.subscriptionStatus === 'expired';
  const isExpiringSoon = isPaidTier && !isExpired && diffMs <= ONE_DAY_MS;
  const daysLeft = Math.max(0, Math.ceil(diffMs / ONE_DAY_MS));
  const hoursLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60)));
  const expiresDateLabel = new Date(expMs).toLocaleDateString('bn-BD', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return { daysLeft, hoursLeft, isExpiringSoon, isExpired, expiresDateLabel };
}

function formatTimestampBn(ts: unknown): string {
  try {
    let date: Date | null = null;
    if (typeof ts === 'number') {
      date = new Date(ts);
    } else if (ts instanceof Timestamp) {
      date = ts.toDate();
    } else if (ts && typeof (ts as { toDate?: () => Date }).toDate === 'function') {
      date = (ts as { toDate: () => Date }).toDate();
    }
    if (!date) return 'সাম্প্রতিক';
    return date.toLocaleString('bn-BD', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'সাম্প্রতিক';
  }
}

const BN_MONTHS_FULL = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

function formatDayMonthBn(ts: unknown): string | null {
  try {
    let date: Date | null = null;
    if (typeof ts === 'number') {
      date = new Date(ts);
    } else if (ts instanceof Timestamp) {
      date = ts.toDate();
    } else if (ts && typeof (ts as { toDate?: () => Date }).toDate === 'function') {
      date = (ts as { toDate: () => Date }).toDate();
    }
    if (!date || Number.isNaN(date.getTime())) return null;
    return `${toBengaliDigits(date.getDate())} ${BN_MONTHS_FULL[date.getMonth()]}`;
  } catch {
    return null;
  }
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  recipes,
  plans = [],
  siteSettings,
  onLogout,
  onNavigate,
  onPhotoUpdated,
}) => {
  const profileScopeClass = getResponsiveTypographyClass(
    siteSettings?.profileFontFamily,
    siteSettings?.profileFontMobile,
    siteSettings?.profileFontSize,
    siteSettings?.profileFontSizeMobile
  );

  const [orders, setOrders] = useState<SubscriptionOrder[]>([]);
  const [activeRecipeTab, setActiveRecipeTab] = useState<'free' | 'premium' | 'favorites'>('free');
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [pendingPhotoPreview, setPendingPhotoPreview] = useState<string | null>(null);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const [showPhotoMenu, setShowPhotoMenu] = useState(false);
  const [showPhotoViewer, setShowPhotoViewer] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoInputId = 'profile-view-photo-input';

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowPhotoMenu(false);
        setShowPhotoViewer(false);
        if (!uploadingPhoto) {
          setPendingPhotoPreview(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [uploadingPhoto]);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      return;
    }
    const q = query(collection(db, 'subscriptionOrders'), where('userId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriptionOrder, 'id'>) }));
        setOrders(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'subscriptionOrders')
    );
    return () => unsub();
  }, [user]);

  const handleAvatarFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    e.target.value = '';

    setShowPhotoMenu(false);
    setShowPhotoViewer(false);
    setPhotoErr(null);
    setPhotoMsg(null);
    setPreparingPhoto(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxWidth: 360,
        maxHeight: 360,
        quality: 0.82,
        maxChars: 135000,
        squareCrop: true,
      });
      setPendingPhotoPreview(dataUrl);
    } catch (err) {
      setPhotoErr(
        err instanceof Error ? err.message : 'প্রোফাইল ছবি প্রসেস করা যায়নি। অন্য ছবি চেষ্টা করুন।'
      );
    } finally {
      setPreparingPhoto(false);
    }
  };

  const handleSavePendingPhoto = async () => {
    if (!user || !pendingPhotoPreview) return;
    setPhotoErr(null);
    setPhotoMsg(null);
    setUploadingPhoto(true);
    try {
      await updateUserProfilePhoto(user.uid, pendingPhotoPreview);
      onPhotoUpdated?.(pendingPhotoPreview);
      setPendingPhotoPreview(null);
      setPhotoMsg('প্রোফাইল ছবি সফলভাবে সেভ হয়েছে!');
      setTimeout(() => setPhotoMsg(null), 3500);
    } catch (err) {
      setPhotoErr(
        err instanceof Error ? err.message : 'প্রোফাইল ছবি সেভ করা যায়নি। আবার চেষ্টা করুন।'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  if (!user) {
    return (
      <>
      <MobileProfile
        user={null}
        recipes={recipes}
        orders={[]}
        freeUsed={0}
        freeLimit={FREE_RECIPE_LIMIT}
        premiumUsed={0}
        premiumQuota={0}
        paidActive={false}
        expired={false}
        expiresDateLabel={null}
        contact=""
        photoBusy={false}
        photoMsg={null}
        photoErr={null}
        onAvatarClick={() => {}}
        onNavigate={onNavigate}
        onLogout={onLogout}
      />
      <section className={`${profileScopeClass} hidden md:block max-w-lg mx-auto px-4 py-14 text-center`}>
        <div className="bg-white rounded-3xl border border-gray-200 p-8 shadow-xs space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-[color:var(--rs-primary)]/10 text-[color:var(--rs-primary)] flex items-center justify-center">
            <UserIcon className="w-8 h-8" />
          </div>
          <h1 className="font-display-bn text-2xl font-bold text-[#1A1A1A]">
            আপনার প্রোফাইলে স্বাগতম
          </h1>
          <p className="text-base text-gray-600 leading-relaxed">
            আপনার প্রিয় রেসিপি সংরক্ষণ করতে, প্রিমিয়াম সদস্যপদ নিতে অথবা অ্যাকাউন্ট ব্যবহার করতে অনুগ্রহ করে লগইন বা নিবন্ধন করুন।
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'login' })}
            className="w-full py-3 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-base font-bold cursor-pointer"
          >
            লগইন / নিবন্ধন পেজে যান
          </button>
        </div>
      </section>
      </>
    );
  }

  const recipeMap = new Map<string, Recipe>();
  recipes.forEach((r) => recipeMap.set(r.id, r));
  const viewedAtByRecipeId = new Map<string, number>();
  (user.viewedHistory || []).forEach((entry) => {
    if (!viewedAtByRecipeId.has(entry.recipeId)) {
      viewedAtByRecipeId.set(entry.recipeId, entry.viewedAt);
    }
  });

  const favoriteRecipes = recipes.filter((r) => user.favoriteRecipeIds.includes(r.id));

  const freeUnlockedIds = getUserFreeUnlockedIds(user, recipes);
  const premiumUnlockedIds = getUserPremiumUnlockedIds(user, recipes);
  const paidActive = isPaidPlanActive(user);
  const isPaidTier = user.subscriptionPlan === 'standard' || user.subscriptionPlan === 'pro';
  const premiumQuotaTotal = getUserPremiumQuota(user, plans, recipes);
  const remainingNewPremium = getRemainingNewPremiumSlots(user, plans, recipes);
  const freeUsedCount = freeUnlockedIds.length;
  const freeRemainingCount = Math.max(0, FREE_RECIPE_LIMIT - freeUsedCount);

  // Deduplicated Free Recipes Viewed/Unlocked
  const freeTabIds = Array.from(
    new Set([
      ...(user.viewedHistory || [])
        .map((h) => h.recipeId)
        .filter((id) => {
          const rec = recipeMap.get(id);
          return rec && !rec.isPremium;
        }),
      ...freeUnlockedIds.filter((id) => {
        const rec = recipeMap.get(id);
        return rec && !rec.isPremium;
      }),
    ])
  );
  const freeRecipeItems = freeTabIds
    .map((id) => {
      const rec = recipeMap.get(id);
      return rec ? { recipe: rec, viewedAt: viewedAtByRecipeId.get(id) } : null;
    })
    .filter((item): item is { recipe: Recipe; viewedAt: number | undefined } => item !== null);

  // Deduplicated Premium Recipes Permanently Unlocked (plus admin viewed premium recipes)
  const premiumTabIds = Array.from(
    new Set([
      ...premiumUnlockedIds.filter((id) => recipeMap.get(id)?.isPremium),
      ...(user.role === 'admin'
        ? (user.viewedHistory || [])
            .map((h) => h.recipeId)
            .filter((id) => recipeMap.get(id)?.isPremium)
        : []),
    ])
  );
  const premiumRecipeItems = premiumTabIds
    .map((id) => {
      const rec = recipeMap.get(id);
      return rec ? { recipe: rec, viewedAt: viewedAtByRecipeId.get(id) } : null;
    })
    .filter((item): item is { recipe: Recipe; viewedAt: number | undefined } => item !== null);

  const { daysLeft, hoursLeft, isExpiringSoon, isExpired, expiresDateLabel } =
    getRemainingSubscriptionDays(user);
  const displayContact = formatUserContact(user.email, user.phoneNumber);

  const cardCls =
    'bg-white rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_28px_rgba(16,24,40,0.06)]';
  const planLabel = PLAN_LABELS[user.subscriptionPlan] || user.subscriptionPlan;
  const statusOk = !isExpired && (paidActive || !isPaidTier);
  const statusLabel = isPaidTier ? (paidActive ? 'সক্রিয় সদস্যপদ (১ মাস)' : 'মেয়াদোত্তীর্ণ') : 'ফ্রি সদস্যপদ';
  const tabBtnCls = (active: boolean, activeText: string) =>
    `flex-auto inline-flex items-center justify-center gap-1.5 px-2 sm:px-4 h-9 sm:h-10 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
      active ? `bg-white shadow-sm ${activeText}` : 'text-gray-500 hover:text-gray-800'
    }`;
  const recipeRowBase =
    'flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition-all duration-150 active:scale-[0.985]';
  const recipeRowCls = `${recipeRowBase} bg-[#F1F7F2] hover:bg-[#E6F1E8]`;
  const premiumRowCls = `${recipeRowBase} bg-[#FDF7E9] hover:bg-[#FAEFD3]`;
  const favoriteRowCls = `${recipeRowBase} bg-[#FDF3F2] hover:bg-[#FAE6E4]`;
  const recipeImgCls = 'w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-lg object-cover';
  const numBadgeCls =
    'font-numeral-bn tabular-nums absolute -top-1.5 -left-1.5 min-w-[22px] h-[22px] px-1 rounded-full text-white text-xs font-bold flex items-center justify-center ring-2 ring-white';
  const noteCls = 'flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm';
  const emptyCls = 'rounded-xl bg-[#F7F7FA] px-4 py-6 text-center';

  return (
    <section className={`${profileScopeClass} max-w-6xl mx-auto px-4 sm:px-6 py-4 md:py-10`}>
      {/* Plan Expiry / Renewal Warning Banner for Paid Users (<= 1 day left or expired) */}
      {user.role !== 'admin' && isPaidTier && (isExpiringSoon || isExpired) && (
        <div className="mb-4 md:mb-6 rounded-2xl bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-amber-200/80 text-amber-900 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4.5 h-4.5" />
            </div>
            <div>
              <p className="text-sm sm:text-base font-bold text-amber-950">
                {isExpired
                  ? 'আপনার ১ মাসের প্ল্যানের মেয়াদ শেষ হয়ে গেছে!'
                  : `আপনার প্ল্যানের মেয়াদ আর মাত্র ${
                      hoursLeft && hoursLeft <= 24
                        ? `${toBengaliDigits(hoursLeft)} ঘণ্টা`
                        : '১ দিন'
                    } বাকি!`}
              </p>
              <p className="text-xs sm:text-sm text-amber-900/90 mt-0.5 leading-relaxed">
                {isExpired
                  ? 'নতুন প্রিমিয়াম রেসিপি আনলক করতে প্ল্যান রিনিউ করুন। তবে আপনার আগে আনলক করা প্রিমিয়াম রেসিপিগুলো সবসময় আনলক থাকবে।'
                  : `আগামী ১ দিনের মধ্যে (${expiresDateLabel || 'শীঘ্রই'}) আপনার মেয়াদ শেষ হবে। নিরবচ্ছিন্নভাবে নতুন রেসিপি দেখতে এখনই প্ল্যান রিনিউ করুন।`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'pricing' })}
            className="h-10 px-4 rounded-xl bg-[color:var(--rs-accent)] hover:bg-[#9C221F] text-white text-sm font-bold whitespace-nowrap cursor-pointer shrink-0 self-start sm:self-center"
          >
            এখনই রিনিউ করুন →
          </button>
        </div>
      )}

      {/* MOBILE: app-style profile */}
      <div className="md:hidden -mx-4 -mt-4">
        <MobileProfile
          user={user}
          recipes={recipes}
          orders={orders}
          freeUsed={freeUsedCount}
          freeLimit={FREE_RECIPE_LIMIT}
          premiumUsed={premiumUnlockedIds.length}
          premiumQuota={premiumQuotaTotal}
          paidActive={paidActive}
          expired={isExpired}
          expiresDateLabel={expiresDateLabel}
          contact={displayContact}
          photoBusy={uploadingPhoto || preparingPhoto}
          photoMsg={photoMsg}
          photoErr={photoErr}
          onAvatarClick={() => setShowPhotoMenu(true)}
          onNavigate={onNavigate}
          onLogout={onLogout}
        />
      </div>

      {/* PC: profile layout (unchanged) */}
      <div className="hidden md:grid gap-4 md:gap-6 lg:grid-cols-[300px_minmax(0,1fr)] items-start">
        {/* ── Left: profile card ── */}
        <aside className={`${cardCls} p-4 sm:p-6 lg:sticky lg:top-24 bg-gradient-to-b from-[#EEF6EF] via-white to-white`}>
          <div className="flex items-center gap-4 lg:flex-col lg:text-center">
            <div className="relative shrink-0">
              <button
                type="button"
                disabled={uploadingPhoto || preparingPhoto}
                onClick={() => setShowPhotoMenu(true)}
                aria-label="প্রোফাইল পিক অপশন খুলুন"
                className="relative block rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-[color:var(--rs-primary)]/25 cursor-pointer group disabled:opacity-60"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 rounded-full object-cover bg-gray-100 group-hover:opacity-90 transition-opacity"
                  />
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 rounded-full bg-[#EAF2EB] text-[color:var(--rs-primary)] flex items-center justify-center text-2xl lg:text-3xl font-bold group-hover:opacity-90 transition-opacity">
                    {user.displayName.charAt(0)}
                  </div>
                )}

                <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 lg:w-8 lg:h-8 rounded-full bg-white shadow-md flex items-center justify-center text-[color:var(--rs-primary)] group-hover:bg-gray-50">
                  {uploadingPhoto || preparingPhoto ? (
                    <Loader2 className="w-3.5 h-3.5 lg:w-4 lg:h-4 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                  )}
                </span>
              </button>

              <input
                id={photoInputId}
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onClick={(e) => {
                  e.currentTarget.value = '';
                }}
                onChange={handleAvatarFileSelected}
                className="sr-only"
              />
            </div>

            <div className="min-w-0 flex-1 lg:w-full">
              <h1 className="font-display-bn text-lg sm:text-xl font-bold text-[#1A1A1A] leading-snug truncate lg:whitespace-normal">
                {user.displayName}
              </h1>
              {displayContact && (
                <p className="font-numeral-bn text-sm text-gray-500 mt-0.5 flex items-center lg:justify-center gap-1.5 break-all">
                  {displayContact.includes('@') ? (
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{displayContact}</span>
                </p>
              )}
              {(user.address || user.age) && (
                <div className="mt-0.5 flex flex-wrap items-center lg:justify-center gap-x-2 gap-y-0.5 text-sm text-gray-500">
                  {user.age && (
                    <span className="font-numeral-bn">বয়স: {toBengaliDigits(user.age)} বছর</span>
                  )}
                  {user.age && user.address && <span aria-hidden="true">·</span>}
                  {user.address && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{user.address}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Plan + status chips */}
          <div className="mt-4 flex flex-wrap items-center lg:justify-center gap-1.5 text-xs font-semibold">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF6DF] text-[#7A5605]">
              <Crown className="w-3.5 h-3.5 text-[color:var(--rs-gold)]" />
              {planLabel}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full ${
                statusOk ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusOk ? 'bg-emerald-500' : 'bg-red-500'}`} />
              {statusLabel}
            </span>
          </div>
          {user.role !== 'admin' && (
            <p className="mt-2 text-xs text-gray-500 leading-relaxed lg:text-center tabular-nums font-numeral-bn">
              {paidActive
                ? `প্রিমিয়াম: ${toBengaliDigits(premiumUnlockedIds.length)}/${toBengaliDigits(premiumQuotaTotal)} টি (বাকি ${toBengaliDigits(remainingNewPremium)}) · ফ্রি: ${toBengaliDigits(Math.min(freeUsedCount, FREE_RECIPE_LIMIT))}/${toBengaliDigits(FREE_RECIPE_LIMIT)} টি`
                : `ফ্রি কোটা: ${toBengaliDigits(Math.min(freeUsedCount, FREE_RECIPE_LIMIT))} / ${toBengaliDigits(FREE_RECIPE_LIMIT)} টি (বাকি ${toBengaliDigits(freeRemainingCount)} টি)`}
            </p>
          )}

          {/* Actions */}
          <div className="mt-4 pt-4 border-t border-gray-100 space-y-2">
            {(user.role === 'admin' || user.role === 'moderator') && (
              <button
                type="button"
                onClick={() => onNavigate({ page: 'admin' })}
                className="w-full h-10 px-4 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                {user.role === 'admin' ? 'এডমিন প্যানেল' : 'মোডারেটর প্যানেল'}
              </button>
            )}
            <div className="grid grid-cols-3 lg:grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'pricing' })}
                className="h-10 px-2 lg:px-3.5 rounded-xl bg-[#FFF6DF] hover:bg-[#FCEBC0] text-[#7A5605] text-xs sm:text-sm font-semibold flex items-center justify-center lg:justify-start gap-1.5 lg:gap-2.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Crown className="w-4 h-4 text-[color:var(--rs-gold)] shrink-0" />
                <span>প্ল্যান আপগ্রেড</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'edit-profile' })}
                className="h-10 px-2 lg:px-3.5 rounded-xl bg-[#E8F3EA] hover:bg-[#DAECDD] text-[color:var(--rs-primary)] text-xs sm:text-sm font-semibold flex items-center justify-center lg:justify-start gap-1.5 lg:gap-2.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Pencil className="w-4 h-4 shrink-0" />
                <span>প্রোফাইল এডিট</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="h-10 px-2 lg:px-3.5 rounded-xl bg-[#FDF0EF] hover:bg-[#F9E1DF] text-[#A23A35] text-xs sm:text-sm font-semibold flex items-center justify-center lg:justify-start gap-1.5 lg:gap-2.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>লগআউট</span>
              </button>
            </div>
          </div>

          {photoMsg && (
            <div className="mt-3 px-3 py-2.5 rounded-xl bg-emerald-50 text-sm font-semibold text-[color:var(--rs-primary)]">
              {photoMsg}
            </div>
          )}
          {photoErr && (
            <div className="mt-3 px-3 py-2.5 rounded-xl bg-red-50 text-sm font-semibold text-red-700">
              {photoErr}
            </div>
          )}
        </aside>

        {/* ── Right: subscription + recipes ── */}
        <div className="space-y-4 md:space-y-6 min-w-0">
          {/* Subscription Summary, Remaining Days, Quota, Upgrade & Orders History */}
          <div className={`${cardCls} p-4 sm:p-6 space-y-4 sm:space-y-5`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2.5 font-display-bn text-base sm:text-lg font-bold text-[#1A1A1A]">
                  <span className="w-8 h-8 rounded-lg bg-[#FFF6DF] text-[#C69214] flex items-center justify-center shrink-0">
                    <Crown className="w-4 h-4" />
                  </span>
                  সাবস্ক্রিপশন লেনদেন ও যাচাই স্ট্যাটাস
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  বর্তমান প্ল্যান: <span className="font-bold text-[color:var(--rs-primary)]">{planLabel}</span>
                  {isPaidTier && expiresDateLabel ? ` · মেয়াদ শেষ: ${expiresDateLabel}` : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate({ page: 'pricing' })}
                className="w-full sm:w-auto h-10 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-sm font-bold whitespace-nowrap cursor-pointer transition-colors"
              >
                <Crown className="w-4 h-4 text-[#F4C430]" />
                {paidActive ? 'প্ল্যান আপগ্রেড / কোটা বাড়ান' : 'প্রো প্ল্যান কিনুন / রিনিউ'}
              </button>
            </div>

            {/* Subscription Duration & Separate Free/Premium Recipe Quota Overview */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="p-3 sm:p-4 rounded-xl bg-[#EEF4FB]">
                <p className="text-[11px] sm:text-xs text-gray-500 font-medium">সাবস্ক্রিপশনের মেয়াদ</p>
                <p className="mt-1 text-sm sm:text-lg font-bold text-[#1A1A1A] tabular-nums leading-snug">
                  {user.role === 'admin'
                    ? 'সীমাহীন (এডমিন)'
                    : !isPaidTier
                      ? 'ফ্রি অ্যাকাউন্ট'
                      : isExpired
                        ? 'মেয়াদ শেষ'
                        : isExpiringSoon && hoursLeft !== null
                          ? `বাকি ${toBengaliDigits(hoursLeft)} ঘণ্টা`
                          : `বাকি ${toBengaliDigits(daysLeft ?? 30)} দিন`}
                </p>
              </div>

              <div className="p-3 sm:p-4 rounded-xl bg-[#EDF6EF]">
                <p className="text-[11px] sm:text-xs text-gray-500 font-medium">ফ্রি রেসিপি কোটা</p>
                <p className="mt-1 text-sm sm:text-lg font-bold text-[color:var(--rs-primary)] tabular-nums leading-snug">
                  {user.role === 'admin'
                    ? 'সীমাহীন'
                    : `${toBengaliDigits(Math.min(freeUsedCount, FREE_RECIPE_LIMIT))} / ${toBengaliDigits(FREE_RECIPE_LIMIT)} টি`}
                </p>
                {user.role !== 'admin' && (
                  <p className="hidden sm:block text-xs text-gray-500 mt-0.5 tabular-nums">
                    সর্বোচ্চ {toBengaliDigits(FREE_RECIPE_LIMIT)}টি ফ্রি রেসিপি (বাকি {toBengaliDigits(freeRemainingCount)} টি)
                  </p>
                )}
              </div>

              <div className="p-3 sm:p-4 rounded-xl bg-[#FDF1EF]">
                <p className="text-[11px] sm:text-xs text-gray-500 font-medium">প্রিমিয়াম রেসিপি কোটা</p>
                <p className="mt-1 text-sm sm:text-lg font-bold text-[color:var(--rs-accent)] tabular-nums leading-snug">
                  {user.role === 'admin'
                    ? 'সীমাহীন'
                    : `${toBengaliDigits(premiumUnlockedIds.length)} / ${toBengaliDigits(premiumQuotaTotal)} টি`}
                </p>
                {user.role !== 'admin' && (
                  <p className="hidden sm:block text-xs text-gray-500 mt-0.5 tabular-nums">
                    {paidActive
                      ? `নতুন আনলক বাকি: ${toBengaliDigits(remainingNewPremium)} টি`
                      : 'আগে দেখাগুলো চিরস্থায়ী আনলকড'}
                  </p>
                )}
              </div>
            </div>

            {user.role !== 'admin' && (
              <div className="space-y-1.5">
                <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${paidActive ? 'bg-[#C69214]' : 'bg-[color:var(--rs-primary)]'}`}
                    style={{
                      width: `${Math.min(
                        100,
                        paidActive
                          ? Math.round((premiumUnlockedIds.length / Math.max(1, premiumQuotaTotal)) * 100)
                          : Math.round((Math.min(freeUsedCount, FREE_RECIPE_LIMIT) / FREE_RECIPE_LIMIT) * 100)
                      )}%`,
                    }}
                  />
                </div>
                <p className="text-xs sm:text-sm text-gray-500 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  {paidActive ? (
                    <span>
                      প্রিমিয়াম কোটা ব্যবহৃত ({toBengaliDigits(premiumUnlockedIds.length)}/
                      {toBengaliDigits(premiumQuotaTotal)}) · নতুন বাকি {toBengaliDigits(remainingNewPremium)} টি
                    </span>
                  ) : (
                    <span>
                      ফ্রি রেসিপি ব্যবহৃত ({toBengaliDigits(Math.min(freeUsedCount, FREE_RECIPE_LIMIT))}/
                      {toBengaliDigits(FREE_RECIPE_LIMIT)}) · বাকি {toBengaliDigits(freeRemainingCount)} টি
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'pricing' })}
                    className="font-bold text-[color:var(--rs-accent)] hover:underline cursor-pointer"
                  >
                    {paidActive ? 'একাধিকবার আপগ্রেড করে কোটা বাড়ান →' : 'প্রো প্ল্যান কিনে আনলক করুন →'}
                  </button>
                </p>
              </div>
            )}

            {/* Orders List */}
            <div className="rounded-xl bg-[#F7F7FA] px-3.5 sm:px-4 py-3">
              <p className="text-sm sm:text-base font-bold text-[#1A1A1A] mb-1">লেনদেনের ইতিহাস</p>
              {orders.length === 0 ? (
                <p className="text-xs sm:text-sm text-gray-500 py-1 leading-relaxed">
                  এখনো কোনো পেমেন্ট লেনদেন জমা দেওয়া হয়নি। প্রিমিয়াম রেসিপি ও বেশি কোটা পেতে স্ট্যান্ডার্ড বা প্রো প্ল্যানে আপগ্রেড করুন।
                </p>
              ) : (
                <div className="divide-y divide-gray-200/70 text-sm">
                  {orders.map((ord) => (
                    <div key={ord.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1A1A1A]">
                          {ord.planName === 'Basic' ? 'বেসিক' : ord.planName} প্ল্যান
                        </p>
                        <p className="text-xs text-gray-500 break-all">
                          মাধ্যম: {ord.paymentMethod} · প্রেরক: {ord.senderNumber || '-'} · TxID: {ord.transactionId || '-'}
                        </p>
                      </div>
                      <div className="text-right tabular-nums shrink-0">
                        <p className="font-bold text-[color:var(--rs-primary)]">{toBengaliDigits(ord.amount)} টাকা</p>
                        <p
                          className={`text-xs font-semibold ${
                            ord.status === 'active'
                              ? 'text-emerald-700'
                              : ord.status === 'pending'
                                ? 'text-[#B8860B]'
                                : 'text-red-600'
                          }`}
                        >
                          {STATUS_LABELS[ord.status] || ord.status}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Tabbed Free Recipes, Permanently Unlocked Premium Recipes & Favorite Recipes */}
          <div className={`${cardCls} p-4 sm:p-6`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h2 className="flex items-center gap-2.5 font-display-bn text-base sm:text-lg font-bold text-[#1A1A1A]">
                <span className="w-8 h-8 rounded-lg bg-[#E8F3EA] text-[color:var(--rs-primary)] flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </span>
                আপনার দেখা রেসিপি গুলো
              </h2>

              <div className="flex flex-nowrap items-stretch gap-1 p-1 rounded-xl bg-[#F3F3EF]">
                <button
                  type="button"
                  onClick={() => setActiveRecipeTab('free')}
                  className={tabBtnCls(activeRecipeTab === 'free', 'text-[color:var(--rs-primary)]')}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>ফ্রি রেসিপি ({toBengaliDigits(freeRecipeItems.length)})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveRecipeTab('premium')}
                  className={tabBtnCls(activeRecipeTab === 'premium', 'text-[#9A6E04]')}
                >
                  <Crown className="w-3.5 h-3.5 shrink-0" />
                  <span>প্রিমিয়াম রেসিপি ({toBengaliDigits(premiumRecipeItems.length)})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveRecipeTab('favorites')}
                  className={`hidden md:inline-flex ${tabBtnCls(activeRecipeTab === 'favorites', 'text-[color:var(--rs-accent)]')}`}
                >
                  <Heart className="w-3.5 h-3.5 shrink-0" />
                  <span>প্রিয় রেসিপি ({toBengaliDigits(favoriteRecipes.length)})</span>
                </button>
              </div>
            </div>

            {activeRecipeTab === 'free' ? (
              <div className="space-y-3">
                {user.role !== 'admin' && (
                  <div className={`${noteCls} bg-[#EEF6EF] text-[#2F5A37]`}>
                    <span className="leading-relaxed">
                      ফ্রি কোটা ব্যবহৃত: {toBengaliDigits(Math.min(freeUsedCount, FREE_RECIPE_LIMIT))} / {toBengaliDigits(FREE_RECIPE_LIMIT)} টি (সব প্ল্যানে সর্বোচ্চ ১০টি ফ্রি রেসিপি; প্ল্যান আপগ্রেডে শুধু প্রিমিয়াম রেসিপির কোটা বাড়ে)
                    </span>
                    {freeRemainingCount === 0 && (
                      <button
                        type="button"
                        onClick={() => onNavigate({ page: 'pricing' })}
                        className="font-bold text-[color:var(--rs-accent)] hover:underline cursor-pointer"
                      >
                        {paidActive ? 'প্রিমিয়াম কোটা বাড়ান →' : 'প্রো প্ল্যান কিনুন →'}
                      </button>
                    )}
                  </div>
                )}

                {freeRecipeItems.length === 0 ? (
                  <div className={emptyCls}>
                    <p className="text-sm text-gray-500">
                      আপনি এখনো কোনো ফ্রি রেসিপি ওপেন করেননি। যেকোনো ফ্রি রেসিপি দেখলে তা এখানে সংরক্ষিত হবে।
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {freeRecipeItems.map(({ recipe, viewedAt }, idx) => (
                      <div
                        key={recipe.id}
                        onClick={() => onNavigate({ page: 'recipe-detail', id: recipe.id })}
                        className={recipeRowCls}
                      >
                        <div className="relative shrink-0">
                          <img src={recipe.imageUrl} alt={recipe.title} referrerPolicy="no-referrer" className={recipeImgCls} />
                          <span className={`${numBadgeCls} bg-[color:var(--rs-primary)]`}>{toBengaliDigits(idx + 1)}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm sm:text-base font-bold text-[#1A1A1A] truncate">{recipe.title}</p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[color:var(--rs-primary)]/10 text-[color:var(--rs-primary)] text-[11px] font-bold">
                              ফ্রি রেসিপি
                            </span>
                            <span className="text-xs text-gray-500">{recipe.cookTime}</span>
                          </div>
                          <p className="font-numeral-bn text-xs text-gray-500 mt-1">
                            {viewedAt ? `দেখা হয়েছে: ${formatTimestampBn(viewedAt)}` : 'আনলক করা ফ্রি রেসিপি'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : activeRecipeTab === 'premium' ? (
              <div className="space-y-3">
                <div className={`${noteCls} bg-[#FFF6DF] text-[#6B5319]`}>
                  <span className="leading-relaxed">
                    যে প্রিমিয়াম রেসিপি একবার আনলক করবেন, ১ মাসের প্ল্যান শেষ হওয়ার পরও সেটি আপনার জন্য সবসময় আনলক থাকবে।
                  </span>
                  {user.role !== 'admin' && (
                    <span className="font-numeral-bn font-bold tabular-nums text-[#9A6E04]">
                      আনলকড: {toBengaliDigits(premiumUnlockedIds.length)} / {toBengaliDigits(premiumQuotaTotal)} টি
                    </span>
                  )}
                </div>

                {premiumRecipeItems.length === 0 ? (
                  <div className={`${emptyCls} space-y-3`}>
                    <p className="text-sm text-gray-500">
                      আপনি এখনো কোনো প্রিমিয়াম রেসিপি আনলক করেননি। প্রো বা স্ট্যান্ডার্ড প্ল্যান নিয়ে প্রিমিয়াম রেসিপি দেখলে তা এখানে চিরস্থায়ীভাবে সংরক্ষিত থাকবে।
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'pricing' })}
                      className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#C69214] hover:bg-[#AE7F0E] text-white text-sm font-bold cursor-pointer"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      প্রো প্ল্যান দেখুন
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {premiumRecipeItems.map(({ recipe, viewedAt }, idx) => {
                      const seenDateLabel = viewedAt ? formatDayMonthBn(viewedAt) : null;
                      return (
                        <div
                          key={recipe.id}
                          onClick={() => onNavigate({ page: 'recipe-detail', id: recipe.id })}
                          className={premiumRowCls}
                        >
                          <div className="relative shrink-0">
                            <img src={recipe.imageUrl} alt={recipe.title} referrerPolicy="no-referrer" className={recipeImgCls} />
                            <span className={`${numBadgeCls} bg-[#C69214]`}>{toBengaliDigits(idx + 1)}</span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm sm:text-base font-bold text-[#1A1A1A] truncate leading-snug">
                              {recipe.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#C69214]/15 text-[#9A6E04] text-[11px] font-bold shrink-0">
                                <Crown className="w-3 h-3 shrink-0" />
                                প্রিমিয়াম
                              </span>
                              {recipe.cookTime && (
                                <span className="inline-flex items-center gap-1 font-numeral-bn text-xs text-gray-500">
                                  <Clock className="w-3 h-3 shrink-0" />
                                  <span>{recipe.cookTime}</span>
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                              <span className="inline-flex items-center gap-1 text-emerald-700 text-[11px] font-bold shrink-0">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                চিরস্থায়ী আনলকড
                              </span>
                              {seenDateLabel && (
                                <span className="inline-flex items-center gap-1 font-numeral-bn text-xs text-gray-500 whitespace-nowrap">
                                  <Eye className="w-3 h-3 shrink-0" />
                                  <span>{seenDateLabel}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : favoriteRecipes.length === 0 ? (
              <div className={emptyCls}>
                <p className="text-sm text-gray-500">
                  এখনো কোনো রেসিপি প্রিয় তালিকায় যোগ করা হয়নি। রেসিপির ছবির ওপর লাভ চিহ্নে ক্লিক করে সংরক্ষণ করুন।
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {favoriteRecipes.map((recipe, idx) => (
                  <div
                    key={recipe.id}
                    onClick={() => onNavigate({ page: 'recipe-detail', id: recipe.id })}
                    className={favoriteRowCls}
                  >
                    <div className="relative shrink-0">
                      <img src={recipe.imageUrl} alt={recipe.title} referrerPolicy="no-referrer" className={recipeImgCls} />
                      <span className={`${numBadgeCls} bg-[color:var(--rs-accent)]`}>{toBengaliDigits(idx + 1)}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm sm:text-base font-bold text-[#1A1A1A] truncate">{recipe.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {recipe.cookTime} · {recipe.isPremium ? 'প্রিমিয়াম' : 'বিনামূল্যে'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Portaled Modals: Always centered on the exact visible mobile/desktop screen */}
      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* Profile Picture 2-Option Action Menu */}
            <AnimatePresence>
              {showPhotoMenu && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed inset-0 h-[100dvh] w-full z-[80] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
                  onClick={() => setShowPhotoMenu(false)}
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 6 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="w-full max-w-xs bg-white rounded-3xl p-4 shadow-2xl border border-gray-100 space-y-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between px-2 pb-1.5 border-b border-gray-100">
                      <span className="text-xs font-bold text-gray-500">প্রোফাইল পিক</span>
                      <button
                        type="button"
                        onClick={() => setShowPhotoMenu(false)}
                        aria-label="বন্ধ করুন"
                        className="p-1 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer active:scale-90 transition-transform duration-150"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setShowPhotoMenu(false);
                        setShowPhotoViewer(true);
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl hover:bg-[#F5F7F5] text-left text-sm font-bold text-[#1A1A1A] transition-all duration-150 active:scale-[0.98] cursor-pointer"
                    >
                      <span className="w-9 h-9 rounded-full bg-[color:var(--rs-primary)]/10 text-[color:var(--rs-primary)] flex items-center justify-center shrink-0">
                        <Eye className="w-4 h-4" />
                      </span>
                      <span>ভিউ প্রোফাইল পিক</span>
                    </button>

                    <label
                      htmlFor={photoInputId}
                      className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl hover:bg-[#F5F7F5] text-left text-sm font-bold text-[#1A1A1A] transition-all duration-150 active:scale-[0.98] cursor-pointer select-none"
                    >
                      <span className="w-9 h-9 rounded-full bg-[#C69214]/15 text-[#9A6E04] flex items-center justify-center shrink-0">
                        <ImageIcon className="w-4 h-4" />
                      </span>
                      <span>প্রোফাইল পিক পরিবর্তন করুন</span>
                    </label>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Selected Photo Preview + Save Modal */}
            <AnimatePresence>
              {pendingPhotoPreview && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed inset-0 h-[100dvh] w-full z-[80] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
                  onClick={() => {
                    if (!uploadingPhoto) setPendingPhotoPreview(null);
                  }}
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 8 }}
                    transition={{ duration: 0.21, ease: [0.22, 1, 0.36, 1] }}
                    className="relative w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl text-center space-y-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => setPendingPhotoPreview(null)}
                      aria-label="বন্ধ করুন"
                      className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 cursor-pointer disabled:opacity-50 active:scale-90 transition-transform duration-150"
                    >
                      <X className="w-4 h-4" />
                    </button>

                    <div>
                      <h3 className="text-base font-bold text-[#1A1A1A]">প্রোফাইল পিক প্রিভিউ</h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        ছবিটি পছন্দ হলে নিচের সেভ বাটনে ক্লিক করুন
                      </p>
                    </div>

                    <div className="flex items-center justify-center py-1">
                      <img
                        src={pendingPhotoPreview}
                        alt="নতুন প্রোফাইল ছবি প্রিভিউ"
                        className="w-48 h-48 sm:w-56 sm:h-56 rounded-full object-cover border-4 border-[color:var(--rs-primary)]/20 shadow-md"
                      />
                    </div>

                    {photoErr && (
                      <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                        {photoErr}
                      </div>
                    )}

                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={handleSavePendingPhoto}
                        className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-sm font-bold cursor-pointer disabled:opacity-60 active:scale-[0.98] transition-all duration-150"
                      >
                        {uploadingPhoto ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" />
                        )}
                        <span>{uploadingPhoto ? 'সেভ হচ্ছে...' : 'সেভ করুন'}</span>
                      </button>

                      <div className="grid grid-cols-2 gap-2">
                        <label
                          htmlFor={photoInputId}
                          className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-bold text-gray-700 cursor-pointer select-none transition-colors ${
                            uploadingPhoto ? 'pointer-events-none opacity-50' : ''
                          }`}
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-[color:var(--rs-primary)]" />
                          <span>অন্য ছবি বাছুন</span>
                        </label>
                        <button
                          type="button"
                          disabled={uploadingPhoto}
                          onClick={() => setPendingPhotoPreview(null)}
                          className="py-2.5 px-3 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-bold text-gray-600 cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          বাতিল করুন
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Profile Picture Lightbox Viewer */}
            <AnimatePresence>
              {showPhotoViewer && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed inset-0 h-[100dvh] w-full z-[80] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
                  onClick={() => setShowPhotoViewer(false)}
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 8 }}
                    transition={{ duration: 0.21, ease: [0.22, 1, 0.36, 1] }}
                    className="relative w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl text-center space-y-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setShowPhotoViewer(false)}
                      aria-label="বন্ধ করুন"
                      className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 cursor-pointer active:scale-90 transition-transform duration-150"
                    >
                      <X className="w-4 h-4" />
                    </button>

                    <h3 className="text-sm font-bold text-[#1A1A1A]">{user.displayName}</h3>

                    <div className="flex items-center justify-center py-2">
                      {user.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.displayName}
                          referrerPolicy="no-referrer"
                          className="w-60 h-60 sm:w-68 sm:h-68 rounded-2xl object-cover border border-gray-200 shadow-md"
                        />
                      ) : (
                        <div className="w-52 h-52 rounded-full bg-[color:var(--rs-primary)] text-white flex items-center justify-center text-6xl font-bold shadow-md">
                          {user.displayName.charAt(0)}
                        </div>
                      )}
                    </div>

                    <label
                      htmlFor={photoInputId}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-xs font-bold cursor-pointer select-none active:scale-[0.98] transition-transform duration-150"
                    >
                      <Camera className="w-4 h-4" />
                      <span>প্রোফাইল পিক পরিবর্তন করুন</span>
                    </label>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </>,
          document.body
        )}
    </section>
  );
};
