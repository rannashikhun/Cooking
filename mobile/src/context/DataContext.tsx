import {
  collection,
  doc,
  getDocsFromServer,
  onSnapshot,
  query,
  Timestamp,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { emptyCatalog, loadCatalog, saveCatalog, type CatalogCache } from '../lib/catalogCache';
import { backupCatalog, backupVersion, type BackupCatalog } from '../lib/backup';
import { backoff, errorKind, onReconnect } from '../lib/connection';
import { publicDb as db } from '../lib/firebase';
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

/** Why the server could not answer: no internet, or the database is busy (its daily limit is used up). */
export type DataErrorKind = 'offline' | 'busy' | null;

interface DataState {
  loaded: boolean;
  error: boolean;
  errorKind: DataErrorKind;
  recipes: Recipe[];
  categories: RecipeCategory[];
  plans: SubscriptionPlan[];
  tips: CookingTip[];
  blogPosts: BlogPost[];
  siteSettings: SiteSettings | null;
  siteExtras: SiteExtras;
  /** Read again what changed on the server (pull to refresh, the retry button). */
  reload: () => void;
}

const DataContext = createContext<DataState | null>(null);

/** Large collections: read once, then only the documents changed since. Read whole at most once a day. */
const BIG = ['recipes', 'tips', 'blogPosts'] as const;
/** Small collections and documents: kept live with listeners (a handful of reads). */
const SMALL = ['categories', 'subscriptionPlans'] as const;
const DOCS = ['siteSettings/main', 'siteSettings/siteExtras'] as const;

const FULL_EVERY_MS = 24 * 60 * 60 * 1000;
const RESYNC_AFTER_MS = 10 * 60 * 1000;
const BUSY_RETRY_MS = 10 * 60 * 1000;
const BACKUP_CHECK_MS = 10 * 60 * 1000;

type Row = Record<string, unknown> & { id: string };

function millis(ts: unknown): number {
  const t = ts as { toMillis?: () => number; seconds?: number } | null | undefined;
  if (t && typeof t.toMillis === 'function') return t.toMillis();
  if (t && typeof t.seconds === 'number') return t.seconds * 1000;
  return 0;
}

function rowOf(d: QueryDocumentSnapshot<DocumentData>): Row {
  return { ...(d.data() as Record<string, unknown>), id: d.id };
}

function newestOf(rows: Row[], start = 0): number {
  return rows.reduce((m, r) => Math.max(m, millis(r.updatedAt)), start);
}

function mergeRows(list: Row[] | undefined, changed: Row[]): Row[] {
  const map = new Map<string, Row>((list || []).map((r) => [r.id, r]));
  for (const r of changed) map.set(r.id, r);
  return [...map.values()];
}

/**
 * Takes in the GitHub copy. A list is replaced when the copy read it whole more
 * recently than this phone did; otherwise only its newer recipes are added.
 */
function mergeBackup(c: CatalogCache, b: BackupCatalog): CatalogCache {
  const next: CatalogCache = {
    ...c,
    lists: { ...c.lists },
    fullAt: { ...c.fullAt },
    newest: { ...c.newest },
    docs: { ...c.docs },
    backupAt: b.exportedAt,
  };
  for (const name of BIG) {
    const rows = b.lists[name] as Row[] | undefined;
    if (!rows) continue;
    const bFull = b.fullAt?.[name] || 0;
    const bNewest = b.newest?.[name] || newestOf(rows);
    if (!c.lists[name] || !c.lists[name].length || bFull > (c.fullAt[name] || 0)) {
      next.lists[name] = rows;
      next.fullAt[name] = bFull;
      next.newest[name] = bNewest;
    } else if (bNewest > (c.newest[name] || 0)) {
      const since = c.newest[name] || 0;
      next.lists[name] = mergeRows(c.lists[name] as Row[], rows.filter((r) => millis(r.updatedAt) > since));
      next.newest[name] = bNewest;
    }
  }
  for (const name of SMALL) {
    const rows = b.lists[name];
    if (rows && rows.length) next.lists[name] = rows;
  }
  for (const path of DOCS) {
    if (b.docs[path] !== undefined) next.docs[path] = b.docs[path];
  }
  return next;
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [cat, setCat] = useState<CatalogCache | null>(null);
  const catRef = useRef<CatalogCache>(emptyCatalog());
  const [loaded, setLoaded] = useState(false);
  const [kind, setKind] = useState<DataErrorKind>(null);

  // Bumped to subscribe/read again after an error, when the app comes back, or on reload.
  const [round, setRound] = useState(0);
  const [ready, setReady] = useState(false);
  const failures = useRef(0);
  const lastSync = useRef(0);
  const forceFull = useRef(false);

  const commit = useCallback((next: CatalogCache) => {
    catRef.current = next;
    setCat(next);
    saveCatalog(next);
  }, []);

  const backupCheckedAt = useRef(0);
  const takeBackup = useCallback(async () => {
    if (Date.now() - backupCheckedAt.current < BACKUP_CHECK_MS) return;
    backupCheckedAt.current = Date.now();
    const at = await backupVersion();
    if (!at || at <= (catRef.current.backupAt || 0)) return;
    const b = await backupCatalog();
    if (!b) return;
    commit(mergeBackup(catRef.current, b));
    if ((catRef.current.lists.recipes || []).length) setLoaded(true);
  }, [commit]);

  // 1) Show what the phone already has, at once.
  useEffect(() => {
    let alive = true;
    loadCatalog().then(async (c) => {
      if (!alive) return;
      if (c) {
        catRef.current = c;
        setCat(c);
        if ((c.lists.recipes || []).length) setLoaded(true);
      }
      // Take in the GitHub copy first when it is newer, so the server only
      // has to send what changed after it.
      await takeBackup();
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // 2) Come back to the server when the app returns or the internet does,
  //    but only if something failed or the last read is old.
  useEffect(
    () =>
      onReconnect(() => {
        if (Date.now() - lastSync.current > RESYNC_AFTER_MS) setRound((r) => r + 1);
      }),
    []
  );

  // 3) Read from the server.
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubs: Array<() => void> = [];

    const fail = (e: unknown) => {
      if (!alive) return;
      const k = errorKind(e);
      setKind(k === 'busy' ? 'busy' : 'offline');
      // While the server can't answer, keep the list fresh from the GitHub copy.
      takeBackup().finally(() => {
        if (alive) setLoaded(true);
      });
      if (retryTimer) return;
      const wait = k === 'busy' ? BUSY_RETRY_MS : backoff(failures.current);
      failures.current += 1;
      retryTimer = setTimeout(() => setRound((r) => r + 1), wait);
    };
    const ok = () => {
      if (!alive) return;
      failures.current = 0;
      setKind(null);
    };

    const syncBig = async (name: (typeof BIG)[number]) => {
      const c = catRef.current;
      const have = c.lists[name] as Row[] | undefined;
      const full = forceFull.current || !have || Date.now() - (c.fullAt[name] || 0) > FULL_EVERY_MS;
      if (full) {
        const snap = await getDocsFromServer(collection(db, name));
        const rows = snap.docs.map(rowOf);
        const cur = catRef.current;
        commit({
          ...cur,
          lists: { ...cur.lists, [name]: rows },
          fullAt: { ...cur.fullAt, [name]: Date.now() },
          newest: { ...cur.newest, [name]: newestOf(rows) },
        });
      } else {
        const since = c.newest[name] || 0;
        const snap = await getDocsFromServer(
          query(collection(db, name), where('updatedAt', '>', Timestamp.fromMillis(since)))
        );
        if (!snap.empty) {
          const rows = snap.docs.map(rowOf);
          const cur = catRef.current;
          commit({
            ...cur,
            lists: { ...cur.lists, [name]: mergeRows(cur.lists[name] as Row[], rows) },
            newest: { ...cur.newest, [name]: newestOf(rows, since) },
          });
        }
      }
    };

    (async () => {
      try {
        await syncBig('recipes');
        if (!alive) return;
        setLoaded(true);
        ok();
        lastSync.current = Date.now();
        // Tips and blog posts matter less: a failure there doesn't flag the app.
        await Promise.allSettled([syncBig('tips'), syncBig('blogPosts')]);
        forceFull.current = false;
        if (!alive) return;
        // Live: only recipes changed from now on (a read per change, not per recipe).
        const since = catRef.current.newest.recipes || 0;
        unsubs.push(
          onSnapshot(
            query(collection(db, 'recipes'), where('updatedAt', '>', Timestamp.fromMillis(since))),
            (snap) => {
              if (snap.metadata.fromCache || snap.empty) return;
              const rows = snap.docs.map(rowOf);
              const cur = catRef.current;
              commit({
                ...cur,
                lists: { ...cur.lists, recipes: mergeRows(cur.lists.recipes as Row[], rows) },
                newest: { ...cur.newest, recipes: newestOf(rows, cur.newest.recipes || 0) },
              });
            },
            fail
          )
        );
      } catch (e) {
        fail(e);
      }
    })();

    for (const name of SMALL) {
      unsubs.push(
        onSnapshot(
          collection(db, name),
          (snap) => {
            if (snap.metadata.fromCache && !snap.docs.length) return;
            const cur = catRef.current;
            commit({ ...cur, lists: { ...cur.lists, [name]: snap.docs.map(rowOf) } });
          },
          () => {}
        )
      );
    }
    for (const path of DOCS) {
      const [c, id] = path.split('/');
      unsubs.push(
        onSnapshot(
          doc(db, c, id),
          (snap) => {
            if (snap.metadata.fromCache && !snap.exists()) return;
            const cur = catRef.current;
            commit({ ...cur, docs: { ...cur.docs, [path]: snap.exists() ? (snap.data() as Record<string, unknown>) : null } });
          },
          () => {}
        )
      );
    }

    return () => {
      alive = false;
      if (retryTimer) clearTimeout(retryTimer);
      unsubs.forEach((u) => u());
    };
  }, [ready, round, commit, takeBackup]);

  const reload = useCallback(() => {
    // A pull to refresh also reads everything whole if the last whole read is over an hour old,
    // so recipes deleted on the site disappear here too.
    const c = catRef.current;
    if (Date.now() - (c.fullAt.recipes || 0) > 60 * 60 * 1000) forceFull.current = true;
    failures.current = 0;
    setRound((r) => r + 1);
  }, []);

  const recipes = useMemo(
    () => sortRecipesNewestFirst(((cat?.lists.recipes || []) as unknown) as Recipe[]),
    [cat?.lists.recipes]
  );
  const categories = useMemo(
    () =>
      sortByOrderIndexAsc((((cat?.lists.categories || []) as unknown) as RecipeCategory[]).filter((c) => c.isActive !== false)),
    [cat?.lists.categories]
  );
  const plans = useMemo(
    () =>
      sortByOrderIndexAsc(
        (((cat?.lists.subscriptionPlans || []) as unknown) as SubscriptionPlan[]).filter((p) => p.isActive !== false)
      ),
    [cat?.lists.subscriptionPlans]
  );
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

  const value = useMemo(
    () => ({
      loaded,
      error: kind !== null,
      errorKind: kind,
      recipes,
      categories,
      plans,
      tips,
      blogPosts,
      siteSettings,
      siteExtras,
      reload,
    }),
    [loaded, kind, recipes, categories, plans, tips, blogPosts, siteSettings, siteExtras, reload]
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataState {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
