import { router } from 'expo-router';
import type { Recipe } from './types';

/**
 * Opening a recipe from a list goes through here. When the person can't open
 * a premium recipe yet, the gate shows a popup (watch an ad / become a member)
 * before the recipe page opens. Anything else opens the page right away.
 */
type Gate = (recipe: Recipe | string) => boolean;
let gate: Gate | null = null;

export function setPremiumGate(g: Gate | null) {
  gate = g;
}

export function openRecipe(recipe: Recipe | string) {
  if (gate && gate(recipe)) return;
  const id = typeof recipe === 'string' ? recipe : recipe.id;
  router.push(`/recipe/${encodeURIComponent(id)}`);
}
