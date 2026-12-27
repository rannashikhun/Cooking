import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import Constants from 'expo-constants';
import { useAuth } from '../context/AuthContext';
import { desktopBridge } from '../lib/desktop';
import { cancelGoogleBrowserWait, disconnectGoogle, googleErrorText, googleToken, useGoogleAccount, useGoogleBrowserWait } from '../lib/googleAccess';
import { ADMIN_PHOTO_MAX, DEFAULT_ADMIN_NAME, onAdminProfile, saveAdminProfile, type AdminProfile } from '../lib/data/adminProfile';
import { pickImageDataUrl } from '../lib/image';
import { errText } from '../lib/format';
import { Avatar, Badge, Btn, C, Card, Field, H2, Muted, Note, Page, Row, T, useUi } from '../ui/kit';
import type { SectionProps } from './Shell';

export function SettingsScreen(_: SectionProps) {
  const ui = useUi();
  const { user, role, signOut } = useAuth();
  const [version, setVersion] = useState(Constants.expoConfig?.version || '');
  const googleAccount = useGoogleAccount();
  const [googleBusy, setGoogleBusy] = useState(false);

  useEffect(() => {
    desktopBridge()
      ?.appInfo()
      .then((i) => setVersion(i.version))
      .catch(() => {});
  }, []);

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
    <Page title="সেটিংস" subtitle="অ্যাডমিন প্রোফাইল, আপনার অ্যাকাউন্ট আর ব্লগের Google অ্যাকাউন্ট।">
      {role === 'admin' ? <AdminProfileCard /> : null}
      <Card style={role === 'admin' ? { marginTop: 12 } : undefined}>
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

      <View style={{ marginTop: 16, alignItems: 'center' }}>
        <Muted size={12}>
          রান্না শিখুন অ্যাডমিন {version ? `· সংস্করণ ${version}` : ''} · {Platform.OS === 'web' ? (desktopBridge() ? 'উইন্ডোজ' : 'ওয়েব') : 'অ্যান্ড্রয়েড'}
        </Muted>
        <T size={11} color={C.faint}>এই অ্যাপ শুধু রান্না শিখুন অ্যাপের জন্য।</T>
      </View>
    </Page>
  );
}

/** "অ্যাডমিন প্রোফাইল": the name and picture the app shows on the admin's comment replies and chat answers. */
function AdminProfileCard() {
  const ui = useUi();
  const [me, setMe] = useState<AdminProfile | null>(null);
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState<string | null>(null); // null = unchanged
  const [busy, setBusy] = useState(false);

  useEffect(
    () =>
      onAdminProfile((p) => {
        setMe(p);
        setName(p.name);
        setPhoto(null);
      }),
    []
  );

  const pick = async () => {
    try {
      const url = await pickImageDataUrl({ maxChars: ADMIN_PHOTO_MAX, maxSide: 320 });
      if (url) setPhoto(url);
    } catch (e) {
      ui.toast(errText(e), 'error');
    }
  };

  const save = async () => {
    if (!me) return;
    setBusy(true);
    try {
      await saveAdminProfile(name, photo === null ? me.photo : photo);
      ui.toast('অ্যাডমিন প্রোফাইল সেভ হয়েছে');
    } catch (e) {
      ui.toast(errText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const shown = photo === null ? me?.shownPhoto : photo || undefined;
  const usesLogo = photo === null ? me?.from === 'logo' : !photo;
  const changed = !!me && (name.trim() !== me.name || photo !== null);
  return (
    <Card>
      <H2 right={<Badge label="অ্যাপে দেখায়" tone="gold" />}>অ্যাডমিন প্রোফাইল</H2>
      <Muted>মন্তব্যের উত্তরে আর ইউজারের বার্তার উত্তরে অ্যাপে এই নাম আর ছবি দেখায়, পাশে “অ্যাডমিন” ব্যাজ থাকে।</Muted>
      {!me ? (
        <Muted style={{ marginTop: 10 }}>লোড হচ্ছে…</Muted>
      ) : (
        <>
          <Row gap={16} style={{ marginTop: 14, marginBottom: 12 }}>
            <View style={{ borderWidth: 3, borderColor: C.goldSoft, borderRadius: 48, padding: 2 }}>
              <Avatar uri={shown || undefined} name={name || DEFAULT_ADMIN_NAME} size={80} />
            </View>
            <View style={{ flex: 1, gap: 8 }}>
              <T size={16} weight="bold" numberOfLines={1}>
                {name.trim() || DEFAULT_ADMIN_NAME}
              </T>
              <Muted size={12}>{usesLogo ? 'ছবি: অ্যাপের লোগো (ডিফল্ট)' : 'ছবি: আপনার দেওয়া ছবি'}</Muted>
              <Row wrap gap={8}>
                <Btn small kind="secondary" icon="image" label="ছবি বদলান" onPress={() => void pick()} />
                {!usesLogo ? <Btn small kind="ghost" icon="rotate-ccw" label="লোগো ফিরিয়ে আনুন" onPress={() => setPhoto('')} /> : null}
              </Row>
            </View>
          </Row>
          <Field label="অ্যাপে দেখানো নাম" value={name} onChange={setName} max={40} placeholder={DEFAULT_ADMIN_NAME} autoCapitalize="sentences" />
          <Note text="নামের সাথে “(অ্যাডমিন)” লিখতে হবে না, অ্যাপ নিজেই ব্যাজ দেখায়।" />
          <Btn label="প্রোফাইল সেভ করুন" icon="check" busy={busy} disabled={!changed || name.trim().length > 40} onPress={() => void save()} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
        </>
      )}
    </Card>
  );
}
