import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { browserLocalPersistence, getAuth, initializeAuth, type Auth, type Persistence } from 'firebase/auth';
import { initializeFirestore, type Firestore } from 'firebase/firestore';
import { Platform } from 'react-native';
import { FIRESTORE_DATABASE_ID, firebaseConfig } from './config';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firebaseApp = app;

/**
 * Keeps the sign-in on the phone between app starts.
 * getReactNativePersistence only exists in the React Native build of
 * @firebase/auth (Metro picks it through the "react-native" export condition),
 * so it is looked up at run time; the web preview uses the browser's storage.
 */
function nativePersistence(): Persistence | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('@firebase/auth') as { getReactNativePersistence?: (s: typeof AsyncStorage) => Persistence };
    return typeof rn.getReactNativePersistence === 'function' ? rn.getReactNativePersistence(AsyncStorage) : null;
  } catch {
    return null;
  }
}

function makeAuth(): Auth {
  const persistence = Platform.OS === 'web' ? browserLocalPersistence : nativePersistence();
  try {
    return persistence ? initializeAuth(app, { persistence }) : getAuth(app);
  } catch {
    // Already initialised (fast refresh).
    return getAuth(app);
  }
}

export const auth: Auth = makeAuth();

/**
 * On the phone Firestore talks over long polling. The default streaming link can
 * get stuck in React Native, so the app showed "no internet" while the internet
 * worked; long polling is the way Firebase recommends for React Native.
 */
const FIRESTORE_SETTINGS =
  Platform.OS === 'web' ? { experimentalAutoDetectLongPolling: true } : { experimentalForceLongPolling: true };

export const db: Firestore = initializeFirestore(
  app,
  FIRESTORE_SETTINGS,
  FIRESTORE_DATABASE_ID
);

/**
 * Free recipes are open to everyone (the rules let a guest read any of them),
 * so the app reads their text without the person's sign-in. That way a
 * logged-in member can read every free recipe, while the website keeps its
 * own 10-recipe limit for signed-in readers.
 */
const publicApp = getApps().find((a) => a.name === 'public-read') ?? initializeApp(firebaseConfig, 'public-read');
export const publicDb: Firestore = initializeFirestore(
  publicApp,
  FIRESTORE_SETTINGS,
  FIRESTORE_DATABASE_ID
);
