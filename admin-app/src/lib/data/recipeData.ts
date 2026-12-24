import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
  type WriteBatch,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { fb } from '../firebase';
import { joinStepTitle, splitStepTitle } from '../stepTitle';

export type Difficulty = 'সহজ' | 'মাঝারি' | 'কঠিন';
export type Diet = 'ভেজ' | 'নন-ভেজ';

export interface RecipeCard {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  cuisine: string;
  dietType: Diet;
  category: string;
  cookTime: string;
  prepTime: string;
  difficulty: Difficulty;
  servings: string;
  rating: number;
  ratingCount: number;
  isPremium: boolean;
  isFeatured: boolean;
  orderIndex: number;
  createdByUid?: string;
  createdByName?: string;
  createdAt?: unknown;
}

export interface StepItem {
  title: string;
  text: string;
  image: string;
}

export interface RecipeBody {
  ingredients: string[];
  steps: StepItem[];
  chefTip: string;
}

/** Limits from the database rules. */
export const LIMITS = {
  title: 140,
  subtitle: 260,
  cover: 350000,
  list: 40,
  chefTip: 1200,
  /** Whole text document must stay under Firestore's 1 MiB. */
  contentDoc: 1_000_000,
};

function toCard(d: QueryDocumentSnapshot | { id: string; data: () => any }): RecipeCard {
  const r = d.data() as Record<string, any>;
  return {
    id: d.id,
    title: r.title || '',
    subtitle: r.subtitle || '',
    imageUrl: r.imageUrl || '',
    cuisine: r.cuisine || '',
    dietType: r.dietType === 'ভেজ' ? 'ভেজ' : 'নন-ভেজ',
    category: r.category || '',
    cookTime: r.cookTime || '',
    prepTime: r.prepTime || '',
    difficulty: ['সহজ', 'মাঝারি', 'কঠিন'].includes(r.difficulty) ? r.difficulty : 'সহজ',
    servings: r.servings || '',
    rating: typeof r.rating === 'number' ? r.rating : 0,
    ratingCount: Number.isInteger(r.ratingCount) ? r.ratingCount : 0,
    isPremium: r.isPremium === true,
    isFeatured: r.isFeatured === true,
    orderIndex: Number.isInteger(r.orderIndex) ? r.orderIndex : 0,
    createdByUid: r.createdByUid,
    createdByName: r.createdByName,
    createdAt: r.createdAt,
  };
}

export type RecipeFilter = 'all' | 'free' | 'premium' | 'featured';

export interface RecipePage {
  items: RecipeCard[];
  cursor: QueryDocumentSnapshot | null;
}

export async function listRecipes(opts: {
  filter: RecipeFilter;
  category?: string;
  search?: string;
  after?: QueryDocumentSnapshot | null;
  pageSize?: number;
}): Promise<RecipePage> {
  const { db, paths } = fb();
  const size = opts.pageSize ?? 30;
  const c: QueryConstraint[] = [];
  const s = (opts.search || '').trim();
  if (s) {
    // Title starts with the search text (Firestore can't search inside words).
    c.push(where('title', '>=', s), where('title', '<=', s + '\uf8ff'), orderBy('title'));
  } else {
    if (opts.filter === 'free') c.push(where('isPremium', '==', false));
    if (opts.filter === 'premium') c.push(where('isPremium', '==', true));
    if (opts.filter === 'featured') c.push(where('isFeatured', '==', true));
    if (opts.category) c.push(where('category', '==', opts.category));
    // Filters plus a sort need composite indexes; sort on the phone instead when filtering.
    if (opts.filter === 'all' && !opts.category) c.push(orderBy('createdAt', 'desc'));
  }
  if (opts.after) c.push(startAfter(opts.after));
  c.push(limit(size));
  const snap = await getDocs(query(collection(db, paths.recipes), ...c));
  let items = snap.docs.map(toCard);
  if (s && opts.filter !== 'all') {
    items = items.filter((r) =>
      opts.filter === 'free' ? !r.isPremium : opts.filter === 'premium' ? r.isPremium : r.isFeatured
    );
  }
  return { items, cursor: snap.docs.length === size ? snap.docs[snap.docs.length - 1] : null };
}

export async function getRecipe(id: string): Promise<{ card: RecipeCard; body: RecipeBody } | null> {
  const { db, paths } = fb();
  const cardSnap = await getDoc(doc(db, paths.recipes, id));
  if (!cardSnap.exists()) return null;
  const card = toCard({ id: cardSnap.id, data: () => cardSnap.data() });
  const bodySnap = await getDoc(doc(db, paths.recipes, id, paths.recipeContent[0], paths.recipeContent[1]));
  const b = (bodySnap.exists() ? bodySnap.data() : {}) as Record<string, any>;
  const rawSteps: string[] = Array.isArray(b.steps) ? b.steps : [];
  const imgs: string[] = Array.isArray(b.stepImages) ? b.stepImages : [];
  // v2 keeps steps as {title, text, imageUrl}; v1 as strings with a "[[title]]" prefix.
  const steps: StepItem[] = rawSteps.map((s: any, i) => {
    if (s && typeof s === 'object') return { title: s.title || '', text: s.text || '', image: s.imageUrl || '' };
    const { title, text } = splitStepTitle(String(s));
    return { title, text, image: imgs[i] || '' };
  });
  return {
    card,
    body: {
      ingredients: Array.isArray(b.ingredients) ? b.ingredients.map(String) : [],
      steps,
      chefTip: typeof b.chefTip === 'string' ? b.chefTip : '',
    },
  };
}

export function emptyRecipe(): { card: RecipeCard; body: RecipeBody } {
  return {
    card: {
      id: '',
      title: '',
      subtitle: '',
      imageUrl: '',
      cuisine: 'বাংলাদেশি',
      dietType: 'নন-ভেজ',
      category: '',
      cookTime: '',
      prepTime: '',
      difficulty: 'সহজ',
      servings: '',
      rating: 0,
      ratingCount: 0,
      isPremium: true,
      isFeatured: false,
      orderIndex: 0,
    },
    body: { ingredients: [], steps: [{ title: '', text: '', image: '' }], chefTip: '' },
  };
}

function contentPayload(body: RecipeBody): Record<string, unknown> {
  const { paths } = fb();
  const steps = body.steps.filter((s) => s.text.trim() || s.title.trim() || s.image);
  const ingredients = body.ingredients.map((x) => x.trim()).filter(Boolean);
  if (paths.schema === 'v2') {
    return {
      ingredients,
      steps: steps.map((s) => ({ title: s.title.trim(), text: s.text.trim(), imageUrl: s.image })),
      chefTip: body.chefTip.trim(),
      updatedAt: serverTimestamp(),
    };
  }
  const out: Record<string, unknown> = {
    ingredients,
    steps: steps.map((s) => joinStepTitle(s.title, s.text)),
    chefTip: body.chefTip.trim(),
    updatedAt: serverTimestamp(),
  };
  if (steps.some((s) => s.image)) out.stepImages = steps.map((s) => s.image || '');
  return out;
}

export const contentSize = (body: RecipeBody) => JSON.stringify(contentPayload(body)).length;

/** Problems that would make the database refuse the recipe, in Bangla. */
export function checkRecipe(card: RecipeCard, body: RecipeBody): string[] {
  const p: string[] = [];
  if (card.title.trim().length < 2) p.push('রেসিপির নাম লিখুন।');
  if (card.title.length > LIMITS.title) p.push('নাম অনেক বড়।');
  if (card.subtitle.length > LIMITS.subtitle) p.push('ছোট বর্ণনা ২৬০ অক্ষরের মধ্যে রাখুন।');
  if (!card.imageUrl) p.push('মূল ছবি (থাম্বনেইল) দিন।');
  if (card.imageUrl.length > LIMITS.cover) p.push('মূল ছবি অনেক বড়, আবার বেছে নিন।');
  if (!card.category) p.push('ক্যাটাগরি বেছে নিন।');
  if (card.cookTime.length > 40 || card.prepTime.length > 40 || card.servings.length > 30) p.push('সময়/পরিবেশন ঘর ছোট করুন।');
  if (body.ingredients.length > LIMITS.list) p.push('উপকরণ ৪০টির বেশি হতে পারবে না।');
  if (body.steps.length > LIMITS.list) p.push('ধাপ ৪০টির বেশি হতে পারবে না।');
  if (body.chefTip.length > LIMITS.chefTip) p.push('শেফের টিপস ১২০০ অক্ষরের মধ্যে রাখুন।');
  if (contentSize(body) > LIMITS.contentDoc) p.push('ধাপের ছবিগুলো মিলিয়ে ১ MB এর বেশি হয়ে গেছে। কয়েকটা ছবি বাদ দিন বা ছোট করুন।');
  return p;
}

/**
 * Saves the recipe. restore=true puts a hidden (draft) recipe back under its old id, so the app's favourites,
 * history and the blog post's id still match. extra adds more writes to the same all-or-nothing batch.
 */
export async function saveRecipe(
  card: RecipeCard,
  body: RecipeBody,
  opts: { restore?: boolean; extra?: (b: WriteBatch) => void } = {}
): Promise<string> {
  const { db, paths, auth } = fb();
  const isNew = !card.id || !!opts.restore;
  const id = card.id || doc(collection(db, paths.recipes)).id;
  const ref = doc(db, paths.recipes, id);
  const fields: Record<string, unknown> = {
    title: card.title.trim(),
    subtitle: card.subtitle.trim(),
    imageUrl: card.imageUrl,
    cuisine: card.cuisine.trim().slice(0, 40),
    dietType: card.dietType,
    category: card.category,
    cookTime: card.cookTime.trim(),
    difficulty: card.difficulty,
    rating: card.rating,
    ratingCount: card.ratingCount,
    isPremium: card.isPremium,
    isFeatured: card.isFeatured,
    orderIndex: card.orderIndex,
    updatedAt: serverTimestamp(),
  };
  if (card.prepTime.trim()) fields.prepTime = card.prepTime.trim();
  if (card.servings.trim()) fields.servings = card.servings.trim();
  const batch = writeBatch(db);
  if (isNew) {
    const u = auth.currentUser;
    batch.set(ref, {
      ...fields,
      createdByUid: (opts.restore && card.createdByUid) || u?.uid || '',
      createdByName: ((opts.restore && card.createdByName) || u?.displayName || 'অ্যাডমিন').slice(0, 100),
      createdAt: serverTimestamp(),
    });
  } else {
    batch.update(ref, fields);
  }
  batch.set(doc(db, paths.recipes, id, paths.recipeContent[0], paths.recipeContent[1]), contentPayload(body));
  opts.extra?.(batch);
  await batch.commit();
  return id;
}

export async function setRecipeFlag(id: string, field: 'isPremium' | 'isFeatured', value: boolean): Promise<void> {
  const { db, paths } = fb();
  await updateDoc(doc(db, paths.recipes, id), { [field]: value, updatedAt: serverTimestamp() });
}

export async function deleteRecipe(id: string): Promise<void> {
  const { db, paths } = fb();
  await deleteDoc(doc(db, paths.recipes, id, paths.recipeContent[0], paths.recipeContent[1])).catch(() => {});
  await deleteDoc(doc(db, paths.recipes, id));
}

// ---------- Categories ----------

export interface Category {
  id: string;
  name: string;
  /** The app's built-in picture (lib/categoryIcons.ts); '' = the app guesses from the name. */
  iconKey: string;
  iconImageUrl: string;
  orderIndex: number;
  isActive: boolean;
}

export async function listCategories(): Promise<Category[]> {
  const { db, paths } = fb();
  const snap = await getDocs(collection(db, paths.categories));
  return snap.docs
    .map((d) => ({
      id: d.id,
      name: d.get('name') || '',
      iconKey: typeof d.get('iconKey') === 'string' ? String(d.get('iconKey')).slice(0, 40) : '',
      iconImageUrl: d.get('iconImageUrl') || '',
      orderIndex: Number.isInteger(d.get('orderIndex')) ? d.get('orderIndex') : 0,
      isActive: d.get('isActive') !== false,
    }))
    .sort((a, b) => a.orderIndex - b.orderIndex || a.name.localeCompare(b.name));
}

export async function saveCategory(c: Category): Promise<string> {
  const { db, paths } = fb();
  const fields: Record<string, unknown> = {
    name: c.name.trim().slice(0, 40),
    orderIndex: Math.max(0, Math.round(c.orderIndex)),
    isActive: c.isActive,
    updatedAt: serverTimestamp(),
  };
  if (c.iconImageUrl) fields.iconImageUrl = c.iconImageUrl;
  else if (c.id) fields.iconImageUrl = deleteField();
  if (c.iconKey) fields.iconKey = c.iconKey.slice(0, 40);
  else if (c.id) fields.iconKey = deleteField();
  if (!c.id) {
    const ref = doc(collection(db, paths.categories));
    await setDoc(ref, { ...fields, createdAt: serverTimestamp() });
    return ref.id;
  }
  await updateDoc(doc(db, paths.categories, c.id), fields);
  return c.id;
}

/** After a rename, moves the recipes that used the old name to the new one. Returns how many moved. */
export async function renameCategoryInRecipes(oldName: string, newName: string): Promise<number> {
  const { db, paths } = fb();
  const snap = await getDocs(query(collection(db, paths.recipes), where('category', '==', oldName)));
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = writeBatch(db);
    snap.docs.slice(i, i + 400).forEach((d) => batch.update(d.ref, { category: newName, updatedAt: serverTimestamp() }));
    await batch.commit();
  }
  return snap.docs.length;
}

export async function swapCategoryOrder(a: Category, b: Category): Promise<void> {
  const { db, paths } = fb();
  const batch = writeBatch(db);
  const ao = a.orderIndex === b.orderIndex ? b.orderIndex + 1 : b.orderIndex;
  batch.update(doc(db, paths.categories, a.id), { orderIndex: ao, updatedAt: serverTimestamp() });
  batch.update(doc(db, paths.categories, b.id), { orderIndex: a.orderIndex, updatedAt: serverTimestamp() });
  await batch.commit();
}

export async function deleteCategory(id: string): Promise<void> {
  const { db, paths } = fb();
  await deleteDoc(doc(db, paths.categories, id));
}

export async function countRecipesInCategory(name: string): Promise<number> {
  const { db, paths } = fb();
  const { getCountFromServer } = await import('firebase/firestore');
  return (await getCountFromServer(query(collection(db, paths.recipes), where('category', '==', name)))).data().count;
}
