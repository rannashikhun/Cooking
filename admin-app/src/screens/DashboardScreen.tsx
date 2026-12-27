import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useUnreadChats } from './ChatScreen';
import { onAdminProfile, type AdminProfile } from '../lib/data/adminProfile';
import {
  adUnlocksToday,
  countCategories,
  countNewUsers,
  countNewUsersToday,
  countRecipes,
  countUsers,
  memberSummary,
  pendingOrders,
  recentUsers,
  siteIncome,
  totalExpenses,
  type MemberSummary,
  type Num,
  type RecentUser,
} from '../lib/data/dashboardData';
import { watchAppConfig, type ConfigState } from '../lib/data/appConfigData';
import { bnDate, bnNum, taka, TIER_LABEL, toBn } from '../lib/format';
import { Avatar, Badge, Btn, C, Card, Grid, H2, Loading, Muted, Note, Page, PHONE, Row, Stat, T, TILE, useWide, type IconName, type StatTone } from '../ui/kit';
import type { SectionProps } from './Shell';

const show = (n: Num | undefined) => (n ? (n.value === null ? '—' : bnNum(n.value)) : '…');
const showTaka = (n: Num | undefined) => (n ? (n.value === null ? '—' : taka(n.value)) : '…');

interface Data {
  users?: Num;
  new7?: Num;
  new30?: Num;
  newToday?: Num;
  recipes?: Num;
  premium?: Num;
  categories?: Num;
  members?: MemberSummary;
  pending?: Num;
  ads?: { people: Num; unlocks: Num };
  income?: Num;
  expenses?: Num;
  recent?: RecentUser[];
}

export function DashboardScreen({ go }: SectionProps) {
  const [d, setD] = useState<Data>({});
  const [cfg, setCfg] = useState<ConfigState>({ kind: 'loading' });
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    setD({});
    const put = <K extends keyof Data>(k: K) => (v: Data[K]) => setD((p) => ({ ...p, [k]: v }));
    await Promise.all([
      countUsers().then(put('users')),
      countNewUsers(7).then(put('new7')),
      countNewUsers(30).then(put('new30')),
      countNewUsersToday().then(put('newToday')),
      countRecipes().then(put('recipes')),
      countRecipes(true).then(put('premium')),
      countCategories().then(put('categories')),
      memberSummary().then(put('members')),
      pendingOrders().then(put('pending')),
      adUnlocksToday().then(put('ads')),
      siteIncome().then(put('income')),
      totalExpenses().then(put('expenses')),
      recentUsers(10).then(put('recent')).catch(() => put('recent')([])),
    ]);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    load();
    return watchAppConfig(setCfg);
  }, [load]);

  const wide = useWide();
  const unread = useUnreadChats(true, refreshing);
  const quotaHit = Object.values(d).some((v) => (v as Num | undefined)?.error === 'resource-exhausted');
  const paid = d.members ? d.members.standard + d.members.pro : null;
  const config = cfg.kind === 'ready' ? cfg.config : null;
  const quota = quotaHit ? <Note tone="warn" text="Firebase-এর আজকের ফ্রি পড়ার সীমা শেষ, তাই কিছু সংখ্যা দেখা যাচ্ছে না। বাংলাদেশ সময় বিকেল ২টার পর আবার দেখুন।" /> : null;

  const tiles: { key: string; el: (compact: boolean) => ReactNode }[] = [
    { key: 'users', el: (c) => <Stat compact={c} icon="users" tone="green" label="মোট ইউজার" value={show(d.users)} sub={d.newToday ? `আজ নতুন ${show(d.newToday)}, ৭ দিনে ${show(d.new7)}` : undefined} onPress={() => go('people')} /> },
    { key: 'paid', el: (c) => <Stat compact={c} icon="star" tone="gold" label="পেইড মেম্বার" value={d.members?.error ? '—' : paid === null ? '…' : bnNum(paid)} sub={d.members && !d.members.error ? `প্রো ${bnNum(d.members.pro)} · স্ট্যান্ডার্ড ${bnNum(d.members.standard)}` : d.members?.error ? 'পড়া যায়নি' : undefined} onPress={() => go('people')} /> },
    { key: 'pending', el: (c) => <Stat compact={c} icon="credit-card" tone="blue" label="যাচাইয়ের অপেক্ষায় পেমেন্ট" value={show(d.pending)} sub="পেমেন্ট সাইটে জমা অর্ডার" onPress={() => go('orders')} /> },
    { key: 'ads', el: (c) => <Stat compact={c} icon="play-circle" tone="pink" label="আজ বিজ্ঞাপন দেখে আনলক" value={show(d.ads?.unlocks)} sub={d.ads ? (d.ads.unlocks.error === 'permission-denied' || d.ads.people.error === 'permission-denied' ? 'নিয়মে দেখা যায় না' : `${show(d.ads.people)} জন ইউজার`) : undefined} /> },
    { key: 'recipes', el: (c) => <Stat compact={c} icon="book-open" tone="teal" label="মোট রেসিপি" value={show(d.recipes)} sub={d.premium ? `প্রিমিয়াম ${show(d.premium)} · ফ্রি ${d.recipes?.value != null && d.premium.value != null ? bnNum(d.recipes.value - d.premium.value) : '—'}` : undefined} onPress={() => go('recipes')} /> },
    { key: 'cats', el: (c) => <Stat compact={c} icon="tag" tone="purple" label="ক্যাটাগরি" value={show(d.categories)} onPress={() => go('categories')} /> },
    { key: 'income', el: (c) => <Stat compact={c} icon="trending-up" tone="orange" label="পেমেন্ট থেকে মোট আয়" value={showTaka(d.income)} sub="চালু করা অর্ডার" onPress={() => go('finance')} /> },
    { key: 'spent', el: (c) => <Stat compact={c} icon="trending-down" tone="red" label="মোট খরচ" value={showTaka(d.expenses)} sub={d.income?.value != null && d.expenses?.value != null ? `হাতে থাকে ${taka(d.income.value - d.expenses.value)}` : undefined} onPress={() => go('finance')} /> },
  ];

  const newUsers = (rows: number) => (
    <>
      <Row style={{ marginBottom: 8 }}>
        <NewCount label="আজ" n={d.newToday} tone="green" />
        <NewCount label="৭ দিনে" n={d.new7} tone="blue" />
        <NewCount label="৩০ দিনে" n={d.new30} tone="purple" />
      </Row>
      {!d.recent ? <Loading /> : d.recent.length === 0 ? <Muted>দেখানোর মতো কেউ নেই।</Muted> : null}
      {d.recent?.slice(0, rows).map((u, i) => (
        <Row key={u.uid} style={{ paddingVertical: 5, borderTopWidth: i ? 1 : 0, borderTopColor: C.border }}>
          <Avatar name={u.name} size={30} bg={(['#1F7A4A', '#2F6BE0', '#7A4BD6', '#D69A26', '#11908A', '#D9488A'] as const)[i % 6]} />
          <View style={{ flex: 1 }}>
            <T size={13.5} weight="medium" numberOfLines={1}>
              {u.name}
            </T>
            <Muted size={11.5}>{bnDate(u.createdAt, true)}</Muted>
          </View>
          {u.tier && u.tier !== 'basic' ? <Badge label={TIER_LABEL[u.tier] || u.tier} tone={u.tier === 'pro' ? 'red' : 'gold'} /> : null}
        </Row>
      ))}
    </>
  );

  const expiring = (rows: number) => (
    <>
      {!d.members ? <Loading /> : d.members.error ? <Muted>পড়া যায়নি।</Muted> : d.members.expiringSoon.length === 0 ? <Empty icon="smile" text="কারও মেম্বারশিপ শিগগির শেষ হচ্ছে না।" /> : null}
      {d.members?.expiringSoon.slice(0, rows).map((m, i) => (
        <Row key={m.uid} style={{ paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderTopColor: C.border }}>
          <T size={13.5} numberOfLines={1} style={{ flex: 1 }}>
            {m.name}
          </T>
          <Badge label={TIER_LABEL[m.tier] || m.tier} tone={m.tier === 'pro' ? 'red' : 'gold'} />
          <Muted size={12}>{bnDate(m.expiresAt)}</Muted>
        </Row>
      ))}
    </>
  );

  const appState = (
    <>
      {cfg.kind === 'loading' ? <Loading /> : null}
      {cfg.kind === 'error' ? <Note tone="error" text="অ্যাপের সেটিংস পড়া যায়নি।" /> : null}
      {config ? (
        <View style={{ gap: 7 }}>
          <StatusLine label="অ্যাপ চালু" on={!config.maintenance.enabled} offText="মেইনটেন্যান্স মোড" />
          <StatusLine label="গুগল বিজ্ঞাপন" on={config.adsEnabled} />
          <StatusLine label="প্রিমিয়াম ট্যাব" on={config.showPremiumTab} />
          <StatusLine label="আসল বিজ্ঞাপন (টেস্ট নয়)" on={!config.ads.useTestAds} />
          <Line label="গেস্ট কয়টা ফ্রি রেসিপি পড়তে পারবে" value={`${toBn(config.guestFreeLimit)}টি`} />
          <Line label="দিনে বিজ্ঞাপন দেখে আনলক" value={`${toBn(config.adUnlocksPerDay)}টি`} />
          <Line label="হোমে নোটিস দেখাচ্ছে" value={`${toBn(config.notices.filter((n) => n.show).length)}টি`} />
        </View>
      ) : null}
    </>
  );

  if (!PHONE && wide) {
    return (
      <DeskBoard
        refreshing={refreshing}
        onRefresh={load}
        go={go}
        unread={unread}
        quota={quota}
        tiles={tiles.map((t) => (
          <View key={t.key} style={{ flex: 1, minWidth: 0 }}>
            {t.el(true)}
          </View>
        ))}
        panels={[
          { title: 'নতুন ইউজার', icon: 'user-plus', tone: 'green', more: () => go('people'), body: (h) => newUsers(Math.max(1, Math.floor((h - 70) / 44))) },
          { title: '৭ দিনে মেম্বারশিপ শেষ হবে', icon: 'clock', tone: 'gold', more: () => go('people'), body: (h) => expiring(Math.max(1, Math.floor(h / 38))) },
          { title: 'অ্যাপের অবস্থা', icon: 'smartphone', tone: 'blue', more: () => go('customize'), moreLabel: 'নোটিস', body: () => appState },
        ]}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <PageWrap refreshing={refreshing} onRefresh={load}>
        {quota}
        <Grid min={wide ? 220 : PHONE ? 120 : 160}>{tiles.map((t) => t.el(false))}</Grid>
        <Grid min={340}>
          <Card>
            <H2 icon="user-plus" tone="green" right={<Btn small kind="ghost" label="সব দেখুন" onPress={() => go('people')} />}>
              নতুন ইউজার
            </H2>
            {newUsers(8)}
          </Card>
          <Card>
            <H2 icon="smartphone" tone="blue" right={<Btn small kind="secondary" label="নোটিস" icon="bell" onPress={() => go('customize')} />}>
              অ্যাপের অবস্থা
            </H2>
            {appState}
          </Card>
          <Card>
            <H2 icon="clock" tone="gold">৭ দিনে মেম্বারশিপ শেষ হবে</H2>
            {expiring(8)}
          </Card>
        </Grid>
      </PageWrap>
    </View>
  );
}

function Empty({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 14, gap: 6 }}>
      <Feather name={icon} size={22} color={C.faint} />
      <Muted size={12.5} style={{ textAlign: 'center' }}>
        {text}
      </Muted>
    </View>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Muted size={13.5} style={{ flex: 1 }}>
        {label}
      </Muted>
      <T weight="semibold" size={13.5}>
        {value}
      </T>
    </Row>
  );
}

interface Panel {
  title: string;
  icon: IconName;
  tone: StatTone;
  more: () => void;
  moreLabel?: string;
  body: (height: number) => ReactNode;
}

function hello(): string {
  const h = new Date(Date.now() + 6 * 3600_000).getUTCHours();
  return h < 5 ? 'শুভ রাত্রি' : h < 12 ? 'শুভ সকাল' : h < 16 ? 'শুভ দুপুর' : h < 19 ? 'শুভ বিকেল' : 'শুভ সন্ধ্যা';
}

/** The Windows dashboard: everything on one screen, no scrolling at a normal window size. */
function DeskBoard({ refreshing, onRefresh, go, unread, quota, tiles, panels }: { refreshing: boolean; onRefresh: () => void; go: SectionProps['go']; unread: number; quota: ReactNode; tiles: ReactNode[]; panels: Panel[] }) {
  const [me, setMe] = useState<AdminProfile | null>(null);
  useEffect(() => onAdminProfile(setMe), []);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ flexGrow: 1, padding: 22, paddingBottom: 18, gap: 14, minHeight: 600 }}>
      {/* Top: a coloured welcome bar with the quick actions. */}
      <View style={{ borderRadius: 20, backgroundColor: C.primary, paddingVertical: 16, paddingHorizontal: 20, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View pointerEvents="none" style={{ position: 'absolute', width: 260, height: 260, borderRadius: 130, backgroundColor: 'rgba(255,255,255,0.06)', top: -150, right: 140 }} />
        <View pointerEvents="none" style={{ position: 'absolute', width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(217,178,92,0.16)', bottom: -100, left: 200 }} />
        <Avatar uri={me?.shownPhoto} name={me?.name} size={46} bg={C.gold} />
        <View style={{ flex: 1 }}>
          <T size={20} weight="bold" color="#fff" numberOfLines={1}>
            {hello()}, {me?.name || 'অ্যাডমিন'}
          </T>
          <T size={13} color="#CFE3D3" numberOfLines={1}>
            {bnDate(Date.now())} · অ্যাপের আজকের অবস্থা এক পাতায়
          </T>
        </View>
        <Quick icon="message-square" label="ইউজারের বার্তা" badge={unread} onPress={() => go('chat')} />
        <Quick icon="layout" label="হোমের নোটিস" onPress={() => go('customize')} />
        <Quick icon="send" label="নোটিফিকেশন" onPress={() => go('notify')} />
        <Quick icon="refresh-cw" label={refreshing ? 'আনছি…' : 'নতুন করে'} onPress={onRefresh} />
      </View>
      {quota}
      <View style={{ flexDirection: 'row', gap: 14 }}>{tiles.slice(0, 4)}</View>
      <View style={{ flexDirection: 'row', gap: 14 }}>{tiles.slice(4)}</View>
      <View style={{ flex: 1, flexDirection: 'row', gap: 14, minHeight: 230 }}>
        {panels.map((p) => (
          <FitPanel key={p.title} p={p} />
        ))}
      </View>
    </ScrollView>
  );
}

function FitPanel({ p }: { p: Panel }) {
  const [h, setH] = useState(0);
  return (
    <Card style={{ flex: 1, minWidth: 0, overflow: 'hidden', borderTopWidth: 4, borderTopColor: TILE[p.tone].bg }} pad={14}>
      <H2 icon={p.icon} tone={p.tone} right={<Btn small kind="ghost" label={p.moreLabel || 'সব দেখুন'} onPress={p.more} />}>
        {p.title}
      </H2>
      <View style={{ flex: 1, overflow: 'hidden' }} onLayout={(e) => setH(Math.round(e.nativeEvent.layout.height))}>
        {h ? p.body(h) : null}
      </View>
    </Card>
  );
}

function Quick({ icon, label, badge, onPress }: { icon: IconName; label: string; badge?: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({ alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: hovered ? 'rgba(255,255,255,0.12)' : 'transparent', opacity: pressed ? 0.8 : 1 })}>
      <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={icon} size={19} color="#fff" />
        {badge ? (
          <View style={{ position: 'absolute', top: -5, right: -7, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: '#E5484D', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.primary }}>
            <T size={10.5} weight="bold" color="#fff">
              {badge > 99 ? '৯৯+' : toBn(badge)}
            </T>
          </View>
        ) : null}
      </View>
      <T size={11.5} weight="medium" color="#fff">
        {label}
      </T>
    </Pressable>
  );
}

function NewCount({ label, n, tone }: { label: string; n: Num | undefined; tone: StatTone }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12, backgroundColor: TILE[tone].soft }}>
      <T size={19} weight="bold" color={TILE[tone].bg}>
        {show(n)}
      </T>
      <Muted size={11.5}>{label}</Muted>
    </View>
  );
}

function StatusLine({ label, on, offText }: { label: string; on: boolean; offText?: string }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Muted size={14}>{label}</Muted>
      <Badge label={on ? 'চালু' : offText || 'বন্ধ'} tone={on ? 'green' : 'red'} />
    </Row>
  );
}

function PageWrap({ children, refreshing, onRefresh }: { children: ReactNode; refreshing: boolean; onRefresh: () => void }) {
  return (
    <Page title="ড্যাশবোর্ড" subtitle="অ্যাপের ইউজার, মেম্বারশিপ, বিজ্ঞাপন আর আয়ের হিসাব" right={<Btn label="নতুন করে দেখুন" kind="secondary" icon="refresh-cw" onPress={onRefresh} busy={refreshing} />}>
      {children}
    </Page>
  );
}

