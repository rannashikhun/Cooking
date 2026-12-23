/** "টিপস ও ব্লগ": the tips and blog posts in the app. Write a new one, edit, hide or delete. Open apps update at once. */
import { useCallback, useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { appNote, signalApp } from '../lib/data/appPulse';
import { deletePostRow, emptyPost, listPosts, postRowProblem, savePostRow, setPostPublished, type PostRow } from '../lib/data/postData';
import { POST_LIMITS, type PostKind } from '../lib/data/postDraftData';
import { bnDate, errText, toBn } from '../lib/format';
import { pickImageDataUrl } from '../lib/image';
import { Badge, Btn, C, Card, Field, Grid, IconBtn, Loading, Muted, Note, Page, Row, Sheet, T, Tabs, Thumb, Toggle, useUi, useWide } from '../ui/kit';
import type { SectionProps } from './Shell';

const NAME: Record<PostKind, string> = { tip: 'টিপস', blog: 'ব্লগ' };

export function PostsScreen(_: SectionProps) {
  const ui = useUi();
  const wide = useWide();
  const { role, user } = useAuth();
  const isAdmin = role === 'admin';
  const [tab, setTab] = useState<PostKind>('tip');
  const [lists, setLists] = useState<Record<PostKind, PostRow[]>>({ tip: [], blog: [] });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState<PostRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [t, b] = await Promise.all([listPosts('tip'), listPosts('blog')]);
      setLists({ tip: t, blog: b });
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const keyOf = (p: PostRow) => `${p.kind}:${p.id}`;
  const canEdit = (p: PostRow) => isAdmin || (!!user && p.createdByUid === user.uid);

  const togglePublished = async (p: PostRow) => {
    const next = !p.isPublished;
    const ok = await ui.confirm({
      title: next ? `${NAME[p.kind]} অ্যাপে দেখাবেন?` : `${NAME[p.kind]} অ্যাপ থেকে লুকাবেন?`,
      message: next ? `"${p.title}" অ্যাপের সবাই আবার দেখতে পাবে।` : `"${p.title}" অ্যাপে আর দেখাবে না, তবে মুছবে না। পরে আবার দেখানো যাবে।`,
      ok: next ? 'দেখান' : 'লুকান',
    });
    if (!ok) return;
    setBusy(keyOf(p));
    try {
      await setPostPublished(p, next);
      setLists((x) => ({ ...x, [p.kind]: x[p.kind].map((y) => (y.id === p.id ? { ...y, isPublished: next } : y)) }));
      const sent = await signalApp({ catalog: true });
      ui.toast(`${next ? 'অ্যাপে দেখানো হচ্ছে।' : 'অ্যাপ থেকে লুকানো হয়েছে।'} ${appNote(sent)}`);
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy('');
    }
  };

  const remove = async (p: PostRow) => {
    const ok = await ui.confirm({
      title: `${NAME[p.kind]} মুছে ফেলবেন?`,
      message: `"${p.title}" অ্যাপ থেকে স্থায়ীভাবে মুছে যাবে, আর ফেরত আনা যাবে না। শুধু সরিয়ে রাখতে চাইলে "লুকান" ব্যবহার করুন।`,
      ok: 'মুছে ফেলুন',
      danger: true,
    });
    if (!ok) return;
    setBusy(keyOf(p));
    try {
      await deletePostRow(p);
      setLists((x) => ({ ...x, [p.kind]: x[p.kind].filter((y) => y.id !== p.id) }));
      const sent = await signalApp({ catalog: true });
      ui.toast(`মুছে ফেলা হয়েছে। ${sent ? 'খোলা অ্যাপ থেকেও কয়েক সেকেন্ডে সরে যাবে।' : ''}`);
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy('');
    }
  };

  const items = lists[tab];
  const row = (p: PostRow) => (
    <Card key={keyOf(p)} pad={12}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Thumb uri={p.imageUrl} size={72} />
        <View style={{ flex: 1 }}>
          <T size={15} weight="semibold" numberOfLines={2}>
            {p.title || '(নাম নেই)'}
          </T>
          <Muted size={12}>{[p.category, p.createdAt ? bnDate(p.createdAt) : ''].filter(Boolean).join(' · ')}</Muted>
          <Row wrap gap={6} style={{ marginTop: 6 }}>
            <Badge label={NAME[p.kind]} tone={p.kind === 'tip' ? 'gold' : 'blue'} />
            <Badge label={p.isPublished ? 'অ্যাপে দেখাচ্ছে' : 'লুকানো'} tone={p.isPublished ? 'green' : 'gray'} />
          </Row>
        </View>
      </Row>
      <Row style={{ marginTop: 10, justifyContent: 'flex-end' }} wrap>
        {isAdmin ? <IconBtn icon="trash-2" color={C.accent} label="মুছুন" disabled={!!busy} onPress={() => void remove(p)} /> : null}
        {canEdit(p) ? (
          <Btn
            label={p.isPublished ? 'লুকান' : 'দেখান'}
            icon={p.isPublished ? 'eye-off' : 'eye'}
            kind="secondary"
            small
            busy={busy === keyOf(p)}
            disabled={!!busy && busy !== keyOf(p)}
            onPress={() => void togglePublished(p)}
          />
        ) : null}
        {canEdit(p) ? <Btn label="এডিট" icon="edit-2" small disabled={!!busy} onPress={() => setOpen(p)} /> : null}
      </Row>
    </Card>
  );

  return (
    <Page
      title="টিপস ও ব্লগ"
      subtitle="অ্যাপের টিপস আর ব্লগ। নতুন লিখুন, এডিট করুন, লুকান বা মুছুন। সেভ করলে খোলা অ্যাপে কয়েক সেকেন্ডে দেখা যায়।"
      right={
        <Row>
          <Btn label="আবার দেখুন" icon="refresh-cw" kind="secondary" onPress={() => void load()} />
          <Btn label={`নতুন ${NAME[tab]} লিখুন`} icon="plus" onPress={() => setOpen(emptyPost(tab))} />
        </Row>
      }
    >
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
          {error ? <Note tone="error" text={error} /> : null}
          {items.length ? (
            <Grid min={wide ? 320 : 280}>{items.map(row)}</Grid>
          ) : !error ? (
            <Muted style={{ margin: 8 }}>এখনো কোনো {NAME[tab]} নেই। ওপরের "নতুন {NAME[tab]} লিখুন" চাপুন।</Muted>
          ) : null}
        </>
      )}

      {open ? (
        <PostRowEditor
          key={keyOf(open) || `new-${open.kind}`}
          initial={open}
          onClose={() => setOpen(null)}
          onSaved={(saved) => {
            setLists((x) => {
              const rest = x[saved.kind].filter((y) => y.id !== saved.id);
              return { ...x, [saved.kind]: open.id ? x[saved.kind].map((y) => (y.id === saved.id ? saved : y)) : [saved, ...rest] };
            });
            setOpen(null);
          }}
        />
      ) : null}
    </Page>
  );
}

export function PostRowEditor({ initial, onClose, onSaved }: { initial: PostRow; onClose: () => void; onSaved: (p: PostRow) => void }) {
  const ui = useUi();
  const [p, setP] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const L = POST_LIMITS[p.kind];
  const set = <K extends keyof PostRow>(k: K) => (v: PostRow[K]) => {
    setDirty(true);
    setP((x) => ({ ...x, [k]: v }));
  };
  const problem = postRowProblem(p);
  const isNew = !p.id;

  const pick = async () => {
    try {
      const url = await pickImageDataUrl({ maxChars: 200_000, maxSide: 1200 });
      if (url) set('imageUrl')(url);
    } catch (e) {
      ui.toast(errText(e), 'error');
    }
  };

  const close = async () => {
    if (dirty && !busy) {
      const ok = await ui.confirm({ title: 'সেভ না করে বন্ধ করবেন?', message: 'এই লেখায় যা বদলেছেন তা হারিয়ে যাবে।', ok: 'বন্ধ করুন' });
      if (!ok) return;
    }
    onClose();
  };

  const save = async () => {
    if (problem) {
      ui.toast(problem, 'error');
      return;
    }
    if (isNew && p.isPublished) {
      const ok = await ui.confirm({ title: `${NAME[p.kind]} অ্যাপে প্রকাশ করবেন?`, message: `"${p.title.trim()}" অ্যাপের সবাই দেখতে পাবে।`, ok: 'প্রকাশ করুন' });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const r = await savePostRow(p);
      const sent = await signalApp({ catalog: true });
      const imgNote = p.kind === 'tip' && p.imageUrl && !r.withImage ? ' (টিপসের ছবি এখনো ডাটাবেস নিচ্ছে না, তাই ছবি ছাড়া সেভ হয়েছে)' : '';
      ui.toast(`${isNew ? (p.isPublished ? 'প্রকাশ হয়েছে' : 'সেভ হয়েছে (লুকানো)') : 'সেভ হয়েছে'}${imgNote}। ${p.isPublished ? appNote(sent) : ''}`);
      onSaved({
        ...p,
        id: r.id,
        title: p.title.trim(),
        imageUrl: p.kind === 'tip' && !r.withImage ? '' : p.imageUrl,
        createdAt: p.createdAt ?? Date.now(),
        updatedAt: Date.now(),
      });
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible
      title={isNew ? `নতুন ${NAME[p.kind]}` : `${NAME[p.kind]} এডিট`}
      onClose={close}
      footer={
        <Row style={{ justifyContent: 'flex-end' }}>
          <Btn label="বন্ধ" kind="secondary" onPress={() => void close()} />
          <Btn label={isNew && p.isPublished ? 'প্রকাশ করুন' : 'সেভ করুন'} icon={isNew && p.isPublished ? 'send' : 'save'} busy={busy} disabled={!!problem} onPress={() => void save()} />
        </Row>
      }
    >
      {problem && dirty ? <Note tone="warn" text={problem} /> : null}
      <View style={{ marginBottom: 12, gap: 8 }}>
        {p.imageUrl ? (
          <Image source={{ uri: p.imageUrl }} style={{ width: '100%', maxWidth: 560, aspectRatio: 12 / 7, borderRadius: 12, backgroundColor: '#EEF0EC' }} resizeMode="cover" />
        ) : null}
        <Row wrap>
          <Btn label={p.imageUrl ? 'ছবি বদলান' : 'ছবি দিন'} icon="image" kind="secondary" small onPress={() => void pick()} />
          {p.imageUrl ? <Btn label="ছবি সরান" icon="x" kind="ghost" small onPress={() => set('imageUrl')('')} /> : null}
        </Row>
        {p.kind === 'tip' ? <Muted size={12}>টিপসের ছবি ডাটাবেস নিলে ছবিসহ সেভ হবে, না নিলে শুধু লেখা।</Muted> : null}
      </View>
      <Field label="শিরোনাম" value={p.title} onChange={set('title')} max={L.title} autoCapitalize="sentences" />
      <Row wrap gap={12}>
        <Field label="ধরন" value={p.category} onChange={set('category')} max={POST_LIMITS.category} placeholder="যেমন: রান্নার কৌশল" style={{ flex: 1, minWidth: 200 }} />
        <Field label="পড়ার সময়" value={p.readTime} onChange={set('readTime')} max={POST_LIMITS.readTime} placeholder="যেমন: ২ মিনিট" style={{ flex: 1, minWidth: 160 }} />
        {p.kind === 'blog' ? <Field label="লেখক" value={p.authorName} onChange={set('authorName')} max={POST_LIMITS.author} style={{ flex: 1, minWidth: 160 }} /> : null}
      </Row>
      <Field label={p.kind === 'blog' ? 'ছোট বিবরণ (তালিকায় দেখায়)' : 'সারাংশ'} value={p.summary} onChange={set('summary')} max={L.summary} multiline minHeight={70} />
      <Field label="মূল লেখা" value={p.content} onChange={set('content')} max={L.content} multiline minHeight={300} />
      <Muted size={12}>অনুচ্ছেদের মাঝে একটা ফাঁকা লাইন রাখুন। অ্যাপে লেখাটা যেমন আছে তেমনই দেখায়।</Muted>
      <Toggle label="অ্যাপে দেখাবে" value={p.isPublished} onChange={set('isPublished')} hint="বন্ধ রাখলে সেভ হবে, কিন্তু অ্যাপে দেখাবে না।" />
    </Sheet>
  );
}
