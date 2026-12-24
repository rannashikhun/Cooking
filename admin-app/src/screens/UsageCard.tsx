/** Dashboard card: how much of today's free Firestore quota is used. */
import { useCallback, useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { desktopBridge } from '../lib/desktop';
import { GoogleApiError, currentGoogleAccount, disconnectGoogle, googleErrorText, tryQuietGoogleAccess } from '../lib/googleAccess';
import { SPARK_LIMITS, usageLastDays, usageToday, type UsageDay, type UsageKind, type UsageToday } from '../lib/data/usageData';
import { bnDate, bnNum, toBn } from '../lib/format';
import { Btn, C, Card, H2, Loading, Muted, Note, Row, T } from '../ui/kit';

const LABEL: Record<UsageKind, string> = { reads: 'পড়া', writes: 'লেখা', deletes: 'মোছা' };

function Bar({ kind, used }: { kind: UsageKind; used: number }) {
  const limit = SPARK_LIMITS[kind];
  const pct = Math.min(100, (used / limit) * 100);
  const color = pct >= 90 ? C.accent : pct >= 70 ? '#c98a00' : C.primary;
  return (
    <View style={{ gap: 4 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T size={14} weight="medium">{LABEL[kind]}</T>
        <Muted size={13}>
          {bnNum(used)} / {bnNum(limit)} ({toBn(Math.round(pct))}%)
        </Muted>
      </Row>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: C.border, overflow: 'hidden' }}>
        <View style={{ width: `${pct}%`, height: 8, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function UsageCard() {
  const [today, setToday] = useState<UsageToday | null>(null);
  const [days, setDays] = useState<UsageDay[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [fix, setFix] = useState<'enable' | 'account' | ''>('');

  const load = useCallback(async () => {
    setBusy(true);
    setErr('');
    setFix('');
    try {
      setToday(await usageToday());
      setDays(await usageLastDays(7).catch(() => null));
    } catch (e) {
      const who = currentGoogleAccount();
      if (e instanceof GoogleApiError && (e.reason === 'SERVICE_DISABLED' || e.reason === 'accessNotConfigured' || /has not been used|is disabled/i.test(e.message))) {
        setFix('enable');
        setErr(`Google Cloud-এ "Cloud Monitoring API" বন্ধ আছে, তাই আজকের হিসাব আনা যাচ্ছে না। নিচের বোতাম চাপলে চালু করার পাতা খুলবে, সেখানে "Enable" চাপুন। তারপর এক-দুই মিনিট পর "আবার দেখুন" চাপুন।`);
      } else if (e instanceof GoogleApiError && e.status === 403 && (e.reason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' || /insufficient.*scope/i.test(e.message))) {
        setFix('account');
        setErr('Google-এর পাতায় "Cloud Monitoring" (খরচের হিসাব দেখা) ঘরে টিক দেওয়া হয়নি। নিচের বোতাম চেপে আবার যুক্ত করুন, আর এবার সব ঘরে টিক দিন।');
      } else if (e instanceof GoogleApiError && e.status === 403) {
        setFix('account');
        setErr(`যুক্ত Google অ্যাকাউন্ট${who ? ` (${who})` : ''} Firebase প্রজেক্টের হিসাব দেখতে পারে না। যে অ্যাকাউন্টে Firebase প্রজেক্ট ranna-shikhun-app খোলা হয়েছে, সেটা যুক্ত করুন। Google বলেছে: ${e.message}`);
      } else {
        setErr(googleErrorText(e, 'Cloud Monitoring API'));
      }
    } finally {
      setBusy(false);
    }
  }, []);

  // Look by itself only when Google permission is already there, so opening the dashboard never pops up a Google window.
  useEffect(() => {
    let gone = false;
    void tryQuietGoogleAccess().then((ok) => {
      if (ok && !gone) void load();
    });
    return () => {
      gone = true;
    };
  }, [load]);

  const maxDay = days ? Math.max(1, ...days.map((d) => d.reads)) : 1;

  return (
    <Card>
      <H2 right={<Btn small kind="secondary" icon="refresh-cw" label={today ? 'আবার দেখুন' : 'দেখুন'} busy={busy} onPress={load} />}>Firebase-এর আজকের খরচ</H2>
      {!today && !busy && !err ? (
        <Muted>
          ফ্রি প্ল্যানে দিনে ৫০,০০০ পড়া, ২০,০০০ লেখা আর ২০,০০০ মোছা চলে। "দেখুন" চাপলে একবার Google অ্যাকাউন্টের অনুমতি চাইবে, তারপর Google Cloud থেকে আজকের হিসাব আনবে।
        </Muted>
      ) : null}
      {busy && !today ? <Loading text="হিসাব আনা হচ্ছে…" /> : null}
      {err ? <Note tone="error" text={err} /> : null}
      {fix === 'enable' ? (
        <Btn
          small
          icon="external-link"
          label="চালু করার পাতা খুলুন"
          onPress={() => {
            const url = 'https://console.cloud.google.com/apis/library/monitoring.googleapis.com?project=ranna-shikhun-app';
            const b = desktopBridge();
            if (b) void b.openExternal(url);
            else void Linking.openURL(url);
          }}
          style={{ alignSelf: 'flex-start', marginBottom: 8 }}
        />
      ) : null}
      {fix === 'account' ? (
        <Btn
          small
          kind="secondary"
          icon="user"
          label="অন্য Google অ্যাকাউন্ট যুক্ত করুন"
          onPress={async () => {
            await disconnectGoogle();
            void load();
          }}
          style={{ alignSelf: 'flex-start', marginBottom: 8 }}
        />
      ) : null}
      {today ? (
        <View style={{ gap: 10 }}>
          <Bar kind="reads" used={today.reads} />
          <Bar kind="writes" used={today.writes} />
          <Bar kind="deletes" used={today.deletes} />
          <Muted size={12}>
            হিসাবের দিন শুরু {bnDate(today.dayStart, true)}, নতুন দিন {bnDate(today.dayEnd, true)} (বাংলাদেশ সময়)। Google-এর হিসাব কয়েক মিনিট পিছিয়ে থাকে, তাই এটা প্রায় সঠিক, একদম এই মুহূর্তের নয়। দেখা হয়েছে {bnDate(today.readAt, true)}।
          </Muted>
        </View>
      ) : null}
      {days && days.length ? (
        <View style={{ marginTop: 14, gap: 6 }}>
          <T size={14} weight="semibold">গত ৭ দিনের পড়া</T>
          {days.map((d) => (
            <Row key={d.day.toISOString()} style={{ gap: 8 }}>
              <Muted size={12} style={{ width: 78 }}>{bnDate(d.day.getTime() + 12 * 3600_000)}</Muted>
              <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: C.border, overflow: 'hidden' }}>
                <View style={{ width: `${(d.reads / maxDay) * 100}%`, height: 6, backgroundColor: d.reads >= SPARK_LIMITS.reads ? C.accent : C.primary }} />
              </View>
              <Muted size={12} style={{ width: 64, textAlign: 'right' }}>{bnNum(d.reads)}</Muted>
            </Row>
          ))}
        </View>
      ) : null}
    </Card>
  );
}
