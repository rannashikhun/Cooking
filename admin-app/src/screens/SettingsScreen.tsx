import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import Constants from 'expo-constants';
import { useAuth } from '../context/AuthContext';
import { desktopBridge } from '../lib/desktop';
import { cancelGoogleBrowserWait, disconnectGoogle, googleErrorText, googleToken, useGoogleAccount, useGoogleBrowserWait } from '../lib/googleAccess';
import { Btn, C, Card, H2, Muted, Note, Page, T, useUi } from '../ui/kit';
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
    <Page title="সেটিংস" subtitle="আপনার অ্যাকাউন্ট আর ব্লগের Google অ্যাকাউন্ট।">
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

      <View style={{ marginTop: 16, alignItems: 'center' }}>
        <Muted size={12}>
          রান্না শিখুন অ্যাডমিন {version ? `· সংস্করণ ${version}` : ''} · {Platform.OS === 'web' ? (desktopBridge() ? 'উইন্ডোজ' : 'ওয়েব') : 'অ্যান্ড্রয়েড'}
        </Muted>
        <T size={11} color={C.faint}>এই অ্যাপ শুধু রান্না শিখুন অ্যাপের জন্য।</T>
      </View>
    </Page>
  );
}
