import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import Constants from 'expo-constants';
import { useAuth } from '../context/AuthContext';
import { useConnection } from '../context/ConnectionContext';
import { DEFAULT_CONNECTION, OLD_CONNECTION, isDefaultConnection, validateConnection, type Connection, type SchemaVersion } from '../lib/connection';
import { desktopBridge } from '../lib/desktop';
import { cancelGoogleBrowserWait, disconnectGoogle, googleErrorText, googleToken, useGoogleAccount, useGoogleBrowserWait } from '../lib/googleAccess';
import { Btn, C, Card, Chips, Field, H2, Muted, Note, Page, Row, T, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';

const SCHEMAS: { key: SchemaVersion; label: string }[] = [
  { key: 'v1', label: 'এখনকার নকশা (v1)' },
  { key: 'v2', label: 'Blaze প্ল্যানের পরের নকশা (v2)' },
];

export function SettingsScreen(_: SectionProps) {
  const ui = useUi();
  const { user, role, signOut } = useAuth();
  const { conn, setConn } = useConnection();
  const [paste, setPaste] = useState('');
  const [label, setLabel] = useState('');
  const [dbId, setDbId] = useState('(default)');
  const [clientId, setClientId] = useState('');
  const [schema, setSchema] = useState<SchemaVersion>('v1');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(Constants.expoConfig?.version || '');
  const googleAccount = useGoogleAccount();
  const [googleBusy, setGoogleBusy] = useState(false);

  useEffect(() => {
    desktopBridge()
      ?.appInfo()
      .then((i) => setVersion(i.version))
      .catch(() => {});
  }, []);

  const parsePasted = (): unknown => {
    const t = paste.trim();
    if (!t) return null;
    // Accept JSON, or the "const firebaseConfig = { apiKey: "...", ... };" snippet Firebase shows.
    const body = t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1);
    try {
      return JSON.parse(body);
    } catch {
      const out: Record<string, string> = {};
      for (const m of body.matchAll(/([A-Za-z]+)\s*:\s*["']([^"']*)["']/g)) out[m[1]] = m[2];
      return Object.keys(out).length ? out : null;
    }
  };

  const apply = async () => {
    const raw = parsePasted();
    if (!raw) return ui.toast('Firebase-এর সেটিংসটা পেস্ট করুন', 'error');
    const r = raw as Record<string, unknown>;
    const v = validateConnection({
      ...r,
      label: label || r.label,
      databaseId: dbId.trim() || r.databaseId || r.firestoreDatabaseId,
      googleWebClientId: clientId.trim() || r.googleWebClientId || r.oAuthClientId,
      schema,
    });
    if (!v.ok) return ui.toast(v.error, 'error');
    const ok = await ui.confirm({
      title: 'নতুন Firebase প্রজেক্টে যাবেন?',
      message: `প্রজেক্ট: ${v.value.firebase.projectId}\nডাটাবেস: ${v.value.databaseId}\nএরপর এই প্রজেক্টের অ্যাডমিন অ্যাকাউন্ট দিয়ে আবার লগইন করতে হবে। এই সেটিং শুধু এই কম্পিউটার/ফোনে থাকবে।`,
      ok: 'বদলান',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await setConn(v.value);
      ui.toast('নতুন প্রজেক্টে যুক্ত হয়েছে');
    } catch (e) {
      ui.toast(String((e as Error).message || e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const switchTo = async (target: Connection | null) => {
    const c = target || DEFAULT_CONNECTION;
    const ok = await ui.confirm({
      title: `${c.label}-এ যাবেন?`,
      message: 'এরপর সেই প্রজেক্টের অ্যাডমিন অ্যাকাউন্ট দিয়ে আবার লগইন করতে হতে পারে।',
      ok: 'যান',
    });
    if (!ok) return;
    await setConn(target);
    ui.toast(`${c.label}-এ যুক্ত হয়েছে`);
  };

  const googleBrowserWait = useGoogleBrowserWait();
  const connectGoogle = async () => {
    setGoogleBusy(true);
    try {
      await googleToken();
      ui.toast('Google অ্যাকাউন্ট যুক্ত হয়েছে');
    } catch (e) {
      ui.toast(googleErrorText(e, 'Google'), 'error');
    } finally {
      setGoogleBusy(false);
    }
  };

  const dropGoogle = async () => {
    const ok = await ui.confirm({
      title: 'Google অ্যাকাউন্টের সংযোগ বিচ্ছিন্ন করবেন?',
      message: `${googleAccount} এই ${desktopBridge() ? 'কম্পিউটার' : 'ফোন'} থেকে সরানো হবে। পরে "সাইট ও অ্যাপে পাঠান" চাপলে আবার একবার Google অ্যাকাউন্ট যুক্ত করতে হবে।`,
      ok: 'বিচ্ছিন্ন করুন',
      danger: true,
    });
    if (!ok) return;
    setGoogleBusy(true);
    await disconnectGoogle().catch(() => {});
    setGoogleBusy(false);
    ui.toast('Google অ্যাকাউন্টের সংযোগ বিচ্ছিন্ন হয়েছে');
  };

  return (
    <Page title="সেটিংস" subtitle="অ্যাকাউন্ট আর কোন Firebase প্রজেক্টের সাথে অ্যাপ যুক্ত।">
      <Card>
        <H2>আপনার অ্যাকাউন্ট</H2>
        <T size={15} weight="semibold">{user?.displayName || user?.email || '—'}</T>
        <Muted>{user?.email || user?.phoneNumber || ''}</Muted>
        <Muted size={12}>ভূমিকা: {role === 'admin' ? 'অ্যাডমিন' : role === 'moderator' ? 'মডারেটর' : '—'}</Muted>
        <Btn label="লগআউট" icon="log-out" kind="secondary" onPress={signOut} style={{ alignSelf: 'flex-start', marginTop: 12 }} />
      </Card>

      <Card style={{ marginTop: 12 }}>
        <H2>ব্লগের Google অ্যাকাউন্ট</H2>
        <Muted>"সাইট ও অ্যাপে পাঠান", Drive-এ ছবি রাখা আর Firebase-এর খরচ দেখার জন্য। একবার যুক্ত করলে মনে থাকে।</Muted>
        <T size={15} weight="semibold" style={{ marginTop: 6 }}>
          {googleAccount ? `যুক্ত আছে: ${googleAccount}` : 'যুক্ত নেই'}
        </T>
        {googleAccount ? (
          <Btn label="সংযোগ বিচ্ছিন্ন করুন" icon="user-x" kind="secondary" busy={googleBusy} onPress={dropGoogle} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
        ) : (
          <Btn label="Google অ্যাকাউন্ট যুক্ত করুন" icon="user-plus" kind="secondary" busy={googleBusy} onPress={connectGoogle} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
        )}
        {googleBusy && googleBrowserWait ? (
          <>
            <Note text="আপনার ওয়েব ব্রাউজারে Google-এর পাতা খোলা হয়েছে। সেখানে অ্যাকাউন্ট বেছে অনুমতি দিন, তারপর এই সফটওয়্যারে ফিরে আসুন।" />
            <Btn small kind="secondary" icon="x" label="অপেক্ষা বাতিল করুন" onPress={cancelGoogleBrowserWait} style={{ alignSelf: 'flex-start' }} />
          </>
        ) : null}
      </Card>

      <Card style={{ marginTop: 12 }}>
        <H2>Firebase সংযোগ</H2>
        <Row wrap gap={6} style={{ marginBottom: 6 }}>
          <T size={14} weight="semibold">{conn.label}</T>
          {isDefaultConnection(conn) ? <Muted size={12}>(আগে থেকে দেওয়া)</Muted> : null}
        </Row>
        <Muted size={12}>প্রজেক্ট: {conn.firebase.projectId}</Muted>
        <Muted size={12}>ডাটাবেস: {conn.databaseId}</Muted>
        <Muted size={12}>নকশা: {conn.schema === 'v2' ? 'Blaze-এর পরের (v2)' : 'এখনকার (v1)'}</Muted>
        {isDefaultConnection(conn) ? (
          <>
            <Muted size={12} style={{ marginTop: 8 }}>ওয়েবসাইট এখনো পুরনো প্রজেক্টে লেখে। সেখানকার তথ্য দেখতে চাইলে নিচের বাটনে চাপুন।</Muted>
            <Btn label="ওয়েবসাইটের পুরনো প্রজেক্টে যান" kind="ghost" small onPress={() => switchTo(OLD_CONNECTION)} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
          </>
        ) : (
          <Btn label="অ্যাপের প্রজেক্টে ফিরুন" kind="ghost" small onPress={() => switchTo(null)} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
        )}
      </Card>

      <Card style={{ marginTop: 12 }}>
        <H2>নতুন Firebase প্রজেক্টে যুক্ত করুন</H2>
        <Note
          tone="info"
          text="অন্য কোনো Firebase প্রজেক্টে যেতে হলে Firebase কনসোল → Project settings → Your apps → Web app থেকে firebaseConfig অংশটা কপি করে নিচে পেস্ট করুন। নতুন অ্যাপ বানাতে হবে না।"
        />
        <Field label="Firebase সেটিংস" value={paste} onChange={setPaste} multiline placeholder={'{ "apiKey": "...", "projectId": "...", "appId": "..." }'} />
        <Field label="নাম (ইচ্ছা হলে)" value={label} onChange={setLabel} placeholder="যেমন: নতুন প্রজেক্ট" />
        <Field label="Firestore ডাটাবেস আইডি" value={dbId} onChange={setDbId} hint="সাধারণত (default)" />
        <Field label="গুগল লগইনের Web client ID (ইচ্ছা হলে)" value={clientId} onChange={setClientId} hint="Authentication → Google → Web SDK configuration" />
        <T size={13} weight="semibold" style={{ marginBottom: 6 }}>ডাটাবেসের নকশা</T>
        <Chips options={SCHEMAS} value={schema} onChange={setSchema} />
        <Btn label="এই প্রজেক্টে যুক্ত করুন" icon="link" busy={busy} onPress={apply} style={{ alignSelf: 'flex-start', marginTop: 14 }} />
      </Card>

      <View style={{ marginTop: 16, alignItems: 'center' }}>
        <Muted size={12}>
          রান্না শিখুন অ্যাডমিন {version ? `· সংস্করণ ${version}` : ''} · {Platform.OS === 'web' ? (desktopBridge() ? 'উইন্ডোজ' : 'ওয়েব') : 'অ্যান্ড্রয়েড'}
        </Muted>
        <T size={11} color={C.faint}>এই অ্যাপ শুধু রান্না শিখুন অ্যাপের জন্য।</T>
      </View>
    </Page>
  );
}
