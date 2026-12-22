import { useEffect, useState } from 'react';
import { View } from 'react-native';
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
import { loadConnection, saveConnection, type Connection } from './lib/connection';
import { connectFirebase } from './lib/firebase';
import { C, Loading, UiProvider } from './ui/kit';
import { LoginScreen, NoAccessScreen } from './screens/LoginScreen';
import { Shell } from './screens/Shell';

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

  useEffect(() => {
    loadConnection().then((c) => {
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
        {!fontsLoaded || !conn ? (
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
