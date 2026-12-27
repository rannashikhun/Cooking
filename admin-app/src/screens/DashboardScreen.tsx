/**
 * ড্যাশবোর্ড. Windows: the green welcome bar on top (with shortcuts), a row of number cards, the app's last
 * 30 days as a chart beside the newest recipes, then payments to check, users' messages and quick links.
 * Android: its own one-column design with cards of the same size, two to a row.
 * Every number is read from the database (counts cost one read per 1000; the short lists a few reads each).
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useUnreadChats } from './ChatScreen';
import { onAdminProfile, type AdminProfile } from '../lib/data/adminProfile';
import {
  countCategories,
  countNewUsers,
  countNewUsersToday,
  countRecipes,
  countUsers,
  last30Days,
  memberSummary,
  pendingOrderList,
  pendingOrders,
  recentRecipes,
  recentThreads,
  recentUsers,
  siteIncome,
  totalExpenses,
  type MemberSummary,
  type Num,
  type RecentUser,
  type ShortOrder,
  type ShortRecipe,
  type ShortThread,
} from '../lib/data/dashboardData';
import type { DayStats } from '../lib/data/statsData';
import { watchAppConfig } from '../lib/data/appConfigData';
import { displayImageUrl } from '../lib/image';
import { ago, bnDate, bnNum, taka, TIER_LABEL, toBn } from '../lib/format';
import { Avatar, Badge, C, Card, Loading, Muted, Note, PHONE, Row, Stat, T, Thumb, TILE, type IconName, type StatTone } from '../ui/kit';
import { Legend, LineChart, type Series } from '../ui/LineChart';
import type { SectionKey, SectionProps } from './Shell';

const show = (n: Num | undefined) => (n ? (n.value === null ? '—' : bnNum(n.value)) : '…');
const showTaka = (n: Num | undefined) => (n ? (n.value === null ? '—' : taka(n.value)) : '…');

/** A short list: undefined while loading, null when it could not be read. */
type List<X> = X[] | null | undefined;

export interface DashData {
  users?: Num;
  new7?: Num;
  newToday?: Num;
  recipes?: Num;
  premium?: Num;
  categories?: Num;
  members?: MemberSummary;
  pending?: Num;
  income?: Num;
  expenses?: Num;
  recent?: List<RecentUser>;
  days?: List<DayStats>;
  recipeList?: List<ShortRecipe>;
  orders?: List<ShortOrder>;
  threads?: List<ShortThread>;
  unread?: number;
  maintenance?: boolean;
}

/** Only for the layout test: made-up numbers instead of database reads. */
export const DashSample = createContext<DashData | null>(null);

const MONTHS = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
const dayLabel = (day: string) => `${toBn(Number(day.slice(8)))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

export function DashboardScreen({ go }: SectionProps) {
  const sample = useContext(DashSample);
  const [d, setD] = useState<DashData>(sample || {});
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (fresh = false) => {
      if (sample) return;
      setRefreshing(true);
      setD((p) => ({ maintenance: p.maintenance }));
      const put = <K extends keyof DashData>(k: K) => (v: DashData[K]) => setD((p) => ({ ...p, [k]: v }));
      const list = <K extends 'recent' | 'days' | 'recipeList' | 'orders' | 'threads'>(k: K, f: () => Promise<NonNullable<DashData[K]>>) =>
        f().then(put(k), () => put(k)(null as DashData[K]));
      await Promise.all([
        countUsers().then(put('users')),
        countNewUsers(7).then(put('new7')),
        countNewUsersToday().then(put('newToday')),
        countRecipes().then(put('recipes')),
        countRecipes(true).then(put('premium')),
        countCategories().then(put('categories')),
        memberSummary().then(put('members')),
        pendingOrders().then(put('pending')),
        siteIncome().then(put('income')),
        totalExpenses().then(put('expenses')),
        list('recent', () => recentUsers(5)),
        list('days', () => last30Days(fresh)),
        list('recipeList', () => recentRecipes(4)),
        list('orders', () => pendingOrderList(3)),
        list('threads', () => recentThreads(3)),
      ]);
      setRefreshing(false);
    },
    [sample]
  );

  useEffect(() => {
    void load();
    if (sample) return;
    return watchAppConfig((c) => setD((p) => ({ ...p, maintenance: c.kind === 'ready' ? c.config.maintenance.enabled : false })));
  }, [load, sample]);

  const liveUnread = useUnreadChats(!sample, refreshing);
  const unread = sample ? sample.unread || 0 : liveUnread;
  const quotaHit = Object.values(d).some((v) => (v as Num | undefined)?.error === 'resource-exhausted');
  const paid = d.members ? d.members.standard + d.members.pro : null;
  const notes = (
    <>
      {quotaHit ? <Note tone="warn" text="Firebase-এর আজকের ফ্রি পড়ার সীমা শেষ, তাই কিছু সংখ্যা দেখা যাচ্ছে না। বাংলাদেশ সময় বিকেল ২টার পর আবার দেখুন।" /> : null}
      {d.maintenance ? <Note tone="warn" text="অ্যাপ এখন মেইনটেন্যান্স মোডে আছে, ইউজাররা অ্যাপ ব্যবহার করতে পারছেন না। সেটিংস থেকে বন্ধ করা যায়।" /> : null}
    </>
  );

  const pendingN = d.pending?.value ?? null;
  const stats: { key: string; icon: IconName; tone: StatTone; label: string; value: string; sub?: string; up?: boolean; to: SectionKey }[] = [
    {
      key: 'recipes',
      icon: 'book-open',
      tone: 'green',
      label: 'মোট রেসিপি',
      value: show(d.recipes),
      sub: d.premium?.value != null && d.recipes?.value != null ? `প্রিমিয়াম ${bnNum(d.premium.value)} · ফ্রি ${bnNum(d.recipes.value - d.premium.value)}` : undefined,
      to: 'recipes',
    },
    {
      key: 'users',
      icon: 'users',
      tone: 'blue',
      label: 'মোট ইউজার',
      value: show(d.users),
      sub: d.new7?.value != null ? `৭ দিনে +${bnNum(d.new7.value)}${d.newToday?.value ? `, আজ +${bnNum(d.newToday.value)}` : ''}` : undefined,
      up: !!d.new7?.value,
      to: 'people',
    },
    {
      key: 'paid',
      icon: 'star',
      tone: 'gold',
      label: 'পেইড মেম্বার',
      value: d.members?.error ? '—' : paid === null ? '…' : bnNum(paid),
      sub: d.members && !d.members.error ? `প্রো ${bnNum(d.members.pro)} · স্ট্যান্ডার্ড ${bnNum(d.members.standard)}` : undefined,
      to: 'people',
    },
    {
      key: 'pending',
      icon: 'shopping-cart',
      tone: 'red',
      label: 'পেন্ডিং পেমেন্ট',
      value: show(d.pending),
      sub: pendingN === null ? undefined : pendingN > 0 ? 'দেখে চালু করুন' : 'কিছু বাকি নেই',
      to: 'orders',
    },
    {
      key: 'income',
      icon: 'credit-card',
      tone: 'teal',
      label: 'মোট আয়',
      value: showTaka(d.income),
      sub: d.income?.value != null && d.expenses?.value != null ? `খরচ বাদে হাতে ${taka(d.income.value - d.expenses.value)}` : undefined,
      to: 'finance',
    },
    { key: 'cats', icon: 'tag', tone: 'purple', label: 'ক্যাটাগরি', value: show(d.categories), sub: 'রেসিপির ভাগ', to: 'categories' },
  ];

  if (!PHONE) return <DeskBoard d={d} go={go} unread={unread} refreshing={refreshing} onRefresh={() => void load(true)} notes={notes} stats={stats.slice(0, 5)} />;

  // ---- Android ----
  const pairs = [stats.slice(0, 2), stats.slice(2, 4), stats.slice(4, 6)];
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 14 }}
      refreshControl={<RefreshControl refreshing={refreshing && !sample} onRefresh={() => void load(true)} colors={[C.primary]} />}
    >
      {notes}
      <View style={{ gap: 12 }}>
        {pairs.map((p) => (
          <View key={p[0].key} style={{ flexDirection: 'row', gap: 12 }}>
            {p.map((x) => (
              <View key={x.key} style={{ flex: 1 }}>
                <Stat icon={x.icon} tone={x.tone} label={x.label} value={x.value} sub={x.sub} up={x.up} onPress={() => go(x.to)} />
              </View>
            ))}
          </View>
        ))}
      </View>
      <Card pad={14}>
        <ChartPanel days={d.days} height={190} />
      </Card>
      <Card pad={14}>
        <Head icon="shopping-cart" tone="red" title="যাচাইয়ের অপেক্ষায় পেমেন্ট" onMore={() => go('orders')} />
        <OrderRows list={d.orders} onOpen={() => go('orders')} />
      </Card>
      <Card pad={14}>
        <Head icon="message-square" tone="blue" title="ইউজারের বার্তা" onMore={() => go('chat')} badge={unread} />
        <ThreadRows list={d.threads} onOpen={() => go('chat')} />
      </Card>
      <Card pad={14}>
        <Head icon="book-open" tone="green" title="সাম্প্রতিক রেসিপি" onMore={() => go('recipes')} />
        <RecipeRows list={d.recipeList} onOpen={() => go('recipes')} />
      </Card>
      <Card pad={14}>
        <Head icon="zap" tone="gold" title="দ্রুত কাজ" />
        <QuickGrid go={go} />
      </Card>
      <Card pad={14}>
        <Head icon="user-plus" tone="purple" title="নতুন ইউজার" onMore={() => go('people')} />
        <UserRows list={d.recent} />
      </Card>
      {d.members && !d.members.error && d.members.expiringSoon.length ? (
        <Card pad={14}>
          <Head icon="clock" tone="orange" title="৭ দিনে মেম্বারশিপ শেষ হবে" onMore={() => go('people')} />
          {d.members.expiringSoon.slice(0, 5).map((m, i) => (
            <Row key={m.uid} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.border }}>
              <T size={14} numberOfLines={1} style={{ flex: 1 }}>
                {m.name}
              </T>
              <Badge label={TIER_LABEL[m.tier] || m.tier} tone={m.tier === 'pro' ? 'red' : 'gold'} />
              <Muted size={12}>{bnDate(m.expiresAt)}</Muted>
            </Row>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}

// ---------- pieces used by both designs ----------

function Head({ icon, tone, title, onMore, moreLabel = 'সব দেখুন', badge, right }: { icon: IconName; tone: StatTone; title: string; onMore?: () => void; moreLabel?: string; badge?: number; right?: ReactNode }) {
  return (
    <Row style={{ marginBottom: 10, justifyContent: 'space-between' }}>
      <Row gap={9} style={{ flexShrink: 1 }}>
        <View style={{ width: 32, height: 32, borderRadius: 11, backgroundColor: TILE[tone].soft, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name={icon} size={16} color={TILE[tone].bg} />
        </View>
        <T size={PHONE ? 16 : 16.5} weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
          {title}
        </T>
        {badge ? (
          <View style={{ minWidth: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: C.accent, alignItems: 'center' }}>
            <T size={11} weight="bold" color="#fff" style={{ lineHeight: 18 }}>
              {toBn(badge)}
            </T>
          </View>
        ) : null}
      </Row>
      {right}
      {onMore ? (
        <Pressable onPress={onMore} hitSlop={8} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 3, opacity: pressed ? 0.6 : 1 })}>
          <T size={13} weight="semibold" color={C.primary}>
            {moreLabel}
          </T>
          <Feather name="arrow-right" size={14} color={C.primary} />
        </Pressable>
      ) : null}
    </Row>
  );
}

function Empty({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 16, gap: 6 }}>
      <Feather name={icon} size={22} color={C.faint} />
      <Muted size={12.5} style={{ textAlign: 'center' }}>
        {text}
      </Muted>
    </View>
  );
}

function listState<X>(list: List<X>, empty: { icon: IconName; text: string }): ReactNode | null {
  if (list === undefined) return <Loading />;
  if (list === null) return <Empty icon="alert-circle" text="পড়া যায়নি। পরে আবার দেখুন।" />;
  if (!list.length) return <Empty icon={empty.icon} text={empty.text} />;
  return null;
}

const rowLine = (i: number) => ({ borderTopWidth: i ? 1 : 0, borderTopColor: C.border });

function ChartPanel({ days, height }: { days: List<DayStats>; height: number }) {
  const [span, setSpan] = useState<7 | 30>(30);
  const head = (
    <Head
      icon="bar-chart-2"
      tone="green"
      title={PHONE ? 'অ্যাপের ভিজিট' : `অ্যাপের ভিজিট (গত ${toBn(span)} দিন)`}
      right={
        <Row gap={4}>
          {([7, 30] as const).map((n) => (
            <Pressable key={n} onPress={() => setSpan(n)} style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: span === n ? C.primarySoft : 'transparent', borderWidth: 1, borderColor: span === n ? '#CFE2D4' : C.border }}>
              <T size={12} weight="semibold" color={span === n ? C.primary : C.muted}>
                {toBn(n)} দিন
              </T>
            </Pressable>
          ))}
        </Row>
      }
    />
  );
  const state = listState(days, { icon: 'bar-chart-2', text: 'এখনো কোনো ভিজিটের হিসাব নেই।' });
  if (state || !days) {
    return (
      <>
        {head}
        <View style={{ height, justifyContent: 'center' }}>{state}</View>
      </>
    );
  }
  const part = days.slice(-span);
  const series: Series[] = [
    { label: 'রেসিপি খোলা', color: '#1F8A4C', values: part.map((x) => x.views) },
    { label: 'ভিজিটর', color: '#2F6BE0', values: part.map((x) => x.users) },
    { label: 'নতুন ফোন', color: '#8B4FD8', values: part.map((x) => x.newUsers) },
  ];
  const total = (k: 'views' | 'users' | 'newUsers') => part.reduce((a, x) => a + x[k], 0);
  return (
    <>
      {head}
      <Legend series={series.map((s, i) => ({ ...s, label: `${s.label} ${bnNum(total((['views', 'users', 'newUsers'] as const)[i]))}` }))} />
      <View style={{ height: 8 }} />
      <LineChart series={series} labels={part.map((x) => dayLabel(x.day))} height={height} every={span === 7 ? 1 : undefined} />
    </>
  );
}

function RecipeRows({ list, onOpen, rows = 4 }: { list: List<ShortRecipe>; onOpen: () => void; rows?: number }) {
  const st = listState(list, { icon: 'book-open', text: 'এখনো কোনো রেসিপি নেই।' });
  if (st) return <>{st}</>;
  return (
    <>
      {list!.slice(0, rows).map((r, i) => (
        <Pressable key={r.id} onPress={onOpen} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, opacity: pressed ? 0.7 : 1 }, rowLine(i)]}>
          <Thumb uri={displayImageUrl(r.imageUrl)} size={PHONE ? 54 : 52} radius={12} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={14.5} weight="semibold" numberOfLines={1}>
              {r.title}
            </T>
            <Muted size={12} numberOfLines={1} style={{ marginTop: -1 }}>
              {[r.category, bnDate(r.createdAt)].filter(Boolean).join(' · ')}
            </Muted>
          </View>
          <Badge label={r.isPremium ? 'প্রিমিয়াম' : 'ফ্রি'} tone={r.isPremium ? 'gold' : 'green'} />
        </Pressable>
      ))}
    </>
  );
}

function OrderRows({ list, onOpen }: { list: List<ShortOrder>; onOpen: () => void }) {
  const st = listState(list, { icon: 'check-circle', text: 'যাচাইয়ের অপেক্ষায় কোনো পেমেন্ট নেই।' });
  if (st) return <>{st}</>;
  return (
    <>
      {list!.map((o, i) => (
        <View key={o.id} style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }, rowLine(i)]}>
          <Avatar name={o.name} size={38} bg={(['#1F7A4A', '#2F6BE0', '#7A4BD6'] as const)[i % 3]} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={14} weight="semibold" numberOfLines={1}>
              {o.name}
            </T>
            <Muted size={12} numberOfLines={1} style={{ marginTop: -1 }}>
              {[o.plan || TIER_LABEL[o.tier], taka(o.amount), ago(o.createdAt)].filter(Boolean).join(' · ')}
            </Muted>
          </View>
          <Pressable onPress={onOpen} style={({ pressed }) => ({ paddingHorizontal: PHONE ? 10 : 12, height: 32, borderRadius: 10, backgroundColor: C.primary, justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
            <T size={12.5} weight="semibold" color="#fff">
              {PHONE ? 'যাচাই' : 'যাচাই করুন'}
            </T>
          </Pressable>
        </View>
      ))}
    </>
  );
}

function ThreadRows({ list, onOpen }: { list: List<ShortThread>; onOpen: () => void }) {
  const st = listState(list, { icon: 'message-square', text: 'এখনো কোনো বার্তা আসেনি।' });
  if (st) return <>{st}</>;
  return (
    <>
      {list!.map((t, i) => (
        <Pressable key={t.uid} onPress={onOpen} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, opacity: pressed ? 0.7 : 1 }, rowLine(i)]}>
          <Avatar uri={t.photo || undefined} name={t.name} size={38} bg={(['#2F6BE0', '#D69A26', '#11908A'] as const)[i % 3]} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Row gap={6}>
              <T size={14} weight="semibold" numberOfLines={1} style={{ flex: 1 }}>
                {t.name}
              </T>
              <Muted size={11}>{ago(t.updatedAt)}</Muted>
            </Row>
            <Row gap={6}>
              <Muted size={12.5} numberOfLines={1} style={{ flex: 1, marginTop: -1 }}>
                {`${t.lastFromAdmin ? 'আপনি: ' : ''}${t.lastMessage || '—'}`.replace(/\s+/g, ' ').slice(0, 80)}
              </Muted>
              {t.unread ? (
                <View style={{ minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={10.5} weight="bold" color="#fff" style={{ lineHeight: 14 }}>
                    {toBn(t.unread)}
                  </T>
                </View>
              ) : null}
            </Row>
          </View>
        </Pressable>
      ))}
    </>
  );
}

function UserRows({ list }: { list: List<RecentUser> }) {
  const st = listState(list, { icon: 'users', text: 'দেখানোর মতো কেউ নেই।' });
  if (st) return <>{st}</>;
  return (
    <>
      {list!.map((u, i) => (
        <Row key={u.uid} style={[{ paddingVertical: 7 }, rowLine(i)]}>
          <Avatar name={u.name} size={32} bg={(['#1F7A4A', '#2F6BE0', '#7A4BD6', '#D69A26', '#11908A'] as const)[i % 5]} />
          <View style={{ flex: 1 }}>
            <T size={14} weight="medium" numberOfLines={1}>
              {u.name}
            </T>
            <Muted size={11.5} style={{ marginTop: -2 }}>
              {ago(u.createdAt)}
            </Muted>
          </View>
          {u.tier && u.tier !== 'basic' ? <Badge label={TIER_LABEL[u.tier] || u.tier} tone={u.tier === 'pro' ? 'red' : 'gold'} /> : null}
        </Row>
      ))}
    </>
  );
}

const QUICK: { icon: IconName; label: string; to: SectionKey; tone: StatTone }[] = [
  { icon: 'file-text', label: 'রেসিপির খসড়া প্রকাশ', to: 'drafts', tone: 'green' },
  { icon: 'edit-3', label: 'টিপস ও ব্লগ লিখুন', to: 'postDrafts', tone: 'purple' },
  { icon: 'layout', label: 'হোমের নোটিস', to: 'customize', tone: 'blue' },
  { icon: 'tag', label: 'ক্যাটাগরি সাজান', to: 'categories', tone: 'orange' },
];

function QuickGrid({ go }: { go: SectionProps['go'] }) {
  const tile = (q: (typeof QUICK)[number]) => (
    <Pressable
      key={q.to}
      onPress={() => go(q.to)}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
        flex: 1,
        height: PHONE ? 84 : 78,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: hovered ? TILE[q.tone].bg + '55' : C.border,
        backgroundColor: C.surface,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingHorizontal: 6,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: TILE[q.tone].soft, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={q.icon} size={17} color={TILE[q.tone].bg} />
      </View>
      <T size={12.5} weight="semibold" numberOfLines={1}>
        {q.label}
      </T>
    </Pressable>
  );
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>{QUICK.slice(0, 2).map(tile)}</View>
      <View style={{ flexDirection: 'row', gap: 10 }}>{QUICK.slice(2).map(tile)}</View>
    </View>
  );
}

// ---------- Windows ----------

function hello(): string {
  const h = new Date(Date.now() + 6 * 3600_000).getUTCHours();
  return h < 5 ? 'শুভ রাত্রি' : h < 12 ? 'শুভ সকাল' : h < 16 ? 'শুভ দুপুর' : h < 19 ? 'শুভ বিকেল' : 'শুভ সন্ধ্যা';
}

function DeskBoard({
  d,
  go,
  unread,
  refreshing,
  onRefresh,
  notes,
  stats,
}: {
  d: DashData;
  go: SectionProps['go'];
  unread: number;
  refreshing: boolean;
  onRefresh: () => void;
  notes: ReactNode;
  stats: { key: string; icon: IconName; tone: StatTone; label: string; value: string; sub?: string; up?: boolean; to: SectionKey }[];
}) {
  const sample = useContext(DashSample);
  const [me, setMe] = useState<AdminProfile | null>(null);
  useEffect(() => (sample ? undefined : onAdminProfile(setMe)), [sample]);
  const [w, setW] = useState(1100);
  const tileCols = w >= 860 ? 5 : 3;
  const twoCols = w >= 900;
  const statRows: (typeof stats)[] = [];
  for (let i = 0; i < stats.length; i += tileCols) statRows.push(stats.slice(i, i + tileCols));
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ flexGrow: 1, padding: 22, paddingBottom: 14, gap: 16 }}>
      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ gap: 16, flex: 1 }}>
        {/* Top: the green welcome bar with the shortcuts (as before, now with মন্তব্য too). */}
        <View style={{ borderRadius: 20, backgroundColor: C.primary, paddingVertical: 16, paddingHorizontal: 20, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View pointerEvents="none" style={{ position: 'absolute', width: 260, height: 260, borderRadius: 130, backgroundColor: 'rgba(255,255,255,0.06)', top: -150, right: 140 }} />
          <View pointerEvents="none" style={{ position: 'absolute', width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(217,178,92,0.16)', bottom: -100, left: 200 }} />
          <Avatar uri={me?.shownPhoto} name={me?.name || 'রান্না শিখুন'} size={46} bg={C.gold} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={20} weight="bold" color="#fff" numberOfLines={1}>
              {hello()}, {me?.name || 'অ্যাডমিন'}
            </T>
            <T size={13} color="#CFE3D3" numberOfLines={1}>
              {bnDate(Date.now())} · অ্যাপের আজকের অবস্থা এক পাতায়
            </T>
          </View>
          <Quick icon="message-square" label="ইউজারের বার্তা" badge={unread} onPress={() => go('chat')} />
          <Quick icon="message-circle" label="মন্তব্য" onPress={() => go('comments')} />
          <Quick icon="layout" label="হোমের নোটিস" onPress={() => go('customize')} />
          <Quick icon="send" label="নোটিফিকেশন" onPress={() => go('notify')} />
          <Quick icon="refresh-cw" label={refreshing ? 'আনছি…' : 'নতুন করে'} onPress={onRefresh} />
        </View>
        {notes}

        {statRows.map((r, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 14 }}>
            {r.map((x) => (
              <View key={x.key} style={{ flex: 1, minWidth: 0 }}>
                <Stat compact icon={x.icon} tone={x.tone} label={x.label} value={x.value} sub={x.sub} up={x.up} onPress={() => go(x.to)} />
              </View>
            ))}
            {r.length < tileCols ? Array.from({ length: tileCols - r.length }, (_, k) => <View key={`gap${k}`} style={{ flex: 1 }} />) : null}
          </View>
        ))}

        <View style={{ flexDirection: twoCols ? 'row' : 'column', gap: 16 }}>
          <Card pad={16} style={{ flex: twoCols ? 1.7 : undefined, minWidth: 0 }}>
            <ChartPanel days={d.days} height={232} />
          </Card>
          <Card pad={16} style={{ flex: twoCols ? 1 : undefined, minWidth: 0 }}>
            <Head icon="book-open" tone="green" title="সাম্প্রতিক রেসিপি" onMore={() => go('recipes')} />
            <RecipeRows list={d.recipeList} onOpen={() => go('recipes')} />
          </Card>
        </View>

        <View style={{ flexDirection: twoCols ? 'row' : 'column', gap: 16 }}>
          <Card pad={16} style={{ flex: twoCols ? 1 : undefined, minWidth: 0 }}>
            <Head icon="shopping-cart" tone="red" title="যাচাইয়ের অপেক্ষায় পেমেন্ট" onMore={() => go('orders')} />
            <OrderRows list={d.orders} onOpen={() => go('orders')} />
          </Card>
          <Card pad={16} style={{ flex: twoCols ? 1 : undefined, minWidth: 0 }}>
            <Head icon="message-square" tone="blue" title="ইউজারের বার্তা" onMore={() => go('chat')} badge={unread} />
            <ThreadRows list={d.threads} onOpen={() => go('chat')} />
          </Card>
          <Card pad={16} style={{ flex: twoCols ? 1 : undefined, minWidth: 0, backgroundColor: '#F3F8F2', borderColor: '#DCEADF' }}>
            <Head icon="zap" tone="gold" title="দ্রুত কাজ" />
            <QuickGrid go={go} />
          </Card>
        </View>

        <View style={{ flex: 1 }} />
        <Row style={{ justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: C.border, paddingTop: 12 }}>
          <Muted size={12}>© {toBn(new Date().getFullYear())} রান্না শিখুন · অ্যাপ অ্যাডমিন</Muted>
          <Muted size={12}>নতুন ইউজার: আজ {show(d.newToday)} · ৭ দিনে {show(d.new7)}</Muted>
        </Row>
      </View>
    </ScrollView>
  );
}

function Quick({ icon, label, badge, onPress }: { icon: IconName; label: string; badge?: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({ alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 14, backgroundColor: hovered ? 'rgba(255,255,255,0.12)' : 'transparent', opacity: pressed ? 0.8 : 1 })}>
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
      <T size={11.5} weight="medium" color="#fff" numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}
