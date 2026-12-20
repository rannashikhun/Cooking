import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import {
  endPlan,
  getUserDetail,
  grantPlan,
  isPaidActive,
  listUsers,
  sendUserNotice,
  type PeopleFilter,
  type UserDetail,
  type UserRow,
} from '../lib/data/peopleData';
import { TIER_LABEL, bnDate, daysLeft, errText, PLAY_NOT_AVAILABLE, toBn, toMillis } from '../lib/format';
import { Badge, Btn, C, Card, Chips, Divider, Field, H2, IconBtn, Loading, Muted, Note, NumField, Page, Row, Sheet, T, Thumb, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';

const FILTERS: { key: PeopleFilter; label: string }[] = [
  { key: 'all', label: 'নতুন ইউজার' },
  { key: 'members', label: 'পেইড মেম্বার' },
  { key: 'play', label: 'গুগল প্লে মেম্বারশিপ' },
];

const PLAY_STATE: Record<string, string> = {
  active: 'চালু',
  grace: 'পেমেন্টের অপেক্ষা',
  on_hold: 'আটকে আছে',
  paused: 'বিরতিতে',
  canceled: 'বাতিল করেছে (মেয়াদ পর্যন্ত চলবে)',
  expired: 'মেয়াদ শেষ',
  pending: 'অপেক্ষায়',
  pending_canceled: 'কেনা বাতিল',
};

function planBadge(u: UserRow) {
  if (isPaidActive(u)) return <Badge label={TIER_LABEL[u.tier] || u.tier} tone={u.tier === 'pro' ? 'gold' : 'green'} />;
  return <Badge label="ফ্রি" tone="gray" />;
}

export function PeopleScreen(_: SectionProps) {
  const ui = useUi();
  const [filter, setFilter] = useState<PeopleFilter>('all');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<UserRow[]>([]);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const [openUid, setOpenUid] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await listUsers({ filter, search: query });
      setItems(r.items);
      setCursor(r.cursor);
    } catch (e) {
      setError(filter === 'play' && String((e as { code?: string })?.code || '').includes('permission-denied') ? PLAY_NOT_AVAILABLE : errText(e));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [filter, query]);

  useEffect(() => {
    load();
  }, [load]);

  const loadMore = async () => {
    if (!cursor) return;
    setMore(true);
    try {
      const r = await listUsers({ filter, after: cursor });
      setItems((x) => [...x, ...r.items]);
      setCursor(r.cursor);
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setMore(false);
    }
  };

  return (
    <Page title="ইউজার ও মেম্বার" subtitle="কে অ্যাপ ব্যবহার করছে, কার কোন প্ল্যান, কতদিন বাকি। কারও নামে চাপ দিলে বিস্তারিত দেখবেন।">
      <Card>
        <Row wrap style={{ alignItems: 'flex-end' }}>
          <Field
            label="খুঁজুন"
            value={search}
            onChange={setSearch}
            placeholder="ইমেইল, ফোন নম্বর, নামের শুরু বা ইউজার আইডি"
            style={{ flex: 1, minWidth: 220, marginBottom: 0 }}
          />
          <Btn label="খুঁজুন" icon="search" kind="secondary" onPress={() => setQuery(search.trim())} />
          {query ? <Btn label="মুছুন" kind="ghost" onPress={() => { setSearch(''); setQuery(''); }} /> : null}
        </Row>
        {!query ? (
          <View style={{ marginTop: 12 }}>
            <Chips options={FILTERS} value={filter} onChange={setFilter} />
          </View>
        ) : null}
      </Card>

      {error ? <Note tone="error" text={error} /> : null}
      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <Card>
          <Muted>{query ? 'এই তথ্য দিয়ে কাউকে পাওয়া যায়নি।' : 'কেউ নেই।'}</Muted>
        </Card>
      ) : (
        <Card pad={6}>
          {items.map((u, i) => {
            const left = daysLeft(u.expiresAt);
            return (
              <Pressable
                key={u.uid}
                onPress={() => setOpenUid(u.uid)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  padding: 10,
                  borderBottomWidth: i === items.length - 1 ? 0 : 1,
                  borderBottomColor: C.border,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Thumb uri={u.photoURL} size={40} radius={20} />
                <View style={{ flex: 1 }}>
                  <T size={15} weight="semibold" numberOfLines={1}>
                    {u.name || u.email || u.phone || 'নাম নেই'}
                  </T>
                  <Muted size={12}>{[u.email, u.phone].filter(Boolean).join(' · ') || u.uid}</Muted>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  {filter === 'play' && !query ? <Badge label={PLAY_STATE[u.status] || u.status || '—'} tone="blue" /> : planBadge(u)}
                  <Muted size={11}>
                    {isPaidActive(u) && left !== null ? `${toBn(left)} দিন বাকি` : u.createdAt ? `যোগ: ${bnDate(u.createdAt)}` : ''}
                  </Muted>
                </View>
              </Pressable>
            );
          })}
        </Card>
      )}
      {filter === 'members' && !query && !loading ? <Muted size={12} style={{ marginTop: 8 }}>যাদের মেয়াদ আগে শেষ হবে তারা উপরে।</Muted> : null}
      {cursor && !loading ? <Btn label="আরও দেখুন" kind="secondary" busy={more} onPress={loadMore} style={{ alignSelf: 'center', marginTop: 12 }} /> : null}

      {openUid ? <UserSheet uid={openUid} onClose={() => setOpenUid(null)} onChanged={load} /> : null}
    </Page>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 5 }}>
      <Muted>{label}</Muted>
      <T size={14} weight="medium" style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </T>
    </Row>
  );
}

function UserSheet({ uid, onClose, onChanged }: { uid: string; onClose: () => void; onChanged: () => void }) {
  const ui = useUi();
  const [d, setD] = useState<UserDetail | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tier, setTier] = useState<'standard' | 'pro'>('standard');
  const [days, setDays] = useState(30);
  const [quota, setQuota] = useState(30);
  const [title, setTitle] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => {
    getUserDetail(uid)
      .then((x) => (x ? setD(x) : setError('এই ইউজারকে আর পাওয়া যাচ্ছে না।')))
      .catch((e) => setError(errText(e)));
  }, [uid]);
  useEffect(load, [load]);

  const grant = async () => {
    const ok = await ui.confirm({
      title: `${TIER_LABEL[tier]} প্ল্যান দেবেন?`,
      message: `${d?.row.name || d?.row.email || 'এই ইউজার'} ${toBn(days)} দিনের ${TIER_LABEL[tier]} প্ল্যান পাবেন, সাথে ${toBn(quota)}টি প্রিমিয়াম রেসিপি খোলার সুযোগ। এখন চালু প্ল্যান থাকলে মেয়াদ তার পরে যোগ হবে। কোনো টাকা নেওয়া বা ফেরত হবে না।`,
      ok: 'প্ল্যান দিন',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await grantPlan(uid, tier, days, quota);
      ui.toast('প্ল্যান দেওয়া হয়েছে');
      load();
      onChanged();
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const end = async () => {
    const ok = await ui.confirm({
      title: 'প্ল্যান এখনই বন্ধ করবেন?',
      message: 'ইউজার ফ্রি প্ল্যানে ফিরে যাবেন। গুগল প্লের সাবস্ক্রিপশন থাকলে সেটা এখান থেকে বন্ধ হয় না, প্লে কনসোল থেকে করতে হয়।',
      ok: 'বন্ধ করুন',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await endPlan(uid);
      ui.toast('প্ল্যান বন্ধ করা হয়েছে');
      load();
      onChanged();
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const notify = async () => {
    if (!title.trim() || !msg.trim()) return ui.toast('শিরোনাম আর বার্তা দুটোই লিখুন', 'error');
    const ok = await ui.confirm({ title: 'বার্তাটি পাঠাবেন?', message: `"${title.trim()}" ইউজারের অ্যাপের নোটিফিকেশনে দেখাবে।`, ok: 'পাঠান' });
    if (!ok) return;
    setBusy(true);
    try {
      await sendUserNotice(uid, title, msg);
      ui.toast('বার্তা পাঠানো হয়েছে');
      setTitle('');
      setMsg('');
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const r = d?.row;
  const play = d?.play as Record<string, any> | null | undefined;
  return (
    <Sheet visible title={r ? r.name || r.email || 'ইউজার' : 'ইউজার'} onClose={onClose}>
      {error ? <Note tone="error" text={error} /> : null}
      {!d || !r ? (
        error ? null : <Loading />
      ) : (
        <>
          <Card>
            <Row>
              <Thumb uri={r.photoURL} size={56} radius={28} />
              <View style={{ flex: 1 }}>
                <T size={17} weight="bold">{r.name || 'নাম নেই'}</T>
                <Muted size={13}>{[r.email, r.phone].filter(Boolean).join(' · ')}</Muted>
              </View>
              {planBadge(r)}
            </Row>
            <Divider />
            <Line label="যোগ দিয়েছেন" value={bnDate(r.createdAt, true)} />
            <Line label="শেষ দেখা গেছে" value={bnDate(r.lastActiveAt, true)} />
            {d.lastDevice ? <Line label="শেষ ডিভাইস" value={d.lastDevice} /> : null}
            <Line label="প্রিয় রেসিপি" value={`${toBn(d.favorites)}টি`} />
            <Row>
              <Muted size={12}>আইডি: {r.uid}</Muted>
              <IconBtn icon="copy" label="কপি" onPress={() => Clipboard.setStringAsync(r.uid).then(() => ui.toast('আইডি কপি হয়েছে'))} />
            </Row>
          </Card>

          <Card style={{ marginTop: 12 }}>
            <H2>প্ল্যান ও রেসিপি</H2>
            <Line label="প্ল্যান" value={isPaidActive(r) ? TIER_LABEL[r.tier] || r.tier : 'ফ্রি'} />
            {isPaidActive(r) ? <Line label="মেয়াদ শেষ" value={`${bnDate(r.expiresAt)} (${toBn(daysLeft(r.expiresAt) ?? 0)} দিন বাকি)`} /> : null}
            <Line
              label="প্রিমিয়াম রেসিপি খুলেছেন"
              value={d.premiumQuota !== null ? `${toBn(d.premiumUsed)} / ${toBn(d.premiumQuota)}` : `${toBn(d.premiumUsed)}টি`}
            />
            <Line label="ফ্রি রেসিপি খুলেছেন" value={`${toBn(d.freeUsed)}টি`} />
            <Line label="বিজ্ঞাপন দেখে খুলেছেন (আজ / মোট)" value={`${toBn(d.adToday)} / ${toBn(d.adTotal)}`} />
          </Card>

          <Card style={{ marginTop: 12 }}>
            <H2>গুগল প্লে মেম্বারশিপ</H2>
            {d.playError ? (
              <Muted>{PLAY_NOT_AVAILABLE}</Muted>
            ) : !play ? (
              <Muted>গুগল প্লে থেকে কোনো মেম্বারশিপ কেনেননি।</Muted>
            ) : (
              <>
                <Line label="অবস্থা" value={PLAY_STATE[play.state] || String(play.state || '—')} />
                <Line label="প্ল্যান" value={`${TIER_LABEL[play.tier] || play.tier || '—'}${play.period ? ` · ${play.period === 'yearly' ? 'বাৎসরিক' : 'মাসিক'}` : ''}`} />
                <Line label="মেয়াদ শেষ" value={bnDate(toMillis(play.expiresAt), true)} />
                <Line label="নিজে থেকে নবায়ন" value={play.autoRenewing ? 'হ্যাঁ' : 'না'} />
                {play.inTrial ? <Line label="ফ্রি ট্রায়াল" value="চলছে" /> : null}
                <Muted size={12} style={{ marginTop: 6 }}>টাকা ফেরত বা সাবস্ক্রিপশন বাতিল প্লে কনসোল থেকে করতে হয়।</Muted>
              </>
            )}
          </Card>

          <Card style={{ marginTop: 12 }}>
            <H2>হাতে প্ল্যান দেওয়া</H2>
            <Muted size={12} style={{ marginBottom: 10 }}>উপহার, অফলাইন পেমেন্ট বা কোনো সমস্যা ঠিক করতে।</Muted>
            <Chips options={[{ key: 'standard', label: 'স্ট্যান্ডার্ড' }, { key: 'pro', label: 'প্রো' }]} value={tier} onChange={setTier} />
            <View style={{ height: 10 }} />
            <Row wrap>
              <View style={{ flex: 1, minWidth: 140 }}>
                <NumField label="কত দিন" value={days} min={1} max={3650} onChange={setDays} />
              </View>
              <View style={{ flex: 1, minWidth: 140 }}>
                <NumField label="কয়টা প্রিমিয়াম রেসিপি" value={quota} min={0} max={500} onChange={setQuota} />
              </View>
            </Row>
            <Row wrap>
              <Btn label="প্ল্যান দিন" icon="gift" busy={busy} onPress={grant} />
              {isPaidActive(r) ? <Btn label="প্ল্যান বন্ধ করুন" kind="danger" disabled={busy} onPress={end} /> : null}
            </Row>
          </Card>

          <Card style={{ marginTop: 12 }}>
            <H2>বার্তা পাঠান</H2>
            <Field label="শিরোনাম" value={title} onChange={setTitle} max={140} autoCapitalize="sentences" />
            <Field label="বার্তা" value={msg} onChange={setMsg} max={400} multiline autoCapitalize="sentences" />
            <Btn label="অ্যাপে পাঠান" icon="send" kind="secondary" busy={busy} onPress={notify} style={{ alignSelf: 'flex-start' }} />
          </Card>
        </>
      )}
    </Sheet>
  );
}
