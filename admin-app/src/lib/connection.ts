/**
 * Which Firebase project the admin app talks to.
 *
 * The defaults below are the project the site and the app use today. When the
 * new Firebase project is ready, either change DEFAULT_CONNECTION here, or open
 * সেটিংস → Firebase সংযোগ in the app and paste the new project's web settings
 * (saved on this computer/phone only). Nothing else in the app has to change.
 *
 * schema:
 *   'v1' = today's database (appConfig/main, users with plan fields,
 *          appMemberships, adUnlocks, subscriptionPlans, admins/moderators).
 *   'v2' = the new project's plan (mobile/docs/NEW_FIREBASE_SCHEMA.md on the
 *          mobile-app branch: config/app, entitlements, usage, plans, roles, stats).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export type SchemaVersion = 'v1' | 'v2';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface Connection {
  /** Short name shown in the app, e.g. "পুরনো প্রজেক্ট". */
  label: string;
  firebase: FirebaseWebConfig;
  /** Firestore database id; '(default)' for the normal database. */
  databaseId: string;
  schema: SchemaVersion;
  /** OAuth web client id for Google sign-in (Firebase → Authentication → Google). */
  googleWebClientId: string;
}

export const DEFAULT_CONNECTION: Connection = {
  label: 'বর্তমান প্রজেক্ট (AI Studio)',
  firebase: {
    apiKey: 'AIzaSyATcZ4IFtvw5qV8W8FUv-NR5ZrlcrpdKSA',
    authDomain: 'gen-lang-client-0377471276.firebaseapp.com',
    projectId: 'gen-lang-client-0377471276',
    storageBucket: 'gen-lang-client-0377471276.firebasestorage.app',
    messagingSenderId: '521802958923',
    appId: '1:521802958923:web:004343d57cf06a9302e5ce',
  },
  databaseId: 'ai-studio-4db24193-56bc-4d6e-aace-0daba88069a3',
  schema: 'v1',
  googleWebClientId: '521802958923-lhp8fc2fpopkag8mv3p88rcvbljon7uc.apps.googleusercontent.com',
};

const KEY = 'rs-admin-connection-v1';

const s = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Checks a pasted or stored connection; returns a clean copy or an error in Bangla. */
export function validateConnection(raw: unknown): { ok: true; value: Connection } | { ok: false; error: string } {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  // Accept either our own shape or Firebase's plain web config object.
  const fb = (r.firebase && typeof r.firebase === 'object' ? r.firebase : r) as Record<string, any>;
  const firebase: FirebaseWebConfig = {
    apiKey: s(fb.apiKey),
    authDomain: s(fb.authDomain),
    projectId: s(fb.projectId),
    storageBucket: s(fb.storageBucket),
    messagingSenderId: s(fb.messagingSenderId),
    appId: s(fb.appId),
  };
  if (!firebase.apiKey || !firebase.projectId || !firebase.appId) {
    return { ok: false, error: 'apiKey, projectId আর appId তিনটাই লাগবে।' };
  }
  if (!firebase.authDomain) firebase.authDomain = `${firebase.projectId}.firebaseapp.com`;
  const schema: SchemaVersion = r.schema === 'v2' ? 'v2' : 'v1';
  const databaseId = s(r.databaseId || r.firestoreDatabaseId, 120) || '(default)';
  return {
    ok: true,
    value: {
      label: s(r.label, 60) || firebase.projectId,
      firebase,
      databaseId,
      schema,
      googleWebClientId: s(r.googleWebClientId || r.oAuthClientId, 200),
    },
  };
}

export async function loadConnection(): Promise<Connection> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return DEFAULT_CONNECTION;
    const v = validateConnection(JSON.parse(raw));
    return v.ok ? v.value : DEFAULT_CONNECTION;
  } catch {
    return DEFAULT_CONNECTION;
  }
}

export async function saveConnection(c: Connection | null): Promise<void> {
  if (!c) await AsyncStorage.removeItem(KEY);
  else await AsyncStorage.setItem(KEY, JSON.stringify(c));
}

export const isDefaultConnection = (c: Connection) =>
  c.firebase.projectId === DEFAULT_CONNECTION.firebase.projectId && c.databaseId === DEFAULT_CONNECTION.databaseId;
