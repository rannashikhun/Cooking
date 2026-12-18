import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
} from 'firebase/firestore';
import { SEED_RECIPES } from '../data/seedData';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CheckSquare,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  CornerDownRight,
  Crown,
  Heart,
  House,
  ImagePlus,
  List,
  ListOrdered,
  ShoppingBasket,
  MessageSquare,
  Reply,
  Send,
  Share2,
  Square,
  Star,
  Trash2,
  Users,
  Utensils,
  X,
  ZoomIn,
} from 'lucide-react';
import { db } from '../firebase';
import {
  FREE_RECIPE_LIMIT,
  GUEST_READS_KEY,
  addRecipeComment,
  deleteRecipeComment,
  fetchRecipeContent,
  getRemainingNewPremiumSlots,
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
} from '../services/firestoreService';
import { shareCurrentPage } from '../utils/seoMeta';
import { getRecipeTypographyClass } from '../utils/typography';
import { splitStepTitle } from '../utils/stepTitle';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import type {
  PageRoute,
  Recipe,
  RecipeComment,
  RecipeContent,
  RecipeHistoryEntry,
  SiteSettings,
  SubscriptionPlan,
  UserProfile,
} from '../types';

interface RecipeDetailPageProps {
  recipe: Recipe | undefined;
  allRecipes: Recipe[];
  user: UserProfile | null;
  hasAccess: boolean;
  isFavorite: boolean;
  onToggleFavorite: (recipeId: string) => void;
  onNavigate: (route: PageRoute) => void;
  onRecipeUnlocked?: (unlockedIds: string[]) => void;
  onFreeRecipeUnlocked?: (freeIds: string[]) => void;
  onPremiumRecipeUnlocked?: (premiumIds: string[]) => void;
  onHistoryUpdated?: (history: RecipeHistoryEntry[]) => void;
  onToast?: (msg: string) => void;
  plans: SubscriptionPlan[];
  siteSettings?: SiteSettings;
}

const toBengaliDigits = (val: string | number): string => {
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(val).replace(/\d/g, (d) => digits[Number(d)]);
};

function formatBengaliCommentDate(ts: unknown): string {
  try {
    let date: Date | null = null;
    if (ts instanceof Timestamp) {
      date = ts.toDate();
    } else if (ts && typeof (ts as { toDate?: () => Date }).toDate === 'function') {
      date = (ts as { toDate: () => Date }).toDate();
    }
    if (!date) return 'এইমাত্র';
    return date.toLocaleDateString('bn-BD', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'সাম্প্রতিক';
  }
}

/** Long Bengali date for the desktop meta row; null when the recipe has no real date. */
function formatBengaliPublishDate(ts: unknown): string | null {
  try {
    let date: Date | null = null;
    if (ts instanceof Timestamp) {
      date = ts.toDate();
    } else if (ts && typeof (ts as { toDate?: () => Date }).toDate === 'function') {
      date = (ts as { toDate: () => Date }).toDate();
    }
    if (!date || Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return null;
  }
}

export const RecipeDetailPage: React.FC<RecipeDetailPageProps> = ({
  recipe,
  allRecipes,
  user,
  hasAccess,
  isFavorite,
  onToggleFavorite,
  onNavigate,
  onRecipeUnlocked,
  onFreeRecipeUnlocked,
  onPremiumRecipeUnlocked,
  onHistoryUpdated,
  onToast,
  plans,
  siteSettings,
}) => {
  const recipeFontScopeClass = getRecipeTypographyClass(
    siteSettings?.recipeFontDesktop,
    siteSettings?.recipeFontMobile,
    siteSettings?.recipeFontSizeDesktop,
    siteSettings?.recipeFontSizeMobile
  );
  const [content, setContent] = useState<RecipeContent | null>(null);
  const [locked, setLocked] = useState(false);
  const [lockReason, setLockReason] = useState<
    'premium' | 'plan_expired' | 'quota_basic' | 'quota_paid' | null
  >(null);
  const [loading, setLoading] = useState(false);
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [brokenStepImages, setBrokenStepImages] = useState<Record<number, boolean>>({});
  const [guestTick, setGuestTick] = useState(0);
  const [shareCopied, setShareCopied] = useState(false);

  // Comments & threaded replies state
  const [comments, setComments] = useState<RecipeComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentLoading, setCommentLoading] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [commentImage, setCommentImage] = useState<string | null>(null);
  const [commentImageBusy, setCommentImageBusy] = useState(false);
  const commentFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [replyTarget, setReplyTarget] = useState<{
    targetCommentId: string;
    parentCommentId: string;
    replyToUid: string;
    replyToName: string;
  } | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyLoading, setReplyLoading] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{
    src: string;
    alt: string;
    label?: string;
    caption?: string;
    stepIdx?: number;
  } | null>(null);
  const [lightboxDirection, setLightboxDirection] = useState<'next' | 'prev' | 'fade'>('fade');

  const isAdmin = user?.role === 'admin';
  const paidActive = isPaidPlanActive(user);

  const freeUnlockedIds = useMemo(
    () => getUserFreeUnlockedIds(user, allRecipes),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      user?.uid,
      user?.role,
      user?.subscriptionPlan,
      user?.subscriptionStatus,
      user?.freeUnlockedRecipeIds,
      user?.unlockedRecipeIds,
      allRecipes,
      guestTick,
    ]
  );

  const premiumUnlockedIds = useMemo(
    () => getUserPremiumUnlockedIds(user, allRecipes),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      user?.uid,
      user?.role,
      user?.premiumUnlockedRecipeIds,
      user?.unlockedRecipeIds,
      allRecipes,
    ]
  );

  const premiumQuota = useMemo(
    () => getUserPremiumQuota(user, plans, allRecipes),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      user?.uid,
      user?.role,
      user?.subscriptionPlan,
      user?.subscriptionStatus,
      user?.premiumRecipeQuota,
      user?.premiumUnlockedRecipeIds,
      plans,
      allRecipes,
    ]
  );

  const remainingNewPremium = useMemo(
    () => getRemainingNewPremiumSlots(user, plans, allRecipes),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      user?.uid,
      user?.role,
      user?.subscriptionPlan,
      user?.subscriptionStatus,
      user?.premiumRecipeQuota,
      user?.premiumUnlockedRecipeIds,
      plans,
      allRecipes,
    ]
  );

  const isPermanentlyUnlockedPremium = Boolean(
    recipe?.isPremium && premiumUnlockedIds.includes(recipe.id)
  );

  useEffect(() => {
    if (!recipe) return;
    let active = true;
    let unsubContent: (() => void) | null = null;
    setLoading(true);
    setCheckedIngredients({});
    setBrokenStepImages({});

    const attachLiveContentListener = (
      canReadSeedFallback: boolean,
      fallbackLockReason: 'premium' | 'plan_expired' | 'quota_basic' | 'quota_paid'
    ) => {
      const contentRef = doc(db, 'recipes', recipe.id, 'content', 'detail');
      unsubContent = onSnapshot(
        contentRef,
        (snap) => {
          if (!active) return;
          if (snap.exists()) {
            setContent(snap.data() as RecipeContent);
            setLocked(false);
            setLockReason(null);
          } else {
            const localSeed = SEED_RECIPES.find((r) => r.recipe.id === recipe.id);
            setContent(localSeed ? localSeed.content : null);
            setLocked(false);
            setLockReason(null);
          }
          setLoading(false);
        },
        () => {
          if (!active) return;
          const localSeed = SEED_RECIPES.find((r) => r.recipe.id === recipe.id);
          if (localSeed && canReadSeedFallback) {
            setContent(localSeed.content);
            setLocked(false);
            setLockReason(null);
          } else {
            setContent(null);
            setLocked(true);
            setLockReason(fallbackLockReason);
          }
          setLoading(false);
        }
      );
    };

    const evaluateAccessAndFetch = async () => {
      // 1. Admin always has unlimited access
      if (isAdmin) {
        setLockReason(null);
        const res = await fetchRecipeContent(recipe.id, recipe.isPremium, true);
        if (!active) return;
        setContent(res.content);
        setLocked(res.locked);
        setLoading(false);
        if (!res.locked && user) {
          recordRecipeViewHistory(user.uid, user.viewedHistory || [], recipe.id).then((hist) => {
            if (active) onHistoryUpdated?.(hist);
          });
        }
        attachLiveContentListener(true, 'premium');
        return;
      }

      const isPaidCurrentlyActive = isPaidPlanActive(user);

      // 2. PREMIUM RECIPE ACCESS FLOW
      if (recipe.isPremium) {
        const currentPremiumIds = getUserPremiumUnlockedIds(user, allRecipes);
        const totalPremiumQuota = getUserPremiumQuota(user, plans, allRecipes);
        const alreadyPremiumUnlocked = currentPremiumIds.includes(recipe.id);

        if (alreadyPremiumUnlocked) {
          // Once unlocked, premium recipe remains accessible FOREVER even after 1-month plan expires
          const res = await fetchRecipeContent(recipe.id, true, true);
          if (!active) return;
          if (res.locked) {
            setContent(null);
            setLocked(true);
            setLockReason('premium');
            setLoading(false);
            return;
          }
          setContent(res.content);
          setLocked(false);
          setLockReason(null);
          setLoading(false);
          if (user) {
            recordRecipeViewHistory(user.uid, user.viewedHistory || [], recipe.id).then((hist) => {
              if (active) onHistoryUpdated?.(hist);
            });
          }
          attachLiveContentListener(true, 'premium');
          return;
        }

        // New premium recipe requires an active non-expired paid plan
        if (!isPaidCurrentlyActive || !user) {
          const wasPaidUser = Boolean(
            user && (user.subscriptionPlan === 'standard' || user.subscriptionPlan === 'pro')
          );
          setContent(null);
          setLocked(true);
          setLockReason(wasPaidUser ? 'plan_expired' : 'premium');
          setLoading(false);
          return;
        }

        // Check if user's cumulative premium recipe slots are exhausted
        if (currentPremiumIds.length >= totalPremiumQuota) {
          setContent(null);
          setLocked(true);
          setLockReason('quota_paid');
          setLoading(false);
          notifyProLimitReached(user.uid, totalPremiumQuota).then((sent) => {
            if (sent && active) {
              onToast?.(
                'আপনার প্রো প্ল্যানের রেসিপি লিমিট শেষ হয়েছে! আরও নতুন প্রিমিয়াম রেসিপি দেখতে প্ল্যান আপগ্রেড করুন।'
              );
            }
          });
          return;
        }

        // Unlock this new premium recipe permanently (deduplicated: repeat views never count again)
        const updatedPremiumIds = await recordPremiumRecipeUnlock(
          user.uid,
          currentPremiumIds,
          recipe.id,
          totalPremiumQuota
        );
        if (!active) return;
        onPremiumRecipeUnlocked?.(updatedPremiumIds);

        if (updatedPremiumIds.length >= totalPremiumQuota) {
          notifyProLimitReached(user.uid, totalPremiumQuota).then((sent) => {
            if (sent && active) {
              onToast?.(
                'এই রেসিপিটি আনলক হওয়ার সাথে আপনার প্রো প্ল্যানের কোটা পূর্ণ হয়েছে। আরও দেখতে প্ল্যান আপগ্রেড করুন।'
              );
            }
          });
        }

        const res = await fetchRecipeContent(recipe.id, true, true);
        if (!active) return;
        if (res.locked) {
          setContent(null);
          setLocked(true);
          setLockReason('quota_paid');
          setLoading(false);
          return;
        }

        setContent(res.content);
        setLocked(false);
        setLockReason(null);
        setLoading(false);

        recordRecipeViewHistory(user.uid, user.viewedHistory || [], recipe.id).then((hist) => {
          if (active) onHistoryUpdated?.(hist);
        });

        attachLiveContentListener(true, 'quota_paid');
        return;
      }

      // 3. FREE RECIPE ACCESS FLOW (Strictly up to 10 unique free recipes for all non-admin users, even after plan upgrades)
      const currentFreeIds = getUserFreeUnlockedIds(user, allRecipes);
      const alreadyFreeUnlocked = currentFreeIds.includes(recipe.id);

      if (!alreadyFreeUnlocked && currentFreeIds.length >= FREE_RECIPE_LIMIT) {
        setContent(null);
        setLocked(true);
        setLockReason('quota_basic');
        setLoading(false);
        if (user) {
          notifyFreeLimitReached(user.uid).then((sent) => {
            if (sent && active) {
              onToast?.(
                'আপনার ১০টি ফ্রি রেসিপির লিমিট শেষ হয়েছে! নতুন প্রিমিয়াম রেসিপি দেখতে প্ল্যান কিনুন বা আপগ্রেড করুন।'
              );
            }
          });
        } else {
          onToast?.(
            'আপনার ১০টি ফ্রি রেসিপির লিমিট শেষ হয়েছে! নতুন প্রিমিয়াম রেসিপি দেখতে প্রো প্ল্যান কিনুন।'
          );
        }
        return;
      }

      if (!alreadyFreeUnlocked) {
        if (user) {
          const updatedFreeIds = await recordFreeRecipeUnlock(
            user.uid,
            currentFreeIds,
            recipe.id,
            isPaidCurrentlyActive
          );
          if (!active) return;
          onFreeRecipeUnlocked?.(updatedFreeIds);
          onRecipeUnlocked?.(updatedFreeIds);

          if (updatedFreeIds.length >= FREE_RECIPE_LIMIT) {
            notifyFreeLimitReached(user.uid).then((sent) => {
              if (sent && active) {
                onToast?.(
                  'আপনার ১০টি ফ্রি রেসিপির লিমিট পূর্ণ হয়েছে। (প্ল্যান আপগ্রেড করলে শুধু প্রিমিয়াম রেসিপির কোটা বাড়ে।)'
                );
              }
            });
          }
        } else {
          const nextGuestIds = saveLocalRecipeRead(recipe.id, GUEST_READS_KEY, FREE_RECIPE_LIMIT);
          if (active) setGuestTick((t) => t + 1);
          if (nextGuestIds.length >= FREE_RECIPE_LIMIT) {
            onToast?.(
              'আপনার ১০টি ফ্রি রেসিপির লিমিট পূর্ণ হয়েছে। আরও প্রিমিয়াম রেসিপি দেখতে প্রো প্ল্যান কিনুন।'
            );
          }
        }
      }

      const res = await fetchRecipeContent(recipe.id, false, true);
      if (!active) return;

      if (res.locked) {
        setContent(null);
        setLocked(true);
        setLockReason('quota_basic');
        setLoading(false);
        return;
      }

      setContent(res.content);
      setLocked(false);
      setLockReason(null);
      setLoading(false);

      if (user) {
        recordRecipeViewHistory(user.uid, user.viewedHistory || [], recipe.id).then((hist) => {
          if (active) onHistoryUpdated?.(hist);
        });
      }

      attachLiveContentListener(true, 'quota_basic');
    };

    evaluateAccessAndFetch().catch(() => {
      if (!active) return;
      setContent(null);
      setLocked(true);
      setLockReason(recipe.isPremium && !hasAccess ? 'premium' : 'quota_basic');
      setLoading(false);
    });

    return () => {
      active = false;
      if (unsubContent) unsubContent();
    };
  }, [
    recipe?.id,
    recipe?.isPremium,
    hasAccess,
    isAdmin,
    user?.uid,
    user?.subscriptionPlan,
    user?.subscriptionStatus,
    user?.premiumRecipeQuota,
    plans,
  ]);

  // Real-time comments listener
  useEffect(() => {
    if (!recipe) {
      setComments([]);
      return;
    }
    const q = query(
      collection(db, 'recipes', recipe.id, 'comments'),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setComments(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<RecipeComment, 'id'>),
          }))
        );
      },
      () => {
        setComments([]);
      }
    );
    return () => unsub();
  }, [recipe?.id]);

  // Suggest 4 posts in the same category (fill from other recipes if needed)
  const relatedRecipes = useMemo(() => {
    if (!recipe) return [];
    const sameCategory = allRecipes.filter(
      (r) => r.id !== recipe.id && r.category === recipe.category
    );
    const others = allRecipes.filter(
      (r) => r.id !== recipe.id && r.category !== recipe.category
    );
    return [...sameCategory, ...others].slice(0, 4);
  }, [allRecipes, recipe]);

  const threadedComments = useMemo(() => {
    const parentIds = new Set(comments.filter((c) => !c.parentCommentId).map((c) => c.id));
    const topLevel = comments.filter((c) => !c.parentCommentId || !parentIds.has(c.parentCommentId));
    const repliesByParent: Record<string, RecipeComment[]> = {};
    for (const c of comments) {
      if (c.parentCommentId && parentIds.has(c.parentCommentId)) {
        if (!repliesByParent[c.parentCommentId]) {
          repliesByParent[c.parentCommentId] = [];
        }
        repliesByParent[c.parentCommentId].push(c);
      }
    }
    for (const key of Object.keys(repliesByParent)) {
      repliesByParent[key] = [...repliesByParent[key]].reverse();
    }
    return { topLevel, repliesByParent };
  }, [comments]);

  const stepImageGallery = useMemo(() => {
    if (!recipe || !content) return [];
    const items: Array<{ src: string; alt: string; label: string; caption: string; stepIdx: number }> = [];
    content.steps.forEach((step, idx) => {
      const stepImg = content.stepImages?.[idx]?.trim();
      if (stepImg && !brokenStepImages[idx]) {
        items.push({
          src: stepImg,
          alt: `${recipe.title} — ধাপ ${toBengaliDigits(idx + 1)}`,
          label: `ধাপ ${toBengaliDigits(idx + 1)}`,
          caption: splitStepTitle(step).text,
          stepIdx: idx,
        });
      }
    });
    return items;
  }, [recipe, content, brokenStepImages]);

  const navigateLightboxStep = (direction: 'next' | 'prev') => {
    if (
      !lightboxImage ||
      lightboxImage.stepIdx === undefined ||
      stepImageGallery.length <= 1
    ) {
      return;
    }
    const currentPos = stepImageGallery.findIndex(
      (item) => item.stepIdx === lightboxImage.stepIdx
    );
    if (currentPos === -1) return;
    const delta = direction === 'next' ? 1 : -1;
    const targetPos = (currentPos + delta + stepImageGallery.length) % stepImageGallery.length;
    setLightboxDirection(direction);
    setLightboxImage(stepImageGallery[targetPos]);
  };

  useEffect(() => {
    if (!lightboxImage || lightboxImage.stepIdx === undefined || stepImageGallery.length <= 1) {
      return;
    }
    const currentPos = stepImageGallery.findIndex(
      (item) => item.stepIdx === lightboxImage.stepIdx
    );
    if (currentPos === -1) return;
    const nextItem = stepImageGallery[(currentPos + 1) % stepImageGallery.length];
    const prevItem =
      stepImageGallery[(currentPos - 1 + stepImageGallery.length) % stepImageGallery.length];
    [nextItem, prevItem].forEach((item) => {
      if (item?.src) {
        const preload = new Image();
        preload.referrerPolicy = 'no-referrer';
        preload.src = item.src;
      }
    });
  }, [lightboxImage, stepImageGallery]);

  useEffect(() => {
    if (!lightboxImage) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxImage(null);
      } else if (e.key === 'ArrowRight') {
        navigateLightboxStep('next');
      } else if (e.key === 'ArrowLeft') {
        navigateLightboxStep('prev');
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [lightboxImage, stepImageGallery]);

  // ===== Desktop (lg+) table of contents =====
  const [activeSection, setActiveSection] = useState<string>('rd-ingredients');

  const tocItems = useMemo(() => {
    if (!content) return [] as { id: string; label: string; num?: string }[];
    const items: { id: string; label: string; num?: string }[] = [{ id: 'rd-ingredients', label: 'উপকরণ' }];
    content.steps.forEach((step, idx) => {
      const { title } = splitStepTitle(step);
      const num = toBengaliDigits(idx + 1);
      items.push({
        id: `rd-step-${idx}`,
        // The step number now sits inside the round marker, so the label is just the title.
        label: title || `ধাপ ${num}`,
        num,
      });
    });
    return items;
  }, [content]);

  useEffect(() => {
    if (!tocItems.length) return;
    // The active item is the last section whose top has scrolled past the header line.
    // This also lights up the last step when the reader reaches the bottom of the page.
    let frame = 0;
    const update = () => {
      frame = 0;
      let current = tocItems[0].id;
      for (const item of tocItems) {
        const el = document.getElementById(item.id);
        if (!el || el.offsetParent === null) continue;
        if (el.getBoundingClientRect().top <= 140) current = item.id;
      }
      setActiveSection(current);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [tocItems, locked, loading]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setActiveSection(id);
  };


  const handlePickCommentImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type && !file.type.startsWith('image/')) {
      setCommentError('শুধু ছবি (JPG, PNG, WebP) যোগ করা যাবে।');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setCommentError('ছবিটি অনেক বড় (২০ MB-এর বেশি)। একটু ছোট ছবি দিন।');
      return;
    }
    setCommentError(null);
    setCommentImageBusy(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxWidth: 1280,
        maxHeight: 1280,
        quality: 0.85,
        maxChars: 240000,
      });
      setCommentImage(dataUrl);
    } catch (err) {
      setCommentError(
        err instanceof Error && err.message ? err.message : 'ছবিটি যোগ করা যায়নি। আবার চেষ্টা করুন।'
      );
    } finally {
      setCommentImageBusy(false);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipe || !user) return;
    if (commentText.trim().length < 2 && !commentImage) {
      setCommentError('কমপক্ষে ২ অক্ষরের মন্তব্য লিখুন বা একটি ছবি যোগ করুন।');
      return;
    }
    setCommentError(null);
    setCommentLoading(true);
    try {
      await addRecipeComment(recipe.id, user, commentText, undefined, commentImage || undefined);
      setCommentText('');
      setCommentImage(null);
    } catch {
      setCommentError(
        commentImage
          ? 'ছবিসহ মন্তব্য পোস্ট করা যায়নি। আবার চেষ্টা করুন।'
          : 'মন্তব্য পোস্ট করা যায়নি। আবার চেষ্টা করুন।'
      );
    } finally {
      setCommentLoading(false);
    }
  };

  const openCommentPhoto = (c: RecipeComment) => {
    if (!c.imageUrl) return;
    setLightboxDirection('fade');
    setLightboxImage({
      src: c.imageUrl,
      alt: `${c.authorName}-এর ছবি`,
      label: c.authorName,
      caption: c.text || undefined,
    });
  };

  const renderCommentPhoto = (c: RecipeComment, small = false) =>
    c.imageUrl ? (
      <button
        type="button"
        onClick={() => openCommentPhoto(c)}
        aria-label="ছবিটি বড় করে দেখুন"
        className={`mt-2.5 block overflow-hidden rounded-xl border border-[#E8E0CD] bg-[#F3EDE0] cursor-zoom-in focus-visible:outline-2 focus-visible:outline-[color:var(--rs-primary)] ${
          small ? 'max-w-[200px] sm:max-w-[240px]' : 'max-w-[260px] sm:max-w-[320px]'
        }`}
      >
        <img
          src={c.imageUrl}
          alt={`${c.authorName}-এর ছবি`}
          loading="lazy"
          className={`block w-auto h-auto max-w-full object-cover ${small ? 'max-h-48' : 'max-h-64 sm:max-h-72'}`}
        />
      </button>
    ) : null;

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipe || !user || !replyTarget) return;
    if (replyText.trim().length < 2) {
      setCommentError('কমপক্ষে ২ অক্ষরের রিপ্লাই লিখুন।');
      return;
    }
    setCommentError(null);
    setReplyLoading(true);
    try {
      await addRecipeComment(recipe.id, user, replyText, {
        recipeTitle: recipe.title,
        parentCommentId: replyTarget.parentCommentId,
        replyToUid: replyTarget.replyToUid,
        replyToName: replyTarget.replyToName,
      });
      setReplyText('');
      setReplyTarget(null);
    } catch {
      setCommentError('রিপ্লাই পাঠানো যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setReplyLoading(false);
    }
  };

  if (!recipe) {
    return (
      <section className="font-book-bn max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display-bn text-2xl font-bold text-[#1A1A1A]">
          রেসিপি খুঁজে পাওয়া যায়নি
        </h1>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'recipes' })}
          className="px-5 py-2.5 rounded-xl bg-[color:var(--rs-primary)] text-white text-sm font-bold cursor-pointer"
        >
          সব রেসিপিতে ফিরে যান
        </button>
      </section>
    );
  }

  const paidPlans = plans.filter((p) => p.tier !== 'basic' && p.isActive);

  return (
    <article className={`font-book-bn ${recipeFontScopeClass} max-w-4xl lg:max-w-[1240px] mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 lg:pt-7 lg:pb-12 space-y-6 lg:space-y-10`}>
      {/* ===== DESKTOP (lg and up): breadcrumb ===== */}
      <div className="hidden lg:block">
        {/* Breadcrumb + actions */}
        <div className="flex items-center justify-between gap-6">
          <nav aria-label="ব্রেডক্রাম্ব" className="flex items-center gap-2.5 text-[15px] text-[#3F3F3F] min-w-0">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'home' })}
              className="inline-flex items-center gap-2 hover:text-[#1E7B34] transition-colors cursor-pointer"
            >
              <House className="w-[18px] h-[18px] text-[#1E7B34]" />
              <span>হোম</span>
            </button>
            <ChevronRight className="w-4 h-4 text-[#555] shrink-0" />
            <button
              type="button"
              onClick={() => onNavigate({ page: 'recipes' })}
              className="hover:text-[#1E7B34] transition-colors cursor-pointer"
            >
              রেসিপি
            </button>
            <ChevronRight className="w-4 h-4 text-[#555] shrink-0" />
            <button
              type="button"
              onClick={() => onNavigate({ page: 'category', categoryName: recipe.category })}
              className="hover:text-[#1E7B34] transition-colors cursor-pointer truncate"
            >
              {recipe.category}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {siteSettings?.showRecipeShareButton !== false && (
              <button
                type="button"
                onClick={async () => {
                  const res = await shareCurrentPage({
                    title: recipe.title,
                    text: recipe.subtitle,
                  });
                  if (res === 'copied') {
                    setShareCopied(true);
                    setTimeout(() => setShareCopied(false), 2400);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#DCEBDF] bg-white hover:bg-[#F1F8F2] text-[#2B2B2B] text-sm font-semibold cursor-pointer transition-colors"
              >
                <Share2 className="w-4 h-4 text-[#1E7B34]" />
                <span>{shareCopied ? 'লিংক কপি হয়েছে' : 'শেয়ার করুন'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleFavorite(recipe.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-sm font-semibold cursor-pointer transition-colors ${
                isFavorite
                  ? 'border-[color:var(--rs-accent)]/40 bg-[color:var(--rs-accent)]/8 text-[color:var(--rs-accent)]'
                  : 'border-[#DCEBDF] bg-white hover:bg-[#F1F8F2] text-[#2B2B2B]'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-[color:var(--rs-accent)] text-[color:var(--rs-accent)]' : 'text-[#1E7B34]'}`} />
              <span>{isFavorite ? 'প্রিয় তালিকায় আছে' : 'প্রিয়তে রাখুন'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Desktop: sticky table of contents beside one column that holds the recipe, comments and related recipes */}
      <div className="lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-10 lg:items-start">
          {/* Sticky table of contents */}
          <aside className="hidden lg:block sticky top-28 self-start">
            <div className="rounded-2xl bg-[#F1F7F2] border border-[#E2EFE4] px-6 py-6 max-h-[calc(100vh-8.5rem)] overflow-y-auto">
              <div className="flex items-center gap-2.5 pb-4">
                <List className="w-6 h-6 text-[#1E7B34]" />
                <p className="font-display-bn text-[22px] font-bold text-[#1E7B34]">সূচিপত্র</p>
              </div>
              {!loading && !locked && content ? (
                <ol className="relative">
                  {/* Soft vertical line that joins the bullets, like the reference design */}
                  <span
                    aria-hidden="true"
                    className="absolute left-[13px] top-5 bottom-5 w-px bg-[#C9DDCC]"
                  />
                  {tocItems.map((item) => {
                    const active = activeSection === item.id;
                    return (
                      <li key={item.id} className="relative">
                        <button
                          type="button"
                          onClick={() => scrollToSection(item.id)}
                          className={`group w-full flex items-start gap-3 text-left pl-0 pr-2 py-2 rounded-lg text-[16px] leading-snug transition-colors cursor-pointer ${
                            active
                              ? 'text-[#1E7B34] font-semibold'
                              : 'text-[#2B2B2B] hover:text-[#1E7B34]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`relative z-[1] -mt-[2px] w-[27px] h-[27px] rounded-full shrink-0 flex items-center justify-center ring-4 ring-[#F1F7F2] border text-[13px] font-bold leading-none transition-colors ${
                              active
                                ? 'bg-[#1E7B34] border-[#1E7B34] text-white'
                                : 'bg-white border-[#C9DDCC] text-[#4F6B55] group-hover:border-[#1E7B34] group-hover:text-[#1E7B34]'
                            }`}
                          >
                            {item.num ?? <ShoppingBasket className="w-3.5 h-3.5" strokeWidth={2.2} />}
                          </span>
                          <span className="pt-px">{item.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="text-sm text-[#5B6B5E] leading-relaxed">
                  {loading ? 'লোড হচ্ছে...' : 'রেসিপি খোলা হলে এখানে উপকরণ ও ধাপগুলো দেখা যাবে।'}
                </p>
              )}
            </div>
          </aside>

        <div className="min-w-0 space-y-6 lg:space-y-12">
      {/* ===== MOBILE / TABLET (below lg) RECIPE LAYOUT: unchanged ===== */}
      <div className="lg:hidden space-y-6">
      {/* Top Quiet Diary Navigation Row */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'recipes' })}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#5A5044] hover:text-[color:var(--rs-primary)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>সব রেসিপিতে ফিরুন</span>
        </button>

        <div className="flex items-center gap-2">
          {siteSettings?.showRecipeShareButton !== false && (
            <button
              type="button"
              onClick={async () => {
                const res = await shareCurrentPage({
                  title: recipe.title,
                  text: recipe.subtitle,
                });
                if (res === 'copied') {
                  setShareCopied(true);
                  setTimeout(() => setShareCopied(false), 2400);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2DAC6] bg-[#FCF9F2] hover:bg-[#F5EFE1] text-[#3D352B] text-xs font-bold cursor-pointer transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 text-[color:var(--rs-primary)]" />
              <span>{shareCopied ? 'লিংক কপি হয়েছে' : 'শেয়ার করুন'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleFavorite(recipe.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
              isFavorite
                ? 'border-[color:var(--rs-accent)]/40 bg-[color:var(--rs-accent)]/8 text-[color:var(--rs-accent)]'
                : 'border-[#E2DAC6] bg-[#FCF9F2] hover:bg-[#F5EFE1] text-[#3D352B]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-[color:var(--rs-accent)] text-[color:var(--rs-accent)]' : ''}`} />
            <span>{isFavorite ? 'প্রিয় তালিকায় আছে' : 'প্রিয়তে রাখুন'}</span>
          </button>
        </div>
      </div>

      {/* Main Minimal Diary Sheet */}
      <div className="relative bg-[#FCF9F2] rounded-2xl sm:rounded-3xl border border-[#E4DCC8] shadow-xs overflow-hidden">
        {/* Subtle Vertical Diary Margin Line (Desktop) */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute top-0 bottom-0 left-9 w-px bg-[color:var(--rs-accent)]/15 pointer-events-none"
        />

        <div className="px-4 sm:pl-14 sm:pr-9 py-6 sm:py-8 space-y-6">
          {/* Diary Entry Header: Clean Metadata + Title + Subtitle */}
          <header className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[#6D6254]">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'category', categoryName: recipe.category })}
                className="text-[color:var(--rs-primary)] hover:underline cursor-pointer"
              >
                {recipe.category}
              </button>
              <span aria-hidden="true" className="text-[#C7BFA9]">·</span>
              <span className={recipe.isPremium ? 'text-[#A66E00]' : 'text-[color:var(--rs-primary)]'}>
                {recipe.isPremium ? 'প্রিমিয়াম (১০ টাকা)' : 'বিনামূল্যে'}
              </span>
              <span aria-hidden="true" className="text-[#C7BFA9]">·</span>
              <span>{recipe.cuisine || 'বাঙ্গালি'}</span>
              <span aria-hidden="true" className="text-[#C7BFA9]">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums text-[#4A4136]">
                <Star className="w-3.5 h-3.5 fill-[#E5B83B] text-[#E5B83B]" />
                {toBengaliDigits(recipe.rating.toFixed(1))} ({toBengaliDigits(recipe.ratingCount)})
              </span>
            </div>

            <h1 className="font-recipe-diary-heading rf-diary-title text-[#1F1A14] leading-[1.35] text-balance">
              {recipe.title}
            </h1>

            {recipe.subtitle && (
              <p className="font-recipe-diary rf-diary-subtitle text-[#453C32] leading-[1.9] max-w-2xl whitespace-pre-wrap break-words">
                {recipe.subtitle}
              </p>
            )}
          </header>

          {/* Mounted Hero Photograph (Static, no zoom) */}
          <div className="relative rounded-xl sm:rounded-2xl overflow-hidden bg-[#F3EDE0] border border-[#E4DCC8]">
            <img
              src={recipe.imageUrl}
              alt={recipe.title}
              referrerPolicy="no-referrer"
              loading="eager"
              decoding="async"
              className="w-full h-44 sm:h-56 md:h-64 object-cover block"
            />
          </div>

          {/* Minimal Ruled Recipe Summary Strip */}
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3.5 border-y border-[#E8E0CD] text-sm">
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-[color:var(--rs-primary)] shrink-0" />
              <div>
                <dt className="text-[11px] text-[#7A6F60]">রান্নার সময়</dt>
                <dd className="font-semibold text-[#1F1A14]">{recipe.cookTime}</dd>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-[color:var(--rs-accent)] shrink-0" />
              <div>
                <dt className="text-[11px] text-[#7A6F60]">পরিবেশন</dt>
                <dd className="font-semibold text-[#1F1A14]">{recipe.servings || '৪ জন'}</dd>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <ChefHat className="w-4 h-4 text-[#B8860B] shrink-0" />
              <div>
                <dt className="text-[11px] text-[#7A6F60]">কঠিন্য</dt>
                <dd className="font-semibold text-[#1F1A14]">{recipe.difficulty}</dd>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Star className="w-4 h-4 fill-[#E5B83B] text-[#E5B83B] shrink-0" />
              <div>
                <dt className="text-[11px] text-[#7A6F60]">পাঠক রেটিং</dt>
                <dd className="font-semibold text-[#1F1A14] tabular-nums">
                  {toBengaliDigits(recipe.rating.toFixed(1))} ({toBengaliDigits(recipe.ratingCount)})
                </dd>
              </div>
            </div>
          </dl>

          {/* Quota Status Line for Non-Admins */}
          {!isAdmin && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#F5EFE1]/80 border border-[#E6DEC8] text-xs text-[#4A4136]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {recipe.isPremium ? (
                  <>
                    <span>
                      প্রিমিয়াম কোটা:{' '}
                      <strong className="text-[color:var(--rs-primary)] tabular-nums">
                        {toBengaliDigits(premiumUnlockedIds.length)} / {toBengaliDigits(premiumQuota)}টি
                      </strong>{' '}
                      আনলকড
                      {paidActive && (
                        <> (বাকি {toBengaliDigits(remainingNewPremium)}টি)</>
                      )}
                    </span>
                    {isPermanentlyUnlockedPremium && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-[color:var(--rs-primary)] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        চিরস্থায়ী আনলকড
                      </span>
                    )}
                  </>
                ) : (
                  <span>
                    ফ্রি রেসিপি কোটা:{' '}
                    <strong className="text-[color:var(--rs-primary)] tabular-nums">
                      {toBengaliDigits(Math.min(freeUnlockedIds.length, FREE_RECIPE_LIMIT))} /{' '}
                      {toBengaliDigits(FREE_RECIPE_LIMIT)}টি
                    </strong>{' '}
                    দেখা হয়েছে
                    {paidActive ? (
                      <>
                        {' '}· প্রিমিয়াম বাকি{' '}
                        <strong className="text-[color:var(--rs-accent)] tabular-nums">
                          {toBengaliDigits(remainingNewPremium)}টি
                        </strong>
                      </>
                    ) : (
                      ' (একই রেসিপি বারবার দেখলেও ১ বারই গণনা হয়)'
                    )}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'pricing' })}
                className="font-bold text-[color:var(--rs-accent)] hover:underline cursor-pointer"
              >
                {paidActive ? 'কোটা বাড়ান / আপগ্রেড →' : 'প্রো প্ল্যান নিন →'}
              </button>
            </div>
          )}

          {loading && (
            <div className="py-12 text-center text-sm text-[#7A6F60]">
              ডায়েরীর পাতা লোড হচ্ছে...
            </div>
          )}

          {/* Lock Screen: Premium OR Expired Plan OR Free/Pro Quota Reached */}
          {!loading && locked && (
            <div className="rounded-2xl border border-[color:var(--rs-gold)]/50 bg-[#FFFDF6] p-6 sm:p-9 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-full bg-[#E5B83B]/20 text-[#9A6E04] flex items-center justify-center">
                <Crown className="w-6 h-6" />
              </div>
              <h2 className="font-display-bn text-xl sm:text-2xl font-bold text-[#1F1A14]">
                {lockReason === 'quota_basic'
                  ? 'আপনার ১০টি ফ্রি রেসিপির লিমিট শেষ হয়েছে'
                  : lockReason === 'quota_paid'
                    ? 'আপনার প্রো প্ল্যানের প্রিমিয়াম রেসিপি লিমিট পূর্ণ হয়েছে'
                    : lockReason === 'plan_expired'
                      ? 'আপনার ১ মাসের প্ল্যানের মেয়াদ শেষ হয়েছে'
                      : 'এটি একটি প্রিমিয়াম রেসিপি'}
              </h2>
              <p className="text-sm text-[#5A5044] max-w-md mx-auto leading-relaxed">
                {lockReason === 'quota_basic'
                  ? 'প্রতিটি অ্যাকাউন্ট থেকে সর্বোচ্চ ১০টি ফ্রি রেসিপি দেখা যায় (আগে দেখা ফ্রি রেসিপিগুলো সবসময় খোলা থাকবে)। প্ল্যান আপগ্রেড করলে শুধু প্রিমিয়াম রেসিপির কোটা বৃদ্ধি পায়—নতুন প্রিমিয়াম রেসিপি দেখতে স্ট্যান্ডার্ড বা প্রো প্ল্যান বেছে নিন।'
                  : lockReason === 'quota_paid'
                    ? 'আপনার কেনা প্ল্যানের নির্ধারিত সব প্রিমিয়াম রেসিপি দেখা হয়ে গেছে। আরও নতুন প্রিমিয়াম রেসিপি আনলক করতে একাধিকবার প্ল্যান আপগ্রেড করতে পারবেন। আগে দেখা প্রিমিয়াম রেসিপিগুলো আপনার প্রোফাইলে সবসময় আনলক থাকবে!'
                    : lockReason === 'plan_expired'
                      ? 'আপনার ১ মাসের প্ল্যানের মেয়াদ শেষ হয়ে গেছে। নতুন প্রিমিয়াম রেসিপি আনলক করতে প্ল্যান রিনিউ করুন। তবে আগে দেখা প্রিমিয়াম রেসিপিগুলো সবসময় আনলক থাকবে।'
                      : 'এই প্রিমিয়াম রেসিপিটি আনলক করতে স্ট্যান্ডার্ড বা প্রো প্ল্যান নিন। একবার যে প্রিমিয়াম রেসিপি দেখবেন সেটি ১ মাসের মেয়াদ শেষ হলেও আপনার জন্য সবসময় আনলক থাকবে!'}
              </p>

              {lockReason === 'quota_basic' && paidActive && remainingNewPremium > 0 && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'recipes' })}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                  >
                    আপনার বাকি {toBengaliDigits(remainingNewPremium)}টি প্রিমিয়াম রেসিপি দেখুন →
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 max-w-lg mx-auto">
                {paidPlans.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => onNavigate({ page: 'checkout', planId: plan.id })}
                    className={`p-4 rounded-xl text-left border transition-all cursor-pointer ${
                      plan.tier === 'pro'
                        ? 'border-[color:var(--rs-accent)] bg-[color:var(--rs-accent)] text-white hover:bg-[#9E221F]'
                        : 'border-[color:var(--rs-gold)] bg-[color:var(--rs-gold)] text-[#1A1A1A] hover:bg-[#C39212]'
                    }`}
                  >
                    <p className="text-base font-bold">{plan.name} প্ল্যান (১ মাস)</p>
                    <p className="text-xs opacity-90 mt-0.5 tabular-nums">
                      {plan.priceLabel} · {toBengaliDigits(plan.recipeLimit || (plan.tier === 'pro' ? 25 : 10))}টি প্রিমিয়াম রেসিপি
                    </p>
                    <p className="text-xs font-bold underline mt-2">
                      {lockReason === 'plan_expired'
                        ? 'প্ল্যান রিনিউ করুন →'
                        : lockReason === 'quota_paid'
                          ? 'প্ল্যান আপগ্রেড করুন →'
                          : 'প্ল্যান কিনুন →'}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Diary Body: Ingredients (Side-by-Side Above) + Full-Width Step-by-Step Diary Entries */}
          {!loading && !locked && content && (
            <div className="space-y-8 pt-1">
              {/* 01. Ingredients Checklist Section (Side-by-Side Above Steps) */}
              <section className="space-y-3.5">
                <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-dashed border-[#DFD6C0]">
                  <h2 className="font-recipe-diary-heading rf-diary-section-title text-[#1F1A14]">
                    প্রয়োজনীয় উপকরণ
                  </h2>
                  <span className="font-sans text-xs font-medium text-[#7A6F60] tabular-nums">
                    মোট {toBengaliDigits(content.ingredients.length)}টি উপকরণ
                  </span>
                </div>

                <ul className="flex flex-wrap gap-2 sm:gap-2.5">
                  {content.ingredients.map((item, idx) => {
                    const checked = Boolean(checkedIngredients[idx]);
                    return (
                      <li key={idx}>
                        <button
                          type="button"
                          onClick={() =>
                            setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          className={`inline-flex items-start gap-2 text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                            checked
                              ? 'bg-[#EEF5EF] border-[color:var(--rs-primary)]/30'
                              : 'bg-[#F6F1E4]/75 hover:bg-[#EFE8D5] border-[#E4DCC8]'
                          }`}
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-[color:var(--rs-primary)] shrink-0 mt-1" />
                          ) : (
                            <Square className="w-4 h-4 text-[#8C8070] shrink-0 mt-1" />
                          )}
                          <span
                            className={`font-recipe-diary rf-diary-ingredient leading-snug ${
                              checked ? 'line-through text-[#8C8070]' : 'text-[#241E17]'
                            }`}
                          >
                            {item}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* 02. Full-Width Diary Step-by-Step Instructions */}
              <section className="space-y-5">
                <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-dashed border-[#DFD6C0]">
                  <h2 className="font-recipe-diary-heading rf-diary-section-title text-[#1F1A14]">
                    প্রস্তুত প্রণালী (ধাপে ধাপে)
                  </h2>
                  <span className="font-sans text-xs font-medium text-[#7A6F60] tabular-nums">
                    {toBengaliDigits(content.steps.length)}টি ধাপ
                  </span>
                </div>

                <ol className="divide-y divide-dashed divide-[#E3DBC6]">
                  {content.steps.map((rawStep, idx) => {
                    const step = splitStepTitle(rawStep).text;
                    const stepImg = content.stepImages?.[idx]?.trim();
                    const showStepImg = Boolean(stepImg && !brokenStepImages[idx]);

                    return (
                      <li
                        key={idx}
                        className="py-6 first:pt-2 last:pb-2 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-recipe-diary-heading text-base sm:text-lg tracking-wide text-[color:var(--rs-primary)] tabular-nums">
                            ধাপ {toBengaliDigits(idx + 1)}
                          </span>
                        </div>

                        {showStepImg && (
                          <button
                            type="button"
                            onClick={() => {
                              setLightboxDirection('fade');
                              setLightboxImage({
                                src: stepImg!,
                                alt: `${recipe.title} — ধাপ ${toBengaliDigits(idx + 1)}`,
                                label: `ধাপ ${toBengaliDigits(idx + 1)}`,
                                caption: step,
                                stepIdx: idx,
                              });
                            }}
                            aria-label={`ধাপ ${toBengaliDigits(idx + 1)} ছবি বড় করে দেখুন`}
                            className="group relative block w-full rounded-xl overflow-hidden border border-[#E4DCC8] bg-[#F3EDE0] cursor-zoom-in text-left focus-visible:outline-2 focus-visible:outline-[color:var(--rs-primary)]"
                          >
                            <img
                              src={stepImg}
                              alt={`${recipe.title} — ধাপ ${toBengaliDigits(idx + 1)}`}
                              referrerPolicy="no-referrer"
                              loading="eager"
                              decoding="async"
                              onError={() =>
                                setBrokenStepImages((prev) => ({ ...prev, [idx]: true }))
                              }
                              className="w-full aspect-video sm:aspect-auto sm:h-56 md:h-64 object-cover block transition-transform duration-300 group-hover:scale-[1.012]"
                            />
                            <span className="font-sans absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 group-hover:bg-black/75 text-white text-[11px] font-semibold backdrop-blur-xs shadow-sm transition-colors">
                              <ZoomIn className="w-3 h-3" />
                              <span>ভিউ</span>
                            </span>
                          </button>
                        )}

                        <p className="font-recipe-diary rf-diary-step font-normal text-[#241E17] bg-[repeating-linear-gradient(transparent,transparent_33px,#EFE8D6_34px)] whitespace-pre-wrap break-words">
                          {step}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </section>

              {/* Chef's Diary Postscript Note */}
              {content.chefTip && (
                <aside className="p-5 sm:p-6 rounded-2xl bg-[#F1F6EF] border border-[color:var(--rs-primary)]/20 space-y-1.5">
                  <p className="font-recipe-diary-heading text-base text-[color:var(--rs-primary)]">শেফের বিশেষ টিপস</p>
                  <p className="font-recipe-diary rf-diary-tip text-[#241E17] leading-[1.9] whitespace-pre-wrap break-words">
                    {content.chefTip}
                  </p>
                </aside>
              )}
            </div>
          )}
        </div>
      </div>

      </div>

      {/* ===== DESKTOP (lg and up) main column ===== */}
      <div className="hidden lg:block min-w-0 space-y-7">
            <header className="space-y-3.5">
              <h1 className="font-recipe-diary-heading text-[calc(46px*var(--rf-scale,1))] font-bold text-[#161616] leading-[1.3] text-balance">
                {recipe.title}
              </h1>
              {recipe.subtitle && (
                <p className="font-recipe-diary text-[calc(19px*var(--rf-scale,1))] text-[#3A3A3A] leading-[1.8] whitespace-pre-wrap break-words">
                  {recipe.subtitle}
                </p>
              )}
            </header>

            {/* Hero image with a quick-info card beside it */}
            <div className="flex items-stretch gap-6">
              <div className="relative flex-1 min-w-0 max-w-[600px] rounded-2xl overflow-hidden bg-[#F1F4F1]">
                <img
                  src={recipe.imageUrl}
                  alt={recipe.title}
                  referrerPolicy="no-referrer"
                  loading="eager"
                  decoding="async"
                  className="w-full aspect-video object-cover block"
                />
                <span
                  className={`absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[13px] font-bold shadow-[0_2px_10px_rgba(0,0,0,0.18)] ${
                    recipe.isPremium ? 'bg-[#E5B83B] text-[#3A2A00]' : 'bg-[#1E7B34] text-white'
                  }`}
                >
                  {recipe.isPremium && <Crown className="w-3.5 h-3.5" />}
                  {recipe.isPremium ? 'প্রিমিয়াম' : 'বিনামূল্যে'}
                </span>
              </div>
              <aside className="w-[230px] shrink-0 flex flex-col rounded-2xl bg-[#F1F7F2] border border-[#E2EFE4] px-5 py-5">
                <p className="font-display-bn text-[18px] font-bold text-[#1E7B34] pb-3 border-b border-dashed border-[#CFE3D3]">
                  এক নজরে
                </p>
                <ul className="flex-1 py-2 space-y-0.5 text-[15px] text-[#2B2B2B]">
                  {recipe.cookTime && (
                    <li className="flex items-center gap-2.5 py-1.5">
                      <Clock className="w-[18px] h-[18px] text-[#1E7B34] shrink-0" />
                      <span>রান্নার সময়: {recipe.cookTime}</span>
                    </li>
                  )}
                  <li className="flex items-center gap-2.5 py-1.5">
                    <Utensils className="w-[18px] h-[18px] text-[#1E7B34] shrink-0" />
                    <span>পরিবেশন: {recipe.servings || '৪ জন'}</span>
                  </li>
                  {recipe.difficulty && (
                    <li className="flex items-center gap-2.5 py-1.5">
                      <ChefHat className="w-[18px] h-[18px] text-[#1E7B34] shrink-0" />
                      <span>কাঠিন্য: {recipe.difficulty}</span>
                    </li>
                  )}
                  {!loading && !locked && content && (
                    <>
                      <li className="flex items-center gap-2.5 py-1.5">
                        <ShoppingBasket className="w-[18px] h-[18px] text-[#1E7B34] shrink-0" />
                        <span>উপকরণ: {toBengaliDigits(content.ingredients.length)}টি</span>
                      </li>
                      <li className="flex items-center gap-2.5 py-1.5">
                        <ListOrdered className="w-[18px] h-[18px] text-[#1E7B34] shrink-0" />
                        <span>ধাপ: {toBengaliDigits(content.steps.length)}টি</span>
                      </li>
                    </>
                  )}
                </ul>
                {!loading && !locked && content && content.steps.length > 0 && (
                  <button
                    type="button"
                    onClick={() => scrollToSection('rd-step-0')}
                    className="mt-2 w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1E7B34] hover:bg-[#17632A] text-white text-[15px] font-bold cursor-pointer transition-colors"
                  >
                    রান্না শুরু করুন
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </aside>
            </div>

            {/* Quota status for non-admins */}
            {!isAdmin && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 rounded-xl bg-[#F6FAF6] border border-[#E2EFE4] text-sm text-[#3F3F3F]">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {recipe.isPremium ? (
                    <>
                      <span>
                        প্রিমিয়াম কোটা:{' '}
                        <strong className="text-[#1E7B34] tabular-nums">
                          {toBengaliDigits(premiumUnlockedIds.length)} / {toBengaliDigits(premiumQuota)}টি
                        </strong>{' '}
                        আনলকড
                        {paidActive && <> (বাকি {toBengaliDigits(remainingNewPremium)}টি)</>}
                      </span>
                      {isPermanentlyUnlockedPremium && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-[#1E7B34] font-bold text-xs">
                          <CheckCircle2 className="w-3 h-3" />
                          চিরস্থায়ী আনলকড
                        </span>
                      )}
                    </>
                  ) : (
                    <span>
                      ফ্রি রেসিপি কোটা:{' '}
                      <strong className="text-[#1E7B34] tabular-nums">
                        {toBengaliDigits(Math.min(freeUnlockedIds.length, FREE_RECIPE_LIMIT))} /{' '}
                        {toBengaliDigits(FREE_RECIPE_LIMIT)}টি
                      </strong>{' '}
                      দেখা হয়েছে
                      {paidActive ? (
                        <>
                          {' '}· প্রিমিয়াম বাকি{' '}
                          <strong className="text-[color:var(--rs-accent)] tabular-nums">
                            {toBengaliDigits(remainingNewPremium)}টি
                          </strong>
                        </>
                      ) : (
                        ' (একই রেসিপি বারবার দেখলেও ১ বারই গণনা হয়)'
                      )}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'pricing' })}
                  className="font-bold text-[color:var(--rs-accent)] hover:underline cursor-pointer"
                >
                  {paidActive ? 'কোটা বাড়ান / আপগ্রেড →' : 'প্রো প্ল্যান নিন →'}
                </button>
              </div>
            )}

            {loading && (
              <div className="py-12 text-center text-sm text-[#666]">রেসিপি লোড হচ্ছে...</div>
            )}

            {/* Lock screen */}
            {!loading && locked && (
              <div className="rounded-2xl border border-[color:var(--rs-gold)]/50 bg-[#FFFDF6] p-9 text-center space-y-4">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#E5B83B]/20 text-[#9A6E04] flex items-center justify-center">
                  <Crown className="w-6 h-6" />
                </div>
                <h2 className="font-display-bn text-2xl font-bold text-[#1F1A14]">
                  {lockReason === 'quota_basic'
                    ? 'আপনার ১০টি ফ্রি রেসিপির লিমিট শেষ হয়েছে'
                    : lockReason === 'quota_paid'
                      ? 'আপনার প্রো প্ল্যানের প্রিমিয়াম রেসিপি লিমিট পূর্ণ হয়েছে'
                      : lockReason === 'plan_expired'
                        ? 'আপনার ১ মাসের প্ল্যানের মেয়াদ শেষ হয়েছে'
                        : 'এটি একটি প্রিমিয়াম রেসিপি'}
                </h2>
                <p className="text-sm text-[#5A5044] max-w-md mx-auto leading-relaxed">
                  {lockReason === 'quota_basic'
                    ? 'প্রতিটি অ্যাকাউন্ট থেকে সর্বোচ্চ ১০টি ফ্রি রেসিপি দেখা যায় (আগে দেখা ফ্রি রেসিপিগুলো সবসময় খোলা থাকবে)। প্ল্যান আপগ্রেড করলে শুধু প্রিমিয়াম রেসিপির কোটা বৃদ্ধি পায়—নতুন প্রিমিয়াম রেসিপি দেখতে স্ট্যান্ডার্ড বা প্রো প্ল্যান বেছে নিন।'
                    : lockReason === 'quota_paid'
                      ? 'আপনার কেনা প্ল্যানের নির্ধারিত সব প্রিমিয়াম রেসিপি দেখা হয়ে গেছে। আরও নতুন প্রিমিয়াম রেসিপি আনলক করতে একাধিকবার প্ল্যান আপগ্রেড করতে পারবেন। আগে দেখা প্রিমিয়াম রেসিপিগুলো আপনার প্রোফাইলে সবসময় আনলক থাকবে!'
                      : lockReason === 'plan_expired'
                        ? 'আপনার ১ মাসের প্ল্যানের মেয়াদ শেষ হয়ে গেছে। নতুন প্রিমিয়াম রেসিপি আনলক করতে প্ল্যান রিনিউ করুন। তবে আগে দেখা প্রিমিয়াম রেসিপিগুলো সবসময় আনলক থাকবে।'
                        : 'এই প্রিমিয়াম রেসিপিটি আনলক করতে স্ট্যান্ডার্ড বা প্রো প্ল্যান নিন। একবার যে প্রিমিয়াম রেসিপি দেখবেন সেটি ১ মাসের মেয়াদ শেষ হলেও আপনার জন্য সবসময় আনলক থাকবে!'}
                </p>
                {lockReason === 'quota_basic' && paidActive && remainingNewPremium > 0 && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'recipes' })}
                      className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-sm font-bold cursor-pointer transition-colors"
                    >
                      আপনার বাকি {toBengaliDigits(remainingNewPremium)}টি প্রিমিয়াম রেসিপি দেখুন →
                    </button>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3 pt-2 max-w-lg mx-auto">
                  {paidPlans.map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => onNavigate({ page: 'checkout', planId: plan.id })}
                      className={`p-4 rounded-xl text-left border transition-all cursor-pointer ${
                        plan.tier === 'pro'
                          ? 'border-[color:var(--rs-accent)] bg-[color:var(--rs-accent)] text-white hover:bg-[#9E221F]'
                          : 'border-[color:var(--rs-gold)] bg-[color:var(--rs-gold)] text-[#1A1A1A] hover:bg-[#C39212]'
                      }`}
                    >
                      <p className="text-base font-bold">{plan.name} প্ল্যান (১ মাস)</p>
                      <p className="text-xs opacity-90 mt-0.5 tabular-nums">
                        {plan.priceLabel} · {toBengaliDigits(plan.recipeLimit || (plan.tier === 'pro' ? 25 : 10))}টি প্রিমিয়াম রেসিপি
                      </p>
                      <p className="text-xs font-bold underline mt-2">
                        {lockReason === 'plan_expired'
                          ? 'প্ল্যান রিনিউ করুন →'
                          : lockReason === 'quota_paid'
                            ? 'প্ল্যান আপগ্রেড করুন →'
                            : 'প্ল্যান কিনুন →'}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Ingredients under the photo, then the steps one below the other */}
            {!loading && !locked && content && (
              <div className="space-y-12 pt-1">
                <section id="rd-ingredients" className="scroll-mt-28 space-y-4">
                  <h2 className="flex items-center gap-3 font-recipe-diary-heading text-[calc(26px*var(--rf-scale,1))] font-bold text-[#161616]">
                    <span aria-hidden="true" className="w-[5px] h-7 rounded-full bg-[#1E7B34]" />
                    উপকরণ
                    <span className="ml-1 px-2.5 py-0.5 rounded-full bg-[#E8F5EA] text-[#1E7B34] text-[14px] font-semibold tabular-nums">
                      {toBengaliDigits(content.ingredients.length)}টি
                    </span>
                  </h2>
                  <ul className="grid grid-cols-2 gap-x-10 rounded-2xl border border-[#E6EEE7] bg-white px-6 py-1.5">
                    {content.ingredients.map((item, idx) => {
                      const checked = Boolean(checkedIngredients[idx]);
                      const total = content.ingredients.length;
                      const inLastRow = idx >= total - (total % 2 === 0 ? 2 : 1);
                      const sepAt = item.search(/\s[—–-]\s/);
                      const name = sepAt > 0 ? item.slice(0, sepAt).trim() : item;
                      const qty = sepAt > 0 ? item.slice(sepAt).replace(/^\s[—–-]\s/, '').trim() : '';
                      return (
                        <li key={idx} className={inLastRow ? '' : 'border-b border-dashed border-[#E3ECE5]'}>
                          <button
                            type="button"
                            onClick={() =>
                              setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                            }
                            title={checked ? 'আবার না-নেওয়া হিসেবে দেখান' : 'নেওয়া হয়েছে হিসেবে দাগ দিন'}
                            className="w-full flex items-center gap-3 text-left py-3 cursor-pointer group"
                          >
                            <span
                              aria-hidden="true"
                              className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center border-[1.5px] transition-colors ${
                                checked
                                  ? 'bg-[#1E7B34] border-[#1E7B34] text-white'
                                  : 'border-[#B9D3BF] text-transparent group-hover:border-[#1E7B34]'
                              }`}
                            >
                              <Check className="w-3 h-3" strokeWidth={3} />
                            </span>
                            <span
                              className={`flex-1 min-w-0 font-recipe-diary text-[calc(17px*var(--rf-scale,1))] leading-snug ${
                                checked ? 'line-through text-[#9AA39C]' : 'text-[#222] group-hover:text-[#1E7B34]'
                              }`}
                            >
                              {name}
                            </span>
                            {qty && (
                              <span
                                className={`shrink-0 max-w-[45%] text-right font-recipe-diary text-[calc(15px*var(--rf-scale,1))] leading-snug ${
                                  checked ? 'line-through text-[#B3BAB4]' : 'text-[#6B7A6E]'
                                }`}
                              >
                                {qty}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                <div className="space-y-5">
                  <h2 className="flex items-center gap-3 font-recipe-diary-heading text-[calc(26px*var(--rf-scale,1))] font-bold text-[#161616]">
                    <span aria-hidden="true" className="w-[5px] h-7 rounded-full bg-[#1E7B34]" />
                    রান্নার ধাপ
                    <span className="ml-1 px-2.5 py-0.5 rounded-full bg-[#E8F5EA] text-[#1E7B34] text-[14px] font-semibold tabular-nums">
                      {toBengaliDigits(content.steps.length)}টি
                    </span>
                  </h2>
                {content.steps.map((rawStep, idx) => {
                  const { title: stepTitle, text: step } = splitStepTitle(rawStep);
                  const stepImg = content.stepImages?.[idx]?.trim();
                  const showStepImg = Boolean(stepImg && !brokenStepImages[idx]);
                  const stepNo = toBengaliDigits(idx + 1);
                  return (
                    <section
                      key={idx}
                      id={`rd-step-${idx}`}
                      className={`scroll-mt-28 rounded-2xl border border-[#E6EEE7] bg-white p-5 transition-shadow duration-300 hover:shadow-[0_8px_28px_rgba(30,123,52,0.09)] ${
                        showStepImg ? 'grid grid-cols-[280px_minmax(0,1fr)] gap-7 items-start' : ''
                      }`}
                    >
                      {/* Step photo on the left, in its real proportions */}
                      {showStepImg && (
                        <button
                          type="button"
                          onClick={() => {
                            setLightboxDirection('fade');
                            setLightboxImage({
                              src: stepImg!,
                              alt: `${recipe.title} — ধাপ ${stepNo}`,
                              label: `ধাপ ${stepNo}`,
                              caption: step,
                              stepIdx: idx,
                            });
                          }}
                          aria-label={`ধাপ ${stepNo} ছবি বড় করে দেখুন`}
                          className="group relative justify-self-start max-w-full rounded-xl overflow-hidden bg-[#F1F4F1] cursor-zoom-in"
                        >
                          <img
                            src={stepImg}
                            alt={`${recipe.title} — ধাপ ${stepNo}`}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            onError={() => setBrokenStepImages((prev) => ({ ...prev, [idx]: true }))}
                            className="block w-auto h-auto max-w-full max-h-[300px] transition-transform duration-300 group-hover:scale-[1.02]"
                          />
                          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/55 group-hover:bg-black/75 text-white text-[11px] font-semibold transition-colors">
                            <ZoomIn className="w-3 h-3" />
                            <span>বড় করে দেখুন</span>
                          </span>
                        </button>
                      )}

                      {/* Number, title and text on the right */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-3.5">
                          <span
                            aria-hidden="true"
                            className="w-10 h-10 shrink-0 rounded-full bg-[#E8F5EA] text-[#1E7B34] ring-1 ring-[#CFE3D3] flex items-center justify-center font-display-bn text-[18px] font-bold tabular-nums"
                          >
                            {stepNo}
                          </span>
                          <div className="min-w-0">
                            <h3 className="font-recipe-diary-heading text-[calc(22px*var(--rf-scale,1))] font-bold text-[#161616] leading-snug">
                              {stepTitle || `ধাপ ${stepNo}`}
                            </h3>
                          </div>
                        </div>
                        <p className="mt-4 pt-4 border-t border-dashed border-[#DCE9DE] font-recipe-diary text-[calc(17.5px*var(--rf-scale,1))] leading-[1.85] text-[#2A2A2A] whitespace-pre-wrap break-words">
                          {step}
                        </p>
                      </div>
                    </section>
                  );
                })}
                </div>

                {content.chefTip && (
                  <aside id="rd-tip" className="scroll-mt-28 p-6 rounded-2xl bg-[#F1F7F2] border border-[#E2EFE4] space-y-2">
                    <p className="flex items-center gap-3 font-recipe-diary-heading text-[calc(22px*var(--rf-scale,1))] font-bold text-[#1E7B34]">
                      <span aria-hidden="true" className="w-[5px] h-6 rounded-full bg-[#1E7B34]" />
                      শেফের বিশেষ টিপস
                    </p>
                    <p className="font-recipe-diary text-[calc(17px*var(--rf-scale,1))] text-[#222] leading-[1.85] whitespace-pre-wrap break-words">
                      {content.chefTip}
                    </p>
                  </aside>
                )}
              </div>
            )}
      </div>

      {/* COMMENTS SECTION BELOW DIARY SHEET */}
      <section id="rd-comments" className="scroll-mt-28 bg-[#FCF9F2] rounded-2xl sm:rounded-3xl border border-[#E4DCC8] p-5 sm:p-7 space-y-5 lg:bg-white lg:border-[#E2EFE4]">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashed border-[#E4DCC8]">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4.5 h-4.5 text-[color:var(--rs-primary)]" />
            <h2 className="font-display-bn text-lg sm:text-xl font-bold text-[#1F1A14]">
              মন্তব্য ও মতামত ({toBengaliDigits(comments.length)})
            </h2>
          </div>
        </div>

        {!user ? (
          <div className="p-4 rounded-xl bg-[#F5EFE1]/70 border border-[#E4DCC8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#4A4136]">
              এই রেসিপি সম্পর্কে মন্তব্য করতে অনুগ্রহ করে লগইন করুন।
            </p>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'login' })}
              className="px-4 py-2 rounded-xl bg-[color:var(--rs-primary)] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              লগইন করুন
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitComment} className="space-y-3">
            <textarea
              rows={3}
              maxLength={1000}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="রেসিপিটি কেমন লাগলো, প্রশ্ন থাকলে লিখুন, বা আপনার বানানো রান্নার ছবি দিন..."
              className="w-full px-4 py-3 text-sm bg-white/90 border border-[#DFD6C0] rounded-xl focus:outline-none focus:border-[color:var(--rs-primary)]"
            />
            {(commentImage || commentImageBusy) && (
              <div className="relative inline-block">
                {commentImage ? (
                  <img
                    src={commentImage}
                    alt="যে ছবিটি যোগ করেছেন"
                    className="block h-24 w-24 sm:h-28 sm:w-28 rounded-xl object-cover border border-[#E4DCC8]"
                  />
                ) : (
                  <div className="h-24 w-24 sm:h-28 sm:w-28 rounded-xl border border-dashed border-[#DFD6C0] bg-white/70 flex items-center justify-center text-[11px] text-[#7A6F60] text-center px-2">
                    ছবি তৈরি হচ্ছে...
                  </div>
                )}
                {commentImage && (
                  <button
                    type="button"
                    onClick={() => setCommentImage(null)}
                    aria-label="ছবি সরান"
                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white text-[#4A4136] border border-[#DFD6C0] shadow-sm flex items-center justify-center hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
            {commentError && <p className="text-xs text-red-600">{commentError}</p>}
            <input
              ref={commentFileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePickCommentImage}
              className="hidden"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => commentFileInputRef.current?.click()}
                disabled={commentImageBusy || commentLoading}
                className="px-3.5 py-2.5 rounded-xl border border-[#DFD6C0] bg-white/80 hover:border-[color:var(--rs-primary)] text-[color:var(--rs-primary)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <ImagePlus className="w-4 h-4" />
                {commentImage ? 'ছবি বদলান' : 'ছবি যোগ করুন'}
              </button>
              <button
                type="submit"
                disabled={commentLoading || commentImageBusy}
                className="px-5 py-2.5 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {commentLoading ? 'পোস্ট হচ্ছে...' : 'মন্তব্য পোস্ট করুন'}
              </button>
            </div>
          </form>
        )}

        <div className="space-y-4 pt-2 border-t border-dashed border-[#E4DCC8]">
          {threadedComments.topLevel.length === 0 ? (
            <p className="text-sm text-[#7A6F60] py-2">
              এখনো কোনো মন্তব্য নেই। প্রথম মন্তব্যটি আপনিই করুন!
            </p>
          ) : (
            threadedComments.topLevel.map((cmt) => {
              const canDelete = user && (user.role === 'admin' || user.uid === cmt.authorUid);
              const replies = threadedComments.repliesByParent[cmt.id] || [];
              const isReplyingHere = replyTarget?.targetCommentId === cmt.id;

              return (
                <div key={cmt.id} className="space-y-2.5">
                  <div className="p-4 rounded-xl bg-white/80 border border-[#E8E0CD] flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {cmt.authorPhotoUrl ? (
                        <img
                          src={cmt.authorPhotoUrl}
                          alt={cmt.authorName}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-[color:var(--rs-primary)]/15 text-[color:var(--rs-primary)] flex items-center justify-center text-sm font-bold shrink-0">
                          {cmt.authorName.charAt(0)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[#1F1A14]">{cmt.authorName}</span>
                          <span aria-hidden="true" className="text-[#B8AE9E]">·</span>
                          <span className="text-[#7A6F60]">{formatBengaliCommentDate(cmt.createdAt)}</span>
                        </div>
                        {cmt.text && (
                          <p className="text-sm text-[#2D2720] mt-1 leading-relaxed whitespace-pre-wrap break-words">
                            {cmt.text}
                          </p>
                        )}
                        {renderCommentPhoto(cmt)}
                        {user && (
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() => {
                                setReplyTarget({
                                  targetCommentId: cmt.id,
                                  parentCommentId: cmt.id,
                                  replyToUid: cmt.authorUid,
                                  replyToName: cmt.authorName,
                                });
                                setReplyText('');
                              }}
                              className="inline-flex items-center gap-1 text-xs font-bold text-[color:var(--rs-primary)] hover:underline cursor-pointer"
                            >
                              <Reply className="w-3.5 h-3.5" />
                              রিপ্লাই দিন
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => deleteRecipeComment(recipe.id, cmt.id)}
                        aria-label="মন্তব্য মুছুন"
                        className="p-1.5 text-[#8C8070] hover:text-red-600 rounded-lg cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Inline reply composer for top-level comment */}
                  {isReplyingHere && user && (
                    <form
                      onSubmit={handleSubmitReply}
                      className="ml-6 sm:ml-10 p-3.5 rounded-xl bg-[#F1F6EF] border border-[color:var(--rs-primary)]/20 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-[color:var(--rs-primary)]">
                        <span>@{replyTarget.replyToName}-কে রিপ্লাই দিচ্ছেন</span>
                        <button
                          type="button"
                          onClick={() => setReplyTarget(null)}
                          className="text-[#6D6254] hover:text-[#1F1A14] p-0.5 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={1000}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="আপনার উত্তর লিখুন..."
                          className="flex-1 px-3.5 py-2 text-sm bg-white border border-[#DFD6C0] rounded-xl focus:outline-none focus:border-[color:var(--rs-primary)]"
                        />
                        <button
                          type="submit"
                          disabled={replyLoading}
                          className="px-4 py-2 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {replyLoading ? 'পাঠানো হচ্ছে...' : 'রিপ্লাই পাঠান'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Threaded replies */}
                  {replies.length > 0 && (
                    <div className="ml-5 sm:ml-10 space-y-2 border-l border-[color:var(--rs-primary)]/25 pl-3.5 sm:pl-4">
                      {replies.map((rep) => {
                        const canDeleteReply =
                          user && (user.role === 'admin' || user.uid === rep.authorUid);
                        const isReplyingNested = replyTarget?.targetCommentId === rep.id;

                        return (
                          <div key={rep.id} className="space-y-2">
                            <div className="p-3.5 rounded-xl bg-white/85 border border-[#E8E0CD] flex items-start justify-between gap-3">
                              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                {rep.authorPhotoUrl ? (
                                  <img
                                    src={rep.authorPhotoUrl}
                                    alt={rep.authorName}
                                    referrerPolicy="no-referrer"
                                    className="w-7 h-7 rounded-full object-cover shrink-0"
                                  />
                                ) : (
                                  <div className="w-7 h-7 rounded-full bg-[color:var(--rs-accent)]/12 text-[color:var(--rs-accent)] flex items-center justify-center text-xs font-bold shrink-0">
                                    {rep.authorName.charAt(0)}
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                    <span className="font-bold text-[#1F1A14]">{rep.authorName}</span>
                                    {rep.replyToName && (
                                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[color:var(--rs-primary)]">
                                        <CornerDownRight className="w-3 h-3" />
                                        {rep.replyToName}
                                      </span>
                                    )}
                                    <span aria-hidden="true" className="text-[#B8AE9E]">·</span>
                                    <span className="text-[#7A6F60]">{formatBengaliCommentDate(rep.createdAt)}</span>
                                  </div>
                                  {rep.text && (
                                    <p className="text-sm text-[#2D2720] mt-1 leading-relaxed whitespace-pre-wrap break-words">
                                      {rep.text}
                                    </p>
                                  )}
                                  {renderCommentPhoto(rep, true)}
                                  {user && (
                                    <div className="mt-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setReplyTarget({
                                            targetCommentId: rep.id,
                                            parentCommentId: cmt.id,
                                            replyToUid: rep.authorUid,
                                            replyToName: rep.authorName,
                                          });
                                          setReplyText('');
                                        }}
                                        className="inline-flex items-center gap-1 text-xs font-bold text-[color:var(--rs-primary)] hover:underline cursor-pointer"
                                      >
                                        <Reply className="w-3 h-3" />
                                        রিপ্লাই দিন
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {canDeleteReply && (
                                <button
                                  type="button"
                                  onClick={() => deleteRecipeComment(recipe.id, rep.id)}
                                  aria-label="রিপ্লাই মুছুন"
                                  className="p-1 text-[#8C8070] hover:text-red-600 rounded-lg cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            {isReplyingNested && user && (
                              <form
                                onSubmit={handleSubmitReply}
                                className="p-3 rounded-xl bg-[#F1F6EF] border border-[color:var(--rs-primary)]/20 space-y-2"
                              >
                                <div className="flex items-center justify-between text-xs font-bold text-[color:var(--rs-primary)]">
                                  <span>@{replyTarget.replyToName}-কে রিপ্লাই দিচ্ছেন</span>
                                  <button
                                    type="button"
                                    onClick={() => setReplyTarget(null)}
                                    className="text-[#6D6254] hover:text-[#1F1A14] p-0.5 cursor-pointer"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                                <div className="flex flex-col sm:flex-row gap-2">
                                  <input
                                    type="text"
                                    required
                                    minLength={2}
                                    maxLength={1000}
                                    value={replyText}
                                    onChange={(e) => setReplyText(e.target.value)}
                                    placeholder="আপনার উত্তর লিখুন..."
                                    className="flex-1 px-3 py-2 text-sm bg-white border border-[#DFD6C0] rounded-xl focus:outline-none focus:border-[color:var(--rs-primary)]"
                                  />
                                  <button
                                    type="submit"
                                    disabled={replyLoading}
                                    className="px-4 py-2 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                    {replyLoading ? 'পাঠানো হচ্ছে...' : 'রিপ্লাই পাঠান'}
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 4 RELATED CATEGORY SUGGESTIONS WITH SMALL THUMBNAILS */}
      {relatedRecipes.length > 0 && (
        <>
        <section className="space-y-4 pt-2 lg:hidden">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashed border-[#DFD6C0]">
            <h2 className="font-display-bn text-lg sm:text-xl font-bold text-[#1F1A14]">
              এই ক্যাটাগরির আরও রেসিপি ({recipe.category})
            </h2>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'category', categoryName: recipe.category })}
              className="text-xs font-bold text-[color:var(--rs-primary)] hover:underline cursor-pointer whitespace-nowrap"
            >
              সব দেখুন →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {relatedRecipes.map((rel) => (
              <article
                key={rel.id}
                onClick={() => onNavigate({ page: 'recipe-detail', id: rel.id })}
                className="group bg-[#FCF9F2] rounded-2xl border border-[#E4DCC8] p-3 hover:bg-[#F7F2E6] lg:bg-white lg:border-[#E2EFE4] lg:hover:bg-[#F1F7F2] transition-colors cursor-pointer flex items-center gap-3.5"
              >
                <div className="relative w-24 h-20 sm:w-28 sm:h-20 rounded-xl bg-[#F3EDE0] overflow-hidden shrink-0">
                  <img
                    src={rel.imageUrl}
                    alt={rel.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="min-w-0 flex-1 flex flex-col justify-between">
                  <h3 className="text-sm font-bold text-[#1F1A14] group-hover:text-[color:var(--rs-accent)] line-clamp-2 leading-snug">
                    {rel.title}
                  </h3>
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[#6D6254]">
                    <span>{rel.cookTime}</span>
                    <span className={`font-bold whitespace-nowrap ${rel.isPremium ? 'text-[color:var(--rs-accent)]' : 'text-[color:var(--rs-primary)]'}`}>
                      {rel.isPremium ? 'প্রিমিয়াম' : 'বিনামূল্যে'}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

          {/* Desktop: related recipes as photo cards in the page's green style */}
          <section className="hidden lg:block space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="flex items-center gap-3 font-recipe-diary-heading text-[calc(26px*var(--rf-scale,1))] font-bold text-[#161616]">
                <span aria-hidden="true" className="w-[5px] h-7 rounded-full bg-[#1E7B34]" />
                এই ক্যাটাগরির আরও রেসিপি
              </h2>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'category', categoryName: recipe.category })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F1F7F2] border border-[#E2EFE4] text-[14px] font-semibold text-[#1E7B34] hover:bg-[#E3F0E6] cursor-pointer whitespace-nowrap transition-colors"
              >
                সব দেখুন
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-5">
              {relatedRecipes.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onNavigate({ page: 'recipe-detail', id: rel.id })}
                  className="group text-left rounded-2xl bg-white border border-[#E2EFE4] overflow-hidden hover:border-[#BFDCC5] hover:shadow-[0_6px_20px_rgba(30,123,52,0.10)] transition-all cursor-pointer"
                >
                  <div className="relative aspect-[4/3] bg-[#F1F4F1] overflow-hidden">
                    <img
                      src={rel.imageUrl}
                      alt={rel.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span
                      className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[12px] font-semibold ${
                        rel.isPremium ? 'bg-[#FFF4D6] text-[#A66E00]' : 'bg-[#E8F5EA] text-[#1E7B34]'
                      }`}
                    >
                      {rel.isPremium && <Crown className="w-3 h-3" />}
                      {rel.isPremium ? 'প্রিমিয়াম' : 'বিনামূল্যে'}
                    </span>
                  </div>
                  <div className="px-3.5 py-3 space-y-1.5">
                    <h3 className="font-recipe-diary-heading text-[16px] font-bold text-[#1F1F1F] group-hover:text-[#1E7B34] line-clamp-2 leading-snug">
                      {rel.title}
                    </h3>
                    {rel.cookTime && (
                      <p className="inline-flex items-center gap-1.5 text-[13px] text-[#5B5B5B]">
                        <Clock className="w-3.5 h-3.5" />
                        {rel.cookTime}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </section>
        </>
      )}
        </div>
      </div>

      {/* Minimal Diary-Page 16:9 Image Viewer */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ডায়েরী পাতায় ছবি প্রদর্শন"
          onClick={() => setLightboxImage(null)}
          className={`fixed inset-0 z-[80] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-diary-fade ${recipeFontScopeClass}`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl bg-[#FCF9F2] rounded-2xl sm:rounded-3xl border border-[#E4DCC8] shadow-2xl overflow-hidden my-auto animate-diary-open"
          >
            {/* Minimal Vertical Diary Margin Rule (Desktop) */}
            <div
              aria-hidden="true"
              className="hidden sm:block absolute top-0 bottom-0 left-7 w-px bg-[color:var(--rs-accent)]/15 pointer-events-none"
            />

            {/* Diary Page Header */}
            <div className="px-5 sm:pl-12 sm:pr-7 py-3.5 border-b border-[#EAE2CF] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                {lightboxImage.label && (
                  <span
                    key={`label-${lightboxImage.stepIdx ?? 'hero'}`}
                    className="px-2.5 py-0.5 rounded-full bg-[color:var(--rs-primary)]/10 border border-[color:var(--rs-primary)]/20 text-[color:var(--rs-primary)] text-xs font-bold shrink-0 animate-diary-fade"
                  >
                    {lightboxImage.label}
                  </span>
                )}
                <span className="font-recipe-diary-heading text-base sm:text-lg text-[#4A4136] truncate">
                  {recipe.title}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label="বন্ধ করুন"
                className="w-8 h-8 rounded-full border border-[#E2DAC6] bg-white/85 hover:bg-white text-[#3D352B] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Diary Page Body: Strict 16:9 Photo Frame + Minimal Ruled Note */}
            <div className="px-5 sm:pl-12 sm:pr-7 py-5 space-y-4">
              <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-[#E4DCC8] bg-[#F3EDE0] shadow-xs">
                <div
                  key={`photo-${lightboxImage.stepIdx ?? 'hero'}-${lightboxImage.src}`}
                  className={`w-full h-full ${
                    lightboxDirection === 'next'
                      ? 'animate-diary-next'
                      : lightboxDirection === 'prev'
                        ? 'animate-diary-prev'
                        : 'animate-diary-fade'
                  }`}
                >
                  <img
                    src={lightboxImage.src}
                    alt={lightboxImage.alt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover block"
                  />
                </div>

                {lightboxImage.stepIdx !== undefined && stepImageGallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => navigateLightboxStep('prev')}
                      aria-label="আগের ধাপের ছবি"
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#FCF9F2]/90 hover:bg-white text-[#2D2720] border border-[#E2DAC6] shadow-sm flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 active:scale-95"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => navigateLightboxStep('next')}
                      aria-label="পরবর্তী ধাপের ছবি"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#FCF9F2]/90 hover:bg-white text-[#2D2720] border border-[#E2DAC6] shadow-sm flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 active:scale-95"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              {lightboxImage.caption && (
                <div
                  key={`caption-${lightboxImage.stepIdx ?? 'hero'}`}
                  className={`pt-2 border-t border-dashed border-[#E2DAC6] ${
                    lightboxDirection === 'next'
                      ? 'animate-diary-next'
                      : lightboxDirection === 'prev'
                        ? 'animate-diary-prev'
                        : 'animate-diary-fade'
                  }`}
                >
                  <p className="font-recipe-diary rf-diary-lightbox text-[#2D2720] bg-[repeating-linear-gradient(transparent,transparent_29px,#EFE8D6_30px)] whitespace-pre-wrap break-words">
                    {lightboxImage.caption}
                  </p>
                </div>
              )}

              {lightboxImage.stepIdx !== undefined && stepImageGallery.length > 1 && (
                <div className="pt-2 border-t border-[#EAE2CF] flex items-center justify-between text-xs font-semibold text-[#5E5448]">
                  <button
                    type="button"
                    onClick={() => navigateLightboxStep('prev')}
                    className="inline-flex items-center gap-1 hover:text-[color:var(--rs-primary)] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>আগের পাতা</span>
                  </button>

                  <span className="tabular-nums text-[11px] text-[#7A6F60]">
                    পাতা{' '}
                    {toBengaliDigits(
                      stepImageGallery.findIndex(
                        (item) => item.stepIdx === lightboxImage.stepIdx
                      ) + 1
                    )}{' '}
                    / {toBengaliDigits(stepImageGallery.length)}
                  </span>

                  <button
                    type="button"
                    onClick={() => navigateLightboxStep('next')}
                    className="inline-flex items-center gap-1 hover:text-[color:var(--rs-primary)] transition-colors cursor-pointer"
                  >
                    <span>পরের পাতা</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
};
