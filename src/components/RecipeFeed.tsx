import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Heart, Lock, Search, Star, X } from 'lucide-react';
import { CategoryIcon, CategoryStrip } from './CategoryIcon';
import { AppEmpty, AppRecipeCard, AppSearchBox, toBn } from './MobileAppUi';
import { Pagination } from './Pagination';
import type { Recipe, RecipeCategory } from '../types';

interface RecipeFeedProps {
  recipes: Recipe[];
  selectedFilter: string;
  onFilterChange: (filter: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectRecipe: (recipe: Recipe) => void;
  favoriteIds: string[];
  onToggleFavorite: (recipeId: string) => void;
  hasActiveSubscription: boolean;
  unlockedIds?: string[];
  quotaLimit?: number;
  freeUnlockedIds?: string[];
  premiumUnlockedIds?: string[];
  premiumQuotaLimit?: number;
  freeQuotaLimit?: number;
  title?: string;
  categories?: RecipeCategory[];
  hideSearchAndFilters?: boolean;
  hideCategoryStrip?: boolean;
  centerHeading?: boolean;
  categorySlot?: React.ReactNode;
  onSelectCategory?: (categoryName: string) => void;
  pageSize?: number;
  desktopPageSize?: number;
  currentPage?: number;
  onPageChange?: (page: number) => void;
  hidePagination?: boolean;
  /** Mobile only: show the app-style search, category chips and heading above the list. */
  mobileAppHeader?: boolean;
}

const FILTER_OPTIONS = [
  { id: 'সব', label: 'সব' },
  { id: 'প্রিমিয়াম', label: 'প্রিমিয়াম' },
  { id: 'উৎসব', label: 'উৎসব' },
  { id: 'সহজ', label: 'সহজ' },
  { id: 'বিনামূল্যে', label: 'বিনামূল্যে' },
];

const toBengaliDigits = (val: string | number): string => {
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(val).replace(/\d/g, (d) => digits[Number(d)]);
};

const getRecipeCreatedMillis = (r: Recipe): number => {
  const ts = r.createdAt as { toMillis?: () => number; seconds?: number } | undefined;
  if (ts && typeof ts.toMillis === 'function') return ts.toMillis();
  if (ts && typeof ts.seconds === 'number') return ts.seconds * 1000;
  if (r.id.startsWith('recipe_')) {
    const parsed = Number(r.id.slice(7));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 0;
};

export const RecipeFeed: React.FC<RecipeFeedProps> = ({
  recipes,
  selectedFilter,
  onFilterChange,
  searchQuery,
  onSearchChange,
  onSelectRecipe,
  favoriteIds,
  onToggleFavorite,
  hasActiveSubscription,
  unlockedIds,
  quotaLimit,
  freeUnlockedIds,
  premiumUnlockedIds,
  premiumQuotaLimit,
  freeQuotaLimit = 10,
  title = 'সব জনপ্রিয় রেসিপি',
  categories = [],
  hideSearchAndFilters = false,
  hideCategoryStrip = false,
  centerHeading = false,
  categorySlot,
  onSelectCategory,
  pageSize = 10,
  desktopPageSize,
  currentPage: controlledPage,
  onPageChange,
  hidePagination = false,
  mobileAppHeader = false,
}) => {
  const chipsRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const [internalPage, setInternalPage] = useState(1);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const effectivePageSize = isDesktop && desktopPageSize ? desktopPageSize : pageSize;
  const currentPage = controlledPage ?? internalPage;

  const isLegacyQuotaFull =
    quotaLimit !== undefined &&
    unlockedIds !== undefined &&
    unlockedIds.length >= quotaLimit;

  const getRecipeAccessVisual = (recipe: Recipe) => {
    const isPermUnlocked = Boolean(recipe.isPremium && premiumUnlockedIds?.includes(recipe.id));
    if (recipe.isPremium) {
      if (isPermUnlocked) {
        return { isBlocked: false, isPermUnlocked: true, ctaLabel: 'বিস্তারিত দেখুন' };
      }
      if (!hasActiveSubscription) {
        return { isBlocked: true, isPermUnlocked: false, ctaLabel: 'আনলক করুন' };
      }
      if (
        premiumQuotaLimit !== undefined &&
        premiumUnlockedIds !== undefined &&
        premiumUnlockedIds.length >= premiumQuotaLimit
      ) {
        return { isBlocked: true, isPermUnlocked: false, ctaLabel: 'কোটা পূর্ণ' };
      }
      return { isBlocked: false, isPermUnlocked: false, ctaLabel: 'বিস্তারিত দেখুন' };
    }

    // Free recipe (strictly capped at freeQuotaLimit = 10 for all non-admin users, regardless of paid plan)
    if (freeUnlockedIds !== undefined) {
      if (freeUnlockedIds.includes(recipe.id)) {
        return { isBlocked: false, isPermUnlocked: false, ctaLabel: 'রেসিপি দেখুন' };
      }
      if (freeUnlockedIds.length >= freeQuotaLimit) {
        return { isBlocked: true, isPermUnlocked: false, ctaLabel: 'ফ্রি লিমিট শেষ' };
      }
      return { isBlocked: false, isPermUnlocked: false, ctaLabel: 'রেসিপি দেখুন' };
    }
    const lockedByQuota = Boolean(isLegacyQuotaFull && !unlockedIds?.includes(recipe.id));
    return {
      isBlocked: lockedByQuota,
      isPermUnlocked: false,
      ctaLabel: lockedByQuota ? 'কোটা পূর্ণ' : 'রেসিপি দেখুন',
    };
  };

  const filteredRecipes = useMemo(() => {
    const matched = recipes.filter((r) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.subtitle.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.cuisine.toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (selectedFilter === 'সব') return true;
      if (selectedFilter === 'প্রিমিয়াম') return r.isPremium;
      if (selectedFilter === 'বিনামূল্যে') return !r.isPremium;
      if (selectedFilter === 'সহজ') return r.difficulty === 'সহজ' || r.category === 'সহজ';
      if ((r.category || '').trim() === selectedFilter.trim()) return true;
      if (selectedFilter === 'মিষ্টান্ন' && r.category === 'মিষ্টি') return true;
      if (selectedFilter === 'মাছের রেসিপি' && (r.title.includes('মাছ') || r.title.includes('ইলিশ') || r.title.includes('চিংড়ি'))) return true;
      if (selectedFilter === 'মাংসের রেসিপি' && (r.title.includes('মাটন') || r.title.includes('মাংস') || r.title.includes('মুরগি'))) return true;
      if (selectedFilter === 'ভাত ও পোলাও' && (r.title.includes('ভাত') || r.title.includes('পোলাও') || r.title.includes('বিরিয়ানি'))) return true;
      if (selectedFilter === 'সবজি রেসিপি' && (r.title.includes('আলু') || r.title.includes('সবজি'))) return true;
      if (selectedFilter === 'চাইনিজ রেসিপি' && (r.cuisine === 'চাইনিজ' || r.title.includes('চাইনিজ') || r.title.includes('নুডলস') || r.title.includes('ফ্রাইড রাইস'))) return true;
      return false;
    });

    // Always surface newest recipes first
    return [...matched].sort((a, b) => {
      const tA = getRecipeCreatedMillis(a);
      const tB = getRecipeCreatedMillis(b);
      if (Math.abs(tB - tA) > 1000) return tB - tA;
      return (b.orderIndex || 0) - (a.orderIndex || 0);
    });
  }, [recipes, searchQuery, selectedFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRecipes.length / effectivePageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRecipes = useMemo(() => {
    const start = (safePage - 1) * effectivePageSize;
    return filteredRecipes.slice(start, start + effectivePageSize);
  }, [filteredRecipes, safePage, effectivePageSize]);

  useEffect(() => {
    if (onPageChange) {
      onPageChange(1);
    } else {
      setInternalPage(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFilter, searchQuery]);

  const mobileChips = useMemo(
    () =>
      categories
        .filter((c) => c.isActive !== false)
        .map((c) => ({ id: c.id, name: c.name, iconKey: c.iconKey, iconImageUrl: c.iconImageUrl })),
    [categories]
  );

  const mobileHeading =
    selectedFilter === 'সব'
      ? 'সব রেসিপি'
      : selectedFilter === 'বিনামূল্যে'
        ? 'ফ্রি রেসিপি'
        : selectedFilter === 'প্রিমিয়াম'
          ? 'প্রিমিয়াম রেসিপি'
          : selectedFilter;

  // Keep the active category chip in view on mobile.
  useEffect(() => {
    if (!mobileAppHeader) return;
    const box = chipsRef.current;
    const chip = box?.querySelector<HTMLElement>('[data-active="true"]');
    if (box && chip) {
      box.scrollLeft = chip.offsetLeft - box.clientWidth / 2 + chip.clientWidth / 2;
    }
  }, [mobileAppHeader, selectedFilter, mobileChips.length]);

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    if (onPageChange) {
      onPageChange(clamped);
    } else {
      setInternalPage(clamped);
    }
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section ref={sectionRef} className="max-w-6xl mx-auto px-0 md:px-6 py-3 md:py-10">
      {mobileAppHeader && (
        <div className="md:hidden">
          <div className="px-4">
            <AppSearchBox value={searchQuery} onChange={onSearchChange} placeholder="রেসিপি খুঁজুন..." />
          </div>
          {mobileChips.length > 0 && (
            <div
              ref={chipsRef}
              className="flex gap-2 overflow-x-auto px-4 pt-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {[{ id: 'সব', name: 'সব রেসিপি', iconKey: 'all', iconImageUrl: undefined as string | undefined }, ...mobileChips].map((c) => {
                const active = c.id === 'সব' ? selectedFilter === 'সব' : selectedFilter.trim() === c.name.trim();
                return (
                  <button
                    key={c.id}
                    type="button"
                    data-active={active ? 'true' : undefined}
                    onClick={() => {
                      if (c.id === 'সব') onFilterChange('সব');
                      else (onSelectCategory || onFilterChange)(c.name);
                    }}
                    className={`shrink-0 h-9 pl-1.5 pr-3.5 rounded-full inline-flex items-center gap-1.5 text-[13px] font-semibold border transition-colors cursor-pointer ${
                      active ? 'bg-[#1F2937] border-[#1F2937] text-white' : 'bg-white border-[#E7E3DC] text-[#4B5563]'
                    }`}
                  >
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center ${active ? 'bg-white' : 'bg-[#FAF7F2]'}`}>
                      <CategoryIcon iconKey={c.iconKey} iconImageUrl={c.iconImageUrl} name={c.name} size="sm" className="w-4! h-4!" />
                    </span>
                    {c.name}
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex items-center justify-between gap-3 px-4 mt-3 mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-1 h-[22px] rounded-full bg-[color:var(--rs-accent)] shrink-0" />
              <h2 className="text-[17px] font-bold text-[#1F1A14] truncate">{mobileHeading}</h2>
              <span className="text-[13px] text-[#6B7280] shrink-0">{toBn(filteredRecipes.length)}টি</span>
            </div>
            {selectedFilter !== 'সব' && (
              <button
                type="button"
                onClick={() => onFilterChange('সব')}
                className="shrink-0 h-8 px-3 rounded-full bg-[color:var(--rs-primary)]/10 text-[color:var(--rs-primary)] text-[12.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                সব দেখুন
              </button>
            )}
          </div>
        </div>
      )}

      {/* Section Header + Optional Search & Filter Tabs */}
      <div
        className={`${
          centerHeading ? `${mobileAppHeader ? 'hidden md:flex' : 'flex'} flex-col items-center text-center` : 'hidden md:flex flex-col lg:flex-row lg:items-center justify-between'
        } gap-4 mb-5 md:mb-6`}
      >
        <div>
          <h2 className="font-display-bn text-xl sm:text-3xl font-bold text-[#1A1A1A]">
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            বিনামূল্যের সহজ রেসিপি ও প্রিমিয়াম শেফ স্পেশাল রান্নার সম্পূর্ণ সংগ্রহ
          </p>
        </div>

        {!hideSearchAndFilters && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="রেসিপি খুঁজুন..."
                className="pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:border-[color:var(--rs-primary)] w-56"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-xl">
              {FILTER_OPTIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onFilterChange(f.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedFilter === f.id
                      ? 'bg-[color:var(--rs-primary)] text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className={mobileAppHeader ? 'hidden md:block' : 'px-3 md:px-0'}>
      {categorySlot}

      {/* Arrow-enabled & Touch-swipeable Category Strip on Recipes Page */}
      {!hideCategoryStrip &&
        !categorySlot &&
        categories.filter((c) => c.isActive !== false).length > 0 && (
          <CategoryStrip
            embedded
            showAllButton
            categories={categories}
            selectedCategory={selectedFilter}
            onSelectCategory={onSelectCategory || onFilterChange}
          />
        )}
      </div>

      {/* Empty State */}
      {filteredRecipes.length === 0 && (
        <div className="md:hidden">
          <AppEmpty title="কোনো রেসিপি পাওয়া যায়নি" text="অন্য শব্দ বা অন্য ক্যাটাগরি দিয়ে দেখুন।" />
        </div>
      )}
      {filteredRecipes.length === 0 && (
        <div className="hidden md:block text-center py-14 px-4 bg-gray-50 rounded-2xl border border-gray-100">
          <p className="text-base font-semibold text-gray-800">কোনো রেসিপি পাওয়া যায়নি</p>
          <p className="text-sm text-gray-500 mt-1">অন্য কোনো ফিল্টার বা শব্দ দিয়ে খুঁজে দেখুন</p>
          <button
            type="button"
            onClick={() => {
              onFilterChange('সব');
              onSearchChange('');
            }}
            className="mt-4 px-4 py-2 rounded-xl bg-[color:var(--rs-primary)] text-white text-sm font-semibold cursor-pointer"
          >
            সব রেসিপি দেখুন
          </button>
        </div>
      )}

      {/* MOBILE FEED LAYOUT (app-style cards) */}
      <div className="md:hidden">
        {paginatedRecipes.map((recipe) => (
          <AppRecipeCard
            key={recipe.id}
            recipe={recipe}
            layout="feature"
            categories={categories}
            onClick={() => onSelectRecipe(recipe)}
            isFavorite={favoriteIds.includes(recipe.id)}
            onToggleFavorite={() => onToggleFavorite(recipe.id)}
          />
        ))}
      </div>

      {/* DESKTOP 3-COLUMN CATALOG GRID */}
      <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-7">
        {paginatedRecipes.map((recipe) => {
          const isFav = favoriteIds.includes(recipe.id);
          const { isBlocked, isPermUnlocked, ctaLabel } = getRecipeAccessVisual(recipe);
          return (
            <article
              key={recipe.id}
              className="group bg-white rounded-2xl border border-gray-100 shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col"
            >
              <div
                onClick={() => onSelectRecipe(recipe)}
                className="relative aspect-[16/10] bg-gray-100 overflow-hidden cursor-pointer"
              >
                <img
                  src={recipe.imageUrl}
                  alt={recipe.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(recipe.id);
                  }}
                  aria-label="প্রিয় তালিকায় রাখুন"
                  className="absolute top-3 left-3 w-9 h-9 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-xs flex items-center justify-center text-white transition-colors cursor-pointer"
                >
                  <Heart className={`w-4 h-4 ${isFav ? 'fill-[#E53935] text-[#E53935]' : 'text-white'}`} />
                </button>

                <div className="absolute top-3 right-3">
                  {recipe.isPremium ? (
                    isPermUnlocked ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold shadow-xs">
                        <CheckCircle2 className="w-3 h-3" />
                        আনলকড
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#E5B83B] text-[#1A1A1A] text-xs font-bold shadow-xs">
                        <Lock className="w-3 h-3" />
                        প্রিমিয়াম
                      </span>
                    )
                  ) : (
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-[color:var(--rs-primary)] text-white text-xs font-bold shadow-xs">
                      বিনামূল্যে
                    </span>
                  )}
                </div>

                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white">
                  <span>{recipe.category}</span>
                  <span className="tabular-nums">{recipe.cookTime}</span>
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h3
                    onClick={() => onSelectRecipe(recipe)}
                    className="text-lg font-bold text-[#1A1A1A] group-hover:text-[color:var(--rs-accent)] transition-colors cursor-pointer line-clamp-1"
                  >
                    {recipe.title}
                  </h3>
                  <p className="text-sm text-gray-600 mt-1.5 line-clamp-2 leading-relaxed">
                    {recipe.subtitle}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 text-xs text-gray-600 tabular-nums">
                    <span className="font-bold text-[#1A1A1A]">{toBengaliDigits(recipe.rating.toFixed(1))}</span>
                    <Star className="w-3.5 h-3.5 fill-[#F4C430] text-[#F4C430]" />
                    <span>({toBengaliDigits(recipe.ratingCount)})</span>
                    <span aria-hidden="true">·</span>
                    <span>{recipe.difficulty}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectRecipe(recipe)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isBlocked
                        ? 'bg-[color:var(--rs-accent)] hover:bg-[#9C221F] text-white'
                        : 'bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white'
                    }`}
                  >
                    {isBlocked && <Lock className="w-3.5 h-3.5" />}
                    {ctaLabel}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Back / Next Pagination Bar (10 recipes per page) */}
      {!hidePagination && filteredRecipes.length > 0 && (
        <Pagination
          page={safePage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          ariaLabel="রেসিপি পেজিনেশন"
          className="mt-6 md:mt-8 md:pt-6 md:border-t border-gray-100"
        />
      )}
    </section>
  );
};
