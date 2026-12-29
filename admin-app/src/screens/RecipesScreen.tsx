import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import {
  LIMITS,
  checkRecipe,
  contentSize,
  emptyRecipe,
  getRecipe,
  listCategories,
  listRecipes,
  countRecipesInCategory,
  saveRecipe,
  setRecipeFlag,
  type Category,
  type RecipeBody,
  type RecipeCard,
  type RecipeFilter,
} from '../lib/data/recipeData';
import { bnDate, errText, kbText, toBn } from '../lib/format';
import { countRecipes } from '../lib/data/dashboardData';

const countAllRecipes = async (premium?: boolean) => {
  const r = await countRecipes(premium);
  if (r.value === null) throw new Error(r.error || 'count');
  return r.value;
};
import { displayImageUrl, pickImageDataUrl } from '../lib/image';
import { Badge, Btn, C, Card, Chips, Field, Grid, H2, IconBtn, Loading, MoreBtn, Muted, Note, Page, Row, Sheet, T, Thumb, Toggle, useUi, useWide } from '../ui/kit';
import type { SectionProps } from './Shell';
import { BloggerPostSheet } from './BloggerPostSheet';
import { PushToAppCard } from './PushToApp';
import { deleteFlow, hideFlow } from './recipeActions';
import { useAuth } from '../context/AuthContext';
import { dismissRepoDraft, removeHiddenInto, saveZipDraft, type ZipInfo } from '../lib/data/draftData';
import { canCutFrames, fillFrames, framesText } from '../lib/zipDraft';

const FILTERS: { key: RecipeFilter; label: string }[] = [
  { key: 'all', label: 'সব' },
  { key: 'premium', label: 'প্রিমিয়াম' },
  { key: 'free', label: 'ফ্রি' },
];

/** Recipes shown at a time; "আরও দেখুন" brings the next ones. */
const PAGE = 12;
const ALL_KEY = '\u0000all';
const PREMIUM_KEY = '\u0000premium';
let countCache: { at: number; map: Record<string, number> } | null = null;

export function RecipesScreen(_: SectionProps) {
  const ui = useUi();
  const { role } = useAuth();
  const isAdmin = role === 'admin';
  const wide = useWide();
  const [filter, setFilter] = useState<RecipeFilter>('all');
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<RecipeCard[]>([]);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const [cats, setCats] = useState<Category[]>([]);
  const [editId, setEditId] = useState<string | null>(null); // '' = new recipe

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const page = await listRecipes({ filter, category, search: query, pageSize: PAGE });
      setItems(page.items);
      setCursor(page.cursor);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [filter, category, query]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    listCategories().then(setCats).catch(() => {});
  }, []);

  // How many recipes each chip holds (one small count each; kept for 10 minutes so reopening the page reads nothing).
  const [counts, setCounts] = useState<Record<string, number>>(countCache?.at && Date.now() - countCache.at < 600_000 ? countCache.map : {});
  const [countTick, setCountTick] = useState(0);
  useEffect(() => {
    if (!cats.length) return;
    if (countCache && Date.now() - countCache.at < 600_000 && cats.every((c) => c.name in countCache!.map)) {
      setCounts(countCache.map);
      return;
    }
    let live = true;
    const map: Record<string, number> = {};
    const one = (k: string, f: () => Promise<number>) =>
      f().then(
        (n) => {
          map[k] = n;
          if (live) setCounts((p) => ({ ...p, [k]: n }));
        },
        () => undefined
      );
    void Promise.all([
      one(ALL_KEY, () => countAllRecipes()),
      one(PREMIUM_KEY, () => countAllRecipes(true)),
      ...cats.map((c) => one(c.name, () => countRecipesInCategory(c.name))),
    ]).then(() => {
      if (ALL_KEY in map) countCache = { at: Date.now(), map };
    });
    return () => {
      live = false;
    };
  }, [cats, countTick]);
  const recount = () => {
    countCache = null;
    setCountTick((n) => n + 1);
  };
  const free = counts[ALL_KEY] !== undefined && counts[PREMIUM_KEY] !== undefined ? counts[ALL_KEY] - counts[PREMIUM_KEY] : null;
  // How many are still to come, when the counts above can tell (otherwise -1: "আরও দেখুন" without a number).
  const leftCount = () => {
    if (query) return -1;
    const total = category ? (filter === 'all' ? counts[category] : undefined) : filterCount(filter);
    return typeof total === 'number' && total > items.length ? total - items.length : -1;
  };
  const filterCount = (k: RecipeFilter) => (k === 'all' ? counts[ALL_KEY] : k === 'premium' ? counts[PREMIUM_KEY] : k === 'free' ? free : null);

  const loadMore = async () => {
    if (!cursor) return;
    setMore(true);
    try {
      const page = await listRecipes({ filter, category, search: query, after: cursor, pageSize: PAGE });
      setItems((x) => [...x, ...page.items]);
      setCursor(page.cursor);
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setMore(false);
    }
  };

  const flip = async (r: RecipeCard, field: 'isPremium' | 'isFeatured') => {
    const value = !r[field];
    setItems((x) => x.map((y) => (y.id === r.id ? { ...y, [field]: value } : y)));
    try {
      await setRecipeFlag(r.id, field, value);
      ui.toast(field === 'isPremium' ? (value ? 'প্রিমিয়াম করা হলো' : 'ফ্রি করা হলো') : value ? 'ফিচার্ডে যোগ হলো' : 'ফিচার্ড থেকে সরানো হলো');
      if (field === 'isPremium') recount();
    } catch (e) {
      setItems((x) => x.map((y) => (y.id === r.id ? { ...y, [field]: !value } : y)));
      ui.toast(errText(e), 'error');
    }
  };

  return (
    <Page
      title="রেসিপি"
      subtitle="অ্যাপের সব রেসিপি। নতুন যোগ, এডিট, প্রিমিয়াম/ফ্রি, খসড়া করা আর মুছে ফেলা এখান থেকে।"
      right={<Btn label="নতুন রেসিপি" icon="plus" onPress={() => setEditId('')} />}
    >
      <PushToAppCard what="প্রিমিয়াম রেসিপির তালিকা" />
      <Card>
        <Row wrap style={{ alignItems: 'flex-end' }}>
          <Field
            label="নাম দিয়ে খুঁজুন"
            value={search}
            onChange={setSearch}
            placeholder="নামের শুরুটা লিখুন, যেমন: চিকেন"
            style={{ flex: 1, minWidth: 220, marginBottom: 0 }}
          />
          <Btn label="খুঁজুন" icon="search" kind="secondary" onPress={() => setQuery(search.trim())} />
          {query ? <Btn label="মুছুন" kind="ghost" onPress={() => { setSearch(''); setQuery(''); }} /> : null}
        </Row>
        <View style={{ height: 12 }} />
        <Chips options={FILTERS.map((f) => ({ ...f, count: filterCount(f.key) }))} value={filter} onChange={setFilter} />
        {cats.length ? (
          <View style={{ marginTop: 10 }}>
            <Chips
              options={[{ key: '', label: 'সব ক্যাটাগরি', count: counts[ALL_KEY] }, ...cats.map((c) => ({ key: c.name, label: c.name, count: counts[c.name] }))]}
              value={category}
              onChange={setCategory}
              scroll
            />
          </View>
        ) : null}
        {query ? <Muted size={12} style={{ marginTop: 8 }}>নামের শুরুর অংশ মিললে দেখাবে। খোঁজার সময় ক্যাটাগরি বাছাই কাজ করে না।</Muted> : null}
      </Card>

      {error ? <Note tone="error" text={error} /> : null}
      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <Card>
          <Muted>কোনো রেসিপি পাওয়া যায়নি।</Muted>
        </Card>
      ) : (
        <Grid min={wide ? 320 : 280}>
          {items.map((r) => (
            <Card key={r.id} pad={12}>
              <Pressable onPress={() => setEditId(r.id)}>
                <Row style={{ alignItems: 'flex-start' }}>
                  <Thumb uri={displayImageUrl(r.imageUrl)} size={72} />
                  <View style={{ flex: 1 }}>
                    <T size={15} weight="semibold" numberOfLines={2}>
                      {r.title || '(নাম নেই)'}
                    </T>
                    <Muted size={12}>{[r.category, r.cookTime].filter(Boolean).join(' · ') || '—'}</Muted>
                    <Row wrap gap={6} style={{ marginTop: 6 }}>
                      <Badge label={r.isPremium ? 'প্রিমিয়াম' : 'ফ্রি'} tone={r.isPremium ? 'gold' : 'green'} />
                      {r.rating ? <Badge label={`★ ${toBn(r.rating.toFixed(1))}`} tone="gray" /> : null}
                    </Row>
                  </View>
                </Row>
              </Pressable>
              <Row style={{ marginTop: 10, justifyContent: 'space-between' }}>
                <Muted size={11}>{bnDate(r.createdAt)}</Muted>
                <Row gap={2}>
                  <IconBtn icon={r.isPremium ? 'lock' : 'unlock'} color={r.isPremium ? C.gold : C.primary} onPress={() => flip(r, 'isPremium')} label="প্রিমিয়াম/ফ্রি" />
                  <IconBtn icon="edit-2" color={C.text} onPress={() => setEditId(r.id)} label="এডিট" />
                  {isAdmin ? (
                    <IconBtn
                      icon="eye-off"
                      color={C.muted}
                      label="খসড়া করুন"
                      onPress={async () => {
                        if (await hideFlow(ui, r)) {
                          setItems((x) => x.filter((y) => y.id !== r.id));
                          recount();
                        }
                      }}
                    />
                  ) : null}
                  {isAdmin ? (
                    <IconBtn
                      icon="trash-2"
                      color={C.accent}
                      label="মুছুন"
                      onPress={async () => {
                        if (await deleteFlow(ui, r)) {
                          setItems((x) => x.filter((y) => y.id !== r.id));
                          recount();
                        }
                      }}
                    />
                  ) : null}
                </Row>
              </Row>
            </Card>
          ))}
        </Grid>
      )}
      {!loading ? <MoreBtn left={cursor ? leftCount() : 0} busy={more} onPress={() => void loadMore()} /> : null}

      {editId !== null ? (
        <RecipeEditor
          id={editId}
          cats={cats}
          onClose={() => setEditId(null)}
          onSaved={(card) => {
            // Keep the editor open: the next step ("সাইট ও অ্যাপে পাঠান") opens from inside it.
            setItems((x) => (x.some((y) => y.id === card.id) ? x.map((y) => (y.id === card.id ? card : y)) : [card, ...x]));
            setEditId(card.id);
          }}
          onDeleted={(id) => {
            setItems((x) => x.filter((y) => y.id !== id));
            setEditId(null);
          }}
        />
      ) : null}
    </Page>
  );
}

const DIFF: { key: RecipeCard['difficulty']; label: string }[] = [
  { key: 'সহজ', label: 'সহজ' },
  { key: 'মাঝারি', label: 'মাঝারি' },
  { key: 'কঠিন', label: 'কঠিন' },
];
const DIET: { key: RecipeCard['dietType']; label: string }[] = [
  { key: 'নন-ভেজ', label: 'নন-ভেজ' },
  { key: 'ভেজ', label: 'ভেজ' },
];

/** Where a draft opened in the editor came from (see lib/data/draftData.ts). */
export type DraftOrigin = { kind: 'repo'; slug: string; warnings: string[] } | { kind: 'hidden'; id: string; zip?: ZipInfo };

export function RecipeEditor({
  id,
  cats,
  seed,
  onClose,
  onSaved,
  onDeleted,
}: {
  id: string;
  cats: Category[];
  /** A draft to start from instead of loading by id. */
  seed?: { card: RecipeCard; body: RecipeBody; origin: DraftOrigin };
  onClose: () => void;
  onSaved: (c: RecipeCard) => void;
  /** The recipe left the list (deleted or made a draft). */
  onDeleted: (id: string) => void;
}) {
  const ui = useUi();
  const { role } = useAuth();
  const isAdmin = role === 'admin';
  const [card, setCard] = useState<RecipeCard | null>(seed ? seed.card : id ? null : emptyRecipe().card);
  const [body, setBody] = useState<RecipeBody | null>(seed ? seed.body : id ? null : emptyRecipe().body);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // A draft isn't a recipe yet until it is saved once.
  const [dirty, setDirty] = useState(!!seed);
  const [origin, setOrigin] = useState<DraftOrigin | null>(seed?.origin ?? null);
  // A draft's English folder name, kept after saving, as the first guess for the blog post's English link.
  const [draftSlug] = useState(seed?.origin.kind === 'repo' ? seed.origin.slug : seed?.origin.kind === 'hidden' ? seed.origin.zip?.slug || '' : '');
  const [cutting, setCutting] = useState('');
  const [bulk, setBulk] = useState('');
  const [posting, setPosting] = useState(false);
  // After a plain save: the recipe is in the database but not yet on the blog, so not on the site or the app.
  const [savedOnly, setSavedOnly] = useState(false);

  useEffect(() => {
    if (!id || seed) return;
    getRecipe(id)
      .then((r) => {
        if (!r) return setError('এই রেসিপি আর নেই।');
        setCard(r.card);
        setBody(r.body);
      })
      .catch((e) => setError(errText(e)));
  }, [id]);

  const upCard = (p: Partial<RecipeCard>) => {
    setCard((c) => (c ? { ...c, ...p } : c));
    setDirty(true);
  };
  const upBody = (p: Partial<RecipeBody>) => {
    setBody((b) => (b ? { ...b, ...p } : b));
    setDirty(true);
  };

  const close = async () => {
    if (
      dirty &&
      !(await ui.confirm(
        origin
          ? { title: 'সেভ না করে বন্ধ করবেন?', message: 'খসড়াটি খসড়াই থাকবে, তবে এখানে করা পরিবর্তনগুলো হারিয়ে যাবে।', ok: 'বন্ধ করুন' }
          : { title: 'সেভ না করে বন্ধ করবেন?', message: 'করা পরিবর্তনগুলো হারিয়ে যাবে।', ok: 'বন্ধ করুন', danger: true }
      ))
    )
      return;
    if (
      !dirty &&
      savedOnly &&
      !(await ui.confirm({
        title: 'রেসিপিটি এখনো সাইট ও অ্যাপে যায়নি',
        message: 'এটা শুধু ডাটাবেসে সেভ হয়েছে। পরে রেসিপিটি খুলে "সাইট ও অ্যাপে পাঠান" চাপলেও হবে। এখন বন্ধ করবেন?',
        ok: 'বন্ধ করুন',
      }))
    )
      return;
    onClose();
  };

  const pickCover = async () => {
    try {
      const url = await pickImageDataUrl({ maxChars: LIMITS.cover - 1000, maxSide: 1000 });
      if (url) upCard({ imageUrl: url });
    } catch (e) {
      ui.toast(errText(e), 'error');
    }
  };

  const save = async (alsoPost = false): Promise<string | null> => {
    if (!card || !body) return null;
    const problems = checkRecipe(card, body);
    if (problems.length) {
      ui.toast(problems[0], 'error');
      return null;
    }
    setSaving(true);
    try {
      // A draft taken off earlier goes back under its old id; its hidden copy is removed in the same write.
      const restoring = origin?.kind === 'hidden';
      const newId = restoring
        ? await saveRecipe(card, body, { restore: true, extra: await removeHiddenInto(origin.id) })
        : await saveRecipe(card, body);
      if (origin?.kind === 'repo') void dismissRepoDraft(origin.slug, card.title, 'imported').catch(() => undefined);
      setOrigin(null);
      ui.toast(alsoPost ? 'রেসিপি সেভ হয়েছে, এবার ব্লগে পাঠানো হবে' : 'সেভ হয়েছে, তবে এখনো সাইট ও অ্যাপে যায়নি');
      setSavedOnly(!alsoPost);
      setDirty(false);
      setCard((c) => (c ? { ...c, id: newId } : c));
      onSaved({ ...card, id: newId });
      return newId;
    } catch (e) {
      ui.toast(errText(e), 'error');
      return null;
    } finally {
      setSaving(false);
    }
  };

  // One button: save to Firebase first (a premium recipe's full text lives there), then the Blogger sheet.
  const toBlogger = async () => {
    if (!card) return;
    if (dirty || !card.id) {
      const newId = await save(true);
      if (!newId) return;
    }
    setSavedOnly(false);
    setPosting(true);
  };

  const remove = async () => {
    if (!card?.id || origin) return;
    setSaving(true);
    const done = await deleteFlow(ui, card);
    setSaving(false);
    if (done) onDeleted(card.id);
  };

  const hide = async () => {
    if (!card?.id || origin) return;
    if (dirty && !(await ui.confirm({ title: 'পরিবর্তন সেভ হয়নি', message: 'খসড়া করলে শেষ সেভ করা লেখাটাই খসড়ায় যাবে, এখানে করা নতুন পরিবর্তনগুলো না। তবুও খসড়া করবেন?', ok: 'খসড়া করুন' }))) return;
    setSaving(true);
    const done = await hideFlow(ui, card);
    setSaving(false);
    if (done) onDeleted(card.id);
  };

  /** A zip draft's missing step pictures, cut from the video the admin picks (PC), then kept in the draft. */
  const zipInfo = origin?.kind === 'hidden' ? origin.zip : undefined;
  const cutFrames = async () => {
    if (!card || !body || origin?.kind !== 'hidden' || !origin.zip?.frames.length) return;
    const zip = origin.zip;
    setCutting('শুরু হচ্ছে…');
    try {
      const f = await fillFrames(card, body, zip.frames, setCutting);
      if (!f) return;
      setCutting('খসড়ায় রাখা হচ্ছে…');
      const nextZip = { ...zip, frames: f.left, thumb: f.thumb ?? zip.thumb };
      const newId = await saveZipDraft(f.card, f.body, nextZip, origin.id);
      setBody(f.body);
      setCard({ ...f.card, id: newId });
      setOrigin({ kind: 'hidden', id: newId, zip: nextZip });
      const got = zip.frames.length - f.left.length;
      ui.toast(
        f.left.length
          ? `${toBn(got)}টি ছবি বসানো হয়েছে। ${framesText(f.left)}-এর সময় ভিডিওতে পাওয়া যায়নি, নিজে ছবি বেছে দিন।`
          : `${toBn(got)}টি ছবি ভিডিও থেকে কেটে বসানো হয়েছে, খসড়ায়ও রাখা হয়েছে।`,
        f.left.length ? 'error' : 'ok'
      );
    } catch (e) {
      ui.toast(`ভিডিও থেকে ছবি কাটা যায়নি: ${errText(e)}`, 'error');
    } finally {
      setCutting('');
    }
  };

  const size = body ? contentSize(body) : 0;
  const footer = card ? (
    <Row style={{ justifyContent: 'space-between' }}>
      {card.id && !origin && isAdmin ? (
        <Row gap={6}>
          <Btn label="মুছুন" kind="danger" icon="trash-2" small onPress={remove} disabled={saving} />
          <Btn label="খসড়া করুন" kind="ghost" icon="eye-off" small onPress={hide} disabled={saving} />
        </Row>
      ) : (
        <View />
      )}
      <Row>
        <Btn label={dirty || !card.id ? 'বাতিল' : 'বন্ধ করুন'} kind="secondary" onPress={close} />
        <Btn label="শুধু সেভ" kind="secondary" icon="check" busy={saving} onPress={() => void save()} />
        <Btn label={dirty || !card.id ? 'সেভ করে সাইট ও অ্যাপে পাঠান' : 'সাইট ও অ্যাপে পাঠান'} icon="send" disabled={saving} onPress={toBlogger} />
      </Row>
    </Row>
  ) : null;

  return (
    <Sheet visible title={origin ? `খসড়া: ${card?.title || ''}` : id || card?.id ? card?.title || 'রেসিপি এডিট' : 'নতুন রেসিপি'} onClose={close} footer={footer}>
      {error ? <Note tone="error" text={error} /> : null}
      {origin ? (
        <Note
          text={
            origin.kind === 'repo' || origin.zip
              ? 'এটা একটা খসড়া। দেখে নিন, দরকার হলে ঠিক করুন, তারপর নিচের "সেভ করে সাইট ও অ্যাপে পাঠান" চাপুন। শুধু সেভ করলে অ্যাডমিনের রেসিপি তালিকায় আসবে, সাইট ও অ্যাপে যাবে না।'
              : 'এটা আগে খসড়া করা রেসিপি। সেভ করলে আগের আইডিতেই ফিরে আসবে (রেটিং, প্রিয় তালিকা ঠিক থাকবে); তারপর "সাইট ও অ্যাপে পাঠান" চাপলে ব্লগের খসড়া পোস্টটাই আবার প্রকাশ হবে।'
          }
        />
      ) : null}
      {origin?.kind === 'repo' && origin.warnings.length ? <Note tone="warn" text={origin.warnings.join(' ')} /> : null}
      {zipInfo?.warnings.length ? <Note tone="warn" text={zipInfo.warnings.join(' ')} /> : null}
      {zipInfo?.frames.length ? (
        <Card style={{ marginBottom: 12 }}>
          <T size={14} weight="semibold">ছবি ভিডিও থেকে কাটা বাকি</T>
          <Muted size={12}>
            {framesText(zipInfo.frames)}।{' '}
            {canCutFrames()
              ? 'রেসিপির ভিডিও ফাইলটা বেছে নিলে সফটওয়্যার নিজেই ওই সময়ের পুরো মাপের ছবি কেটে বসাবে।'
              : 'ফোন থেকে ভিডিওর ছবি কাটা যায় না। PC সফটওয়্যারে এই খসড়া খুলে "ভিডিও থেকে ছবি কাটুন" চাপুন, অথবা এখানে নিজে ছবি বেছে দিন। এখন সেভ করলে এগুলো ছবি ছাড়া যাবে।'}
          </Muted>
          {cutting ? <Muted size={12} style={{ marginTop: 6 }}>{cutting}</Muted> : null}
          {canCutFrames() ? (
            <Btn label="ভিডিও থেকে ছবি কাটুন" icon="film" small busy={!!cutting} disabled={saving} onPress={() => void cutFrames()} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
          ) : null}
        </Card>
      ) : null}
      {card?.category && cats.length > 0 && !cats.some((c) => c.name === card.category) ? (
        <Note tone="warn" text={`ক্যাটাগরি "${card.category}" অ্যাপের ক্যাটাগরি তালিকায় নেই। নিচে একটা ক্যাটাগরি বেছে নিন, নয়তো ক্যাটাগরি পাতায় এই নামে একটা বানান।`} />
      ) : null}
      {savedOnly && card && !dirty ? (
        <Note
          tone="warn"
          text={
            card.isPremium
              ? 'রেসিপিটি ডাটাবেসে সেভ হয়েছে, কিন্তু এখনো সাইটে যায়নি, আর অ্যাপে আসবে শুধু ক্যাটালগ নতুন করে পড়লে। নিচের "সাইট ও অ্যাপে পাঠান" চাপলে ব্লগে টিজার যাবে আর অ্যাপে এখনই পাঠানোর সুযোগ পাবেন।'
              : 'রেসিপিটি ডাটাবেসে সেভ হয়েছে, কিন্তু এখনো সাইট ও অ্যাপে যায়নি। ফ্রি রেসিপি সাইট আর অ্যাপে দেখা যায় শুধু ব্লগে প্রকাশ করলে। নিচের "সাইট ও অ্যাপে পাঠান" চাপুন।'
          }
        />
      ) : null}
      {!card || !body ? (
        error ? null : <Loading />
      ) : (
        <>
          <Card>
            <H2>মূল তথ্য</H2>
            <Row wrap style={{ alignItems: 'flex-start' }}>
              <View style={{ alignItems: 'center', marginRight: 8 }}>
                {card.imageUrl ? (
                  <Image source={{ uri: displayImageUrl(card.imageUrl) }} style={{ width: 160, height: 120, borderRadius: 12, backgroundColor: C.border }} />
                ) : (
                  <View style={{ width: 160, height: 120, borderRadius: 12, backgroundColor: C.border, alignItems: 'center', justifyContent: 'center' }}>
                    <Muted>ছবি নেই</Muted>
                  </View>
                )}
                <Btn label="ছবি বাছুন" icon="image" small kind="secondary" onPress={pickCover} style={{ marginTop: 8 }} />
                {card.imageUrl.startsWith('data:') ? <Muted size={11}>{kbText(card.imageUrl.length)}</Muted> : null}
              </View>
              <View style={{ flex: 1, minWidth: 240 }}>
                <Field label="রেসিপির নাম" value={card.title} onChange={(v) => upCard({ title: v })} max={LIMITS.title} autoCapitalize="sentences" />
                <Field label="ছোট বর্ণনা" value={card.subtitle} onChange={(v) => upCard({ subtitle: v })} max={LIMITS.subtitle} multiline autoCapitalize="sentences" />
              </View>
            </Row>
            <T size={13} weight="semibold" style={{ marginBottom: 6 }}>ক্যাটাগরি</T>
            {cats.length ? (
              <Chips options={cats.map((c) => ({ key: c.name, label: c.isActive ? c.name : `${c.name} (লুকানো)` }))} value={card.category} onChange={(v) => upCard({ category: v })} />
            ) : (
              <Field value={card.category} onChange={(v) => upCard({ category: v })} max={40} placeholder="ক্যাটাগরির নাম" />
            )}
            <View style={{ height: 12 }} />
            <Grid min={200}>
              <Field label="রান্নার সময়" value={card.cookTime} onChange={(v) => upCard({ cookTime: v })} max={40} placeholder="যেমন: ৪০ মিনিট" />
              <Field label="প্রস্তুতির সময়" value={card.prepTime} onChange={(v) => upCard({ prepTime: v })} max={40} placeholder="যেমন: ১৫ মিনিট" />
              <Field label="কতজনের জন্য" value={card.servings} onChange={(v) => upCard({ servings: v })} max={30} placeholder="যেমন: ৪ জন" />
              <Field label="কোন দেশের রান্না" value={card.cuisine} onChange={(v) => upCard({ cuisine: v })} max={40} />
            </Grid>
            <Row wrap gap={16}>
              <View>
                <T size={13} weight="semibold" style={{ marginBottom: 6 }}>কঠিনতা</T>
                <Chips options={DIFF} value={card.difficulty} onChange={(v) => upCard({ difficulty: v })} />
              </View>
              <View>
                <T size={13} weight="semibold" style={{ marginBottom: 6 }}>ধরন</T>
                <Chips options={DIET} value={card.dietType} onChange={(v) => upCard({ dietType: v })} />
              </View>
            </Row>
            <View style={{ height: 8 }} />
            <Toggle label="প্রিমিয়াম রেসিপি" hint="চালু থাকলে শুধু মেম্বার বা আনলক করা ইউজার পুরো রেসিপি দেখবে।" value={card.isPremium} onChange={(v) => upCard({ isPremium: v })} />
            {card.isPremium ? (
              <Toggle label="ফিচার্ড (হোমের বাছাই করা সারিতে দেখাবে)" value={card.isFeatured} onChange={(v) => upCard({ isFeatured: v })} />
            ) : null}
            {card.id ? (
              <Row>
                <Muted size={12}>আইডি: {card.id}</Muted>
                <IconBtn icon="copy" label="কপি" onPress={() => Clipboard.setStringAsync(card.id).then(() => ui.toast('আইডি কপি হয়েছে'))} />
              </Row>
            ) : null}
          </Card>

          <Card style={{ marginTop: 12 }}>
            <H2 right={<Muted size={12}>{toBn(body.ingredients.length)}/৪০</Muted>}>উপকরণ</H2>
            {body.ingredients.map((ing, i) => (
              <Row key={i} style={{ marginBottom: 6 }}>
                <Field value={ing} onChange={(v) => upBody({ ingredients: body.ingredients.map((x, j) => (j === i ? v : x)) })} style={{ flex: 1, marginBottom: 0 }} autoCapitalize="sentences" />
                <IconBtn icon="arrow-up" disabled={i === 0} onPress={() => upBody({ ingredients: move(body.ingredients, i, -1) })} />
                <IconBtn icon="x" color={C.accent} onPress={() => upBody({ ingredients: body.ingredients.filter((_, j) => j !== i) })} />
              </Row>
            ))}
            <Btn label="উপকরণ যোগ করুন" icon="plus" small kind="secondary" disabled={body.ingredients.length >= LIMITS.list} onPress={() => upBody({ ingredients: [...body.ingredients, ''] })} style={{ alignSelf: 'flex-start' }} />
            <View style={{ height: 12 }} />
            <Field label="একসাথে অনেকগুলো (প্রতি লাইনে একটা)" value={bulk} onChange={setBulk} multiline placeholder={'২ কাপ চাল\n১ চা চামচ লবণ'} autoCapitalize="sentences" />
            <Btn
              label="লাইনগুলো উপকরণে যোগ করুন"
              small
              kind="ghost"
              disabled={!bulk.trim()}
              onPress={() => {
                const lines = bulk.split('\n').map((x) => x.trim()).filter(Boolean);
                upBody({ ingredients: [...body.ingredients.filter((x) => x.trim()), ...lines].slice(0, LIMITS.list) });
                setBulk('');
              }}
              style={{ alignSelf: 'flex-start' }}
            />
          </Card>

          <Card style={{ marginTop: 12 }}>
            <H2 right={<Muted size={12}>{toBn(body.steps.length)}/৪০</Muted>}>রান্নার ধাপ</H2>
            {body.steps.map((st, i) => (
              <View key={i} style={{ borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 10, marginBottom: 10 }}>
                <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                  <T weight="bold" color={C.primary}>ধাপ {toBn(i + 1)}</T>
                  <Row gap={2}>
                    <IconBtn icon="arrow-up" disabled={i === 0} onPress={() => upBody({ steps: move(body.steps, i, -1) })} />
                    <IconBtn icon="arrow-down" disabled={i === body.steps.length - 1} onPress={() => upBody({ steps: move(body.steps, i, 1) })} />
                    <IconBtn icon="trash-2" color={C.accent} onPress={() => upBody({ steps: body.steps.filter((_, j) => j !== i) })} />
                  </Row>
                </Row>
                <Field label="ধাপের শিরোনাম (ইচ্ছা হলে)" value={st.title} onChange={(v) => upBody({ steps: body.steps.map((x, j) => (j === i ? { ...x, title: v } : x)) })} autoCapitalize="sentences" />
                <Field label="কী করতে হবে" value={st.text} multiline onChange={(v) => upBody({ steps: body.steps.map((x, j) => (j === i ? { ...x, text: v } : x)) })} autoCapitalize="sentences" />
                <Row>
                  {st.image ? <Thumb uri={displayImageUrl(st.image)} size={64} /> : null}
                  <Btn
                    label={st.image ? 'ছবি বদলান' : 'ধাপের ছবি'}
                    icon="image"
                    small
                    kind="secondary"
                    onPress={async () => {
                      try {
                        const url = await pickImageDataUrl({ maxChars: 120000, maxSide: 800 });
                        if (url) upBody({ steps: body.steps.map((x, j) => (j === i ? { ...x, image: url } : x)) });
                      } catch (e) {
                        ui.toast(errText(e), 'error');
                      }
                    }}
                  />
                  {st.image ? <Btn label="ছবি সরান" small kind="ghost" onPress={() => upBody({ steps: body.steps.map((x, j) => (j === i ? { ...x, image: '' } : x)) })} /> : null}
                </Row>
              </View>
            ))}
            <Btn label="ধাপ যোগ করুন" icon="plus" small kind="secondary" disabled={body.steps.length >= LIMITS.list} onPress={() => upBody({ steps: [...body.steps, { title: '', text: '', image: '' }] })} style={{ alignSelf: 'flex-start' }} />
          </Card>

          <Card style={{ marginTop: 12 }}>
            <H2>শেফের টিপস</H2>
            <Field value={body.chefTip} onChange={(v) => upBody({ chefTip: v })} multiline max={LIMITS.chefTip} autoCapitalize="sentences" />
            <Muted size={12}>লেখা আর ধাপের ছবি মিলিয়ে: {kbText(size)} (সীমা প্রায় ৯৭৬ KB)</Muted>
            {size > LIMITS.contentDoc ? <Note tone="error" text="ধাপের ছবিগুলো মিলিয়ে সীমা পার হয়ে গেছে। কয়েকটা ছবি সরান।" /> : null}
          </Card>
        </>
      )}
      {posting && card && body ? (
        <BloggerPostSheet
          card={card}
          body={body}
          slugHint={draftSlug}
          onClose={(outcome) => {
            setPosting(false);
            setSavedOnly(outcome !== 'LIVE');
          }}
        />
      ) : null}
    </Sheet>
  );
}

function move<T>(arr: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const out = arr.slice();
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
