import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, ChevronUp, Crown, Heart, Home, Sparkles, User as UserIcon } from 'lucide-react';
import {
  getCategoryInterestClicks,
  getRecipeInterestSignals,
  recordCategoryInterestClick,
} from '../services/firestoreService';
import type { ActiveTab, Recipe, RecipeCategory, UserProfile } from '../types';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  selectedFilter: string;
  onFilterChange: (filter: string) => void;
  showFilterStrip?: boolean;
  categories?: RecipeCategory[];
  recipes?: Recipe[];
  user?: UserProfile | null;
  interestVersion?: number;
  /**
   * strip: filter strip above the tabs (home).
   * floating: bar hides while scrolling down and small floating category chips take its place (recipes / category).
   * autohide: bar hides while scrolling down, comes back on scroll up (recipe page).
   * plain: always shown.
   */
  variant?: 'strip' | 'floating' | 'autohide' | 'plain';
}

const CHIP_DOTS = ['#E0A21B', '#2E86DE', '#8E44AD', '#1E9E4A', '#F26B1D', '#C2185B', '#0EA5A4', '#B92B27'];

const TIER_FILTERS = ['প্রিমিয়াম', 'বিনামূল্যে'];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onNavigate,
  selectedFilter,
  onFilterChange,
  showFilterStrip = true,
  categories = [],
  recipes = [],
  user = null,
  interestVersion = 0,
  variant = 'strip',
}) => {
  const [barHidden, setBarHidden] = useState(false);
  const floatRef = useRef<HTMLDivElement>(null);
  const canHide = variant === 'floating' || variant === 'autohide';

  // Hide the bar while scrolling down, show it again on scroll up, near the top or at the page end.
  useEffect(() => {
    setBarHidden(false);
    if (!canHide || typeof window === 'undefined') return;
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - last;
      const atEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 40;
      if (y < 40 || atEnd) setBarHidden(false);
      else if (dy > 8) setBarHidden(true);
      else if (dy < -8) setBarHidden(false);
      if (Math.abs(dy) > 8 || y < 40) last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [canHide, variant, activeTab]);
  const stripRef = useRef<HTMLDivElement>(null);
  const pillRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const dragStateRef = useRef<{
    isMouseDown: boolean;
    startX: number;
    scrollLeft: number;
    didDrag: boolean;
  }>({ isMouseDown: false, startX: 0, scrollLeft: 0, didDrag: false });

  const { mobileFilters, interestedFilters } = useMemo(() => {
    const dynamicNames = categories
      .filter((c) => c.isActive !== false)
      .map((c) => c.name);

    const candidatePool = Array.from(new Set([...TIER_FILTERS, ...dynamicNames]));
    const scores: Record<string, number> = {};
    for (const item of candidatePool) {
      scores[item] = 0;
    }

    const recipeMap = new Map<string, Recipe>();
    for (const r of recipes) {
      recipeMap.set(r.id, r);
    }

    const addRecipeAffinity = (recipe: Recipe | undefined, weight: number) => {
      if (!recipe) return;
      if (recipe.category && scores[recipe.category] !== undefined) {
        scores[recipe.category] += weight;
      } else if (recipe.category === 'মিষ্টি' && scores['মিষ্টান্ন'] !== undefined) {
        scores['মিষ্টান্ন'] += weight;
      }
      if (recipe.cuisine === 'চাইনিজ' && scores['চাইনিজ রেসিপি'] !== undefined) {
        scores['চাইনিজ রেসিপি'] += weight * 0.7;
      }
      const tierKey = recipe.isPremium ? 'প্রিমিয়াম' : 'বিনামূল্যে';
      if (scores[tierKey] !== undefined) {
        scores[tierKey] += weight * 0.45;
      }
    };

    // 1. Merge Firestore viewedHistory + local real-time recipe view signals for this specific user
    const latestByRecipe = new Map<string, number>();
    for (const entry of user?.viewedHistory || []) {
      const prevTs = latestByRecipe.get(entry.recipeId) || 0;
      if (entry.viewedAt > prevTs) latestByRecipe.set(entry.recipeId, entry.viewedAt);
    }
    for (const entry of getRecipeInterestSignals(user?.uid)) {
      const prevTs = latestByRecipe.get(entry.recipeId) || 0;
      if (entry.viewedAt > prevTs) latestByRecipe.set(entry.recipeId, entry.viewedAt);
    }

    const mergedViews = Array.from(latestByRecipe.entries())
      .map(([recipeId, viewedAt]) => ({ recipeId, viewedAt }))
      .sort((a, b) => b.viewedAt - a.viewedAt)
      .slice(0, 25);

    mergedViews.forEach((entry, idx) => {
      const weight = 12 * Math.pow(0.82, idx);
      addRecipeAffinity(recipeMap.get(entry.recipeId), weight);
    });

    // 2. Favorite recipes signal
    for (const favId of user?.favoriteRecipeIds || []) {
      addRecipeAffinity(recipeMap.get(favId), 8);
    }

    // 3. Unlocked recipes signal
    for (const unlockedId of user?.unlockedRecipeIds || []) {
      addRecipeAffinity(recipeMap.get(unlockedId), 4);
    }

    // 4. Recent category filter clicks for this user
    getCategoryInterestClicks(user?.uid).forEach((click, idx) => {
      if (scores[click.name] !== undefined) {
        scores[click.name] += 4 * Math.pow(0.85, idx);
      }
    });

    // 5. Subscription tier context
    if (
      user &&
      user.subscriptionStatus === 'active' &&
      (user.subscriptionPlan === 'standard' || user.subscriptionPlan === 'pro') &&
      scores['প্রিমিয়াম'] !== undefined
    ) {
      scores['প্রিমিয়াম'] += 4;
    }

    const baseIndex = new Map<string, number>();
    candidatePool.forEach((name, idx) => baseIndex.set(name, idx));

    const sortedCandidates = [...candidatePool].sort((a, b) => {
      const diff = (scores[b] || 0) - (scores[a] || 0);
      if (Math.abs(diff) > 0.01) return diff;
      return (baseIndex.get(a) || 0) - (baseIndex.get(b) || 0);
    });

    const topInterested = new Set(
      sortedCandidates.filter((name) => (scores[name] || 0) > 0).slice(0, 3)
    );

    return {
      mobileFilters: ['সব', ...sortedCandidates],
      interestedFilters: topInterested,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    categories,
    recipes,
    user?.uid,
    user?.subscriptionPlan,
    user?.subscriptionStatus,
    user?.viewedHistory,
    user?.favoriteRecipeIds,
    user?.unlockedRecipeIds,
    interestVersion,
  ]);

  useEffect(() => {
    const activeEl = pillRefs.current[selectedFilter];
    const box = stripRef.current;
    if (activeEl && box) {
      box.scrollTo({ left: activeEl.offsetLeft - box.clientWidth / 2 + activeEl.clientWidth / 2, behavior: 'smooth' });
    }
  }, [selectedFilter]);

  // Keep the chosen chip in view inside the floating chips card.
  useEffect(() => {
    const box = floatRef.current;
    const chip = box?.querySelector<HTMLElement>('[data-on="true"]');
    if (box && chip) box.scrollLeft = chip.offsetLeft - 60;
  }, [selectedFilter, barHidden]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !stripRef.current) return;
    dragStateRef.current = {
      isMouseDown: true,
      startX: e.clientX,
      scrollLeft: stripRef.current.scrollLeft,
      didDrag: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !dragStateRef.current.isMouseDown || !stripRef.current) return;
    const dx = e.clientX - dragStateRef.current.startX;
    if (Math.abs(dx) > 6) {
      dragStateRef.current.didDrag = true;
    }
    stripRef.current.scrollLeft = dragStateRef.current.scrollLeft - dx;
  };

  const handlePointerUpOrCancel = () => {
    dragStateRef.current.isMouseDown = false;
  };

  const navTabs: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    isActive: boolean;
    accentIcon?: boolean;
  }> = [
    { id: 'home', label: 'হোম', icon: Home, isActive: activeTab === 'home' },
    { id: 'recipes', label: 'রেসিপি', icon: BookOpen, isActive: activeTab === 'recipes' },
    {
      id: 'pricing',
      label: 'মেম্বারশিপ',
      icon: Crown,
      isActive: activeTab === 'pricing',
      accentIcon: true,
    },
    { id: 'favorites', label: 'প্রিয়', icon: Heart, isActive: activeTab === 'favorites' },
    {
      id: 'profile',
      label: 'প্রোফাইল',
      icon: UserIcon,
      isActive: activeTab === 'profile' || activeTab === 'admin',
    },
  ];

  const isFilterStripVisible = variant === 'strip' && showFilterStrip && (activeTab === 'home' || activeTab === 'recipes');
  const showFloatingChips = variant === 'floating' && barHidden && showFilterStrip;

  return (
    <>
    {/* Floating category chips (recipes / category pages) while the bar is hidden */}
    <AnimatePresence>
      {showFloatingChips && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="md:hidden fixed left-2.5 right-2.5 bottom-[calc(env(safe-area-inset-bottom)+12px)] z-40 flex items-center rounded-[22px] border border-[#ECE8E1] bg-white/[0.97] pl-1.5 pr-[5px] py-[5px] shadow-[0_4px_14px_rgba(0,0,0,0.14)]"
        >
          <span className="w-[30px] h-[30px] rounded-full bg-[color:var(--rs-primary)]/[0.08] flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-[color:var(--rs-primary)]" />
          </span>
          <div ref={floatRef} className="flex-1 min-w-0 flex items-center gap-[5px] px-1.5 overflow-x-auto no-scrollbar">
            {mobileFilters.map((f, i) => {
              const on = selectedFilter === f;
              const dot =
                f === 'প্রিমিয়াম'
                  ? '#C69214'
                  : f === 'বিনামূল্যে'
                    ? '#1E9E4A'
                    : f === 'সব'
                      ? 'var(--rs-primary)'
                      : CHIP_DOTS[i % CHIP_DOTS.length];
              return (
                <button
                  key={f}
                  type="button"
                  data-on={on ? 'true' : undefined}
                  onClick={() => {
                    recordCategoryInterestClick(user?.uid, f);
                    onFilterChange(f);
                  }}
                  style={on ? { background: dot } : undefined}
                  className={`shrink-0 h-7 px-2.5 rounded-[14px] inline-flex items-center gap-[5px] text-[11.5px] whitespace-nowrap ${
                    on ? 'text-white font-bold' : 'bg-[#F6F4F0] text-[#3F3A33] font-medium'
                  }`}
                >
                  {!on && <span className="w-1.5 h-1.5 rounded-full" style={{ background: dot }} />}
                  {f === 'সব' ? 'সব রেসিপি' : f}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setBarHidden(false)}
            aria-label="মেনু দেখান"
            className="w-8 h-8 rounded-full bg-[color:var(--rs-primary)] active:bg-[color:var(--rs-primary-dark)] text-white flex items-center justify-center shrink-0"
          >
            <ChevronUp className="w-[17px] h-[17px]" strokeWidth={2.6} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>

    <div
      className={`md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#EEECE8] shadow-[0_-2px_10px_rgba(0,0,0,0.06)] pb-[env(safe-area-inset-bottom)] transition-transform duration-[220ms] ease-out ${
        canHide && barHidden ? 'translate-y-full' : 'translate-y-0'
      }`}
    >
      {/* Personalized Horizontal Swipeable Interest & Category Filter Strip */}
      <AnimatePresence initial={false}>
        {isFilterStripVisible && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-b border-[#F3F1ED]"
          >
            <div
              ref={stripRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUpOrCancel}
              onPointerCancel={handlePointerUpOrCancel}
              onPointerLeave={handlePointerUpOrCancel}
              aria-label="আপনার পছন্দ অনুযায়ী রেসিপি ফিল্টার"
              className="flex items-center gap-1.5 px-2.5 py-1.5 overflow-x-auto no-scrollbar touch-pan-x overscroll-x-contain select-none cursor-grab active:cursor-grabbing"
            >
              {mobileFilters.map((f) => {
                // Only the chosen filter is coloured; the ones the person likes are just placed first.
                const isActive = selectedFilter === f && f !== 'সব';
                return (
                  <button
                    key={f}
                    ref={(el) => {
                      pillRefs.current[f] = el;
                    }}
                    type="button"
                    onClick={() => {
                      if (dragStateRef.current.didDrag) {
                        dragStateRef.current.didDrag = false;
                        return;
                      }
                      recordCategoryInterestClick(user?.uid, f);
                      onFilterChange(f);
                    }}
                    className={`px-[11px] py-[3px] rounded-full border text-[11.5px] font-bold leading-[17px] whitespace-nowrap shrink-0 transition-colors duration-150 active:scale-95 ${
                      isActive
                        ? 'bg-[color:var(--rs-primary)] border-[color:var(--rs-primary)] text-white'
                        : 'bg-[#FAFAF9] border-[#ECEAE6] text-[#4B5563]'
                    }`}
                  >
                    {f}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 5-Tab Thumb Navigation Bar */}
      <nav className="grid grid-cols-5 h-14 items-center" aria-label="মোবাইল ন্যাভিগেশন">
        {navTabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`relative flex flex-col items-center justify-center h-full gap-0.5 px-0.5 transition-colors duration-150 active:scale-92 cursor-pointer ${
                tab.isActive ? 'text-[color:var(--rs-primary)] font-bold' : tab.accentIcon ? 'text-[#C69214]' : 'text-[#8A8F98]'
              }`}
            >
              {tab.isActive && (
                <motion.span
                  layoutId="mobile-bottom-nav-indicator"
                  transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                  className="absolute top-0 w-7 h-[2.5px] rounded-b-full bg-[color:var(--rs-primary)]"
                />
              )}
              <Icon
                className={`w-[22px] h-[22px] transition-transform duration-150 ${
                  tab.isActive ? 'fill-[color:var(--rs-primary)]/15' : ''
                }`}
                strokeWidth={tab.isActive ? 2.3 : 1.8}
              />
              <span className="text-[10.5px] leading-none whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
    </>
  );
};
