import { Image } from 'expo-image';
import { resolveImageUrl } from './format';
import { localStore } from './localStore';
import type { Recipe, RecipeContent } from './types';

/**
 * Favourite recipes are kept on the phone so they can be read without
 * internet. Only recipes the person has already opened (so already counted
 * in their limit) are kept.
 */
export interface OfflineRecipe {
  recipe: Recipe;
  content: RecipeContent;
  savedAt: number;
}

const KEY = (id: string) => `rs_offline_recipe_${id}`;
const INDEX = 'rs_offline_index';
const MAX_CHARS = 400_000;

function readIndex(): string[] {
  try {
    const raw = JSON.parse(localStore.getItem(INDEX) || '[]');
    return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function hasOfflineRecipe(id: string): boolean {
  return localStore.getItem(KEY(id)) !== null;
}

/** How many recipes are kept on the phone now. */
export function offlineCount(): number {
  return readIndex().length;
}

/**
 * Keeps a recipe on the phone. `limit` is how many this person may keep
 * (more for members, see OFFLINE_LIMITS). Returns false when it was not kept.
 */
export function saveOfflineRecipe(recipe: Recipe, content: RecipeContent, limit = Infinity): boolean {
  if (!hasOfflineRecipe(recipe.id) && readIndex().length >= limit) return false;
  // Keep plain fields only (timestamps don't survive JSON).
  const { createdAt, updatedAt, ...r } = recipe;
  const c: RecipeContent = {
    ingredients: Array.isArray(content.ingredients) ? content.ingredients : [],
    steps: Array.isArray(content.steps) ? content.steps : [],
    stepImages: Array.isArray(content.stepImages) ? content.stepImages.map((s) => (typeof s === 'string' && s.length < 2000 ? s : '')) : [],
    chefTip: content.chefTip || '',
  };
  const data: OfflineRecipe = { recipe: r as Recipe, content: c, savedAt: Date.now() };
  let json = JSON.stringify(data);
  if (json.length > MAX_CHARS) {
    data.content.stepImages = [];
    json = JSON.stringify(data);
    if (json.length > MAX_CHARS) return false;
  }
  localStore.setItem(KEY(recipe.id), json);
  const idx = readIndex();
  if (!idx.includes(recipe.id)) localStore.setItem(INDEX, JSON.stringify([...idx, recipe.id]));
  const urls = [recipe.imageUrl, ...(c.stepImages || [])]
    .map((u) => resolveImageUrl(u))
    .filter((u): u is string => Boolean(u && /^https?:/i.test(u)));
  if (urls.length) Image.prefetch(urls, 'memory-disk').catch(() => {});
  return true;
}

export function removeOfflineRecipe(id: string): void {
  localStore.removeItem(KEY(id));
  localStore.setItem(INDEX, JSON.stringify(readIndex().filter((x) => x !== id)));
}

export function getOfflineRecipe(id: string): OfflineRecipe | null {
  try {
    const raw = localStore.getItem(KEY(id));
    return raw ? (JSON.parse(raw) as OfflineRecipe) : null;
  } catch {
    return null;
  }
}

/** Saved favourites, in the order of the favourites list when given. */
export function listOfflineRecipes(order?: string[]): OfflineRecipe[] {
  const ids = order && order.length ? order.filter((id) => hasOfflineRecipe(id)) : readIndex();
  return ids.map(getOfflineRecipe).filter((x): x is OfflineRecipe => Boolean(x));
}

/** Drop saved recipes that are no longer favourites. */
export function pruneOfflineRecipes(favoriteIds: string[]): void {
  for (const id of readIndex()) if (!favoriteIds.includes(id)) removeOfflineRecipe(id);
}
