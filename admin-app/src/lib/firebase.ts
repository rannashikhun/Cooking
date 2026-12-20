/**
 * Firebase for the admin app. connectFirebase() is called once the saved
 * connection is loaded (and again when it is changed in সেটিংস); every screen
 * reads the current instances through fb().
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { browserLocalPersistence, getAuth, initializeAuth, type Auth, type Persistence } from 'firebase/auth';
import { initializeFirestore, type Firestore } from 'firebase/firestore';
import { Platform } from 'react-native';
import type { Connection } from './connection';
import { pathsFor, type SchemaPaths } from './schema';

export interface FirebaseHandles {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  conn: Connection;
  paths: SchemaPaths;
}

let current: FirebaseHandles | null = null;

function nativePersistence(): Persistence | null {
  try {
    // getReactNativePersistence only exists in the React Native build of @firebase/auth.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('@firebase/auth') as { getReactNativePersistence?: (s: typeof AsyncStorage) => Persistence };
    return typeof rn.getReactNativePersistence === 'function' ? rn.getReactNativePersistence(AsyncStorage) : null;
  } catch {
    return null;
  }
}

export function connectFirebase(conn: Connection): FirebaseHandles {
  // One named Firebase app per project + database, so switching back and forth works.
  const name = `rs-admin-${conn.firebase.projectId}-${conn.databaseId}`.replace(/[^A-Za-z0-9-]/g, '-');
  const existing = getApps().find((a) => a.name === name);
  const app = existing ?? initializeApp(conn.firebase, name);
  let auth: Auth;
  if (existing) {
    auth = getAuth(app);
  } else {
    const persistence = Platform.OS === 'web' ? browserLocalPersistence : nativePersistence();
    try {
      auth = persistence ? initializeAuth(app, { persistence }) : getAuth(app);
    } catch {
      auth = getAuth(app);
    }
  }
  let db: Firestore;
  const dbId = conn.databaseId && conn.databaseId !== '(default)' ? conn.databaseId : undefined;
  try {
    db = initializeFirestore(
      app,
      Platform.OS === 'web' ? { experimentalAutoDetectLongPolling: true } : { experimentalForceLongPolling: true },
      dbId
    );
  } catch {
    // Already set up for this app.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getFirestore } = require('firebase/firestore') as typeof import('firebase/firestore');
    db = dbId ? getFirestore(app, dbId) : getFirestore(app);
  }
  current = { app, auth, db, conn, paths: pathsFor(conn.schema) };
  return current;
}

export function fb(): FirebaseHandles {
  if (!current) throw new Error('Firebase not connected yet');
  return current;
}

export { getApp };
