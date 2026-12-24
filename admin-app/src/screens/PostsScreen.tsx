/** "টিপস ও ব্লগ": the tips and blog posts in the app. Write a new one, edit, hide or delete. Open apps update at once. */
import { useCallback, useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { appNote, signalApp } from '../lib/data/appPulse';
import { deletePostRow, emptyPost, listPosts, postRowProblem, savePostRow, setPostPublished, type PostRow } from '../lib/data/postData';
import { POST_LIMITS, type PostKind } from '../lib/data/postDraftData';
import { TitleNotRestoredError, type ExistingPost } from '../lib/blogger';
import { NEW_POST_BLOCKED_TEXT, googleErrorText, tryQuietGoogleAccess } from '../lib/googleAccess';
import { hideOnSite, listSitePosts, removeFromSite, sendToSite, siteBlogId, siteIdFor } from '../lib/postSite';
import { bnDate, errText, toBn } from '../lib/format';
import { pickImageDataUrl } from '../lib/image';
import { Badge, Btn, C, Card, Field, Grid, IconBtn, Loading, Muted, Note, Page, Row, Sheet, T, Tabs, Thumb, Toggle, useUi, useWide } from '../ui/kit';
import type { SectionProps } from './Shell';

const NAME: Record<PostKind, string> = { tip: 'টিপস', blog: 'ব্লগ' };

/** Runs a site step; '' when it worked (or only the Bangla title is missing), else the reason in Bangla. */
async function onSite(step: () => Promise<unknown>): Promise<string> {
  try {
    await step();
    return '';
  } catch (e) {
    return e instanceof TitleNotRestoredError ? '' : googleErrorText(e, 'Blogger API');
  }
}

const SITE_NOTE = 'সাইটেও (ব্লগে) প্রকাশ হবে। ছবি থাকলে আপনার Google Drive-এর "রান্না শিখুন ব্লগের ছবি" ফোল্ডারে রাখা হবে, লিংক থাকলে যে কেউ দেখতে পারবে এমনভাবে।';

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
  /** What is on the site, by its data-rs-id; null until looked up. */
  const [site, setSite] = useState<Map<string, ExistingPost> | null>(null);
  const [siteMsg, setSiteMsg] = useState('');
  const [siteBusy, setSiteBusy] = useState('');

  const lookSite = useCallback(async () => {
    setSiteBusy('সাইটে খোঁজা হচ্ছে…');
    setSiteMsg('');
    try {
      setSite(await listSitePosts(await siteBlogId()));
    } catch (e) {
      setSiteMsg(googleErrorText(e, 'Blogger API'));
    } finally {
      setSiteBusy('');
    }
  }, []);
  // Already connected to Google: look on the site straight away, without showing Google's page.
  useEffect(() => {
    void tryQuietGoogleAccess().then((ok) => {
      if (ok) void lookSite();
    });
  }, [lookSite]);
  const onSiteOf = (p: PostRow) => (site && p.id ? site.get(siteIdFor(p.kind, p.id)) || null : undefined);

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
      message: next
        ? `"${p.title}" অ্যাপের আর সাইটের সবাই আবার দেখতে পাবে।`
        : `"${p.title}" অ্যাপে আর সাইটে আর দেখাবে না, তবে মুছবে না (সাইটে Blogger-এর খসড়া হয়ে থাকবে)। পরে আবার দেখানো যাবে।`,
      ok: next ? 'দেখান' : 'লুকান',
    });
    if (!ok) return;
    setBusy(keyOf(p));
    try {
      await setPostPublished(p, next);
      setLists((x) => ({ ...x, [p.kind]: x[p.kind].map((y) => (y.id === p.id ? { ...y, isPublished: next } : y)) }));
      const sent = await signalApp({ catalog: true });
      const err = await onSite(() => (next ? sendToSite(p, { existing: onSiteOf(p) }) : hideOnSite(p, onSiteOf(p))));
      ui.toast(
        `${next ? 'অ্যাপে দেখানো হচ্ছে।' : 'অ্যাপ থেকে লুকানো হয়েছে।'} ${appNote(sent)}${err ? ` সাইটে বদলানো যায়নি: ${err}` : next ? ' সাইটেও প্রকাশ হয়েছে।' : ' সাইট থেকেও সরানো হয়েছে।'}`,
        err ? 'error' : 'ok'
      );
      if (site) void lookSite();
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy('');
    }
  };

  const remove = async (p: PostRow) => {
    const ok = await ui.confirm({
      title: `${NAME[p.kind]} মুছে ফেলবেন?`,
      message: `"${p.title}" অ্যাপ থেকে স্থায়ীভাবে মুছে যাবে, আর সাইটের পোস্টটি Blogger-এর ট্র্যাশে যাবে। অ্যাপে ফেরত আনা যাবে না। শুধু সরিয়ে রাখতে চাইলে "লুকান" ব্যবহার করুন।`,
      ok: 'মুছে ফেলুন',
      danger: true,
    });
    if (!ok) return;
    setBusy(keyOf(p));
    try {
      await deletePostRow(p);
      setLists((x) => ({ ...x, [p.kind]: x[p.kind].filter((y) => y.id !== p.id) }));
      const sent = await signalApp({ catalog: true });
      const err = await onSite(() => removeFromSite(p, onSiteOf(p)));
      ui.toast(
        `মুছে ফেলা হয়েছে। ${sent ? 'খোলা অ্যাপ থেকেও কয়েক সেকেন্ডে সরে যাবে।' : ''}${err ? ` সাইট থেকে সরানো যায়নি: ${err} Blogger-এ গিয়ে পোস্টটি মুছুন।` : ''}`,
        err ? 'error' : 'ok'
      );
      if (site) void lookSite();
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy('');
    }
  };

  /** Already in the app, not (or not live) on the site: put them there. */
  const toSite = async (list: PostRow[]) => {
    if (!list.length || siteBusy) return;
    const ok = await ui.confirm({
      title: list.length === 1 ? `"${list[0].title}" সাইটে পাঠাবেন?` : `${toBn(list.length)}টি ${NAME[list[0].kind]} সাইটে পাঠাবেন?`,
      message: `ব্লগে সবার জন্য প্রকাশ হবে, "${NAME[list[0].kind]}" লেবেলসহ। ${SITE_NOTE.replace('সাইটেও (ব্লগে) প্রকাশ হবে। ', '')}`,
      ok: 'সাইটে পাঠান',
    });
    if (!ok) return;
    const failed: string[] = [];
    let notTried = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const head = list.length > 1 ? `(${toBn(i + 1)}/${toBn(list.length)}) ` : '';
      const err = await onSite(() => sendToSite(p, { existing: onSiteOf(p), onStep: (t) => setSiteBusy(`${head}${p.title}: ${t}`) }));
      if (err) failed.push(`"${p.title}": ${err}`);
      if (err === NEW_POST_BLOCKED_TEXT) {
        // Blogger takes no new posts now; the rest would fail the same way.
        notTried = list.length - i - 1;
        break;
      }
    }
    setSiteBusy('');
    await lookSite();
    if (failed.length) {
      const rest = notTried ? ` বাকি ${toBn(notTried)}টি পাঠানো শুরু করা হয়নি।` : '';
      ui.toast(`${toBn(list.length - failed.length - notTried)}টি সাইটে গেছে, ${toBn(failed.length + notTried)}টি যায়নি। ${failed.join(' ')}${rest}`, 'error');
    }
    else ui.toast(list.length === 1 ? 'সাইটে প্রকাশ হয়েছে।' : `${toBn(list.length)}টি সাইটে প্রকাশ হয়েছে।`);
  };

  const items = lists[tab];
  const missing = site ? items.filter((p) => p.isPublished && onSiteOf(p)?.status !== 'LIVE') : [];
  const siteBadge = (p: PostRow) => {
    if (!site) return null;
    const on = onSiteOf(p);
    if (on?.status === 'LIVE') return <Badge label="সাইটে আছে" tone="green" />;
    return <Badge label={on ? 'সাইটে লুকানো' : 'সাইটে নেই'} tone={p.isPublished ? 'red' : 'gray'} />;
  };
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
            {siteBadge(p)}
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
        {site && p.isPublished && onSiteOf(p)?.status !== 'LIVE' ? (
          <Btn label="সাইটে পাঠান" icon="upload-cloud" kind="secondary" small disabled={!!busy || !!siteBusy} onPress={() => void toSite([p])} />
        ) : null}
        {canEdit(p) ? <Btn label="এডিট" icon="edit-2" small disabled={!!busy} onPress={() => setOpen(p)} /> : null}
      </Row>
    </Card>
  );

  return (
    <Page
      title="টিপস ও ব্লগ"
      subtitle="প্রকাশ করা টিপস আর ব্লগ, অ্যাপে ও সাইটে। নতুন লিখুন, খুলে এডিট করুন, লুকান বা মুছুন। সেভ করলে সাইটে আর খোলা অ্যাপে কয়েক সেকেন্ডে দেখা যায়।"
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
          <Card pad={12}>
            <Row wrap style={{ alignItems: 'center' }}>
              <Muted size={12} style={{ flex: 1 }}>
                {siteBusy ||
                  (site
                    ? missing.length
                      ? `অ্যাপে আছে কিন্তু সাইটে নেই: ${toBn(missing.length)}টি ${NAME[tab]}।`
                      : `অ্যাপের সব ${NAME[tab]} সাইটেও আছে (লেবেল "${NAME[tab]}")।`
                    : 'সাইটে (ব্লগে) কোনগুলো আছে দেখতে Google অ্যাকাউন্ট লাগবে।')}
              </Muted>
              {site && missing.length ? (
                <Btn label={`সব সাইটে পাঠান (${toBn(missing.length)})`} icon="upload-cloud" small disabled={!!siteBusy || !!busy} onPress={() => void toSite(missing)} />
              ) : null}
              <Btn label={site ? 'সাইট আবার দেখুন' : 'সাইটের অবস্থা দেখুন'} icon="globe" kind="secondary" small busy={!!siteBusy} onPress={() => void lookSite()} />
            </Row>
            {siteMsg ? <Note tone="error" text={siteMsg} /> : null}
          </Card>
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
          siteExisting={onSiteOf(open)}
          onClose={() => setOpen(null)}
          onSaved={(saved) => {
            if (site) void lookSite();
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

export function PostRowEditor({
  initial,
  siteExisting,
  onClose,
  onSaved,
}: {
  initial: PostRow;
  /** The post on the site, when already looked up (null: not there; undefined: not known). */
  siteExisting?: ExistingPost | null;
  onClose: () => void;
  onSaved: (p: PostRow) => void;
}) {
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
      const ok = await ui.confirm({
        title: `${NAME[p.kind]} সাইটে ও অ্যাপে প্রকাশ করবেন?`,
        message: `"${p.title.trim()}" অ্যাপের আর সাইটের সবাই দেখতে পাবে।\n\n${SITE_NOTE}`,
        ok: 'প্রকাশ করুন',
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const r = await savePostRow(p);
      const sent = await signalApp({ catalog: true });
      const imgNote = p.kind === 'tip' && p.imageUrl && !r.withImage ? ' (টিপসের ছবি এখনো অ্যাপের ডাটাবেস নিচ্ছে না, তাই অ্যাপে ছবি ছাড়া সেভ হয়েছে)' : '';
      // Shown in the app: the site gets the same (new post, or the same post updated). Hidden: off the site too.
      const saved = { ...p, id: r.id };
      const existing = isNew ? null : siteExisting;
      const siteErr = await onSite(() => (p.isPublished ? sendToSite(saved, { existing }) : isNew ? Promise.resolve() : hideOnSite(saved, existing)));
      const siteNote = !p.isPublished ? '' : siteErr ? ` সাইটে যায়নি: ${siteErr} তালিকা থেকে "সাইটে পাঠান" চাপুন।` : ' সাইটেও প্রকাশ হয়েছে।';
      ui.toast(
        `${isNew ? (p.isPublished ? 'অ্যাপে প্রকাশ হয়েছে' : 'সেভ হয়েছে (লুকানো)') : 'সেভ হয়েছে'}${imgNote}। ${p.isPublished ? appNote(sent) : ''}${siteNote}`,
        siteErr && p.isPublished ? 'error' : 'ok'
      );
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
      <Toggle label="অ্যাপে ও সাইটে দেখাবে" value={p.isPublished} onChange={set('isPublished')} hint="বন্ধ রাখলে সেভ হবে, কিন্তু অ্যাপে আর সাইটে দেখাবে না।" />
    </Sheet>
  );
}
