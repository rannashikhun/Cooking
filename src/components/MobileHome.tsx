import React, { useMemo, useState } from 'react';
import { CategoryStrip } from './CategoryIcon';
import {
  AppEmpty,
  AppRecipeCard,
  AppSearchBox,
  HRow,
  MoreCard,
  MoreRecipesButton,
  SECTION_COLORS,
  SectionTitle,
  toBn,
} from './MobileAppUi';
import type { CookingTip, PageRoute, Recipe, RecipeCategory } from '../types';

/*
 * Mobile-only home page (rendered inside `md:hidden`), laid out like the
 * native app's home tab. It reads only the site's own data and settings.
 */

const createdMillis = (r: Recipe): number => {
  const ts = r.createdAt as { toMillis?: () => number; seconds?: number } | undefined;
  if (ts && typeof ts.toMillis === 'function') return ts.toMillis();
  if (ts && typeof ts.seconds === 'number') return ts.seconds * 1000;
  if (r.id.startsWith('recipe_')) {
    const parsed = Number(r.id.slice(7));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 0;
};

interface MobileHomeProps {
  recipes: Recipe[];
  categories: RecipeCategory[];
  tips: CookingTip[];
  banner?: React.ReactNode;
  showLatest?: boolean;
  latestCount?: number;
  selectedCategory: string;
  onOpenRecipe: (recipe: Recipe) => void;
  onOpenCategory: (name: string) => void;
  onOpenRecipes: (filter: string) => void;
  onNavigate: (route: PageRoute) => void;
}

export const MobileHome: React.FC<MobileHomeProps> = ({
  recipes,
  categories,
  tips,
  banner,
  showLatest = true,
  latestCount = 10,
  selectedCategory,
  onOpenRecipe,
  onOpenCategory,
  onOpenRecipes,
  onNavigate,
}) => {
  const [q, setQ] = useState('');

  const sorted = useMemo(
    () =>
      [...recipes].sort((a, b) => {
        const diff = createdMillis(b) - createdMillis(a);
        if (Math.abs(diff) > 1000) return diff;
        return (b.orderIndex || 0) - (a.orderIndex || 0);
      }),
    [recipes]
  );

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return sorted.filter(
      (r) =>
        r.title.toLowerCase().includes(term) ||
        (r.subtitle || '').toLowerCase().includes(term) ||
        (r.category || '').toLowerCase().includes(term) ||
        (r.cuisine || '').toLowerCase().includes(term)
    );
  }, [sorted, q]);

  const featured = useMemo(() => sorted.filter((r) => r.isFeatured).slice(0, 5), [sorted]);
  const premium = useMemo(() => sorted.filter((r) => r.isPremium).slice(0, 10), [sorted]);
  const free = useMemo(() => sorted.filter((r) => !r.isPremium).slice(0, 10), [sorted]);
  const latest = useMemo(() => sorted.slice(0, latestCount), [sorted, latestCount]);
  const publishedTips = useMemo(() => tips.filter((t) => t.isPublished).slice(0, 10), [tips]);
  const activeCategories = categories.filter((c) => c.isActive !== false);

  return (
    <div className="md:hidden bg-[#FAFAF8] pb-6">
      <div className="px-4 pt-3">
        <AppSearchBox value={q} onChange={setQ} placeholder="কোন রেসিপি খুঁজছেন?" />
      </div>

      {q.trim() ? (
        <div className="pt-3">
          <p className="px-[18px] mb-2 text-[12.5px] text-[#6B7280]">
            “{q.trim()}” খুঁজে {toBn(results.length)}টি রেসিপি পাওয়া গেছে
          </p>
          {results.length ? (
            results.slice(0, 40).map((r) => (
              <AppRecipeCard key={r.id} recipe={r} layout="list" categories={categories} onClick={() => onOpenRecipe(r)} />
            ))
          ) : (
            <AppEmpty title="কোনো রেসিপি পাওয়া যায়নি" text="অন্য শব্দ দিয়ে খুঁজে দেখুন।" />
          )}
        </div>
      ) : (
        <>
          {banner}

          {featured.length > 0 && (
            <section>
              <SectionTitle title="বাছাই করা রেসিপি" color={SECTION_COLORS.featured} />
              <HRow>
                {featured.map((r) => (
                  <AppRecipeCard key={r.id} recipe={r} layout="wide" categories={categories} onClick={() => onOpenRecipe(r)} />
                ))}
              </HRow>
            </section>
          )}

          {activeCategories.length > 0 && (
            <section>
              <SectionTitle title="ক্যাটাগরি" color={SECTION_COLORS.categories} />
              <div className="px-1">
                <CategoryStrip
                  compact
                  categories={categories}
                  selectedCategory={selectedCategory}
                  onSelectCategory={onOpenCategory}
                />
              </div>
            </section>
          )}

          {premium.length > 0 && (
            <section>
              <SectionTitle
                title="প্রিমিয়াম রেসিপি"
                color={SECTION_COLORS.premium}
                actionLabel="সব দেখুন"
                onAction={() => onOpenRecipes('প্রিমিয়াম')}
              />
              <HRow>
                {premium.map((r) => (
                  <AppRecipeCard key={r.id} recipe={r} layout="grid" categories={categories} onClick={() => onOpenRecipe(r)} />
                ))}
                <MoreCard label="আরও প্রিমিয়াম রেসিপি" onClick={() => onOpenRecipes('প্রিমিয়াম')} />
              </HRow>
            </section>
          )}

          {free.length > 0 && (
            <section>
              <SectionTitle
                title="ফ্রি রেসিপি"
                color={SECTION_COLORS.free}
                actionLabel="সব দেখুন"
                onAction={() => onOpenRecipes('বিনামূল্যে')}
              />
              <HRow>
                {free.map((r) => (
                  <AppRecipeCard key={r.id} recipe={r} layout="grid" categories={categories} onClick={() => onOpenRecipe(r)} />
                ))}
                <MoreCard label="আরও ফ্রি রেসিপি" onClick={() => onOpenRecipes('বিনামূল্যে')} />
              </HRow>
            </section>
          )}

          {showLatest && latest.length > 0 && (
            <section>
              <SectionTitle title="নতুন রেসিপি" subtitle="সবশেষে যোগ হওয়া রেসিপিগুলো" tag="নতুন" />
              {latest.map((r) => (
                <AppRecipeCard key={r.id} recipe={r} layout="list" categories={categories} onClick={() => onOpenRecipe(r)} />
              ))}
              <MoreRecipesButton onClick={() => onOpenRecipes('সব')} />
            </section>
          )}

          {publishedTips.length > 0 && (
            <section>
              <SectionTitle
                title="রান্নার টিপস"
                color={SECTION_COLORS.tips}
                actionLabel="সব টিপস"
                onAction={() => onNavigate({ page: 'tips' })}
              />
              {/* Keyed by the tip list so the row starts at the first card again when fresh tips arrive. */}
              <HRow key={publishedTips.map((t) => t.id).join('|')}>
                {publishedTips.map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => onNavigate({ page: 'tip-detail', id: t.id })}
                    className="shrink-0 w-[230px] text-left rounded-2xl bg-white border border-[#EFE9DF] p-3.5 flex flex-col gap-1.5 cursor-pointer snap-start"
                  >
                    <span className="text-[12px] font-bold text-[color:var(--rs-accent)]">{t.category}</span>
                    <span className="text-[15px] font-bold text-[#1F1A14] leading-snug line-clamp-2">{t.title}</span>
                    <span className="text-[13px] text-[#6B7280] leading-relaxed line-clamp-3">{t.summary}</span>
                  </button>
                ))}
              </HRow>
            </section>
          )}
        </>
      )}
    </div>
  );
};
