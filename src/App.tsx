import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { AuthPage } from './components/AuthPage';
import { SocialLinks } from './components/SocialLinks';
import { BrandMark } from './components/BrandMark';
import { CategoryStrip } from './components/CategoryIcon';
import { CategoryPage } from './components/CategoryPage';
import { CheckoutPage } from './components/CheckoutPage';
import { EditProfilePage } from './components/EditProfilePage';
import { Header } from './components/Header';
import { HeroCarousel } from './components/HeroCarousel';
import { HomeBanner } from './components/HomeBanner';
import { MobileBottomNav } from './components/MobileBottomNav';
import { NotificationsMessagesPage } from './components/NotificationsMessagesPage';
import { PricingSection } from './components/PricingSection';
import { ProfileView } from './components/ProfileView';
import { RecipeDetailPage } from './components/RecipeDetailPage';
import { RecipeFeed } from './components/RecipeFeed';
import {
  BlogDetailPage,
  BlogSection,
  ContactSection,
  TipDetailPage,
  TipsSection,
} from './components/TipsAndBlogSection';
import {
  SEED_BLOGS,
  SEED_CATEGORIES,
  SEED_PLANS,
  SEED_RECIPES,
  SEED_SETTINGS,
  SEED_TIPS,
} from './data/seedData';
import { auth, db, testFirestoreConnection } from './firebase';
import {
  FREE_RECIPE_LIMIT,
  checkAndNotifyPlanExpiry,
  clearUserLocalReads,
  fetchLiveCatalogFromServer,
  getEffectiveUsedRecipeIds,
  getRecipeQuotaLimit,
  getUserFreeUnlockedIds,
  getUserPremiumQuota,
  getUserPremiumUnlockedIds,
  isBootstrappedModeratorEmail,
  isPaidPlanActive,
  isSuperAdminEmail,
  markAllNotificationsRead,
  markNotificationRead,
  recordCategoryInterestClick,
  recordRecipeInterestSignal,
  seedInitialDatabaseIfNeeded,
  sortByNewestCreatedAt,
  sortByOrderIndexAsc,
  sortRecipesNewestFirst,
  syncAdminPublicAvatar,
  syncUserProfile,
  toggleFavoriteRecipe,
  updateUserPresence,
} from './services/firestoreService';
import {
  resolvePublicAsset,
  stripAppBase,
  withAppBase,
} from './utils/appBase';
import { applyRouteSeoMeta } from './utils/seoMeta';
import { DEFAULT_SITE_THEME, useSiteTheme } from './utils/siteTheme';
import { getResponsiveTypographyClass } from './utils/typography';
import type {
  ActiveTab,
  BlogPost,
  CookingTip,
  PageRoute,
  Recipe,
  RecipeCategory,
  SiteSettings,
  SubscriptionPlan,
  UserNotification,
  UserProfile,
} from './types';

function parsePathToRoute(pathname: string): PageRoute {
  const stripped = stripAppBase(pathname);
  const clean = stripped.replace(/\/+$/, '') || '/';
  if (clean === '/') return { page: 'home' };
  if (clean === '/recipes') return { page: 'recipes' };
  if (clean.startsWith('/category/')) {
    const rawCat = clean.slice(10);
    if (rawCat) {
      return { page: 'category', categoryName: decodeURIComponent(rawCat) };
    }
    return { page: 'recipes' };
  }
  if (clean.startsWith('/recipe/')) return { page: 'recipe-detail', id: decodeURIComponent(clean.slice(8)) };
  if (clean === '/tips') return { page: 'tips' };
  if (clean.startsWith('/tip/')) return { page: 'tip-detail', id: decodeURIComponent(clean.slice(5)) };
  if (clean === '/pricing') return { page: 'pricing' };
  if (clean.startsWith('/checkout/')) return { page: 'checkout', planId: decodeURIComponent(clean.slice(10)) };
  if (clean === '/blog') return { page: 'blog' };
  if (clean.startsWith('/blog/')) return { page: 'blog-detail', id: decodeURIComponent(clean.slice(6)) };
  if (clean === '/contact') return { page: 'contact' };
  if (clean === '/favorites') return { page: 'favorites' };
  if (clean === '/login') return { page: 'login' };
  if (clean === '/profile') return { page: 'profile' };
  if (clean === '/profile/edit') return { page: 'edit-profile' };
  if (clean === '/notifications') return { page: 'notifications', tab: 'notifications' };
  if (clean === '/messages') return { page: 'notifications', tab: 'messages' };
  if (clean === '/admin') return { page: 'admin' };
  return { page: 'home' };
}

function routeToPath(route: PageRoute): string {
  switch (route.page) {
    case 'home':
      return '/';
    case 'recipes':
      return '/recipes';
    case 'category':
      return `/category/${encodeURIComponent(route.categoryName)}`;
    case 'recipe-detail':
      return `/recipe/${encodeURIComponent(route.id)}`;
    case 'tips':
      return '/tips';
    case 'tip-detail':
      return `/tip/${encodeURIComponent(route.id)}`;
    case 'pricing':
      return '/pricing';
    case 'checkout':
      return `/checkout/${encodeURIComponent(route.planId)}`;
    case 'blog':
      return '/blog';
    case 'blog-detail':
      return `/blog/${encodeURIComponent(route.id)}`;
    case 'contact':
      return '/contact';
    case 'favorites':
      return '/favorites';
    case 'login':
      return '/login';
    case 'profile':
      return '/profile';
    case 'edit-profile':
      return '/profile/edit';
    case 'notifications':
      return route.tab === 'messages' ? '/messages' : '/notifications';
    case 'admin':
      return '/admin';
  }
}

function routeToActiveTab(route: PageRoute): ActiveTab {
  switch (route.page) {
    case 'home':
      return 'home';
    case 'recipes':
    case 'category':
    case 'recipe-detail':
      return 'recipes';
    case 'tips':
    case 'tip-detail':
      return 'tips';
    case 'pricing':
    case 'checkout':
      return 'pricing';
    case 'blog':
    case 'blog-detail':
      return 'blog';
    case 'contact':
      return 'contact';
    case 'favorites':
      return 'favorites';
    case 'login':
      return 'login';
    case 'profile':
    case 'edit-profile':
      return 'profile';
    case 'notifications':
      return 'notifications';
    case 'admin':
      return 'admin';
  }
}

type MobileNavDirection = 'none' | 'tab' | 'push' | 'back';

const DETAIL_ROUTE_PAGES = new Set<PageRoute['page']>([
  'recipe-detail',
  'category',
  'tip-detail',
  'blog-detail',
  'edit-profile',
  'notifications',
  'checkout',
]);

function resolveMobileNavDirection(prev: PageRoute, next: PageRoute): MobileNavDirection {
  const prevIsDetail = DETAIL_ROUTE_PAGES.has(prev.page);
  const nextIsDetail = DETAIL_ROUTE_PAGES.has(next.page);

  if (next.page === 'recipe-detail') return 'push';
  if (prev.page === 'recipe-detail' && next.page === 'category') return 'back';
  if (nextIsDetail) return 'push';
  if (prevIsDetail && !nextIsDetail) return 'back';
  return 'tab';
}

export default function App() {
  const [route, setRoute] = useState<PageRoute>(() => parsePathToRoute(window.location.pathname));
  const [mobileNavDir, setMobileNavDir] = useState<MobileNavDirection>('none');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [catalogHydrated, setCatalogHydrated] = useState(false);

  const [recipes, setRecipes] = useState<Recipe[]>(() => SEED_RECIPES.map((s) => s.recipe));
  const [categories, setCategories] = useState<RecipeCategory[]>(() => SEED_CATEGORIES);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(() => SEED_PLANS);
  const [tips, setTips] = useState<CookingTip[]>(() => SEED_TIPS);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>(() => SEED_BLOGS);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() => SEED_SETTINGS);
  // Colours, logo and home page layout set from the admin desktop app (siteSettings/siteTheme).
  const siteTheme = useSiteTheme();
  const homeLayout = siteTheme.home;

  const [selectedFilter, setSelectedFilter] = useState<string>('সব');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [recipesPage, setRecipesPage] = useState<number>(1);
  const [categoryPageNum, setCategoryPageNum] = useState<number>(1);
  const [interestVersion, setInterestVersion] = useState<number>(0);
  const [authReturnRoute, setAuthReturnRoute] = useState<PageRoute | null>(() => {
    try {
      const raw = sessionStorage.getItem('rs_auth_return_route');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PageRoute;
      return parsed &&
        typeof parsed.page === 'string' &&
        parsed.page !== 'login' &&
        parsed.page !== 'home'
        ? parsed
        : null;
    } catch {
      return null;
    }
  });
  const [pendingCheckoutPlanId, setPendingCheckoutPlanId] = useState<string | null>(() => {
    try {
      const raw = sessionStorage.getItem('rs_auth_return_route');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PageRoute;
      return parsed && parsed.page === 'checkout' ? parsed.planId : null;
    } catch {
      return null;
    }
  });
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unreadDirectMessagesCount, setUnreadDirectMessagesCount] = useState<number>(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  const lastServerSyncRef = useRef<number>(0);
  const lastVersionCheckRef = useRef<number>(0);
  const hasPendingAppUpdateRef = useRef<boolean>(false);
  const routeLoadingTimerRef = useRef<number | null>(null);
  const splashDismissedRef = useRef<boolean>(false);

  // Dismiss initial minimal mobile splash screen gracefully once ready
  useEffect(() => {
    if (splashDismissedRef.current) return;
    const splashEl = document.getElementById('rs-mobile-splash');
    if (!splashEl) {
      splashDismissedRef.current = true;
      return;
    }

    const cleanupSplash = () => {
      if (splashDismissedRef.current) return;
      splashDismissedRef.current = true;
      const el = document.getElementById('rs-mobile-splash');
      if (!el) return;
      el.classList.add('rs-splash-exit');
      window.setTimeout(() => {
        el.remove();
        document.getElementById('rs-mobile-splash-style')?.remove();
      }, 460);
    };

    // Desktop viewports never show the mobile splash
    if (!window.matchMedia('(max-width: 767px)').matches) {
      splashDismissedRef.current = true;
      splashEl.remove();
      document.getElementById('rs-mobile-splash-style')?.remove();
      return;
    }

    const startTime =
      (window as Window & { __rsSplashStart?: number }).__rsSplashStart || Date.now();
    const elapsed = Date.now() - startTime;
    const MIN_VISIBLE_MS = 1200;
    const MAX_WAIT_MS = 2050;

    // Hard upper-bound safeguard so slow connections never stall
    let cancelled = false;
    const hardTimeout = window.setTimeout(cleanupSplash, Math.max(120, MAX_WAIT_MS - elapsed));
    let readyTimer: number | null = null;

    if (authReady && catalogHydrated) {
      const waitFonts =
        document.fonts && document.fonts.ready
          ? Promise.race([
              document.fonts.ready,
              new Promise<void>((resolve) => window.setTimeout(resolve, 420)),
            ])
          : Promise.resolve();

      waitFonts.finally(() => {
        if (cancelled) return;
        const remainingMin = Math.max(0, MIN_VISIBLE_MS - (Date.now() - startTime));
        readyTimer = window.setTimeout(cleanupSplash, remainingMin);
      });
    }

    return () => {
      cancelled = true;
      window.clearTimeout(hardTimeout);
      if (readyTimer !== null) window.clearTimeout(readyTimer);
    };
  }, [authReady, catalogHydrated]);

  useEffect(() => {
    setRecipesPage(1);
    setCategoryPageNum(1);
  }, [selectedFilter, searchQuery]);

  const activeCategorySlug = route.page === 'category' ? route.categoryName : '';
  useEffect(() => {
    setCategoryPageNum(1);
  }, [activeCategorySlug]);

  useEffect(() => {
    applyRouteSeoMeta({
      route,
      siteSettings,
      recipes,
      blogPosts,
      tips,
    });
  }, [route, siteSettings, recipes, blogPosts, tips]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  }, []);

  const checkDeployedBuildUpdate = useCallback(async (force = false): Promise<boolean> => {
    if (hasPendingAppUpdateRef.current) return true;
    const now = Date.now();
    if (!force && now - lastVersionCheckRef.current < 15000) {
      return false;
    }
    lastVersionCheckRef.current = now;
    try {
      const currentBuildId = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : '';
      if (!currentBuildId) return false;
      const versionUrl = `${resolvePublicAsset('version.json')}?t=${now}`;
      const res = await fetch(versionUrl, { cache: 'no-store' });
      if (!res.ok) return false;
      const data = (await res.json()) as { buildId?: string };
      if (data?.buildId && data.buildId !== currentBuildId) {
        hasPendingAppUpdateRef.current = true;
        return true;
      }
    } catch {
      // Ignore transient network errors during version check
    }
    return false;
  }, []);

  const syncCatalogFromServer = useCallback(async (force = false): Promise<void> => {
    const now = Date.now();
    if (!force && now - lastServerSyncRef.current < 4000) return;
    lastServerSyncRef.current = now;
    try {
      const fresh = await fetchLiveCatalogFromServer();
      if (fresh.recipes) setRecipes(fresh.recipes);
      if (fresh.categories) setCategories(fresh.categories);
      if (fresh.plans) setPlans(fresh.plans);
      if (fresh.tips) setTips(fresh.tips);
      if (fresh.blogPosts) setBlogPosts(fresh.blogPosts);
      if (fresh.siteSettings) setSiteSettings(fresh.siteSettings);
    } catch {
      // Keep active snapshot state on transient fetch issue
    }
  }, []);

  const startRouteProgress = useCallback(() => {
    if (routeLoadingTimerRef.current) {
      window.clearTimeout(routeLoadingTimerRef.current);
      routeLoadingTimerRef.current = null;
    }
    setRouteLoading(true);
    return () => {
      routeLoadingTimerRef.current = window.setTimeout(() => {
        setRouteLoading(false);
        routeLoadingTimerRef.current = null;
      }, 260);
    };
  }, []);

  const persistAuthReturnRoute = (target: PageRoute | null) => {
    setAuthReturnRoute(target);
    setPendingCheckoutPlanId(target && target.page === 'checkout' ? target.planId : null);
    try {
      if (target && target.page !== 'login') {
        sessionStorage.setItem('rs_auth_return_route', JSON.stringify(target));
      } else {
        sessionStorage.removeItem('rs_auth_return_route');
      }
    } catch {
      // Ignore storage errors
    }
  };

  const navigate = (
    nextRoute: PageRoute,
    options?: { returnRoute?: PageRoute; clearReturnRoute?: boolean }
  ) => {
    if (nextRoute.page === 'recipe-detail') {
      recordRecipeInterestSignal(user?.uid, nextRoute.id);
      setInterestVersion((v) => v + 1);
    }
    if (nextRoute.page === 'login') {
      if (options?.clearReturnRoute) {
        persistAuthReturnRoute(null);
      } else {
        const resolvedReturn =
          options?.returnRoute &&
          options.returnRoute.page !== 'login' &&
          options.returnRoute.page !== 'home'
            ? options.returnRoute
            : route.page !== 'login' && route.page !== 'home'
              ? route
              : authReturnRoute;
        persistAuthReturnRoute(resolvedReturn);
      }
    } else {
      persistAuthReturnRoute(null);
    }

    const targetPath = withAppBase(routeToPath(nextRoute));
    const finishProgress = startRouteProgress();

    // Check if a new site design/build was deployed online — if so, load the fresh build immediately
    if (hasPendingAppUpdateRef.current) {
      window.location.assign(targetPath);
      return;
    }

    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setMobileNavDir(resolveMobileNavDirection(route, nextRoute));
    setRoute(nextRoute);
    // Jump straight to the top of the new page. A smooth scroll from far down the home page
    // could stop part-way while the new page was still loading, so pages opened a little
    // below the top on desktop. Repeat once after the new page has painted.
    window.scrollTo({ top: 0, behavior: 'auto' });
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }));

    // Background live sync from server + version check on navigation
    Promise.allSettled([
      checkDeployedBuildUpdate(false).then((hasNewBuild) => {
        if (hasNewBuild && window.location.pathname === targetPath) {
          window.location.assign(targetPath);
        }
      }),
      syncCatalogFromServer(false),
    ]).finally(() => {
      finishProgress();
    });
  };

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    if (!user) {
      navigate({ page: 'login' }, { returnRoute: { page: 'checkout', planId: plan.id } });
      return;
    }
    persistAuthReturnRoute(null);
    navigate({ page: 'checkout', planId: plan.id });
  };

  const navigateTab = (tab: ActiveTab) => {
    if (tab === 'recipes') {
      setSelectedFilter('সব');
    }
    navigate({ page: tab });
  };

  const navigateToCategory = (catName: string) => {
    const clean = (catName || '').trim();
    if (!clean || clean === 'সব') {
      setSelectedFilter('সব');
      navigate({ page: 'recipes' });
      return;
    }
    recordCategoryInterestClick(user?.uid, clean);
    setInterestVersion((v) => v + 1);
    setCategoryPageNum(1);
    navigate({ page: 'category', categoryName: clean });
  };

  useEffect(() => {
    const handlePopState = () => {
      const finishProgress = startRouteProgress();
      setMobileNavDir('back');
      setRoute(parsePathToRoute(window.location.pathname));
      if (window.matchMedia('(max-width: 767px)').matches) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      syncCatalogFromServer(false).finally(() => finishProgress());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [startRouteProgress, syncCatalogFromServer]);

  useEffect(() => {
    if (route.page === 'recipe-detail') {
      recordRecipeInterestSignal(user?.uid, route.id);
      setInterestVersion((v) => v + 1);
    }
  }, [route, user?.uid]);

  // 1. Validate Firestore connection & Auth listener
  useEffect(() => {
    testFirestoreConnection();

    let userDocUnsub: (() => void) | null = null;
    let notifUnsub: (() => void) | null = null;
    let directThreadUnsub: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (userDocUnsub) {
        userDocUnsub();
        userDocUnsub = null;
      }
      if (notifUnsub) {
        notifUnsub();
        notifUnsub = null;
      }
      if (directThreadUnsub) {
        directThreadUnsub();
        directThreadUnsub = null;
      }

      if (!fbUser) {
        setUser(null);
        setNotifications([]);
        setUnreadDirectMessagesCount(0);
        setAuthReady(true);
        return;
      }

      try {
        const profile = await syncUserProfile(fbUser);
        setUser(profile);

        if (profile.role === 'admin' && fbUser.emailVerified) {
          seedInitialDatabaseIfNeeded(false).catch(() => {});
        }

        notifUnsub = onSnapshot(
          query(
            collection(db, 'users', fbUser.uid, 'notifications'),
            orderBy('createdAt', 'desc')
          ),
          (snap) => {
            setNotifications(
              snap.docs
                .map((d) => ({
                  id: d.id,
                  ...(d.data() as Omit<UserNotification, 'id'>),
                }))
                .filter((n) => n.type !== 'admin_message')
            );
          },
          () => {
            setNotifications([]);
          }
        );

        if (profile.role === 'admin' && fbUser.emailVerified) {
          directThreadUnsub = onSnapshot(
            collection(db, 'directThreads'),
            (snap) => {
              let sum = 0;
              snap.docs.forEach((d) => {
                if (d.id === fbUser.uid) return;
                const raw = d.data()?.unreadByAdmin;
                if (typeof raw === 'number' && raw > 0) sum += raw;
              });
              setUnreadDirectMessagesCount(sum);
            },
            () => {
              setUnreadDirectMessagesCount(0);
            }
          );
        } else {
          directThreadUnsub = onSnapshot(
            doc(db, 'directThreads', fbUser.uid),
            (snap) => {
              if (snap.exists()) {
                const raw = snap.data()?.unreadByUser;
                setUnreadDirectMessagesCount(typeof raw === 'number' && raw > 0 ? raw : 0);
              } else {
                setUnreadDirectMessagesCount(0);
              }
            },
            () => {
              setUnreadDirectMessagesCount(0);
            }
          );
        }

        userDocUnsub = onSnapshot(
          doc(db, 'users', fbUser.uid),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as UserProfile;
              const verifiedAdmin =
                fbUser.emailVerified &&
                (isSuperAdminEmail(fbUser.email) || data.role === 'admin');
              const isMod =
                isBootstrappedModeratorEmail(fbUser.email) || data.role === 'moderator';
              setUser((prev) => {
                if (
                  prev?.lastOrderId &&
                  data.lastOrderId &&
                  data.lastOrderId !== prev.lastOrderId &&
                  (data.subscriptionPlan === 'standard' || data.subscriptionPlan === 'pro')
                ) {
                  clearUserLocalReads(fbUser.uid);
                }
                return {
                  ...data,
                  uid: fbUser.uid,
                  favoriteRecipeIds: Array.isArray(data.favoriteRecipeIds) ? data.favoriteRecipeIds : [],
                  unlockedRecipeIds: Array.isArray(data.unlockedRecipeIds) ? data.unlockedRecipeIds : [],
                  freeUnlockedRecipeIds: Array.isArray(data.freeUnlockedRecipeIds)
                    ? data.freeUnlockedRecipeIds
                    : prev?.freeUnlockedRecipeIds || [],
                  premiumUnlockedRecipeIds: Array.isArray(data.premiumUnlockedRecipeIds)
                    ? data.premiumUnlockedRecipeIds
                    : prev?.premiumUnlockedRecipeIds || [],
                  premiumRecipeQuota:
                    typeof data.premiumRecipeQuota === 'number'
                      ? data.premiumRecipeQuota
                      : prev?.premiumRecipeQuota || 0,
                  viewedHistory: Array.isArray(data.viewedHistory)
                    ? data.viewedHistory
                    : prev?.viewedHistory || [],
                  role:
                    verifiedAdmin || (fbUser.emailVerified && prev?.role === 'admin')
                      ? 'admin'
                      : isMod || prev?.role === 'moderator'
                        ? 'moderator'
                        : 'member',
                };
              });
            } else if (!snap.metadata.fromCache && !isSuperAdminEmail(fbUser.email)) {
              clearUserLocalReads(fbUser.uid);
              setUser(null);
              setNotifications([]);
              signOut(auth).catch(() => {});
            }
          },
          () => {}
        );
      } catch {
        setUser((prev) => (prev && prev.uid === fbUser.uid ? prev : null));
      } finally {
        setAuthReady(true);
      }
    });

    return () => {
      unsubAuth();
      if (userDocUnsub) userDocUnsub();
      if (notifUnsub) notifUnsub();
      if (directThreadUnsub) directThreadUnsub();
    };
  }, []);

  // 2. Real-time public collections listeners + live server sync on mount/focus/reconnect
  useEffect(() => {
    const unsubRecipes = onSnapshot(
      collection(db, 'recipes'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => ({ ...(d.data() as Recipe), id: d.id }));
          setRecipes(sortRecipesNewestFirst(list));
        }
        setCatalogHydrated(true);
      },
      (error) => console.error('Recipes snapshot error:', error)
    );

    const unsubCategories = onSnapshot(
      collection(db, 'categories'),
      (snap) => {
        if (!snap.empty) {
          setCategories(
            sortByOrderIndexAsc(
              snap.docs.map((d) => ({ ...(d.data() as RecipeCategory), id: d.id }))
            )
          );
        }
      },
      (error) => console.error('Categories snapshot error:', error)
    );

    const unsubPlans = onSnapshot(
      collection(db, 'subscriptionPlans'),
      (snap) => {
        if (!snap.empty) {
          setPlans(
            sortByOrderIndexAsc(
              snap.docs.map((d) => ({ ...(d.data() as SubscriptionPlan), id: d.id }))
            )
          );
        }
      },
      (error) => console.error('Plans snapshot error:', error)
    );

    const unsubTips = onSnapshot(
      collection(db, 'tips'),
      (snap) => {
        if (!snap.empty) {
          setTips(
            sortByNewestCreatedAt(
              snap.docs.map((d) => ({ ...(d.data() as CookingTip), id: d.id })),
              'tip_'
            )
          );
        }
      },
      (error) => console.error('Tips snapshot error:', error)
    );

    const unsubBlogs = onSnapshot(
      collection(db, 'blogPosts'),
      (snap) => {
        if (!snap.empty) {
          setBlogPosts(
            sortByNewestCreatedAt(
              snap.docs.map((d) => ({ ...(d.data() as BlogPost), id: d.id })),
              'blog_'
            )
          );
        }
      },
      (error) => console.error('BlogPosts snapshot error:', error)
    );

    const unsubSettings = onSnapshot(
      doc(db, 'siteSettings', 'main'),
      (snap) => {
        if (snap.exists()) {
          setSiteSettings(snap.data() as SiteSettings);
        }
      },
      (error) => console.error('SiteSettings snapshot error:', error)
    );

    // Initial server check so live updates are guaranteed right away
    syncCatalogFromServer(true).finally(() => {
      setCatalogHydrated(true);
    });

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === 'visible') {
        syncCatalogFromServer(false);
        checkDeployedBuildUpdate(false).then((hasNewBuild) => {
          if (hasNewBuild) {
            showToast('সাইটের নতুন আপডেট এসেছে — নতুন পেজে গেলে স্বয়ংক্রিয়ভাবে লোড হবে।');
          }
        });
      }
    };

    const handleOnline = () => {
      syncCatalogFromServer(true);
      checkDeployedBuildUpdate(true);
    };

    document.addEventListener('visibilitychange', handleVisibilityOrOnline);
    window.addEventListener('online', handleOnline);

    return () => {
      unsubRecipes();
      unsubCategories();
      unsubPlans();
      unsubTips();
      unsubBlogs();
      unsubSettings();
      document.removeEventListener('visibilitychange', handleVisibilityOrOnline);
      window.removeEventListener('online', handleOnline);
    };
  }, [checkDeployedBuildUpdate, showToast, syncCatalogFromServer]);

  // 3. Automatic 1-day-before-expiry renewal notification for Pro/Standard users
  useEffect(() => {
    if (!user || user.role === 'admin') return;
    let active = true;

    const runExpiryCheck = () => {
      checkAndNotifyPlanExpiry(user).then((res) => {
        if (active && res.notified && res.message) {
          showToast(res.message);
        }
      });
    };

    runExpiryCheck();
    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        runExpiryCheck();
      }
    };
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    window.addEventListener('focus', runExpiryCheck);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
      window.removeEventListener('focus', runExpiryCheck);
    };
  }, [user, showToast]);

  // 3B. Real-time Online/Offline Presence, Device & Login Area Tracking
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;

    updateUserPresence(uid, { isOnline: true, includeMeta: true });

    const heartbeatTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        updateUserPresence(uid, { isOnline: true });
      }
    }, 60 * 1000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        updateUserPresence(uid, { isOnline: true });
      } else {
        updateUserPresence(uid, { isOnline: false });
      }
    };

    const handleFocus = () => {
      updateUserPresence(uid, { isOnline: true });
    };

    const handlePageHide = () => {
      updateUserPresence(uid, { isOnline: false });
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      window.clearInterval(heartbeatTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
    };
  }, [user?.uid]);

  // 3C. Keep Admin's public profile photo & name synced to siteSettings/main so users see it in Messages
  useEffect(() => {
    if (!user || user.role !== 'admin' || !auth.currentUser?.emailVerified) return;
    const nextPhoto = (user.photoURL || '').trim();
    const nextName = (user.displayName || '').trim();
    const currentPhoto = (siteSettings.adminPhotoUrl || '').trim();
    const currentName = (siteSettings.adminDisplayName || '').trim();
    if (nextPhoto !== currentPhoto || nextName !== currentName) {
      syncAdminPublicAvatar({ displayName: nextName, photoURL: nextPhoto });
    }
  }, [
    user?.uid,
    user?.role,
    user?.photoURL,
    user?.displayName,
    siteSettings.adminPhotoUrl,
    siteSettings.adminDisplayName,
  ]);

  // Safety net: if user finishes signing in while on /login, redirect straight to their destination
  useEffect(() => {
    if (route.page !== 'login' || !authReady || !user) return;
    const target: PageRoute = pendingCheckoutPlanId
      ? { page: 'checkout', planId: pendingCheckoutPlanId }
      : authReturnRoute && authReturnRoute.page !== 'login' && authReturnRoute.page !== 'home'
        ? authReturnRoute
        : isSuperAdminEmail(user.email) ||
            isBootstrappedModeratorEmail(user.email) ||
            user.role === 'moderator'
          ? { page: 'admin' }
          : { page: 'profile' };
    navigate(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.page, authReady, user?.uid]);

  const hasActivePremiumAccess = isPaidPlanActive(user);

  const isAdminUser = user?.role === 'admin';
  const effectiveUnlockedIds = isAdminUser ? undefined : getEffectiveUsedRecipeIds(user, plans, recipes);
  const effectiveQuotaLimit = isAdminUser
    ? undefined
    : user
      ? getRecipeQuotaLimit(user.subscriptionPlan, plans)
      : FREE_RECIPE_LIMIT;

  const freeUnlockedIds = isAdminUser ? undefined : getUserFreeUnlockedIds(user, recipes);
  const premiumUnlockedIds = isAdminUser ? undefined : getUserPremiumUnlockedIds(user, recipes);
  const premiumQuotaLimit = isAdminUser ? undefined : getUserPremiumQuota(user, plans, recipes);

  const handleLogout = async () => {
    if (user?.uid) {
      await updateUserPresence(user.uid, { isOnline: false });
    }
    await signOut(auth);
    navigate({ page: 'home' });
    showToast('সফলভাবে লগআউট সম্পন্ন হয়েছে।');
  };

  const handleToggleFavorite = async (recipeId: string) => {
    if (!user) {
      navigate({ page: 'login' });
      showToast('প্রিয় রেসিপি সংরক্ষণ করতে অনুগ্রহ করে লগইন করুন।');
      return;
    }
    const updated = await toggleFavoriteRecipe(user.uid, user.favoriteRecipeIds, recipeId);
    setUser((prev) => (prev ? { ...prev, favoriteRecipeIds: updated } : prev));
    setInterestVersion((v) => v + 1);
  };

  const handleOpenNotificationsPage = (tab: 'notifications' | 'messages') => {
    navigate({ page: 'notifications', tab });
  };

  const handleNotificationClick = async (notif: UserNotification) => {
    if (user && !notif.isRead) {
      markNotificationRead(user.uid, notif.id).catch(() => {});
    }
    if (notif.type === 'admin_message') {
      navigate({ page: 'notifications', tab: 'messages' });
      return;
    }
    if (notif.recipeId) {
      navigate({ page: 'recipe-detail', id: notif.recipeId });
    } else if (
      notif.type === 'payment_rejected' ||
      notif.type === 'free_limit_reached' ||
      notif.type === 'pro_limit_reached' ||
      notif.type === 'plan_expiry_reminder'
    ) {
      navigate({ page: 'pricing' });
    } else {
      navigate({ page: 'notifications', tab: 'notifications' });
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!user) return;
    const unreadIds = notifications.filter((n) => !n.isRead).map((n) => n.id);
    if (unreadIds.length > 0) {
      await markAllNotificationsRead(user.uid, unreadIds);
    }
  };

  const activeTab = routeToActiveTab(route);
  const favoriteRecipesList = user
    ? recipes.filter((r) => user.favoriteRecipeIds.includes(r.id))
    : [];

  const homeTypoClass = getResponsiveTypographyClass(
    siteSettings.homeFontFamily,
    siteSettings.homeFontMobile,
    siteSettings.homeFontSize,
    siteSettings.homeFontSizeMobile
  );
  const pricingTypoClass = getResponsiveTypographyClass(
    siteSettings.pricingFontFamily,
    siteSettings.pricingFontMobile,
    siteSettings.pricingFontSize,
    siteSettings.pricingFontSizeMobile
  );
  const blogTipsTypoClass = getResponsiveTypographyClass(
    siteSettings.blogTipsFontFamily,
    siteSettings.blogTipsFontMobile,
    siteSettings.blogTipsFontSize,
    siteSettings.blogTipsFontSizeMobile
  );
  const authTypoClass = getResponsiveTypographyClass(
    siteSettings.authFontFamily,
    siteSettings.authFontMobile,
    siteSettings.authFontSize,
    siteSettings.authFontSizeMobile
  );

  // Desktop home recipe list (newest recipes + Minimal Category Strip + 'সকল রেসিপি পেজে যান' button).
  // Kept here so the admin app can place it above or below the plans.
  const homeDesktopFeed = homeLayout.showFeed ? (
    <div className={`hidden md:block pb-10 ${homeTypoClass}`}>
      <RecipeFeed
        recipes={recipes}
        selectedFilter="সব"
        onFilterChange={() => navigate({ page: 'recipes' })}
        searchQuery=""
        onSearchChange={(q) => {
          setSearchQuery(q);
          navigate({ page: 'recipes' });
        }}
        onSelectRecipe={(r) => navigate({ page: 'recipe-detail', id: r.id })}
        favoriteIds={user?.favoriteRecipeIds || []}
        onToggleFavorite={handleToggleFavorite}
        hasActiveSubscription={hasActivePremiumAccess}
        unlockedIds={effectiveUnlockedIds}
        quotaLimit={effectiveQuotaLimit}
        freeUnlockedIds={freeUnlockedIds}
        premiumUnlockedIds={premiumUnlockedIds}
        premiumQuotaLimit={premiumQuotaLimit}
        freeQuotaLimit={FREE_RECIPE_LIMIT}
        title={homeLayout.feedTitle}
        hideSearchAndFilters
        centerHeading
        pageSize={homeLayout.feedCount}
        currentPage={1}
        hidePagination
        categorySlot={
          <CategoryStrip
            embedded
            categories={categories}
            selectedCategory={selectedFilter}
            onSelectCategory={navigateToCategory}
          />
        }
      />
      <div className="max-w-6xl mx-auto px-6 -mt-2 text-center">
        <button
          type="button"
          onClick={() => {
            setRecipesPage(1);
            navigate({ page: 'recipes' });
          }}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
        >
          সকল রেসিপি পেজে যান
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  ) : null;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#1A1A1A] pb-28 md:pb-0">
      {routeLoading && (
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 z-[70] h-[3px] bg-[color:var(--rs-primary)]/15 overflow-hidden pointer-events-none"
        >
          <div className="h-full w-2/5 bg-gradient-to-r from-[color:var(--rs-primary)] via-[color:var(--rs-gold)] to-[color:var(--rs-accent)] animate-route-slide" />
        </div>
      )}
      <Header
        siteName={siteSettings.siteName}
        activeTab={activeTab}
        onNavigate={navigateTab}
        user={user}
        onOpenAuth={(returnTab) => {
          navigate(
            { page: 'login' },
            returnTab ? { returnRoute: { page: returnTab } } : { clearReturnRoute: true }
          );
        }}
        onLogout={handleLogout}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        announcementText={siteSettings.announcementText}
        showAnnouncement={siteSettings.showAnnouncement}
        notifications={notifications}
        unreadDirectMessagesCount={unreadDirectMessagesCount}
        adminContactEmail={siteSettings.contactEmail}
        adminPhotoUrl={siteSettings.adminPhotoUrl}
        adminDisplayName={siteSettings.adminDisplayName}
        onNotificationClick={handleNotificationClick}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        onOpenNotificationsPage={handleOpenNotificationsPage}
        categories={categories}
        recipes={recipes}
        selectedCategory={route.page === 'category' ? route.categoryName : selectedFilter}
        onSelectCategory={navigateToCategory}
        freeUsedCount={freeUnlockedIds?.length}
        freeQuotaLimit={FREE_RECIPE_LIMIT}
        premiumUsedCount={premiumUnlockedIds?.length}
        premiumQuotaLimit={premiumQuotaLimit}
      />

      {toastMsg && (
        <div className="fixed top-16 md:top-20 right-3 md:right-4 left-3 md:left-auto z-50 md:max-w-sm px-4 py-3 rounded-2xl bg-[color:var(--rs-primary)] text-white text-sm font-semibold shadow-xl flex items-center gap-2 animate-toast-drop">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      <main className="flex-1 overflow-x-clip">
        <div
          key={routeToPath(route)}
          className={
            mobileNavDir === 'push'
              ? 'mobile-route-push'
              : mobileNavDir === 'back'
                ? 'mobile-route-back'
                : mobileNavDir === 'tab'
                  ? 'mobile-route-tab'
                  : undefined
          }
        >
        {/* PAGE 1: HOME PAGE */}
        {route.page === 'home' && (
          <>
            <div className={homeTypoClass}>
              {/* Mobile Category Strip directly below Top Bar */}
              <div className="md:hidden bg-[#FCFCFA] border-b border-gray-100">
                <CategoryStrip
                  compact
                  categories={categories}
                  selectedCategory={selectedFilter}
                  onSelectCategory={navigateToCategory}
                />
              </div>

              <HomeBanner
                banner={siteTheme.banner}
                onButtonClick={() => navigate({ page: siteTheme.banner.buttonLink })}
              />

              {homeLayout.showHero && (
                <HeroCarousel
                  recipes={recipes}
                  onSelectRecipe={(r) => navigate({ page: 'recipe-detail', id: r.id })}
                />
              )}

              {/* Mobile Primary Recipe Feed (10 newest recipes + 'সকল রেসিপি পেজে যান' button) */}
              {homeLayout.showFeed && (
              <div className="md:hidden pb-5">
                <RecipeFeed
                  recipes={recipes}
                  selectedFilter={selectedFilter}
                  onFilterChange={setSelectedFilter}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  onSelectRecipe={(r) => navigate({ page: 'recipe-detail', id: r.id })}
                  favoriteIds={user?.favoriteRecipeIds || []}
                  onToggleFavorite={handleToggleFavorite}
                  hasActiveSubscription={hasActivePremiumAccess}
                  unlockedIds={effectiveUnlockedIds}
                  quotaLimit={effectiveQuotaLimit}
                  freeUnlockedIds={freeUnlockedIds}
                  premiumUnlockedIds={premiumUnlockedIds}
                  premiumQuotaLimit={premiumQuotaLimit}
                  freeQuotaLimit={FREE_RECIPE_LIMIT}
                  pageSize={
                    homeLayout.feedCount === DEFAULT_SITE_THEME.home.feedCount ? 10 : homeLayout.feedCount
                  }
                  currentPage={1}
                  hidePagination
                />
                <div className="px-4 mt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setRecipesPage(1);
                      navigate({ page: 'recipes' });
                    }}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
                  >
                    সকল রেসিপি পেজে যান
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
              )}
            </div>

            {/* Desktop recipe list above the plans when the admin app puts the plans last */}
            {!homeLayout.pricingFirst && homeDesktopFeed}

            {/* 3-Column Subscription Plans on subtle spice line-art background */}
            {homeLayout.showPricing && (
              <div className={pricingTypoClass}>
                <PricingSection
                  plans={plans}
                  currentTier={user?.subscriptionPlan}
                  onSelectPlan={handleSelectPlan}
                  showHeading
                />
              </div>
            )}

            {homeLayout.pricingFirst && homeDesktopFeed}
          </>
        )}

        {/* PAGE 2: ALL RECIPES PAGE */}
        {route.page === 'recipes' && (
          <div className={homeTypoClass}>
            <RecipeFeed
              recipes={recipes}
              categories={categories}
              selectedFilter={selectedFilter}
              onFilterChange={setSelectedFilter}
              onSelectCategory={navigateToCategory}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectRecipe={(r) => navigate({ page: 'recipe-detail', id: r.id })}
              favoriteIds={user?.favoriteRecipeIds || []}
              onToggleFavorite={handleToggleFavorite}
              hasActiveSubscription={hasActivePremiumAccess}
              unlockedIds={effectiveUnlockedIds}
              quotaLimit={effectiveQuotaLimit}
              freeUnlockedIds={freeUnlockedIds}
              premiumUnlockedIds={premiumUnlockedIds}
              premiumQuotaLimit={premiumQuotaLimit}
              freeQuotaLimit={FREE_RECIPE_LIMIT}
              title="সকল রেসিপি সংগ্রহ"
              hideSearchAndFilters
              centerHeading
              pageSize={10}
              desktopPageSize={9}
              currentPage={recipesPage}
              onPageChange={setRecipesPage}
            />
          </div>
        )}

        {/* PAGE 2B: DEDICATED DYNAMIC CATEGORY PAGE */}
        {route.page === 'category' && (
          <div className={homeTypoClass}>
            <CategoryPage
              categorySlug={route.categoryName}
              categories={categories}
              recipes={recipes}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectRecipe={(r) => navigate({ page: 'recipe-detail', id: r.id })}
              onSelectCategory={navigateToCategory}
              onNavigate={navigate}
              favoriteIds={user?.favoriteRecipeIds || []}
              onToggleFavorite={handleToggleFavorite}
              hasActiveSubscription={hasActivePremiumAccess}
              unlockedIds={effectiveUnlockedIds}
              quotaLimit={effectiveQuotaLimit}
              freeUnlockedIds={freeUnlockedIds}
              premiumUnlockedIds={premiumUnlockedIds}
              premiumQuotaLimit={premiumQuotaLimit}
              freeQuotaLimit={FREE_RECIPE_LIMIT}
              currentPage={categoryPageNum}
              onPageChange={setCategoryPageNum}
            />
          </div>
        )}

        {/* PAGE 3: INDIVIDUAL RECIPE DETAIL PAGE */}
        {route.page === 'recipe-detail' && (
          <RecipeDetailPage
            recipe={recipes.find((r) => r.id === route.id)}
            allRecipes={recipes}
            user={user}
            hasAccess={hasActivePremiumAccess}
            isFavorite={Boolean(user?.favoriteRecipeIds.includes(route.id))}
            onToggleFavorite={handleToggleFavorite}
            onNavigate={navigate}
            onRecipeUnlocked={(unlockedIds) =>
              setUser((prev) =>
                prev
                  ? {
                      ...prev,
                      unlockedRecipeIds: unlockedIds,
                    }
                  : prev
              )
            }
            onFreeRecipeUnlocked={(freeIds) =>
              setUser((prev) =>
                prev
                  ? {
                      ...prev,
                      freeUnlockedRecipeIds: freeIds,
                    }
                  : prev
              )
            }
            onPremiumRecipeUnlocked={(premiumIds) =>
              setUser((prev) =>
                prev
                  ? {
                      ...prev,
                      premiumUnlockedRecipeIds: premiumIds,
                    }
                  : prev
              )
            }
            onHistoryUpdated={(history) => {
              setUser((prev) =>
                prev
                  ? {
                      ...prev,
                      viewedHistory: history,
                    }
                  : prev
              );
              setInterestVersion((v) => v + 1);
            }}
            onToast={showToast}
            plans={plans}
            siteSettings={siteSettings}
          />
        )}

        {/* PAGE 4: PRICING / MEMBERSHIP PAGE */}
        {route.page === 'pricing' && (
          <div className={pricingTypoClass}>
            <PricingSection
              plans={plans}
              currentTier={user?.subscriptionPlan}
              onSelectPlan={handleSelectPlan}
              showHeading
            />
          </div>
        )}

        {/* PAGE 5: MANUAL TXID CHECKOUT PAGE */}
        {route.page === 'checkout' && (
          <CheckoutPage
            plan={plans.find((p) => p.id === route.planId)}
            user={user}
            siteSettings={siteSettings}
            onNavigate={navigate}
            onRequireAuth={(planId) => {
              navigate({ page: 'login' }, { returnRoute: { page: 'checkout', planId } });
            }}
            onOrderComplete={(status, planName) => {
              if (status === 'active') {
                showToast(`অভিনন্দন! ${planName} প্ল্যান সক্রিয় হয়েছে।`);
              } else {
                showToast('পেমেন্টের প্রমাণ জমা হয়েছে! এডমিন অনুমোদনের পর প্ল্যান সক্রিয় হবে।');
              }
            }}
          />
        )}

        {/* PAGE 6: TIPS PAGE */}
        {route.page === 'tips' && (
          <div className={blogTipsTypoClass}>
            <TipsSection tips={tips} onNavigate={navigate} />
          </div>
        )}

        {/* PAGE 7: INDIVIDUAL TIP PAGE */}
        {route.page === 'tip-detail' && (
          <div className={blogTipsTypoClass}>
            <TipDetailPage
              tip={tips.find((t) => t.id === route.id)}
              onNavigate={navigate}
            />
          </div>
        )}

        {/* PAGE 8: BLOG PAGE */}
        {route.page === 'blog' && (
          <div className={blogTipsTypoClass}>
            <BlogSection posts={blogPosts} onNavigate={navigate} />
          </div>
        )}

        {/* PAGE 9: INDIVIDUAL BLOG ARTICLE PAGE */}
        {route.page === 'blog-detail' && (
          <div className={blogTipsTypoClass}>
            <BlogDetailPage
              post={blogPosts.find((p) => p.id === route.id)}
              onNavigate={navigate}
            />
          </div>
        )}

        {/* PAGE 10: CONTACT PAGE */}
        {route.page === 'contact' && <ContactSection settings={siteSettings} />}

        {/* PAGE 11: FAVORITES PAGE */}
        {route.page === 'favorites' && (
          <section className={`${homeTypoClass} max-w-6xl mx-auto px-4 sm:px-6 py-8`}>
            <h1 className="font-display-bn text-2xl sm:text-3xl font-bold text-[#1A1A1A] mb-2">
              আপনার প্রিয় রেসিপি
            </h1>
            {!user ? (
              <div className="mt-4 p-8 rounded-2xl bg-gray-50 border border-gray-200 text-center space-y-3">
                <p className="text-sm text-gray-700">
                  আপনার প্রিয় রেসিপি তালিকা দেখতে অনুগ্রহ করে লগইন করুন।
                </p>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'login' })}
                  className="px-5 py-2.5 rounded-xl bg-[color:var(--rs-primary)] text-white text-sm font-bold cursor-pointer"
                >
                  লগইন / নিবন্ধন পেজে যান
                </button>
              </div>
            ) : (
              <RecipeFeed
                recipes={favoriteRecipesList}
                selectedFilter="সব"
                onFilterChange={() => {}}
                searchQuery=""
                onSearchChange={() => {}}
                onSelectRecipe={(r) => navigate({ page: 'recipe-detail', id: r.id })}
                favoriteIds={user.favoriteRecipeIds}
                onToggleFavorite={handleToggleFavorite}
                hasActiveSubscription={hasActivePremiumAccess}
                unlockedIds={effectiveUnlockedIds}
                quotaLimit={effectiveQuotaLimit}
                freeUnlockedIds={freeUnlockedIds}
                premiumUnlockedIds={premiumUnlockedIds}
                premiumQuotaLimit={premiumQuotaLimit}
                freeQuotaLimit={FREE_RECIPE_LIMIT}
                title="সংরক্ষিত রেসিপি"
              />
            )}
          </section>
        )}

        {/* PAGE 12: LOGIN / SIGN UP PAGE */}
        {route.page === 'login' && (
          <div className={authTypoClass}>
            <AuthPage
              siteName={siteSettings.siteName}
              onNavigate={navigate}
              onProfileSynced={(profile) => setUser(profile)}
              pendingPlan={
                pendingCheckoutPlanId
                  ? plans.find((p) => p.id === pendingCheckoutPlanId) || null
                  : null
              }
              returnRoute={authReturnRoute}
            />
          </div>
        )}

        {/* PAGE 13: PROFILE PAGE */}
        {route.page === 'profile' && (
          !authReady ? (
            <div className="min-h-[50vh] flex items-center justify-center px-4">
              <div className="w-8 h-8 rounded-full border-2 border-[color:var(--rs-primary)]/20 border-t-[color:var(--rs-primary)] animate-spin" />
            </div>
          ) : (
            <ProfileView
              user={user}
              recipes={recipes}
              plans={plans}
              siteSettings={siteSettings}
              onLogout={handleLogout}
              onNavigate={(next) =>
                next.page === 'login'
                  ? navigate({ page: 'login' }, { returnRoute: { page: 'profile' } })
                  : navigate(next)
              }
              onPhotoUpdated={(photoURL) =>
                setUser((prev) => (prev ? { ...prev, photoURL } : prev))
              }
            />
          )
        )}

        {/* PAGE 13B: EDIT PROFILE PAGE */}
        {route.page === 'edit-profile' && (
          !authReady ? (
            <div className="min-h-[50vh] flex items-center justify-center px-4">
              <div className="w-8 h-8 rounded-full border-2 border-[color:var(--rs-primary)]/20 border-t-[color:var(--rs-primary)] animate-spin" />
            </div>
          ) : (
            <EditProfilePage
              user={user}
              siteSettings={siteSettings}
              onNavigate={(next) =>
                next.page === 'login'
                  ? navigate({ page: 'login' }, { returnRoute: { page: 'edit-profile' } })
                  : navigate(next)
              }
              onProfileUpdated={(patch) =>
                setUser((prev) => (prev ? { ...prev, ...patch } : prev))
              }
              onLogout={handleLogout}
              onToast={showToast}
            />
          )
        )}

        {/* PAGE 13C: DEDICATED NOTIFICATIONS & MESSAGES PAGE */}
        {route.page === 'notifications' && (
          !authReady ? (
            <div className="min-h-[50vh] flex items-center justify-center px-4">
              <div className="w-8 h-8 rounded-full border-2 border-[color:var(--rs-primary)]/20 border-t-[color:var(--rs-primary)] animate-spin" />
            </div>
          ) : (
            <NotificationsMessagesPage
              user={user}
              siteSettings={siteSettings}
              notifications={notifications}
              unreadDirectMessagesCount={unreadDirectMessagesCount}
              activeTab={route.tab === 'messages' ? 'messages' : 'notifications'}
              onTabChange={(tab) => navigate({ page: 'notifications', tab })}
              onNotificationClick={handleNotificationClick}
              onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
              onNavigate={(next) =>
                next.page === 'login'
                  ? navigate(
                      { page: 'login' },
                      {
                        returnRoute: {
                          page: 'notifications',
                          tab: route.tab === 'messages' ? 'messages' : 'notifications',
                        },
                      }
                    )
                  : navigate(next)
              }
            />
          )
        )}

        {/* PAGE 14: ADMIN PANEL PAGE */}
        {route.page === 'admin' && (
          !authReady ? (
            <div className="min-h-[50vh] flex items-center justify-center px-4">
              <div className="w-8 h-8 rounded-full border-2 border-[color:var(--rs-primary)]/20 border-t-[color:var(--rs-primary)] animate-spin" />
            </div>
          ) : !user ? (
            <div className={authTypoClass}>
              <AuthPage
                siteName={siteSettings.siteName}
                onNavigate={navigate}
                onProfileSynced={(profile) => setUser(profile)}
                returnRoute={{ page: 'admin' }}
              />
            </div>
          ) : (
            <AdminPanel
              currentUser={user}
              recipes={recipes}
              categories={categories}
              plans={plans}
              tips={tips}
              blogPosts={blogPosts}
              siteSettings={siteSettings}
              onSiteSettingsSaved={(updated) => setSiteSettings(updated)}
              onNavigate={navigate}
            />
          )
        )}
        </div>
      </main>

      {/* Desktop Quiet Footer */}
      <footer className="hidden md:block border-t border-gray-100 bg-[color:var(--rs-soft-bg)] py-10 px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <BrandMark siteName={siteSettings.siteName} compact />
            <span className="text-xs text-gray-500">{siteSettings.tagline}</span>
          </div>

          <div className="flex items-center gap-6 text-xs font-medium text-gray-600">
            <button type="button" onClick={() => navigate({ page: 'recipes' })} className="hover:text-[color:var(--rs-accent)] cursor-pointer">
              রেসিপি
            </button>
            <button type="button" onClick={() => navigate({ page: 'tips' })} className="hover:text-[color:var(--rs-accent)] cursor-pointer">
              টিপস
            </button>
            <button type="button" onClick={() => navigate({ page: 'pricing' })} className="hover:text-[color:var(--rs-accent)] cursor-pointer">
              সদস্যপদ
            </button>
            <button type="button" onClick={() => navigate({ page: 'blog' })} className="hover:text-[color:var(--rs-accent)] cursor-pointer">
              ব্লগ
            </button>
            <button type="button" onClick={() => navigate({ page: 'contact' })} className="hover:text-[color:var(--rs-accent)] cursor-pointer">
              যোগাযোগ
            </button>
          </div>

          <div className="flex items-center gap-4">
            <SocialLinks />
            <p className="text-xs text-gray-500">
              {siteSettings.footerNote || '© ২০২৬ রান্না শিখুন — সর্বস্বত্ব সংরক্ষিত।'}
            </p>
          </div>
        </div>
      </footer>

      {/* Mobile Personalized Swipeable Interest Strip + Bottom Navigation */}
      <MobileBottomNav
        activeTab={activeTab}
        onNavigate={navigateTab}
        selectedFilter={route.page === 'category' ? route.categoryName : selectedFilter}
        onFilterChange={(nextFilter) => {
          if (route.page === 'recipes' || route.page === 'category') {
            if (nextFilter === 'সব' || nextFilter === 'প্রিমিয়াম' || nextFilter === 'বিনামূল্যে') {
              setSelectedFilter(nextFilter);
              if (route.page === 'category') {
                navigate({ page: 'recipes' });
              }
            } else {
              navigateToCategory(nextFilter);
            }
          } else {
            setSelectedFilter(nextFilter);
          }
        }}
        showFilterStrip={route.page === 'home' || route.page === 'recipes' || route.page === 'category'}
        categories={categories}
        recipes={recipes}
        user={user}
        interestVersion={interestVersion}
      />
    </div>
  );
}
