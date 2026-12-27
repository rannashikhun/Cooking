/** "মন্তব্য": every recipe the app shows, how many comments each has, and a sheet to read, hide or delete them. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { readAppConfig } from '../lib/data/appConfigData';
import { loadAdminProfile, onAdminProfile, type AdminProfile } from '../lib/data/adminProfile';
import {
  OLD_ADMIN_REPLY_NAME,
  RulesNotReady,
  appRecipes,
  countComments,
  deleteComment,
  listComments,
  replyAsAdmin,
  setCommentHidden,
  type AdminComment,
  type CommentRecipe,
} from '../lib/data/commentData';
import { bnDate, errText, toBn } from '../lib/format';
import { Avatar, Badge, Btn, C, Card, Chips, Field, Loading, MoreBtn, Muted, Note, Page, Row, Sheet, T, Thumb, useMore, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';

const DEFAULT_BLOG = 'https://ranna-shikhun.blogspot.com';

// Kept while the admin app is open, so moving between pages doesn't read everything again.
let cache: { at: number; items: CommentRecipe[]; blogError: string; counts: Record<string, number> } | null = null;
const FRESH_MS = 10 * 60 * 1000;

type Filter = 'with' | 'all';

export function CommentsScreen(_: SectionProps) {
  const [items, setItems] = useState<CommentRecipe[]>(cache?.items || []);
  const [counts, setCounts] = useState<Record<string, number>>(cache?.counts || {});
  const [blogError, setBlogError] = useState(cache?.blogError || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!cache);
  const [counting, setCounting] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('with');
  const [open, setOpen] = useState<CommentRecipe | null>(null);

  const load = useCallback(async (force: boolean) => {
    if (!force && cache && Date.now() - cache.at < FRESH_MS) return;
    setLoading(true);
    setError('');
    try {
      const cfg = await readAppConfig().catch(() => null);
      const r = await appRecipes(cfg?.bloggerUrl || DEFAULT_BLOG);
      setItems(r.items);
      setBlogError(r.blogError);
      setLoading(false);
      // Count comments: one read per recipe, a few at a time.
      setCounting(true);
      const next: Record<string, number> = {};
      for (let i = 0; i < r.items.length; i += 6) {
        await Promise.all(
          r.items.slice(i, i + 6).map(async (x) => {
            next[x.id] = await countComments(x.id).catch(() => -1);
          })
        );
        setCounts({ ...next });
      }
      cache = { at: Date.now(), items: r.items, blogError: r.blogError, counts: next };
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
      setCounting(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = items.filter((x) => !q || x.title.toLowerCase().includes(q) || x.id.includes(q));
    if (filter === 'with' && !counting) list = list.filter((x) => (counts[x.id] ?? 0) !== 0);
    return [...list].sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0));
  }, [items, counts, search, filter, counting]);

  const total = Object.values(counts).reduce((a, b) => a + (b > 0 ? b : 0), 0);
  const page = useMore(shown, 15, `${search}|${filter}`);

  return (
    <Page
      title="মন্তব্য"
      subtitle="অ্যাপে রেসিপির নিচে যে মন্তব্য আসে, সেগুলো এখানে পড়ুন ও উত্তর দিন। খারাপ মন্তব্য লুকিয়ে রাখুন বা মুছে ফেলুন।"
      right={<Btn label="আবার দেখুন" icon="refresh-cw" kind="secondary" disabled={loading || counting} onPress={() => void load(true)} />}
    >
      {error ? <Note tone="error" text={error} /> : null}
      {blogError ? <Note tone="warn" text={`সাইটের ফ্রি রেসিপির তালিকা আনা যায়নি (${blogError}), তাই শুধু প্রিমিয়াম রেসিপি দেখাচ্ছে।`} /> : null}
      <Card style={{ marginBottom: 12 }}>
        <Field value={search} onChange={setSearch} placeholder="রেসিপির নাম দিয়ে খুঁজুন" />
        <Row wrap style={{ marginTop: 10, justifyContent: 'space-between' }}>
          <Chips
            options={[
              { key: 'with', label: 'মন্তব্য আছে এমন' },
              { key: 'all', label: `সব রেসিপি (${toBn(items.length)})` },
            ]}
            value={filter}
            onChange={setFilter}
          />
          <Muted size={12}>{counting ? 'মন্তব্য গোনা হচ্ছে…' : `মোট ${toBn(total)}টি মন্তব্য`}</Muted>
        </Row>
      </Card>

      {loading ? (
        <Loading />
      ) : shown.length === 0 ? (
        <Muted style={{ margin: 8 }}>{filter === 'with' ? 'কোনো রেসিপিতে এখনও মন্তব্য নেই।' : 'কোনো রেসিপি পাওয়া যায়নি।'}</Muted>
      ) : (
        <View style={{ gap: 8 }}>
          {page.shown.map((x) => (
            <Pressable key={x.id} onPress={() => setOpen(x)} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
              <Card pad={12}>
                <Row>
                  <Thumb uri={x.coverUrl} size={52} />
                  <View style={{ flex: 1 }}>
                    <T size={15} weight="semibold" numberOfLines={2}>
                      {x.title}
                    </T>
                    <Row gap={6} style={{ marginTop: 4 }}>
                      <Badge label={x.isPremium ? 'প্রিমিয়াম' : 'ফ্রি'} tone={x.isPremium ? 'gold' : 'green'} />
                    </Row>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T size={18} weight="bold" color={(counts[x.id] ?? 0) > 0 ? C.primary : C.faint}>
                      {counts[x.id] === undefined ? '…' : counts[x.id] < 0 ? '?' : toBn(counts[x.id])}
                    </T>
                    <Muted size={11}>মন্তব্য</Muted>
                  </View>
                </Row>
              </Card>
            </Pressable>
          ))}
          <MoreBtn left={page.more} onPress={page.showMore} />
        </View>
      )}

      {open ? (
        <RecipeCommentsSheet
          recipeId={open.id}
          title={open.title}
          onClose={() => setOpen(null)}
          onCount={(n) => {
            setCounts((c) => ({ ...c, [open.id]: n }));
            if (cache) cache.counts[open.id] = n;
          }}
        />
      ) : null}
    </Page>
  );
}

/**
 * All comments on one recipe with hide / show / delete. Used by the comments page and the report inbox
 * (focusId marks the reported comment).
 */
export function RecipeCommentsSheet({
  recipeId,
  title,
  focusId,
  onClose,
  onCount,
  onAction,
  testReply,
}: {
  recipeId: string;
  title: string;
  focusId?: string;
  onClose: () => void;
  onCount?: (n: number) => void;
  onAction?: (commentId: string, action: 'hidden' | 'shown' | 'deleted') => void;
  /** Phone test only: opens the reply box under the first comment, sends nothing. */
  testReply?: boolean;
}) {
  const ui = useUi();
  const [list, setList] = useState<AdminComment[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [viewing, setViewing] = useState('');
  const [replyTo, setReplyTo] = useState<AdminComment | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  // The name and picture an admin reply goes out with (সেটিংস → অ্যাডমিন প্রোফাইল).
  const [me, setMe] = useState<AdminProfile | null>(null);
  useEffect(() => onAdminProfile(setMe), []);

  const load = useCallback(async () => {
    setError('');
    try {
      const l = await listComments(recipeId);
      setList(l);
      if (testReply) {
        const first = l.find((c) => !c.parentCommentId && !c.hidden);
        if (first) {
          setReplyTo(first);
          setReplyText('পরীক্ষার উত্তর, পাঠানো হবে না');
        }
        console.log(`REPLYCHECK OK comments=${l.length} replyBox=${first ? 'open' : 'none'}`);
        void loadAdminProfile().then((p) => console.log(`PHOTOCHECK OK from=${p.from} name=${p.name.length}`), (e) => console.log(`PHOTOCHECK FAIL ${errText(e)}`));
      }
      onCount?.(l.length);
    } catch (e) {
      setError(errText(e));
      setList([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const all = list || [];
  const roots = all.filter((c) => !c.parentCommentId || !all.some((p) => p.id === c.parentCommentId));
  const repliesOf = (id: string) =>
    all.filter((c) => c.parentCommentId === id).sort((a, b) => ((a.createdAt as { seconds?: number })?.seconds || 0) - ((b.createdAt as { seconds?: number })?.seconds || 0));
  // Ten conversations at a time; a reported comment's sheet shows them all so the reported one is in view.
  const rootPage = useMore(roots, focusId ? 1000 : 10, recipeId);

  const toggleHidden = async (c: AdminComment) => {
    setBusy(c.id);
    try {
      await setCommentHidden(c, !c.hidden);
      setList((l) => (l || []).map((x) => (x.id === c.id ? { ...x, hidden: !c.hidden } : x)));
      ui.toast(c.hidden ? 'মন্তব্যটি আবার অ্যাপে দেখাবে।' : 'মন্তব্যটি লুকানো হয়েছে, অ্যাপে আর দেখাবে না।');
      onAction?.(c.id, c.hidden ? 'shown' : 'hidden');
    } catch (e) {
      ui.toast(e instanceof RulesNotReady ? e.message : errText(e), 'error');
    } finally {
      setBusy('');
    }
  };

  const remove = async (c: AdminComment) => {
    const replies = c.parentCommentId ? [] : repliesOf(c.id);
    const ok = await ui.confirm({
      title: 'মন্তব্যটি মুছে ফেলবেন?',
      message: `${c.authorName}-এর মন্তব্য${replies.length ? ` আর এর নিচের ${toBn(replies.length)}টি উত্তর` : ''} চিরতরে মুছে যাবে, ফিরিয়ে আনা যাবে না।`,
      ok: 'মুছে ফেলুন',
      danger: true,
    });
    if (!ok) return;
    setBusy(c.id);
    try {
      await deleteComment(c, replies);
      const gone = new Set([c.id, ...replies.map((r) => r.id)]);
      setList((l) => {
        const next = (l || []).filter((x) => !gone.has(x.id));
        onCount?.(next.length);
        return next;
      });
      ui.toast('মন্তব্য মুছে ফেলা হয়েছে।');
      onAction?.(c.id, 'deleted');
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy('');
    }
  };

  const sendReply = async () => {
    if (!replyTo) return;
    setSending(true);
    try {
      const r = await replyAsAdmin(replyTo, replyText, title);
      setList((l) => {
        const next = [r.reply, ...(l || [])];
        onCount?.(next.length);
        return next;
      });
      setReplyTo(null);
      setReplyText('');
      ui.toast(`উত্তর অ্যাপে ${r.reply.replyToName}-এর মন্তব্যের নিচে দেখাবে${r.notified ? ', আর তিনি নোটিফিকেশন পাবেন' : ''}।`);
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setSending(false);
    }
  };

  const replyBox = (c: AdminComment) =>
    replyTo?.id === c.id ? (
      <View style={{ marginTop: 10 }}>
        <Row style={{ marginBottom: 8 }}>
          <Avatar uri={me?.shownPhoto} name={me?.name} size={32} />
          <View style={{ flex: 1 }}>
            <Row gap={6}>
              <T size={13} weight="semibold">
                {me?.name || '…'}
              </T>
              <Badge label="অ্যাডমিন" tone="blue" />
            </Row>
            <Muted size={11}>
              {!me ? 'প্রোফাইল খোঁজা হচ্ছে…' : 'এই নাম আর ছবিতে উত্তর যাবে। বদলাতে: সেটিংস → অ্যাডমিন প্রোফাইল।'}
            </Muted>
          </View>
        </Row>
        <Field
          label={`${c.authorName}-কে উত্তর দিন`}
          value={replyText}
          onChange={setReplyText}
          placeholder="আপনার উত্তর লিখুন"
          multiline
          max={1000}
          minHeight={70}
          autoCapitalize="sentences"
        />
        <Row style={{ justifyContent: 'flex-end' }}>
          <Btn label="বাতিল" kind="ghost" small disabled={sending} onPress={() => setReplyTo(null)} />
          <Btn label="উত্তর পাঠান" icon="send" small busy={sending} disabled={!me || replyText.trim().length < 2 || replyText.length > 1000} onPress={() => void sendReply()} />
        </Row>
      </View>
    ) : null;

  const item = (c: AdminComment, reply = false) => {
    const focus = c.id === focusId;
    return (
      <View
        key={c.id}
        style={{
          marginLeft: reply ? 34 : 0,
          marginTop: 10,
          padding: 12,
          borderRadius: 14,
          backgroundColor: c.hidden ? '#F3F4F6' : C.surface,
          borderWidth: focus ? 2 : 1,
          borderColor: focus ? C.gold : C.border,
        }}
      >
        <Row style={{ alignItems: 'flex-start' }}>
          <Avatar uri={c.authorPhotoUrl} name={c.authorName} size={reply ? 30 : 38} />
          <View style={{ flex: 1 }}>
            <Row wrap gap={6}>
              <T size={14} weight="semibold">
                {c.authorName}
              </T>
              <Muted size={11}>{bnDate(c.createdAt, true)}</Muted>
              {c.byAdmin || c.authorName === OLD_ADMIN_REPLY_NAME || (!!me && c.authorName === me.name && c.authorPhotoUrl === me.shownPhoto) ? <Badge label="অ্যাডমিন" tone="blue" /> : null}
              {c.hidden ? <Badge label="লুকানো" tone="gray" /> : null}
              {focus ? <Badge label="রিপোর্ট করা" tone="red" /> : null}
            </Row>
            {c.replyToName && reply ? <T size={12} color={C.primary}>@{c.replyToName}</T> : null}
            {c.text ? (
              <T size={14} selectable style={{ marginTop: 2 }}>
                {c.text}
              </T>
            ) : null}
            {c.imageUrl ? (
              <Pressable onPress={() => setViewing(c.imageUrl)} style={{ marginTop: 6, alignSelf: 'flex-start', borderRadius: 10, overflow: 'hidden' }}>
                <Image source={{ uri: c.imageUrl }} style={{ width: 160, height: 120, backgroundColor: '#EEF0EC' }} resizeMode="cover" />
              </Pressable>
            ) : null}
          </View>
        </Row>
        <Row style={{ justifyContent: 'flex-end', marginTop: 8 }} wrap>
          {!c.hidden && replyTo?.id !== c.id ? (
            <Btn
              label="উত্তর দিন"
              icon="corner-down-right"
              kind="secondary"
              small
              disabled={!!busy || sending}
              onPress={() => {
                setReplyTo(c);
                setReplyText('');
              }}
            />
          ) : null}
          <Btn
            label={c.hidden ? 'আবার দেখান' : 'লুকান'}
            icon={c.hidden ? 'eye' : 'eye-off'}
            kind="secondary"
            small
            busy={busy === c.id}
            disabled={!!busy && busy !== c.id}
            onPress={() => void toggleHidden(c)}
          />
          <Btn label="মুছুন" icon="trash-2" kind="danger" small disabled={!!busy} onPress={() => void remove(c)} />
        </Row>
        {replyBox(c)}
      </View>
    );
  };

  const focusMissing = !!focusId && list !== null && !all.some((c) => c.id === focusId);

  return (
    <Sheet visible title={`মন্তব্য: ${title}`} onClose={onClose}>
      {list === null ? (
        <Loading />
      ) : (
        <>
          {error ? <Note tone="error" text={error} /> : null}
          {focusMissing ? <Note tone="info" text="রিপোর্ট করা মন্তব্যটি আর নেই। হয়তো আগেই মুছে ফেলা হয়েছে।" /> : null}
          <Row style={{ justifyContent: 'space-between' }}>
            <Muted>
              {toBn(all.length)}টি মন্তব্য{all.some((c) => c.hidden) ? `, এর মধ্যে ${toBn(all.filter((c) => c.hidden).length)}টি লুকানো` : ''}
            </Muted>
            <Btn label="আবার দেখুন" icon="refresh-cw" kind="ghost" small onPress={() => void load()} />
          </Row>
          {all.length === 0 && !error ? <Muted style={{ marginTop: 10 }}>এই রেসিপিতে কোনো মন্তব্য নেই।</Muted> : null}
          {rootPage.shown.map((c) => (
            <View key={`g-${c.id}`}>
              {item(c)}
              {repliesOf(c.id).map((r) => item(r, true))}
            </View>
          ))}
          <MoreBtn left={rootPage.more} onPress={rootPage.showMore} />
        </>
      )}
      {viewing ? (
        <Sheet visible title="ছবি" onClose={() => setViewing('')}>
          <Image source={{ uri: viewing }} style={{ width: '100%', height: 480 }} resizeMode="contain" />
        </Sheet>
      ) : null}
    </Sheet>
  );
}
