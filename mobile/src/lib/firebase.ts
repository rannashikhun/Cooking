import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getAuth, initializeAuth, type Auth } from 'firebase/auth';
import { initializeFirestore, type Firestore } from 'firebase/firestore';
import { FIRESTORE_DATABASE_ID, firebaseConfig } from './config';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// getReactNativePersistence is only in the React Native build of firebase/auth,
// which Metro picks; the TypeScript types come from the web build.
const getReactNativePersistence = (FirebaseAuth as unknown as {
  getReactNativePersistence: (storage: typeof AsyncStorage) => FirebaseAuth.Persistence;
}).getReactNativePersistence;

function makeAuth(): Auth {
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    // Already initialised (fast refresh).
    return getAuth(app);
  }
}

export const auth: Auth = makeAuth();

export const db: Firestore = initializeFirestore(
  app,
  { experimentalAutoDetectLongPolling: true },
  FIRESTORE_DATABASE_ID
);
