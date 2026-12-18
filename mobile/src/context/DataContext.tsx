import { collection, doc, onSnapshot } from 'firebase/firestore';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { db } from '../lib/firebase';
import { DEFAULT_SITE_EXTRAS, extrasFromDoc, type SiteExtras } from '../lib/siteExtras';
import { sortByNewestCreatedAt, sortByOrderIndexAsc, sortRecipesNewestFirst } from '../lib/service';
import type {
  BlogPost,
  CookingTip,
  Recipe,
  RecipeCategory,
  SiteSettings,
  SubscriptionPlan,
} from '../lib/types';

interface DataState {
  loaded: boolean;
  error: boolean;
  recipes: Recipe[];
  categories: RecipeCategory[];
  plans: SubscriptionPlan[];
  tips: CookingTip[];
  blogPosts: BlogPost[];
  siteSettings: SiteSettings | null;
  siteExtras: SiteExtras;
}

const DataContext = createContext<DataState | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [categories, setCategories] = useState<RecipeCategory[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [tips, setTips] = useState<CookingTip[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [siteExtras, setSiteExtras] = useState<SiteExtras>(DEFAULT_SITE_EXTRAS);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fail = () => {
      setError(true);
      setLoaded(true);
    };
    const unsubs = [
      onSnapshot(
        collection(db, 'recipes'),
        (snap) => {
          setRecipes(sortRecipesNewestFirst(snap.docs.map((d) => ({ ...(d.data() as Recipe), id: d.id }))));
          setError(false);
          setLoaded(true);
        },
        fail
      ),
      onSnapshot(
        collection(db, 'categories'),
        (snap) =>
          setCategories(
            sortByOrderIndexAsc(
              snap.docs
                .map((d) => ({ ...(d.data() as RecipeCategory), id: d.id }))
                .filter((c) => c.isActive !== false)
            )
          ),
        () => {}
      ),
      onSnapshot(
        collection(db, 'subscriptionPlans'),
        (snap) =>
          setPlans(
            sortByOrderIndexAsc(
              snap.docs
                .map((d) => ({ ...(d.data() as SubscriptionPlan), id: d.id }))
                .filter((p) => p.isActive !== false)
            )
          ),
        () => {}
      ),
      onSnapshot(
        collection(db, 'tips'),
        (snap) =>
          setTips(
            sortByNewestCreatedAt(
              snap.docs
                .map((d) => ({ ...(d.data() as CookingTip), id: d.id }))
                .filter((t) => t.isPublished !== false),
              'tip_'
            )
          ),
        () => {}
      ),
      onSnapshot(
        collection(db, 'blogPosts'),
        (snap) =>
          setBlogPosts(
            sortByNewestCreatedAt(
              snap.docs
                .map((d) => ({ ...(d.data() as BlogPost), id: d.id }))
                .filter((b) => b.isPublished !== false),
              'blog_'
            )
          ),
        () => {}
      ),
      onSnapshot(
        doc(db, 'siteSettings', 'main'),
        (snap) => setSiteSettings(snap.exists() ? (snap.data() as SiteSettings) : null),
        () => {}
      ),
      onSnapshot(
        doc(db, 'siteSettings', 'siteExtras'),
        (snap) => setSiteExtras(extrasFromDoc(snap.exists() ? (snap.data() as Record<string, unknown>) : null)),
        () => {}
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const value = useMemo(
    () => ({ loaded, error, recipes, categories, plans, tips, blogPosts, siteSettings, siteExtras }),
    [loaded, error, recipes, categories, plans, tips, blogPosts, siteSettings, siteExtras]
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataState {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
