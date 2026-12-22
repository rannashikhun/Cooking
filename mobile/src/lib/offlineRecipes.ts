import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { resolveImageUrl } from './format';
import { localStore } from './localStore';
import type { Recipe, RecipeContent } from './types';

/**
 * Recipes the person chose with the download button on a recipe page are kept
 * on the phone so they can be read without internet. Only free recipes, and at
 * most OFFLINE_MAX of them: the person removes one to keep another.
 */
export interface OfflineRecipe {
  recipe: Recipe;
  content: RecipeContent;
  savedAt: number;
}

const KEY = (id: string) => `rs_offline_recipe_${id}`;
const INDEX = 'rs_offline_index';
const MAX_CHARS = 400_000;

/** How many recipes anyone may keep on the phone. */
export const OFFLINE_MAX = 5;

const listeners = new Set<() => void>();
function changed() {
  listeners.forEach((f) => f());
}

/** The ids kept on the phone; the component re-renders when the list changes. */
export function useOfflineIds(): string[] {
  const [ids, setIds] = useState<string[]>(() => readIndex());
  useEffect(() => {
    const f = () => setIds(readIndex());
    listeners.add(f);
    f();
    return () => {
      listeners.delete(f);
    };
  }, []);
  return ids;
}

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

export type SaveResult = 'saved' | 'full' | 'premium' | 'too_big';

/** Keeps a free recipe on the phone, up to OFFLINE_MAX of them. */
export function saveOfflineRecipe(recipe: Recipe, content: RecipeContent): SaveResult {
  if (recipe.isPremium) return 'premium';
  if (!hasOfflineRecipe(recipe.id) && readIndex().length >= OFFLINE_MAX) return 'full';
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
    if (json.length > MAX_CHARS) return 'too_big';
  }
  localStore.setItem(KEY(recipe.id), json);
  const idx = readIndex();
  if (!idx.includes(recipe.id)) localStore.setItem(INDEX, JSON.stringify([...idx, recipe.id]));
  const urls = [recipe.imageUrl, ...(c.stepImages || [])]
    .map((u) => resolveImageUrl(u))
    .filter((u): u is string => Boolean(u && /^https?:/i.test(u)));
  if (urls.length) Image.prefetch(urls, 'memory-disk').catch(() => {});
  changed();
  return 'saved';
}

export function removeOfflineRecipe(id: string): void {
  localStore.removeItem(KEY(id));
  localStore.setItem(INDEX, JSON.stringify(readIndex().filter((x) => x !== id)));
  changed();
}

export function getOfflineRecipe(id: string): OfflineRecipe | null {
  try {
    const raw = localStore.getItem(KEY(id));
    return raw ? (JSON.parse(raw) as OfflineRecipe) : null;
  } catch {
    return null;
  }
}

/** Kept recipes, in the order they were saved. */
export function listOfflineRecipes(): OfflineRecipe[] {
  return readIndex().map(getOfflineRecipe).filter((x): x is OfflineRecipe => Boolean(x));
}

/**
 * Older app versions kept favourites (premium ones too, and more than five).
 * Premium recipes are dropped, then the newest OFFLINE_MAX are kept.
 */
export function tidyOfflineRecipes(): void {
  for (const id of readIndex()) {
    const r = getOfflineRecipe(id);
    if (!r || r.recipe.isPremium) removeOfflineRecipe(id);
  }
  const idx = readIndex();
  if (idx.length > OFFLINE_MAX) {
    const byTime = listOfflineRecipes().sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    byTime.slice(OFFLINE_MAX).forEach((x) => removeOfflineRecipe(x.recipe.id));
  }
}
