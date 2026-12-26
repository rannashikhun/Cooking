import { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  HindSiliguri_400Regular,
  HindSiliguri_500Medium,
  HindSiliguri_600SemiBold,
  HindSiliguri_700Bold,
  useFonts,
} from '@expo-google-fonts/hind-siliguri';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ConnCtx } from './context/ConnectionContext';
import { DEFAULT_CONNECTION, isDefaultConnection, loadConnection, saveConnection, type Connection } from './lib/connection';
import { connectFirebase } from './lib/firebase';
import { C, Loading, UiProvider } from './ui/kit';
import { LoginScreen, NoAccessScreen } from './screens/LoginScreen';
import { Shell } from './screens/Shell';
import { LayoutCheck } from './screens/LayoutCheck';

function Gate() {
  const { loading, user, role } = useAuth();
  if (loading) return <Loading text="অপেক্ষা করুন…" />;
  if (!user) return <LoginScreen />;
  if (role === 'none') return <NoAccessScreen />;
  return <Shell />;
}

export default function App() {
  const [fontsLoaded] = useFonts({ HindSiliguri_400Regular, HindSiliguri_500Medium, HindSiliguri_600SemiBold, HindSiliguri_700Bold });
  const [conn, setConnState] = useState<Connection | null>(null);
  const [version, setVersion] = useState(0);

  // The automatic phone test opens rannashikhunadmin://layout-check?show=… to take layout screenshots.
  const [layoutCheck, setLayoutCheck] = useState<string | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const read = (url: string | null | undefined) => {
      const m = url ? /^rannashikhunadmin:\/\/layout-check\?show=(menu|sheet|dialog|draft|comments|postdraft|posts|contact)$/.exec(url) : null;
      if (m) setLayoutCheck(m[1]);
    };
    void Linking.getInitialURL().then(read);
    const sub = Linking.addEventListener('url', (e) => read(e.url));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    loadConnection().then(async (saved) => {
      // Settings no longer offers other Firebase projects, so a device still set to another one goes back to the app's own.
      let c = saved;
      if (!isDefaultConnection(saved)) {
        await saveConnection(null).catch(() => undefined);
        c = DEFAULT_CONNECTION;
      }
      connectFirebase(c);
      setConnState(c);
    });
  }, []);

  const setConn = async (c: Connection | null) => {
    await saveConnection(c);
    const next = await loadConnection();
    connectFirebase(next);
    setConnState(next);
    setVersion((v) => v + 1);
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top', 'bottom']}>
        {fontsLoaded && layoutCheck ? (
          <UiProvider>
            <LayoutCheck key={layoutCheck} show={layoutCheck} />
          </UiProvider>
        ) : !fontsLoaded || !conn ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Loading text="রান্না শিখুন অ্যাডমিন চালু হচ্ছে…" />
          </View>
        ) : (
          <ConnCtx.Provider value={{ conn, setConn }}>
            <UiProvider>
              <AuthProvider key={`${conn.firebase.projectId}:${conn.databaseId}:${version}`}>
                <Gate />
              </AuthProvider>
            </UiProvider>
          </ConnCtx.Provider>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
