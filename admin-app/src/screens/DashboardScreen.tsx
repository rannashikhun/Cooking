import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import {
  adUnlocksToday,
  countCategories,
  countNewUsers,
  countRecipes,
  countUsers,
  memberSummary,
  playSummary,
  recentUsers,
  siteIncome,
  totalExpenses,
  type MemberSummary,
  type Num,
  type PlaySummary,
  type RecentUser,
} from '../lib/data/dashboardData';
import { watchAppConfig, type ConfigState } from '../lib/data/appConfigData';
import { bnDate, bnNum, taka, TIER_LABEL, toBn } from '../lib/format';
import { Badge, Btn, Card, Grid, H2, Loading, Muted, Note, Page, Row, Stat, T, useWide } from '../ui/kit';
import type { SectionProps } from './Shell';

const show = (n: Num | undefined) => (n ? (n.value === null ? '—' : bnNum(n.value)) : '…');
const showTaka = (n: Num | undefined) => (n ? (n.value === null ? '—' : taka(n.value)) : '…');

interface Data {
  users?: Num;
  new7?: Num;
  newToday?: Num;
  recipes?: Num;
  premium?: Num;
  categories?: Num;
  members?: MemberSummary;
  play?: PlaySummary;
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
      countNewUsers(1).then(put('newToday')),
      countRecipes().then(put('recipes')),
      countRecipes(true).then(put('premium')),
      countCategories().then(put('categories')),
      memberSummary().then(put('members')),
      playSummary().then(put('play')),
      adUnlocksToday().then(put('ads')),
      siteIncome().then(put('income')),
      totalExpenses().then(put('expenses')),
      recentUsers().then(put('recent')).catch(() => put('recent')([])),
    ]);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    load();
    return watchAppConfig(setCfg);
  }, [load]);

  const wide = useWide();
  const quotaHit = Object.values(d).some((v) => (v as Num | undefined)?.error === 'resource-exhausted');
  const paid = d.members ? d.members.standard + d.members.pro : null;
  const config = cfg.kind === 'ready' ? cfg.config : null;

  return (
    <View style={{ flex: 1 }}>
      <PageWrap refreshing={refreshing} onRefresh={load}>
        {quotaHit ? <Note tone="warn" text="Firebase-এর আজকের ফ্রি পড়ার সীমা শেষ, তাই কিছু সংখ্যা দেখা যাচ্ছে না। বাংলাদেশ সময় বিকেল ২টার পর আবার দেখুন।" /> : null}

        <Grid min={wide ? 220 : 160}>
          <Stat icon="users" label="মোট ইউজার" value={show(d.users)} sub={d.newToday ? `আজ নতুন ${show(d.newToday)} জন, ৭ দিনে ${show(d.new7)} জন` : undefined} onPress={() => go('people')} />
          <Stat icon="star" tone="gold" label="সক্রিয় পেইড মেম্বার" value={d.members?.error ? '—' : paid === null ? '…' : bnNum(paid)} sub={d.members && !d.members.error ? `প্রো ${bnNum(d.members.pro)} · স্ট্যান্ডার্ড ${bnNum(d.members.standard)}` : d.members?.error ? 'পড়া যায়নি' : undefined} onPress={() => go('people')} />
          <Stat icon="smartphone" tone="blue" label="গুগল প্লে মেম্বারশিপ" value={d.play ? (d.play.error ? '—' : bnNum(d.play.active)) : '…'} sub={d.play ? (d.play.error ? 'ফ্রি প্ল্যানে দেখা যায় না' : `ট্রায়ালে ${bnNum(d.play.trial)} · অটো-রিনিউ ${bnNum(d.play.autoRenewing)} · বাতিল করেছে ${bnNum(d.play.canceled)}`) : undefined} />
          <Stat icon="play-circle" tone="red" label="আজ বিজ্ঞাপন দেখে আনলক" value={show(d.ads?.unlocks)} sub={d.ads ? (d.ads.unlocks.error === 'permission-denied' || d.ads.people.error === 'permission-denied' ? 'ডাটাবেসের নিয়মে অ্যাডমিন দেখতে পারেন না' : `${show(d.ads.people)} জন ইউজার`) : undefined} />
          <Stat icon="book-open" label="মোট রেসিপি" value={show(d.recipes)} sub={d.premium ? `প্রিমিয়াম ${show(d.premium)} · ফ্রি ${d.recipes?.value != null && d.premium.value != null ? bnNum(d.recipes.value - d.premium.value) : '—'}` : undefined} onPress={() => go('recipes')} />
          <Stat icon="tag" tone="blue" label="ক্যাটাগরি" value={show(d.categories)} onPress={() => go('categories')} />
          <Stat icon="trending-up" label="সাইটের পেমেন্ট থেকে মোট আয়" value={showTaka(d.income)} sub="গুগল প্লের আয় Play Console-এ দেখা যায়" onPress={() => go('finance')} />
          <Stat icon="trending-down" tone="red" label="মোট খরচ" value={showTaka(d.expenses)} sub={d.income?.value != null && d.expenses?.value != null ? `হাতে থাকে ${taka(d.income.value - d.expenses.value)}` : undefined} onPress={() => go('finance')} />
        </Grid>

        <Grid min={340}>
          <Card>
            <H2 right={<Btn small kind="secondary" label="বদলান" icon="sliders" onPress={() => go('customize')} />}>অ্যাপের অবস্থা</H2>
            {cfg.kind === 'loading' ? <Loading /> : null}
            {cfg.kind === 'error' ? <Note tone="error" text="অ্যাপের সেটিংস পড়া যায়নি।" /> : null}
            {config ? (
              <View style={{ gap: 8 }}>
                <StatusLine label="অ্যাপ চালু" on={!config.maintenance.enabled} offText="মেইনটেন্যান্স মোড চালু" />
                <StatusLine label="গুগল বিজ্ঞাপন" on={config.adsEnabled} />
                <StatusLine label="গুগল প্লে মেম্বারশিপ কেনা" on={config.purchasesEnabled} />
                <StatusLine label="মেম্বারশিপ ট্যাব" on={config.showMembershipTab} />
                <Row style={{ justifyContent: 'space-between' }}>
                  <Muted size={14}>গেস্ট কয়টা ফ্রি রেসিপি পড়তে পারবে</Muted>
                  <T weight="semibold">{toBn(config.guestFreeLimit)}টি</T>
                </Row>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Muted size={14}>দিনে বিজ্ঞাপন দেখে প্রিমিয়াম আনলক</Muted>
                  <T weight="semibold">{toBn(config.adUnlocksPerDay)}টি</T>
                </Row>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Muted size={14}>নোটিশ / ব্যানার</Muted>
                  <T weight="semibold">
                    {toBn(config.notices.filter((n) => n.show).length)} / {toBn(config.banners.filter((b) => b.show).length)}
                  </T>
                </Row>
              </View>
            ) : null}
          </Card>

          <Card>
            <H2>৭ দিনের মধ্যে মেম্বারশিপ শেষ হবে</H2>
            {!d.members ? <Loading /> : d.members.error ? <Muted>পড়া যায়নি।</Muted> : d.members.expiringSoon.length === 0 ? <Muted>কারও মেম্বারশিপ শিগগির শেষ হচ্ছে না।</Muted> : null}
            {d.members?.expiringSoon.slice(0, 8).map((m) => (
              <Row key={m.uid} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
                <T size={14} numberOfLines={1} style={{ flex: 1 }}>
                  {m.name}
                </T>
                <Badge label={TIER_LABEL[m.tier] || m.tier} tone={m.tier === 'pro' ? 'red' : 'gold'} />
                <Muted>{bnDate(m.expiresAt)}</Muted>
              </Row>
            ))}
          </Card>

          <Card>
            <H2 right={<Btn small kind="ghost" label="সব দেখুন" onPress={() => go('people')} />}>নতুন ইউজার</H2>
            {!d.recent ? <Loading /> : d.recent.length === 0 ? <Muted>দেখানোর মতো কেউ নেই।</Muted> : null}
            {d.recent?.map((u) => (
              <Row key={u.uid} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
                <View style={{ flex: 1 }}>
                  <T size={14} weight="medium" numberOfLines={1}>
                    {u.name}
                  </T>
                  <Muted size={12}>{u.contact}</Muted>
                </View>
                <Muted size={12}>{bnDate(u.createdAt)}</Muted>
              </Row>
            ))}
          </Card>

          {d.play && !d.play.error && Object.keys(d.play.byTier).length ? (
            <Card>
              <H2>গুগল প্লে: কোন প্ল্যানে কতজন</H2>
              {Object.entries(d.play.byTier).map(([tier, n]) => (
                <Row key={tier} style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
                  <T>{TIER_LABEL[tier] || tier}</T>
                  <T weight="semibold">{bnNum(n)} জন</T>
                </Row>
              ))}
            </Card>
          ) : null}
        </Grid>
      </PageWrap>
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

