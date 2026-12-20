import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import Constants from 'expo-constants';
import { useAuth } from '../context/AuthContext';
import { useConnection } from '../context/ConnectionContext';
import { DEFAULT_CONNECTION, isDefaultConnection, validateConnection, type SchemaVersion } from '../lib/connection';
import { desktopBridge } from '../lib/desktop';
import { Btn, C, Card, Chips, Field, H2, Muted, Note, Page, Row, T, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';

const SCHEMAS: { key: SchemaVersion; label: string }[] = [
  { key: 'v1', label: 'এখনকার ডাটাবেস (v1)' },
  { key: 'v2', label: 'নতুন প্রজেক্টের নকশা (v2)' },
];

export function SettingsScreen(_: SectionProps) {
  const ui = useUi();
  const { user, role, signOut } = useAuth();
  const { conn, setConn } = useConnection();
  const [paste, setPaste] = useState('');
  const [label, setLabel] = useState('');
  const [dbId, setDbId] = useState('(default)');
  const [clientId, setClientId] = useState('');
  const [schema, setSchema] = useState<SchemaVersion>('v2');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(Constants.expoConfig?.version || '');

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

  const reset = async () => {
    const ok = await ui.confirm({ title: 'আগের প্রজেক্টে ফিরে যাবেন?', message: DEFAULT_CONNECTION.label, ok: 'ফিরে যান' });
    if (!ok) return;
    await setConn(null);
    ui.toast('আগের প্রজেক্টে ফিরে গেছে');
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
        <H2>Firebase সংযোগ</H2>
        <Row wrap gap={6} style={{ marginBottom: 6 }}>
          <T size={14} weight="semibold">{conn.label}</T>
          {isDefaultConnection(conn) ? <Muted size={12}>(আগে থেকে দেওয়া)</Muted> : null}
        </Row>
        <Muted size={12}>প্রজেক্ট: {conn.firebase.projectId}</Muted>
        <Muted size={12}>ডাটাবেস: {conn.databaseId}</Muted>
        <Muted size={12}>নকশা: {conn.schema === 'v2' ? 'নতুন (v2)' : 'এখনকার (v1)'}</Muted>
        {!isDefaultConnection(conn) ? <Btn label="আগের প্রজেক্টে ফিরুন" kind="ghost" small onPress={reset} style={{ alignSelf: 'flex-start', marginTop: 8 }} /> : null}
      </Card>

      <Card style={{ marginTop: 12 }}>
        <H2>নতুন Firebase প্রজেক্টে যুক্ত করুন</H2>
        <Note
          tone="info"
          text="Firebase কনসোল → Project settings → Your apps → Web app থেকে firebaseConfig অংশটা কপি করে নিচে পেস্ট করুন। নতুন প্রজেক্ট তৈরি হলে এখান থেকেই অ্যাডমিন অ্যাপ সেদিকে চলে যাবে, নতুন অ্যাপ বানাতে হবে না।"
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
