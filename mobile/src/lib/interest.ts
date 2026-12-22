/**
 * Orders the bottom strip's filters by what this person reads most,
 * exactly like the website's MobileBottomNav.
 */
import { getCategoryInterestClicks, getRecipeInterestSignals } from './service';
import type { Recipe, RecipeCategory, UserProfile } from './types';

export const TIER_FILTERS = ['প্রিমিয়াম', 'বিনামূল্যে'];

export function rankFilters(categories: RecipeCategory[], recipes: Recipe[], user: UserProfile | null) {
  const dynamicNames = categories.filter((c) => c.isActive !== false).map((c) => c.name);
  const pool = Array.from(new Set([...TIER_FILTERS, ...dynamicNames]));
  const scores: Record<string, number> = {};
  for (const n of pool) scores[n] = 0;
  const map = new Map<string, Recipe>();
  for (const r of recipes) map.set(r.id, r);

  const add = (recipe: Recipe | undefined, w: number) => {
    if (!recipe) return;
    if (recipe.category && scores[recipe.category] !== undefined) scores[recipe.category] += w;
    else if (recipe.category === 'মিষ্টি' && scores['মিষ্টান্ন'] !== undefined) scores['মিষ্টান্ন'] += w;
    if (recipe.cuisine === 'চাইনিজ' && scores['চাইনিজ রেসিপি'] !== undefined) scores['চাইনিজ রেসিপি'] += w * 0.7;
    const tier = recipe.isPremium ? 'প্রিমিয়াম' : 'বিনামূল্যে';
    if (scores[tier] !== undefined) scores[tier] += w * 0.45;
  };

  const latest = new Map<string, number>();
  for (const e of [...(user?.viewedHistory || []), ...getRecipeInterestSignals(user?.uid)]) {
    if (e.viewedAt > (latest.get(e.recipeId) || 0)) latest.set(e.recipeId, e.viewedAt);
  }
  Array.from(latest.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .forEach(([id], i) => add(map.get(id), 12 * Math.pow(0.82, i)));
  for (const id of user?.favoriteRecipeIds || []) add(map.get(id), 8);
  for (const id of user?.unlockedRecipeIds || []) add(map.get(id), 4);
  getCategoryInterestClicks(user?.uid).forEach((c, i) => {
    if (scores[c.name] !== undefined) scores[c.name] += 4 * Math.pow(0.85, i);
  });
  if (user && user.subscriptionStatus === 'active' && (user.subscriptionPlan === 'standard' || user.subscriptionPlan === 'pro')) {
    scores['প্রিমিয়াম'] += 4;
  }
  const base = new Map(pool.map((n, i) => [n, i] as const));
  const sorted = [...pool].sort((a, b) => {
    const d = (scores[b] || 0) - (scores[a] || 0);
    return Math.abs(d) > 0.01 ? d : (base.get(a) || 0) - (base.get(b) || 0);
  });
  return {
    filters: ['সব', ...sorted],
    interested: new Set(sorted.filter((n) => (scores[n] || 0) > 0).slice(0, 3)),
  };
}

/** Does a recipe match a strip filter? */
export function matchesFilter(r: Recipe, filter: string): boolean {
  if (!filter || filter === 'সব') return true;
  if (filter === 'প্রিমিয়াম') return Boolean(r.isPremium);
  if (filter === 'বিনামূল্যে') return !r.isPremium;
  return r.category === filter;
}

function normalize(s?: string) {
  return (s || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Text search over a recipe's name, subtitle, category, cuisine and diet type. */
export function searchRecipes(list: Recipe[], q: string): Recipe[] {
  const nq = normalize(q);
  if (!nq) return list;
  const words = nq.split(' ');
  const scored: { r: Recipe; s: number }[] = [];
  for (const r of list) {
    const title = normalize(r.title);
    const rest = normalize([r.subtitle, r.category, r.cuisine, r.dietType].join(' '));
    if (!words.every((w) => title.includes(w) || rest.includes(w))) continue;
    scored.push({ r, s: (title.startsWith(nq) ? 3 : 0) + (title.includes(nq) ? 2 : 0) + words.filter((w) => title.includes(w)).length });
  }
  return scored.sort((a, b) => b.s - a.s).map((x) => x.r);
}

/** Cooking time in minutes, read from text like "২০ মিনিট", "১ ঘণ্টা ১০ মিনিট" or "২০-২৫ মিনিট" (the longer end). */
export function cookMinutes(text?: string): number | null {
  const s = (text || '').replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
  if (!s.trim()) return null;
  let total = 0;
  let found = false;
  const hour = s.match(/(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(ঘণ্টা|ঘন্টা|hour|hr|h\b)/i);
  if (hour) {
    total += Number(hour[2] || hour[1]) * 60;
    found = true;
  }
  const min = s.match(/(\d+)\s*(?:-\s*(\d+))?\s*(মিনিট|মিঃ|min|m\b)/i);
  if (min) {
    total += Number(min[2] || min[1]);
    found = true;
  }
  if (!found) {
    const nums = s.match(/\d+/g);
    if (!nums) return null;
    total = Math.max(...nums.map(Number));
  }
  return total > 0 ? total : null;
}

export type RecipeSort = '' | 'new' | 'popular';

/** Newest first, or most liked first (rating weighted by how many people rated). */
export function sortRecipes(list: Recipe[], sort: RecipeSort, millis: (ts: unknown) => number | null): Recipe[] {
  if (!sort) return list;
  const copy = [...list];
  if (sort === 'new') return copy.sort((a, b) => (millis(b.createdAt) || 0) - (millis(a.createdAt) || 0));
  const score = (r: Recipe) => (r.rating || 0) * Math.log(2 + (r.ratingCount || 0)) + (r.isFeatured ? 0.5 : 0);
  return copy.sort((a, b) => score(b) - score(a) || (b.rating || 0) - (a.rating || 0) || (millis(b.createdAt) || 0) - (millis(a.createdAt) || 0));
}
