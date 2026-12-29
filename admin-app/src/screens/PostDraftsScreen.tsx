/** "খসড়া টিপস ও ব্লগ": tips and blog posts written ahead of time. Look, edit if needed, publish in the app with one press. */
import { useCallback, useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import {
  POST_LIMITS,
  deleteZipPostDraft,
  dismissPostDraft,
  loadZipPostDraft,
  listPostDrafts,
  loadPostDraft,
  postProblem,
  publishPostDraft,
  type PostDraft,
  type PostDraftRow,
  type PostKind,
} from '../lib/data/postDraftData';
import { bnDate, errText, toBn } from '../lib/format';
import { Badge, Btn, C, Card, Field, Grid, IconBtn, Loading, MoreBtn, Muted, Note, Page, Row, Sheet, T, Tabs, Thumb, useMore, useUi, useWide } from '../ui/kit';
import { PushToAppCard } from './PushToApp';
import { appNote, signalApp } from '../lib/data/appPulse';
import type { SectionProps } from './Shell';
import { ZIP_KIND_NAME, zipUploadFlow } from './zipUpload';
import { listCategories, type Category } from '../lib/data/recipeData';
import { TitleNotRestoredError } from '../lib/blogger';
import { emptyPost, type PostRow } from '../lib/data/postData';
import { googleErrorText } from '../lib/googleAccess';
import { sendToSite } from '../lib/postSite';

const NAME: Record<PostKind, string> = { tip: 'টিপস', blog: 'ব্লগ' };

function publishedText(kind: PostKind, withImage: boolean, sent: boolean, siteErr: string) {
  const app = sent ? appNote(true) : 'ফোনে এখনই দেখাতে উপরের "অ্যাপে এখনই পাঠান" চাপুন।';
  const where = siteErr ? 'অ্যাপে' : 'সাইটে ও অ্যাপে';
  const head = kind === 'blog' ? `ব্লগ ${where} প্রকাশ হয়েছে।` : withImage ? `টিপস ছবিসহ ${where} প্রকাশ হয়েছে।` : `টিপস ${where} প্রকাশ হয়েছে (অ্যাপে ছবি ছাড়া)।`;
  return `${head} ${app}${siteErr ? ` সাইটে যায়নি: ${siteErr} "টিপস ও ব্লগ" পাতা থেকে "সাইটে পাঠান" চাপুন।` : ''}`;
}

/** The draft as a saved tip / blog post (its id is the draft's name). */
const asRow = (d: PostDraft): PostRow => ({ ...emptyPost(d.kind), id: d.slug, title: d.title.trim(), category: d.category, summary: d.summary, content: d.content, readTime: d.readTime, authorName: d.authorName, imageUrl: d.imageUrl, isPublished: true });

const SITE_NOTE = '\n\nসাইটেও (ব্লগে) প্রকাশ হবে। ছবি থাকলে আপনার Google Drive-এর "রান্না শিখুন ব্লগের ছবি" ফোল্ডারে রাখা হবে, লিংক থাকলে যে কেউ দেখতে পারবে এমনভাবে।';

export function PostDraftsScreen(_: SectionProps) {
  const ui = useUi();
  const wide = useWide();
  const { role } = useAuth();
  const isAdmin = role === 'admin';
  const [tab, setTab] = useState<PostKind>('tip');
  const [lists, setLists] = useState<Record<PostKind, PostDraftRow[]>>({ tip: [], blog: [] });
  const [errors, setErrors] = useState<Record<PostKind, string>>({ tip: '', blog: '' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState('');
  const [open, setOpen] = useState<{ draft: PostDraft; warnings: string[] } | null>(null);
  const [lastPublished, setLastPublished] = useState(0);
  const [zipping, setZipping] = useState('');
  const [cats, setCats] = useState<Category[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const [t, b] = await Promise.all([listPostDrafts('tip', isAdmin), listPostDrafts('blog', isAdmin)]);
    setLists({ tip: t.items, blog: b.items });
    setErrors({ tip: t.error, blog: b.error });
    setLoading(false);
  }, [isAdmin]);

  useEffect(() => {
    void load();
    listCategories().then(setCats).catch(() => undefined);
  }, [load]);

  const uploadZip = async () => {
    const r = await zipUploadFlow(ui, cats, setZipping);
    if (!r) return;
    if (r.kind === 'recipe') {
      ui.toast(`জিপটা রেসিপির। "${r.card.title}" খসড়া রেসিপি পাতায় রাখা হয়েছে।`);
      return;
    }
    ui.toast(`"${r.draft.title}" ${ZIP_KIND_NAME[r.kind]} খসড়া হিসেবে রাখা হয়েছে। দেখে নিয়ে প্রকাশ করুন।`);
    setTab(r.kind);
    void load();
    setOpen({ draft: r.draft, warnings: r.warnings });
  };

  /** A draft from GitHub or from a zip file. */
  const loadAny = (row: PostDraftRow, step: (t: string) => void) => (row.zip ? loadZipPostDraft(row.kind, row.slug) : loadPostDraft(row.kind, row.slug, step));

  const keyOf = (d: { kind: PostKind; slug: string }) => `${d.kind}:${d.slug}`;
  const drop = (d: { kind: PostKind; slug: string }) =>
    setLists((x) => ({ ...x, [d.kind]: x[d.kind].filter((y) => y.slug !== d.slug) }));

  const publish = async (d: PostDraft) => {
    const r = await publishPostDraft(d);
    drop(d);
    // A zip draft is kept in the app's own store: remove it now that it is published.
    if (isAdmin) void deleteZipPostDraft(d.kind, d.slug).catch(() => undefined);
    setLastPublished(Date.now());
    const sent = await signalApp({ catalog: true });
    let siteErr = '';
    try {
      await sendToSite(asRow(d), { slugHint: d.slug });
    } catch (e) {
      if (!(e instanceof TitleNotRestoredError)) siteErr = googleErrorText(e, 'Blogger API');
    }
    ui.toast(publishedText(d.kind, r.withImage, sent, siteErr), siteErr ? 'error' : 'ok');
  };

  const openDraft = async (row: PostDraftRow) => {
    setBusy(keyOf(row));
    setProgress('');
    try {
      setOpen(await loadAny(row, setProgress));
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy('');
      setProgress('');
    }
  };

  /** One press from the list: read the draft, ask once, publish. */
  const quickPublish = async (row: PostDraftRow) => {
    setBusy(keyOf(row));
    setProgress('');
    try {
      const { draft, warnings } = await loadAny(row, setProgress);
      const problem = postProblem(draft);
      if (problem) {
        ui.toast(`${problem} খুলে ঠিক করে নিন।`, 'error');
        return;
      }
      const ok = await ui.confirm({
        title: `${NAME[row.kind]} সাইটে ও অ্যাপে প্রকাশ করবেন?`,
        message: `"${draft.title}" অ্যাপের আর সাইটের সবাই দেখতে পাবে।${SITE_NOTE}${warnings.length ? `\n\n${warnings.join(' ')}` : ''}`,
        ok: 'প্রকাশ করুন',
      });
      if (!ok) return;
      setProgress('প্রকাশ হচ্ছে…');
      await publish(draft);
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy('');
      setProgress('');
    }
  };

  const dismiss = async (row: PostDraftRow) => {
    const ok = await ui.confirm({
      title: 'খসড়াটি মুছবেন?',
      message: `"${row.title}" এই তালিকায় আর দেখাবে না। অ্যাপে কিছু বদলাবে না।`,
      ok: 'মুছুন',
      danger: true,
    });
    if (!ok) return;
    try {
      if (row.zip) await deleteZipPostDraft(row.kind, row.slug);
      else await dismissPostDraft(row.kind, row.slug, row.title);
      drop(row);
      ui.toast('খসড়া মুছে ফেলা হয়েছে।');
    } catch (e) {
      ui.toast(errText(e), 'error');
    }
  };

  const items = lists[tab];
  const paged = useMore(items, 12, tab);
  const row = (d: PostDraftRow) => (
    <Card key={keyOf(d)} pad={12}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Thumb uri={d.coverUrl} size={72} />
        <View style={{ flex: 1 }}>
          <T size={15} weight="semibold" numberOfLines={2}>
            {d.title}
          </T>
          <Muted size={12}>{[d.category, d.addedAt ? bnDate(Date.parse(d.addedAt)) : ''].filter(Boolean).join(' · ')}</Muted>
          <Row wrap gap={6} style={{ marginTop: 6 }}>
            <Badge label={NAME[d.kind]} tone={d.kind === 'tip' ? 'gold' : 'blue'} />
            <Badge label="খসড়া" tone="gray" />
            {d.zip ? <Badge label="জিপ থেকে" tone="green" /> : null}
          </Row>
        </View>
      </Row>
      {busy === keyOf(d) && progress ? (
        <Muted size={12} style={{ marginTop: 6 }}>
          {progress}
        </Muted>
      ) : null}
      <Row style={{ marginTop: 10, justifyContent: 'flex-end' }}>
        {isAdmin ? <IconBtn icon="trash-2" color={C.accent} label="মুছুন" disabled={!!busy} onPress={() => void dismiss(d)} /> : null}
        <Btn label="দেখুন" icon="eye" kind="secondary" small disabled={!!busy} onPress={() => void openDraft(d)} />
        <Btn label="প্রকাশ করুন" icon="send" small busy={busy === keyOf(d)} disabled={!!busy && busy !== keyOf(d)} onPress={() => void quickPublish(d)} />
      </Row>
    </Card>
  );

  return (
    <Page
      title="খসড়া টিপস ও ব্লগ"
      subtitle="আগে থেকে লেখা টিপস আর ব্লগ। দেখে নিন, দরকার হলে বদলান, তারপর এক চাপে সাইটে ও অ্যাপে প্রকাশ করুন।"
      right={
        <Row gap={8} wrap>
          {isAdmin ? <Btn label="জিপ আপলোড" icon="upload" busy={!!zipping} disabled={!!busy} onPress={() => void uploadZip()} /> : null}
          <Btn label="আবার দেখুন" icon="refresh-cw" kind="secondary" disabled={!!zipping} onPress={() => void load()} />
        </Row>
      }
    >
      {zipping ? <Note text={zipping} /> : null}
      <PushToAppCard key={lastPublished} what="টিপস ও ব্লগ" />
      <Tabs
        tabs={[
          { key: 'tip', label: `টিপস (${toBn(lists.tip.length)})`, icon: 'zap' },
          { key: 'blog', label: `ব্লগ (${toBn(lists.blog.length)})`, icon: 'book' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {loading ? (
        <Loading />
      ) : (
        <>
          {errors[tab] ? <Note tone="error" text={errors[tab]} /> : null}
          {tab === 'tip' ? (
            <Note text="অ্যাপের টিপস পাতায় এখনো ছবি দেখানোর জায়গা নেই। ছবি দেখাতে অ্যাপে একটা ছোট বদল লাগবে; তার আগে টিপস ছবি ছাড়া প্রকাশ হবে।" />
          ) : null}
          {items.length ? (
            <>
              <Grid min={wide ? 320 : 280}>{paged.shown.map(row)}</Grid>
              <MoreBtn left={paged.more} onPress={paged.showMore} />
            </>
          ) : !errors[tab] ? (
            <Muted style={{ margin: 8 }}>এখন কোনো খসড়া {NAME[tab]} নেই।</Muted>
          ) : null}
        </>
      )}

      {open ? (
        <PostEditor
          key={keyOf(open.draft)}
          initial={open.draft}
          warnings={open.warnings}
          onClose={() => setOpen(null)}
          onPublish={async (d) => {
            await publish(d);
            setOpen(null);
          }}
        />
      ) : null}
    </Page>
  );
}

export function PostEditor({
  initial,
  warnings,
  onClose,
  onPublish,
}: {
  initial: PostDraft;
  warnings: string[];
  onClose: () => void;
  onPublish: (d: PostDraft) => Promise<void>;
}) {
  const ui = useUi();
  const [d, setD] = useState(initial);
  const [busy, setBusy] = useState(false);
  const L = POST_LIMITS[d.kind];
  const set = <K extends keyof PostDraft>(k: K) => (v: PostDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const problem = postProblem(d);

  const go = async () => {
    if (problem) {
      ui.toast(problem, 'error');
      return;
    }
    const ok = await ui.confirm({ title: `${NAME[d.kind]} সাইটে ও অ্যাপে প্রকাশ করবেন?`, message: `"${d.title}" অ্যাপের আর সাইটের সবাই দেখতে পাবে।${SITE_NOTE}`, ok: 'প্রকাশ করুন' });
    if (!ok) return;
    setBusy(true);
    try {
      await onPublish(d);
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible
      title={`খসড়া ${NAME[d.kind]}`}
      onClose={onClose}
      footer={
        <Row style={{ justifyContent: 'flex-end' }}>
          <Btn label="বন্ধ" kind="secondary" onPress={onClose} />
          <Btn label="সাইটে ও অ্যাপে প্রকাশ করুন" icon="send" busy={busy} disabled={!!problem} onPress={() => void go()} />
        </Row>
      }
    >
      {warnings.map((w, i) => (
        <Note key={i} tone="warn" text={w} />
      ))}
      {problem ? <Note tone="error" text={problem} /> : null}
      {d.imageUrl ? (
        <View style={{ marginBottom: 12 }}>
          <Image source={{ uri: d.imageUrl }} style={{ width: '100%', maxWidth: 560, aspectRatio: 12 / 7, borderRadius: 12, backgroundColor: '#EEF0EC' }} resizeMode="cover" />
          {d.kind === 'tip' ? <Muted size={12}>অ্যাপের টিপস পাতায় ছবির জায়গা এলে ছবিটাও যাবে, তার আগে শুধু লেখা যাবে।</Muted> : null}
        </View>
      ) : null}
      <Field label="শিরোনাম" value={d.title} onChange={set('title')} max={L.title} autoCapitalize="sentences" />
      <Row wrap gap={12}>
        <Field label="ধরন" value={d.category} onChange={set('category')} max={POST_LIMITS.category} style={{ flex: 1, minWidth: 200 }} />
        <Field label="পড়ার সময়" value={d.readTime} onChange={set('readTime')} max={POST_LIMITS.readTime} style={{ flex: 1, minWidth: 160 }} />
        {d.kind === 'blog' ? (
          <Field label="লেখক" value={d.authorName} onChange={set('authorName')} max={POST_LIMITS.author} style={{ flex: 1, minWidth: 160 }} />
        ) : null}
      </Row>
      <Field label={d.kind === 'blog' ? 'ছোট বিবরণ (তালিকায় দেখায়)' : 'সারাংশ'} value={d.summary} onChange={set('summary')} max={L.summary} multiline minHeight={70} />
      <Field label="মূল লেখা" value={d.content} onChange={set('content')} max={L.content} multiline minHeight={340} />
      <Muted size={12}>অনুচ্ছেদের মাঝে একটা ফাঁকা লাইন রাখুন। অ্যাপে লেখাটা যেমন আছে তেমনই দেখায়।</Muted>
    </Sheet>
  );
}
