import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  onSnapshot,
  query,
  Timestamp,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { AppState } from 'react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { APP_CONFIG_COLLECTION, APP_CONFIG_DOC, normalizeAppConfig } from '../lib/appConfig';
import { dietOf, fetchBloggerRecipes, levelOf, titleKey, type BloggerRecipe } from '../lib/blogger';
import { emptyCatalog, loadCatalog, saveCatalog, type CatalogCache } from '../lib/catalogCache';
import { backoff, errorKind, onReconnect } from '../lib/connection';
import { publicDb as db } from '../lib/firebase';
import { DEFAULT_SITE_EXTRAS, extrasFromDoc, type SiteExtras } from '../lib/siteExtras';
import { sortByNewestCreatedAt, sortByOrderIndexAsc, sortRecipesNewestFirst } from '../lib/service';
import type { BlogPost, CookingTip, Recipe, RecipeCategory, SiteSettings } from '../lib/types';

/** Why the recipes could not be read: no internet, or the server is busy. */
export type DataErrorKind = 'offline' | 'busy' | null;

interface DataState {
  loaded: boolean;
  error: boolean;
  errorKind: DataErrorKind;
  recipes: Recipe[];
  categories: RecipeCategory[];
  tips: CookingTip[];
  blogPosts: BlogPost[];
  siteSettings: SiteSettings | null;
  siteExtras: SiteExtras;
  /** appConfig/main as stored (null when missing, undefined before the first read). */
  appConfigRaw: Record<string, unknown> | null | undefined;
  /** siteSettings/siteTheme (website colours), null when missing. */
  siteThemeDoc: Record<string, unknown> | null | undefined;
  /** Read again (pull to refresh, the retry button). */
  reload: () => void;
}

const DataContext = createContext<DataState | null>(null);

/**
 * Where everything comes from, so the app runs on Firebase's free plan with
 * many daily users (the free plan allows 50,000 document reads a day in all):
 * - Free recipes and the premium list: the Blogger site's public feed (no Firebase cost),
 *   read again at most every BLOGGER_EVERY_MS.
 * - appConfig/main: 1 read, at most once every CONFIG_MAIN_EVERY_MS (so the admin app's changes show soon).
 * - The website colours: 1 read, at most once every CONFIG_EVERY_MS.
 * - Categories, tips, blog posts, site settings and premium recipes not yet on the blog:
 *   read whole at most once every `catalogRefreshDays` days (set in appConfig, default 7), or sooner when
 *   the admin app raises appConfig.catalogVersion ("অ্যাপে এখনই পাঠান").
 * - The text of a premium recipe: one read when someone who may open it opens it.
 * Everything is kept on the phone, so the app opens and works from that copy.
 */
const BLOGGER_EVERY_MS = 30 * 60 * 1000;
const CONFIG_EVERY_MS = 12 * 60 * 60 * 1000;
const CONFIG_MAIN_EVERY_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const RESYNC_AFTER_MS = 10 * 60 * 1000;
const BUSY_RETRY_MS = 30 * 60 * 1000;

const CATALOG_COLLECTIONS = ['categories', 'tips', 'blogPosts'] as const;
const CATALOG_DOCS = ['siteSettings/main', 'siteSettings/siteExtras'] as const;
const CONFIG_MAIN = `${APP_CONFIG_COLLECTION}/${APP_CONFIG_DOC}`;
const THEME_DOC = 'siteSettings/siteTheme';
/**
 * appConfig/pulse: the admin app writes the time of each change there (a recipe posted on the blog, a tip, a
 * blog post, a premium recipe). While the app is open it keeps a live listener on that one document
 * (1 read when it opens, 1 per change) and reads the blog feed and appConfig/main again at once, so a new
 * recipe shows within seconds instead of waiting for BLOGGER_EVERY_MS. If appConfig/main's catalogVersion went
 * up too, the Firebase list is read again as usual. The blog is read a second time a minute later, in case
 * Blogger's feed was a moment behind the post.
 */
const PULSE_DOC = 'pulse';
const PULSE_FIRST_MS = 4000;
const PULSE_AGAIN_MS = 60 * 1000;

type Row = Record<string, unknown> & { id: string };

function rowOf(d: QueryDocumentSnapshot<DocumentData>): Row {
  return { ...(d.data() as Record<string, unknown>), id: d.id };
}

function bloggerToRecipe(b: BloggerRecipe): Recipe {
  const m = b.meta || {};
  return {
    id: b.id,
    title: b.title,
    subtitle: b.summary,
    imageUrl: b.cover,
    cuisine: m.cuisine || 'বাংলা',
    dietType: dietOf(m.dietType),
    category: b.category,
    cookTime: m.cookTime || '',
    prepTime: m.prepTime,
    difficulty: levelOf(m.difficulty),
    servings: m.servings,
    rating: 0,
    ratingCount: 0,
    isPremium: b.isPremium,
    isFeatured: false,
    orderIndex: 0,
    createdAt: Timestamp.fromMillis(b.published || b.updated || 0),
    updatedAt: Timestamp.fromMillis(b.updated || b.published || 0),
    source: 'blogger',
    content: b.isPremium ? null : b.content,
    webUrl: b.url,
  };
}

/**
 * Free recipes come from the blog. Premium recipes: the blog's teaser gives the card
 * (its picture is a link, not a picture stored in the database); the text is the
 * Firestore recipe with the same id, or else the same name. Premium recipes that are
 * only in Firestore so far still show.
 */
function mergeRecipes(blog: BloggerRecipe[], fsPremium: Row[]): Recipe[] {
  const fs = (fsPremium as unknown as Recipe[]).filter((r) => r && r.isPremium === true);
  // A blog post carries the recipe's id in lower case, with "r-" in front when it starts with a digit.
  const fsById = new Map<string, Recipe>();
  for (const r of fs) {
    const low = String(r.id || '').toLowerCase();
    fsById.set(r.id, r);
    fsById.set(low, r);
    fsById.set(`r-${low.replace(/[^a-z0-9-]/g, '-')}`.slice(0, 60), r);
  }
  const fsByTitle = new Map(fs.map((r) => [titleKey(r.title), r]));
  const used = new Set<string>();
  const out: Recipe[] = [];

  for (const b of blog) {
    if (!b.isPremium) continue;
    const match = fsById.get(b.id) || fsByTitle.get(titleKey(b.title));
    const card = bloggerToRecipe(b);
    if (match) {
      used.add(match.id);
      out.push({
        ...match,
        ...card,
        id: match.id,
        isPremium: true,
        imageUrl: card.imageUrl || match.imageUrl,
        subtitle: card.subtitle || match.subtitle,
        rating: match.rating || 0,
        ratingCount: match.ratingCount || 0,
        isFeatured: Boolean(match.isFeatured),
        source: 'firestore',
        content: null,
      });
    } else {
      out.push({ ...card, isPremium: true, source: 'firestore', content: null });
    }
  }
  for (const r of fs) if (!used.has(r.id)) out.push({ ...r, source: 'firestore', content: null });

  const premiumTitles = new Set(out.map((r) => titleKey(r.title)));
  const premiumIds = new Set(out.map((r) => r.id));
  for (const b of blog) {
    if (b.isPremium || premiumIds.has(b.id) || premiumTitles.has(titleKey(b.title))) continue;
    out.push(bloggerToRecipe(b));
  }
  return out;
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [cat, setCat] = useState<CatalogCache | null>(null);
  const catRef = useRef<CatalogCache>(emptyCatalog());
  const [loaded, setLoaded] = useState(false);
  const [kind, setKind] = useState<DataErrorKind>(null);
  const [round, setRound] = useState(0);
  const [ready, setReady] = useState(false);
  const failures = useRef(0);
  const lastSync = useRef(0);
  const forced = useRef(false);
  /** 0 nothing, 1 read the blog again, 2 read the blog and appConfig/main again (set by the pulse listener). */
  const pulsed = useRef<0 | 1 | 2>(0);

  const commit = useCallback((next: CatalogCache) => {
    catRef.current = next;
    setCat(next);
    saveCatalog(next);
  }, []);

  // 1) Show what the phone already has, at once.
  useEffect(() => {
    let alive = true;
    loadCatalog().then((c) => {
      if (!alive) return;
      if (c) {
        catRef.current = c;
        setCat(c);
        if ((c.lists.blogger || []).length || (c.lists.recipes || []).length) setLoaded(true);
      }
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // 2) Look again when the app or the internet comes back, if the last look is old.
  useEffect(
    () =>
      onReconnect(() => {
        if (Date.now() - lastSync.current > RESYNC_AFTER_MS) setRound((r) => r + 1);
      }),
    []
  );

  // 2b) Hear the admin app's changes at once while the app is in front (appConfig/pulse).
  useEffect(() => {
    if (!ready) return;
    let unsub: (() => void) | null = null;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const kick = (level: 1 | 2) => {
      pulsed.current = Math.max(pulsed.current, level) as 1 | 2;
      setRound((r) => r + 1);
    };
    const listen = () => {
      if (unsub) return;
      unsub = onSnapshot(
        doc(db, APP_CONFIG_COLLECTION, PULSE_DOC),
        (snap) => {
          const v = snap.exists() ? Number(snap.get('catalogVersion')) || 0 : 0;
          const c = catRef.current;
          const seen = c.fullAt.pulse;
          if (!v || (seen !== undefined && v <= seen)) return;
          commit({ ...c, fullAt: { ...c.fullAt, pulse: v } });
          // First time on this phone: only act if the change is newer than the last blog read.
          if (seen === undefined && v <= (c.fullAt.blogger || 0)) return;
          timers.push(setTimeout(() => kick(2), PULSE_FIRST_MS), setTimeout(() => kick(1), PULSE_AGAIN_MS));
        },
        () => {
          // Dropped (offline, or the rules refuse it): listen again the next time the app comes to the front.
          unsub = null;
        }
      );
    };
    const stop = () => {
      unsub?.();
      unsub = null;
    };
    if (AppState.currentState === 'active' || AppState.currentState == null) listen();
    const sub = AppState.addEventListener('change', (st) => (st === 'active' ? listen() : stop()));
    return () => {
      sub.remove();
      stop();
      timers.forEach(clearTimeout);
    };
  }, [ready, commit]);

  // 3) Read what is due.
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const force = forced.current;
    forced.current = false;
    const pulse = pulsed.current;
    pulsed.current = 0;

    const retryLater = (busy: boolean) => {
      if (retryTimer) return;
      const wait = busy ? BUSY_RETRY_MS : backoff(failures.current);
      failures.current += 1;
      retryTimer = setTimeout(() => setRound((r) => r + 1), wait);
    };

    const now = Date.now();
    const c0 = catRef.current;
    const raw = c0.docs[`${APP_CONFIG_COLLECTION}/${APP_CONFIG_DOC}`];
    const cfg = normalizeAppConfig(raw || {});

    const blogDue = force || pulse > 0 || now - (c0.fullAt.blogger || 0) > BLOGGER_EVERY_MS || !(c0.lists.blogger || []).length;
    const mainDue = force || pulse === 2 || now - (c0.fullAt.configMain || 0) > CONFIG_MAIN_EVERY_MS || raw === undefined;
    const themeDue = now - (c0.fullAt.config || 0) > CONFIG_EVERY_MS || c0.docs[THEME_DOC] === undefined;
    // A pull to refresh reads the Firestore part too, but at most once a day.
    const catalogDueBy = (c: ReturnType<typeof normalizeAppConfig>) =>
      now - (c0.fullAt.catalog || 0) > c.catalogRefreshDays * DAY_MS ||
      (force && now - (c0.fullAt.catalog || 0) > DAY_MS) ||
      !c0.fullAt.catalog ||
      c.catalogVersion > (c0.fullAt.catalogVersion || 0);

    const readBlog = async () => {
      if (!blogDue) return;
      const list = await fetchBloggerRecipes(cfg.bloggerUrl);
      const cur = catRef.current;
      commit({
        ...cur,
        lists: { ...cur.lists, blogger: list as unknown as Array<Record<string, unknown>> },
        fullAt: { ...cur.fullAt, blogger: Date.now() },
      });
    };

    const readConfig = async () => {
      const paths = [mainDue ? CONFIG_MAIN : '', themeDue ? THEME_DOC : ''].filter(Boolean);
      if (!paths.length) return;
      const snaps = await Promise.all(
        paths.map((p) => {
          const [c, id] = p.split('/');
          return getDocFromServer(doc(db, c, id));
        })
      );
      const cur = catRef.current;
      const docs = { ...cur.docs };
      paths.forEach((p, i) => {
        docs[p] = snaps[i].exists() ? (snaps[i].data() as Record<string, unknown>) : null;
      });
      const at = Date.now();
      commit({
        ...cur,
        docs,
        fullAt: { ...cur.fullAt, ...(mainDue ? { configMain: at } : {}), ...(themeDue ? { config: at } : {}) },
      });
    };

    const readCatalog = async () => {
      // Decided after appConfig is read, so a new catalogVersion takes effect in the same round.
      const fresh = normalizeAppConfig(catRef.current.docs[CONFIG_MAIN] || {});
      if (!catalogDueBy(fresh)) return;
      const [premium, ...rest] = await Promise.all([
        // Only premium recipes: free ones live on the blog.
        getDocsFromServer(query(collection(db, 'recipes'), where('isPremium', '==', true))),
        ...CATALOG_COLLECTIONS.map((n) => getDocsFromServer(collection(db, n))),
      ]);
      const docSnaps = await Promise.all(
        CATALOG_DOCS.map((p) => {
          const [c, id] = p.split('/');
          return getDocFromServer(doc(db, c, id));
        })
      );
      const cur = catRef.current;
      const lists: Record<string, Row[]> = { ...cur.lists, recipes: premium.docs.map(rowOf) };
      CATALOG_COLLECTIONS.forEach((n, i) => {
        lists[n] = rest[i].docs.map(rowOf);
      });
      const docs = { ...cur.docs };
      CATALOG_DOCS.forEach((p, i) => {
        docs[p] = docSnaps[i].exists() ? (docSnaps[i].data() as Record<string, unknown>) : null;
      });
      commit({ ...cur, lists, docs, fullAt: { ...cur.fullAt, catalog: Date.now(), catalogVersion: fresh.catalogVersion } });
    };

    (async () => {
      const results = await Promise.allSettled([readBlog(), readConfig().then(readCatalog, (e) => readCatalog().then(() => Promise.reject(e)))]);
      if (!alive) return;
      lastSync.current = Date.now();
      const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
      const cur = catRef.current;
      const haveRecipes = Boolean((cur.lists.blogger || []).length || (cur.lists.recipes || []).length);
      setLoaded(true);
      if (!failed.length) {
        failures.current = 0;
        setKind(null);
        return;
      }
      const busy = failed.some((f) => errorKind(f.reason) === 'busy');
      // With recipes on the phone the app works as usual; the message is only for an empty app.
      setKind(haveRecipes ? null : busy ? 'busy' : 'offline');
      retryLater(busy);
    })();

    return () => {
      alive = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [ready, round, commit]);

  const reload = useCallback(() => {
    forced.current = true;
    failures.current = 0;
    setRound((r) => r + 1);
  }, []);

  const blogList = cat?.lists.blogger as unknown as BloggerRecipe[] | undefined;
  const fsList = cat?.lists.recipes as Row[] | undefined;
  const recipes = useMemo(
    () => sortRecipesNewestFirst(mergeRecipes(blogList || [], fsList || [])),
    [blogList, fsList]
  );

  const fsCategories = cat?.lists.categories;
  const categories = useMemo(() => {
    const list = ((fsCategories || []) as unknown as RecipeCategory[]).filter((c) => c.isActive !== false);
    // Categories used on the blog that the category list doesn't have yet.
    const names = new Set(list.map((c) => c.name));
    const extra: RecipeCategory[] = [];
    for (const r of recipes) {
      if (r.category && !names.has(r.category)) {
        names.add(r.category);
        extra.push({ id: `blog-${extra.length}`, name: r.category, orderIndex: 900 + extra.length, isActive: true });
      }
    }
    return sortByOrderIndexAsc([...list, ...extra]);
  }, [fsCategories, recipes]);

  const tips = useMemo(
    () =>
      sortByNewestCreatedAt(
        (((cat?.lists.tips || []) as unknown) as CookingTip[]).filter((t) => t.isPublished !== false),
        'tip_'
      ),
    [cat?.lists.tips]
  );
  const blogPosts = useMemo(
    () =>
      sortByNewestCreatedAt(
        (((cat?.lists.blogPosts || []) as unknown) as BlogPost[]).filter((b) => b.isPublished !== false),
        'blog_'
      ),
    [cat?.lists.blogPosts]
  );
  const siteSettings = (cat?.docs['siteSettings/main'] as SiteSettings | null | undefined) ?? null;
  const extrasRaw = cat?.docs['siteSettings/siteExtras'];
  const siteExtras = useMemo(
    () => (extrasRaw === undefined ? DEFAULT_SITE_EXTRAS : extrasFromDoc(extrasRaw)),
    [extrasRaw]
  );
  const appConfigRaw = cat?.docs[CONFIG_MAIN];
  const siteThemeDoc = cat?.docs['siteSettings/siteTheme'];

  const value = useMemo(
    () => ({
      loaded,
      error: kind !== null,
      errorKind: kind,
      recipes,
      categories,
      tips,
      blogPosts,
      siteSettings,
      siteExtras,
      appConfigRaw,
      siteThemeDoc,
      reload,
    }),
    [loaded, kind, recipes, categories, tips, blogPosts, siteSettings, siteExtras, appConfigRaw, siteThemeDoc, reload]
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataState {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
