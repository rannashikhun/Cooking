import { useEffect, useState, type ReactNode } from 'react';
import { Linking, Platform, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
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
import { C, Loading, PHONE, UiProvider } from './ui/kit';
import { LoginScreen, NoAccessScreen } from './screens/LoginScreen';
import { Shell } from './screens/Shell';
import { LayoutCheck } from './screens/LayoutCheck';
import { desktopBridge } from './lib/desktop';

/** On the phone the app draws edge to edge (the green top bar goes under the status bar), so other screens keep clear of the system bars here. */
function Inset({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  if (!PHONE) return <>{children}</>;
  return <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: C.bg }}>{children}</View>;
}

function Gate() {
  const { loading, user, role } = useAuth();
  if (loading) return <Inset><Loading text="অপেক্ষা করুন…" /></Inset>;
  if (!user) return <Inset><LoginScreen /></Inset>;
  if (role === 'none') return <Inset><NoAccessScreen /></Inset>;
  return <Shell />;
}

export default function App() {
  const [fontsLoaded] = useFonts({ HindSiliguri_400Regular, HindSiliguri_500Medium, HindSiliguri_600SemiBold, HindSiliguri_700Bold });
  const [conn, setConnState] = useState<Connection | null>(null);
  const [version, setVersion] = useState(0);

  // The automatic phone test opens rannashikhunadmin://layout-check?show=… to take layout screenshots.
  const [layoutCheck, setLayoutCheck] = useState<string | null>(null);
  useEffect(() => {
    if (Platform.OS === 'web') {
      // Only for checking the phone design in a browser: ?phone=1&layout-check=shell (the Windows software never has this).
      const q = typeof window !== 'undefined' ? window.location?.search || '' : '';
      // ?layout-check=desk shows the Windows design with made-up numbers (only in a browser, never in the Windows software).
      const m = PHONE ? /[?&]layout-check=(shell|tab-[A-Za-z]+)/.exec(q) : !desktopBridge() ? /[?&]layout-check=(desk)\b/.exec(q) : null;
      if (m) setLayoutCheck(m[1]);
      return;
    }
    if (Platform.OS !== 'android') return;
    const read = (url: string | null | undefined) => {
      const m = url ? /^rannashikhunadmin:\/\/layout-check\?show=(menu|sheet|dialog|draft|comments|postdraft|posts|chat|notice|notice-edit|notify|shell|tab-[A-Za-z]+)$/.exec(url) : null;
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
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={PHONE ? [] : ['top', 'bottom']}>
        {fontsLoaded && layoutCheck ? (
          <UiProvider>
            {layoutCheck === 'shell' || layoutCheck === 'desk' || layoutCheck.startsWith('tab-') ? (
              <LayoutCheck key={layoutCheck} show={layoutCheck} />
            ) : (
              <Inset>
                <LayoutCheck key={layoutCheck} show={layoutCheck} />
              </Inset>
            )}
          </UiProvider>
        ) : !fontsLoaded || !conn ? (
          <Inset>
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <Loading text="রান্না শিখুন অ্যাডমিন চালু হচ্ছে…" />
            </View>
          </Inset>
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
