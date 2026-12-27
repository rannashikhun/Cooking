/** "ভিজিটর": who is in the app now, day/week/month/year reports and the busy and quiet hours. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { readDay, readDays, readMonth, recentOpens, dhakaDayStr, sumDays, type DayStats } from '../lib/data/statsData';
import { bnDate, bnNum, errText, toBn } from '../lib/format';
import { Btn, C, Card, Chips, Grid, H2, Loading, Muted, Note, Page, Row, Stat, T, useWide } from '../ui/kit';
import type { SectionProps } from './Shell';

type Period = 'day' | 'week' | 'month' | 'year';

const MONTHS = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];

/** "রাত ৯টা" style name for an hour of the day. */
export function hourName(h: number): string {
  const part = h < 4 ? 'রাত' : h < 6 ? 'ভোর' : h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকেল' : h < 20 ? 'সন্ধ্যা' : 'রাত';
  const h12 = h % 12 || 12;
  return `${part} ${toBn(h12)}টা`;
}

const minutesText = (m: number) => (m < 1 ? 'এক মিনিটের কম' : m < 60 ? `${toBn(Math.round(m))} মিনিট` : `${toBn(Math.floor(m / 60))} ঘণ্টা ${toBn(Math.round(m % 60))} মিনিট`);

function Bars({ values, labels, highlight, height = 120, tone = C.primary }: { values: number[]; labels: string[]; highlight?: number[]; height?: number; tone?: string }) {
  const max = Math.max(1, ...values);
  const showEvery = values.length > 16 ? Math.ceil(values.length / 8) : 1;
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: values.length > 20 ? 2 : 4 }}>
        {values.map((v, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height }}>
            <View
              style={{
                width: '100%',
                height: Math.max(v > 0 ? 3 : 1, (v / max) * (height - 4)),
                borderTopLeftRadius: 4,
                borderTopRightRadius: 4,
                backgroundColor: highlight?.includes(i) ? C.gold : v > 0 ? tone : C.border,
              }}
            />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', marginTop: 4, gap: values.length > 20 ? 2 : 4 }}>
        {labels.map((l, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            {i % showEvery === 0 ? (
              <Muted size={10} style={{ textAlign: 'center' }}>
                {l}
              </Muted>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

interface Report {
  total: DayStats;
  /** One bar per day (week/month) or month (year). */
  series: { label: string; opens: number; users: number }[];
}

async function loadReport(p: Period): Promise<Report> {
  if (p === 'day') {
    const d = await readDay(dhakaDayStr(0));
    return { total: d, series: d.hours.map((v, h) => ({ label: toBn(h), opens: v, users: 0 })) };
  }
  if (p === 'week' || p === 'month') {
    const back = p === 'week' ? 6 : 29;
    const days = await readDays(dhakaDayStr(back), dhakaDayStr(0));
    return {
      total: sumDays(days),
      series: days.map((d) => ({ label: toBn(Number(d.day.slice(8))), opens: d.opens, users: d.users })),
    };
  }
  const today = dhakaDayStr(0);
  const [y, m] = today.split('-').map(Number);
  const months: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const dt = new Date(Date.UTC(y, m - 1 - i, 1));
    months.push(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  const res = await Promise.all(months.map((ym, i) => readMonth(ym, i < 11)));
  return {
    total: sumDays(res),
    series: res.map((r, i) => ({ label: MONTHS[Number(months[i].slice(5)) - 1], opens: r.opens, users: r.users })),
  };
}

export function VisitorsScreen(_: SectionProps) {
  const wide = useWide();
  const [period, setPeriod] = useState<Period>('week');
  const [report, setReport] = useState<Report | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<{ today: DayStats; yesterday: DayStats | null; at: number } | null>(null);
  const yesterdayRef = useRef<DayStats | null>(null);

  const loadLive = useCallback(async () => {
    try {
      const today = await readDay(dhakaDayStr(0));
      // Yesterday only matters in the first half hour after midnight; read it once.
      if (!yesterdayRef.current && Number(new Date(Date.now() + 6 * 3600_000).getUTCHours()) === 0) {
        yesterdayRef.current = await readDay(dhakaDayStr(1));
      }
      setLive({ today, yesterday: yesterdayRef.current, at: Date.now() });
    } catch (e) {
      setErr(errText(e));
    }
  }, []);

  // "Now" is read again every minute while this page is open: one read a minute.
  useEffect(() => {
    void loadLive();
    const t = setInterval(() => void loadLive(), 60_000);
    return () => clearInterval(t);
  }, [loadLive]);

  const load = useCallback(async (p: Period) => {
    setBusy(true);
    setErr('');
    setReport(null);
    try {
      setReport(await loadReport(p));
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load(period);
  }, [period, load]);

  const t = report?.total;
  const avgVisit = live && live.today.opens > 0 && live.today.minutes > 0 ? live.today.minutes / live.today.opens : 8;
  const window = Math.min(30, Math.max(5, Math.round(avgVisit)));
  const nowIn = live ? recentOpens(live.today, live.yesterday, window) : null;
  const last30 = live ? recentOpens(live.today, live.yesterday, 30) : null;
  const last5 = live ? recentOpens(live.today, live.yesterday, 5) : null;

  const hours = t?.hours || [];
  const busiest = hours.length ? hours.indexOf(Math.max(...hours)) : -1;
  const nonZero = hours.map((v, i) => [v, i] as const).filter(([v]) => v > 0);
  const quietest = nonZero.length ? nonZero.reduce((a, b) => (b[0] < a[0] ? b : a))[1] : -1;
  const avgMinutes = t && t.opens ? t.minutes / t.opens : 0;
  const noData = report && t && t.opens === 0;

  return (
    <Page
      title="ভিজিটর"
      subtitle="অ্যাপে কতজন আসছে, কতক্ষণ থাকছে, কোন সময় বেশি আসে"
      right={<Btn label="নতুন করে দেখুন" kind="secondary" icon="refresh-cw" busy={busy} onPress={() => { void load(period); void loadLive(); }} />}
    >
      {err ? <Note tone="error" text={err} /> : null}

      <Card style={{ marginBottom: 14 }}>
        <H2 right={live ? <Muted size={12}>দেখা হয়েছে {bnDate(live.at, true)}</Muted> : null}>এখন অ্যাপে</H2>
        {!live ? (
          <Loading />
        ) : (
          <Grid min={wide ? 200 : 140}>
            <Stat icon="radio" tone="teal" label="এখন অ্যাপে (আনুমানিক)" value={bnNum(nowIn)} sub={`গত ${toBn(window)} মিনিটে যারা অ্যাপ খুলেছে`} />
            <Stat icon="zap" tone="gold" label="গত ৫ মিনিটে খুলেছে" value={bnNum(last5)} />
            <Stat icon="clock" tone="blue" label="গত ৩০ মিনিটে খুলেছে" value={bnNum(last30)} />
            <Stat icon="sun" tone="orange" label="আজ এ পর্যন্ত ভিজিটর" value={bnNum(live.today.users)} sub={`ভিজিট ${bnNum(live.today.opens)}বার`} />
          </Grid>
        )}
        <Muted size={12}>
          অ্যাপ প্রতি ভিজিটে একবারই হিসাব পাঠায়, তাই "এখন অ্যাপে" সংখ্যাটা আনুমানিক: সাম্প্রতিক সময়ে যারা অ্যাপ খুলেছে। এই পাতা খোলা থাকলে প্রতি মিনিটে একবার নতুন করে দেখে।
        </Muted>
      </Card>

      <Row wrap style={{ marginBottom: 12 }}>
        <Chips
          options={[
            { key: 'day', label: 'আজ' },
            { key: 'week', label: 'সপ্তাহ (৭ দিন)' },
            { key: 'month', label: 'মাস (৩০ দিন)' },
            { key: 'year', label: 'বছর (১২ মাস)' },
          ]}
          value={period}
          onChange={setPeriod}
        />
      </Row>

      {busy && !report ? <Loading text="রিপোর্ট তৈরি হচ্ছে…" /> : null}
      {noData ? (
        <Note
          tone="info"
          text="এই সময়ের কোনো হিসাব নেই। অ্যাপের নতুন সংস্করণ (যেটা ভিজিট গোনে) ফোনে চালু হলে আর Firebase-এ নতুন ডাটাবেস নিয়ম পাবলিশ হলে হিসাব জমা হওয়া শুরু হবে।"
        />
      ) : null}

      {t && report ? (
        <>
          <Grid min={wide ? 200 : 150}>
            <Stat icon="users" label="ভিজিটর" value={bnNum(t.users)} sub={period === 'day' ? 'আজ আলাদা ফোন' : 'প্রতিদিনের আলাদা ফোন যোগ করে'} />
            <Stat icon="log-in" tone="blue" label="ভিজিট" value={bnNum(t.opens)} sub="অ্যাপ খোলা (৩০ মিনিটের বিরতিতে নতুন ভিজিট)" />
            <Stat icon="user-plus" tone="gold" label="নতুন ফোন" value={bnNum(t.newUsers)} sub="প্রথমবার অ্যাপ খুলেছে" />
            <Stat icon="user-check" tone="purple" label="লগইন করা ভিজিটর" value={bnNum(t.signedIn)} />
            <Stat icon="clock" tone="blue" label="গড়ে প্রতি ভিজিটে" value={minutesText(avgMinutes)} sub={`মোট ${minutesText(t.minutes)}`} />
            <Stat icon="book-open" tone="pink" label="রেসিপি খোলা হয়েছে" value={bnNum(t.views)} />
          </Grid>

          <Grid min={wide ? 460 : 300}>
            <Card>
              <H2>{period === 'day' ? 'আজ ঘণ্টা অনুযায়ী ভিজিট' : period === 'year' ? 'মাস অনুযায়ী ভিজিট' : 'দিন অনুযায়ী ভিজিট'}</H2>
              <Bars values={report.series.map((s) => s.opens)} labels={report.series.map((s) => s.label)} />
            </Card>

            <Card>
              <H2>কোন সময় অ্যাপে বেশি আসে</H2>
              <Bars values={hours} labels={hours.map((_, h) => toBn(h))} highlight={busiest >= 0 ? [busiest] : []} tone={C.blue} />
              {busiest >= 0 && hours[busiest] > 0 ? (
                <View style={{ marginTop: 10, gap: 4 }}>
                  <T size={14}>
                    সবচেয়ে বেশি: <T size={14} weight="bold">{hourName(busiest)} থেকে {hourName((busiest + 1) % 24)}</T>
                  </T>
                  {quietest >= 0 ? (
                    <T size={14}>
                      সবচেয়ে কম (যে সময়ে কেউ এসেছে): <T size={14} weight="bold">{hourName(quietest)} থেকে {hourName((quietest + 1) % 24)}</T>
                    </T>
                  ) : null}
                  {hours.some((v) => v === 0) ? <Muted size={12}>{toBn(hours.filter((v) => v === 0).length)}টি ঘণ্টায় কেউ আসেনি।</Muted> : null}
                </View>
              ) : null}
            </Card>

            <Card>
              <H2>কোন সময়ের ভিজিটে বেশি সময় থাকে</H2>
              <Bars values={t.hourMinutes.map((m, h) => (hours[h] ? m / hours[h] : 0))} labels={hours.map((_, h) => toBn(h))} tone={C.gold} />
              <Muted size={12} style={{ marginTop: 8 }}>
                প্রতি ঘণ্টায় শুরু হওয়া ভিজিটে গড়ে কত মিনিট অ্যাপে ছিল। একটা ভিজিট কতক্ষণ চলল সেটা অ্যাপ পরের ভিজিটে জানায়, তাই সময়ের হিসাব একটু দেরিতে আসে।
              </Muted>
            </Card>
          </Grid>
        </>
      ) : null}
    </Page>
  );
}
