/**
 * Which Firebase project the admin app talks to.
 *
 * DEFAULT_CONNECTION is the app's own project ranna-shikhun-app (made
 * 2026-12-20; the Android app uses it). OLD_CONNECTION is the AI Studio project
 * the website still writes to. Another project can be pasted in সেটিংস →
 * Firebase সংযোগ (saved on this computer/phone only); nothing else changes.
 *
 * schema:
 *   'v1' = the old layout (appConfig/main, users with plan fields,
 *          appMemberships, adUnlocks, subscriptionPlans, admins/moderators).
 *          Both projects use it today (phase 1, free Spark plan).
 *   'v2' = phase 2 of the new project, once Blaze is on
 *          (mobile/docs/NEW_FIREBASE_SCHEMA.md on the mobile-app branch:
 *          config/app, entitlements, usage, plans, roles, stats).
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

/** ranna-shikhun-app's own web client (auto created by Google Service). */
const NEW_WEB_CLIENT_ID = '236481050131-a3eg2gkh8gkgkmm3fjq36t69o00neh6c.apps.googleusercontent.com';
/** The old AI Studio project's web client, which earlier builds also used for the new project. */
const OLD_WEB_CLIENT_ID = '521802958923-lhp8fc2fpopkag8mv3p88rcvbljon7uc.apps.googleusercontent.com';

export const DEFAULT_CONNECTION: Connection = {
  label: 'অ্যাপের প্রজেক্ট (ranna-shikhun-app)',
  firebase: {
    apiKey: 'AIzaSyB3iHrOF_5K7v-Wj440M7oAYhN5ZnEEAjI',
    authDomain: 'ranna-shikhun-app.firebaseapp.com',
    projectId: 'ranna-shikhun-app',
    storageBucket: 'ranna-shikhun-app.firebasestorage.app',
    messagingSenderId: '236481050131',
    appId: '1:236481050131:web:746ceb2ab90f86ca7431e6',
  },
  databaseId: '(default)',
  // Phase 1 of the new project (free Spark plan) keeps the old layout.
  schema: 'v1',
  // The project's own web client. Google sign-in on Android only works when the
  // web client and the Android client (package + SHA-1) are in the same project;
  // com.rannashikhun.admin with the build key's SHA-1 is registered here.
  googleWebClientId: NEW_WEB_CLIENT_ID,
};

/** The old AI Studio project the website still uses; one tap away in সেটিংস. */
export const OLD_CONNECTION: Connection = {
  label: 'ওয়েবসাইটের পুরনো প্রজেক্ট (AI Studio)',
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
  googleWebClientId: OLD_WEB_CLIENT_ID,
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
    if (!v.ok) return DEFAULT_CONNECTION;
    // A saved copy of the app's own project from an earlier build still names the old
    // project's web client, which can't sign in on Android here; use the project's own.
    const c = v.value;
    if (c.firebase.projectId === DEFAULT_CONNECTION.firebase.projectId && (!c.googleWebClientId || c.googleWebClientId === OLD_WEB_CLIENT_ID)) {
      c.googleWebClientId = NEW_WEB_CLIENT_ID;
    }
    return c;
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
