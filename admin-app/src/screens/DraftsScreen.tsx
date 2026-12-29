/** "খসড়া রেসিপি": new drafts from GitHub and recipes made drafts earlier. Open, check, save, then send. */
import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { appNote } from '../lib/data/appPulse';
import { publishDrafts, type BulkResult } from '../lib/data/bulkPublish';
import { autoRecipePushOn } from '../lib/push';
import { deleteHidden, listDrafts, loadHidden, loadRepoDraft, type DraftItem } from '../lib/data/draftData';
import { listCategories, type Category, type RecipeBody, type RecipeCard } from '../lib/data/recipeData';
import { bnDate, errText, toBn } from '../lib/format';
import { googleErrorText } from '../lib/googleAccess';
import { Badge, Btn, C, Card, Grid, IconBtn, Loading, MoreBtn, Muted, Note, Page, Row, T, Thumb, useMore, useUi, useWide } from '../ui/kit';
import { RecipeEditor, type DraftOrigin } from './RecipesScreen';
import { deleteHiddenFlow, dismissFlow } from './recipeActions';
import type { SectionProps } from './Shell';
import { ZIP_KIND_NAME, zipUploadFlow } from './zipUpload';
import { framesText } from '../lib/zipDraft';

type Seed = { card: RecipeCard; body: RecipeBody; origin: DraftOrigin };

const keyOf = (d: DraftItem) => (d.kind === 'repo' ? `r:${d.slug}` : `h:${d.id}`);

/** A tick box (both apps draw it the same). */
function Tick({ on, onPress, disabled, label }: { on: boolean; onPress: () => void; disabled?: boolean; label: string }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on, disabled }}
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      style={({ pressed }) => ({ padding: 2, opacity: disabled ? 0.4 : pressed ? 0.6 : 1 })}
    >
      <Feather name={on ? 'check-square' : 'square'} size={22} color={on ? C.primary : C.muted} />
    </Pressable>
  );
}

export function DraftsScreen(_: SectionProps) {
  const ui = useUi();
  const wide = useWide();
  const { role } = useAuth();
  const isAdmin = role === 'admin';
  const [items, setItems] = useState<DraftItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [repoError, setRepoError] = useState('');
  const [hiddenError, setHiddenError] = useState('');
  const [cats, setCats] = useState<Category[]>([]);
  const [opening, setOpening] = useState('');
  const [progress, setProgress] = useState('');
  const [seed, setSeed] = useState<Seed | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [publishing, setPublishing] = useState('');
  const [results, setResults] = useState<BulkResult | null>(null);
  const [zipping, setZipping] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await listDrafts(isAdmin);
      setItems(r.items);
      setRepoError(r.repoError);
      setHiddenError(r.hiddenError);
      const keys = new Set(r.items.map(keyOf));
      setPicked((p) => new Set([...p].filter((k) => keys.has(k))));
    } catch (e) {
      setRepoError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void load();
    listCategories().then(setCats).catch(() => undefined);
  }, [load]);

  const open = async (d: DraftItem) => {
    setOpening(keyOf(d));
    setProgress('');
    try {
      if (d.kind === 'repo') {
        const r = await loadRepoDraft(d.slug, setProgress);
        setSeed({ card: r.card, body: r.body, origin: { kind: 'repo', slug: d.slug, warnings: r.warnings } });
      } else {
        const r = await loadHidden(d.id);
        setSeed({ card: r.card, body: r.body, origin: { kind: 'hidden', id: d.id, ...(r.zip ? { zip: r.zip } : {}) } });
      }
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setOpening('');
      setProgress('');
    }
  };

  const remove = async (d: DraftItem) => {
    const done =
      d.kind === 'repo'
        ? await dismissFlow(ui, d)
        : d.zip
          ? await deleteZipFlow(d.id, d.title)
          : await deleteHiddenFlow(ui, { id: d.id, title: d.title, isPremium: d.isPremium });
    if (done) setItems((x) => x.filter((y) => keyOf(y) !== keyOf(d)));
  };

  /** A draft made from a zip was never on the site or the app: just remove it. */
  const deleteZipFlow = async (id: string, title: string) => {
    const ok = await ui.confirm({ title: 'খসড়াটি মুছে ফেলবেন?', message: `"${title}" স্থায়ীভাবে মুছে যাবে। সাইট বা অ্যাপে কিছু বদলাবে না।`, ok: 'মুছে ফেলুন', danger: true });
    if (!ok) return false;
    try {
      await deleteHidden(id);
      ui.toast('খসড়া মুছে ফেলা হয়েছে।');
      return true;
    } catch (e) {
      ui.toast(errText(e), 'error');
      return false;
    }
  };

  const uploadZip = async () => {
    setResults(null);
    const r = await zipUploadFlow(ui, cats, setZipping);
    if (!r) return;
    if (r.kind === 'recipe') {
      ui.toast(`"${r.card.title}" খসড়া হিসেবে রাখা হয়েছে। দেখে নিয়ে প্রকাশ করুন।`);
      void load();
      setSeed({ card: r.card, body: r.body, origin: { kind: 'hidden', id: r.id, zip: r.zip } });
    } else {
      ui.toast(`জিপটা ${ZIP_KIND_NAME[r.kind]}-এর। "${r.draft.title}" খসড়া টিপস ও ব্লগ পাতায় রাখা হয়েছে।`);
    }
  };

  const fresh = items.filter((d) => d.kind === 'repo' || !!d.zip);
  const hidden = items.filter((d) => d.kind === 'hidden' && !d.zip);
  const repo = fresh;
  const busy = !!opening || !!publishing || !!zipping;

  const toggle = (d: DraftItem) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(keyOf(d))) n.delete(keyOf(d));
      else n.add(keyOf(d));
      return n;
    });
  const allPicked = items.length > 0 && items.every((d) => picked.has(keyOf(d)));

  /** One draft, the ticked ones or all: saved as recipes and published on the blog, then the app is told. */
  const publish = async (list: DraftItem[]) => {
    if (!list.length || busy) return;
    const one = list.length === 1;
    const premium = list.filter((d) => d.isPremium).length;
    const notify = await autoRecipePushOn();
    const ok = await ui.confirm({
      title: one ? `"${list[0].title || 'এই খসড়া'}" প্রকাশ করবেন?` : `${toBn(list.length)}টি খসড়া প্রকাশ করবেন?`,
      message:
        `${one ? 'খসড়াটি' : 'খসড়াগুলো'} রেসিপি হিসেবে সেভ হবে আর ব্লগে সবার জন্য প্রকাশ হবে, সাইটে আর অ্যাপে সাথে সাথে দেখা যাবে।` +
        (premium ? ` প্রিমিয়াম ${one ? 'রেসিপির' : `রেসিপিগুলোর (${toBn(premium)}টি)`} ব্লগে শুধু টিজার যাবে।` : '') +
        `\n\nছবিগুলো আপনার Google Drive-এর "রান্না শিখুন ব্লগের ছবি" ফোল্ডারে রাখা হবে, লিংক থাকলে যে কেউ দেখতে পারবে এমনভাবে, যাতে ব্লগে দেখা যায়। ` +
        'লিংকের ইংরেজি নাম খসড়ার নাম বা রেসিপির নাম থেকে নেওয়া হবে, প্রকাশের পর বদলাবে না।' +
        `\n\nযে খসড়ায় কিছু বাকি আছে (যেমন মূল ছবি বা ক্যাটাগরি নেই), সেটা প্রকাশ হবে না, কী বাকি তা দেখানো হবে।` +
        (notify
          ? `\n\nপ্রকাশের পর অ্যাপের সব ইউজারের ফোনে ${one ? '"নতুন রেসিপি: …"' : 'নতুন রেসিপির একটি'} নোটিফিকেশন যাবে। না চাইলে "নোটিফিকেশন পাঠান" পাতায় সুইচটি বন্ধ করুন।`
          : ''),
      ok: one ? 'প্রকাশ করুন' : `${toBn(list.length)}টি প্রকাশ করুন`,
    });
    if (!ok) return;
    setResults(null);
    setPublishing('শুরু হচ্ছে…');
    try {
      const r = await publishDrafts(list, setPublishing, (d, out) => {
        // Saved as a recipe (even if the blog step failed): it is no longer a draft.
        if (out.ok || out.savedId) {
          setItems((x) => x.filter((y) => keyOf(y) !== keyOf(d)));
          setPicked((p) => {
            const n = new Set(p);
            n.delete(keyOf(d));
            return n;
          });
        }
      });
      setResults(r);
      const live = r.items.filter((x) => x.ok).length;
      if (live === r.items.length) ui.toast(`${one ? 'প্রকাশ হয়েছে' : `${toBn(live)}টি প্রকাশ হয়েছে`}। ${appNote(r.appSent)}`);
      else ui.toast(`${toBn(live)}টি প্রকাশ হয়েছে, ${toBn(r.items.length - live)}টি হয়নি। নিচে কারণ দেখুন।`, 'error');
    } catch (e) {
      ui.toast(googleErrorText(e, 'Blogger API'), 'error');
    } finally {
      setPublishing('');
    }
  };

  const repoPage = useMore(repo, 12);
  const hiddenPage = useMore(hidden, 12);
  const row = (d: DraftItem) => (
    <Card key={keyOf(d)} pad={12}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Tick on={picked.has(keyOf(d))} onPress={() => toggle(d)} disabled={busy} label="বেছে নিন" />
        <Thumb uri={d.kind === 'repo' ? d.coverUrl : d.zip?.thumb || ''} size={72} />
        <View style={{ flex: 1 }}>
          <T size={15} weight="semibold" numberOfLines={2}>
            {d.title || '(নাম নেই)'}
          </T>
          <Muted size={12}>
            {d.kind === 'repo'
              ? `নতুন খসড়া${d.addedAt ? ` · ${bnDate(Date.parse(d.addedAt))}` : ''}`
              : d.zip
                ? `জিপ থেকে নতুন খসড়া · ${bnDate(d.hiddenAt)}${d.category ? ` · ${d.category}` : ''}`
                : `সাইট ও অ্যাপ থেকে সরানো · ${bnDate(d.hiddenAt)}${d.category ? ` · ${d.category}` : ''}`}
          </Muted>
          <Row wrap gap={6} style={{ marginTop: 6 }}>
            <Badge label={d.isPremium ? 'প্রিমিয়াম' : 'ফ্রি'} tone={d.isPremium ? 'gold' : 'green'} />
            <Badge label="খসড়া" tone="gray" />
            {d.kind === 'hidden' && d.zip?.frames.length ? <Badge label="ধাপের ছবি কাটা বাকি" tone="gold" /> : null}
          </Row>
          {d.kind === 'hidden' && d.zip?.frames.length ? (
            <Muted size={11} style={{ marginTop: 4 }}>
              {framesText(d.zip.frames)}: PC সফটওয়্যারে খুলে ভিডিও থেকে ছবি কাটুন।
            </Muted>
          ) : null}
        </View>
      </Row>
      {opening === keyOf(d) && progress ? <Muted size={12} style={{ marginTop: 6 }}>{progress}</Muted> : null}
      <Row style={{ marginTop: 10, justifyContent: 'flex-end' }}>
        {isAdmin ? <IconBtn icon="trash-2" color={C.accent} label="মুছুন" disabled={busy} onPress={() => void remove(d)} /> : null}
        <Btn label="খুলুন" icon="edit-2" small kind="secondary" busy={opening === keyOf(d)} disabled={busy && opening !== keyOf(d)} onPress={() => void open(d)} />
        <Btn label="প্রকাশ করুন" icon="send" small disabled={busy} onPress={() => void publish([d])} />
      </Row>
    </Card>
  );

  return (
    <Page
      title="খসড়া রেসিপি"
      subtitle={'ভিডিও থেকে লেখা নতুন রেসিপি আর সাইট ও অ্যাপ থেকে সরিয়ে রাখা রেসিপি। "প্রকাশ করুন" চাপলে এক চাপে সাইট ও অ্যাপে যাবে, অথবা কয়েকটা বেছে নিয়ে বা সব একসাথে প্রকাশ করুন।'}
      right={
        <Row gap={8} wrap>
          {isAdmin ? <Btn label="জিপ আপলোড" icon="upload" busy={!!zipping} disabled={busy && !zipping} onPress={() => void uploadZip()} /> : null}
          <Btn label="আবার দেখুন" icon="refresh-cw" kind="secondary" disabled={busy} onPress={() => void load()} />
        </Row>
      }
    >
      {zipping ? <Note text={zipping} /> : null}
      {loading ? (
        <Loading />
      ) : (
        <>
          {items.length ? (
            <Card pad={12}>
              <Row wrap style={{ alignItems: 'center' }}>
                <Tick
                  on={allPicked}
                  disabled={busy}
                  label="সব বেছে নিন"
                  onPress={() => setPicked(allPicked ? new Set() : new Set(items.map(keyOf)))}
                />
                <T size={14} weight="medium" style={{ flex: 1, minWidth: 150 }}>
                  {picked.size ? `${toBn(picked.size)}টি বেছে নেওয়া হয়েছে` : `সব বেছে নিন (${toBn(items.length)}টি)`}
                </T>
                <Btn
                  label={picked.size ? `বেছে নেওয়াগুলো প্রকাশ করুন (${toBn(picked.size)})` : 'বেছে নিয়ে প্রকাশ করুন'}
                  icon="send"
                  disabled={!picked.size || busy}
                  busy={!!publishing}
                  onPress={() => void publish(items.filter((d) => picked.has(keyOf(d))))}
                />
              </Row>
              {publishing ? <Muted size={12} style={{ marginTop: 8 }}>{publishing}</Muted> : null}
            </Card>
          ) : null}
          {results ? (
            <Card pad={12}>
              <Row style={{ alignItems: 'center' }}>
                <T size={15} weight="semibold" style={{ flex: 1 }}>
                  প্রকাশের ফল: {toBn(results.items.filter((x) => x.ok).length)}টি হয়েছে
                  {results.items.some((x) => !x.ok) ? `, ${toBn(results.items.filter((x) => !x.ok).length)}টি হয়নি` : ''}
                </T>
                <IconBtn icon="x" label="বন্ধ করুন" onPress={() => setResults(null)} />
              </Row>
              {results.items.some((x) => x.ok) ? <Muted size={12}>সাইটে এখনই দেখা যাবে। {appNote(results.appSent)}</Muted> : null}
              {results.push ? <Note tone={results.push.sent ? 'ok' : 'warn'} text={results.push.text} /> : null}
              {results.items.map((x, i) => (
                <View key={i} style={{ marginTop: 8 }}>
                  <Row style={{ alignItems: 'flex-start' }}>
                    <Badge label={x.ok ? 'প্রকাশ হয়েছে' : 'হয়নি'} tone={x.ok ? 'green' : 'red'} />
                    <T size={14} weight="medium" style={{ flex: 1 }} numberOfLines={2}>
                      {x.title}
                    </T>
                  </Row>
                  {x.ok && x.url ? <Muted size={12}>{x.url}</Muted> : null}
                  {x.ok && x.warning ? <Note tone="warn" text={x.warning} /> : null}
                  {!x.ok ? <Muted size={12}>{x.reason}</Muted> : null}
                </View>
              ))}
            </Card>
          ) : null}
          <Card>
            <T size={15} weight="semibold">নতুন খসড়া ({toBn(repo.length)})</T>
            <Muted size={12}>ভিডিও থেকে লেখা রেসিপি আর জিপ আপলোড করে বানানো খসড়া। একবার রেসিপি হিসেবে সেভ করলে বা মুছে ফেললে এখানে আর দেখাবে না।</Muted>
          </Card>
          {repoError ? <Note tone="error" text={`নতুন খসড়ার তালিকা আনা যায়নি: ${repoError}`} /> : null}
          {repo.length ? (
            <>
              <Grid min={wide ? 320 : 280}>{repoPage.shown.map(row)}</Grid>
              <MoreBtn left={repoPage.more} onPress={repoPage.showMore} />
            </>
          ) : !repoError ? <Muted style={{ margin: 8 }}>এখন কোনো নতুন খসড়া নেই।</Muted> : null}

          {isAdmin ? (
            <>
              <Card style={{ marginTop: 16 }}>
                <T size={15} weight="semibold">সরিয়ে রাখা রেসিপি ({toBn(hidden.length)})</T>
                <Muted size={12}>রেসিপি পাতায় "খসড়া করুন" চাপলে রেসিপি এখানে আসে। খুলে সেভ করলে আগের জায়গায় ফিরে যায়।</Muted>
              </Card>
              {hiddenError ? <Note tone="error" text={hiddenError} /> : null}
              {hidden.length ? (
                <>
                  <Grid min={wide ? 320 : 280}>{hiddenPage.shown.map(row)}</Grid>
                  <MoreBtn left={hiddenPage.more} onPress={hiddenPage.showMore} />
                </>
              ) : !hiddenError ? <Muted style={{ margin: 8 }}>কোনো রেসিপি সরিয়ে রাখা নেই।</Muted> : null}
            </>
          ) : null}
        </>
      )}

      {seed ? (
        <RecipeEditor
          key={seed.origin.kind === 'repo' ? seed.origin.slug : seed.origin.id}
          id=""
          cats={cats}
          seed={seed}
          onClose={() => {
            setSeed(null);
            void load();
          }}
          onSaved={() => {
            // Saved once: it is a recipe now, so it leaves this list. The editor stays open for "সাইট ও অ্যাপে পাঠান".
            setItems((x) => x.filter((y) => keyOf(y) !== (seed.origin.kind === 'repo' ? `r:${seed.origin.slug}` : `h:${seed.origin.id}`)));
          }}
          onDeleted={() => {
            setSeed(null);
            void load();
          }}
        />
      ) : null}
    </Page>
  );
}
