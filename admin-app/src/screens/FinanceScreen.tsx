import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { totalExpenses, siteIncome } from '../lib/data/dashboardData';
import { addExpense, deleteExpense, listExpenses, recentSiteOrders, type Expense, type SiteOrder } from '../lib/data/peopleData';
import { TIER_LABEL, bnDate, dhakaDay, errText, taka, toBn } from '../lib/format';
import { Badge, Btn, C, Card, Field, Grid, H2, IconBtn, Loading, MoreBtn, Muted, Note, NumField, Page, Row, Stat, T, useMore, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';

const STATUS: Record<string, { label: string; tone: 'green' | 'gold' | 'red' | 'gray' }> = {
  active: { label: 'চালু', tone: 'green' },
  pending: { label: 'অপেক্ষায়', tone: 'gold' },
  rejected: { label: 'বাতিল', tone: 'red' },
  expired: { label: 'মেয়াদ শেষ', tone: 'gray' },
  revoked: { label: 'ফিরিয়ে নেওয়া', tone: 'gray' },
};

export function FinanceScreen(_: SectionProps) {
  const ui = useUi();
  const [income, setIncome] = useState<number | null>(null);
  const [spent, setSpent] = useState<number | null>(null);
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [orders, setOrders] = useState<SiteOrder[] | null>(null);
  const [error, setError] = useState('');
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(dhakaDay());
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError('');
    siteIncome().then((n) => setIncome(n.value));
    totalExpenses().then((n) => setSpent(n.value));
    listExpenses()
      .then(setExpenses)
      .catch((e) => {
        setError(errText(e));
        setExpenses([]);
      });
    recentSiteOrders()
      .then(setOrders)
      .catch(() => setOrders([]));
  }, []);
  useEffect(load, [load]);

  const add = async () => {
    if (amount <= 0) return ui.toast('খরচের পরিমাণ লিখুন', 'error');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return ui.toast('তারিখ এভাবে লিখুন: ২০২৬-১২-২০', 'error');
    setBusy(true);
    try {
      await addExpense({ amount, date, note });
      ui.toast('খরচ যোগ হয়েছে');
      setAmount(0);
      setNote('');
      load();
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (x: Expense) => {
    const ok = await ui.confirm({ title: 'খরচটি মুছবেন?', message: `${taka(x.amount)} · ${x.note || x.date}`, ok: 'মুছুন', danger: true });
    if (!ok) return;
    try {
      await deleteExpense(x.id);
      ui.toast('মুছে ফেলা হয়েছে');
      load();
    } catch (e) {
      ui.toast(errText(e), 'error');
    }
  };

  const expPage = useMore(expenses, 10);
  const ordPage = useMore(orders, 10);
  return (
    <Page title="আয় ও খরচ" subtitle="পেমেন্ট সাইটের চালু করা অর্ডার থেকে আয় আর আপনার লেখা খরচের হিসাব।">
      <Grid min={220}>
        <Stat label="পেমেন্ট সাইট থেকে আয়" value={taka(income)} icon="trending-up" />
        <Stat label="মোট খরচ" value={taka(spent)} icon="trending-down" tone="red" />
        <Stat label="হাতে থাকল" value={income !== null && spent !== null ? taka(income - spent) : '—'} icon="briefcase" tone="gold" />
      </Grid>
      <Note tone="info" text="বিজ্ঞাপনের (AdMob) আয় এই ডাটাবেসে আসে না, সেটা AdMob-এ দেখা যায়।" />
      {error ? <Note tone="error" text={error} /> : null}

      <Grid min={340}>
        <Card>
          <H2>নতুন খরচ লিখুন</H2>
          <NumField label="পরিমাণ (টাকা)" value={amount} onChange={setAmount} max={10_000_000} />
          <Field label="তারিখ" value={date} onChange={setDate} placeholder="2026-12-20" hint="বছর-মাস-দিন" />
          <Field label="কিসের খরচ" value={note} onChange={setNote} max={300} autoCapitalize="sentences" />
          <Btn label="যোগ করুন" icon="plus" busy={busy} onPress={add} style={{ alignSelf: 'flex-start' }} />
        </Card>
        <Card>
          <H2>খরচের তালিকা</H2>
          {!expenses ? (
            <Loading />
          ) : expenses.length === 0 ? (
            <Muted>এখনো কোনো খরচ লেখা হয়নি।</Muted>
          ) : (
            expPage.shown.map((x) => (
              <Row key={x.id} style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.border }}>
                <View style={{ flex: 1 }}>
                  <T size={14} weight="semibold">{taka(x.amount)}</T>
                  <Muted size={12}>
                    {toBn(x.date)}
                    {x.note ? ` · ${x.note}` : ''}
                  </Muted>
                </View>
                <IconBtn icon="trash-2" color={C.accent} onPress={() => remove(x)} label="মুছুন" />
              </Row>
            ))
          )}
          <MoreBtn left={expPage.more} onPress={expPage.showMore} />
        </Card>
      </Grid>

      <Card style={{ marginTop: 12 }}>
        <H2>পেমেন্ট সাইটের সাম্প্রতিক অর্ডার</H2>
        {!orders ? (
          <Loading />
        ) : orders.length === 0 ? (
          <Muted>কোনো অর্ডার নেই, বা পড়ার অনুমতি নেই।</Muted>
        ) : (
          ordPage.shown.map((o) => {
            const st = STATUS[o.status] || { label: o.status || '—', tone: 'gray' as const };
            return (
              <Row key={o.id} style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.border }}>
                <View style={{ flex: 1 }}>
                  <T size={14} weight="semibold">
                    {o.userName || 'নাম নেই'} · {TIER_LABEL[o.planTier] || o.planTier}
                  </T>
                  <Muted size={12}>
                    {bnDate(o.createdAt, true)}
                    {o.method ? ` · ${o.method}` : ''}
                  </Muted>
                </View>
                <T size={14} weight="semibold">{taka(o.amount)}</T>
                <Badge label={st.label} tone={st.tone} />
              </Row>
            );
          })
        )}
        <MoreBtn left={ordPage.more} onPress={ordPage.showMore} />
      </Card>
    </Page>
  );
}
