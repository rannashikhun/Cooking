/**
 * Firebase settings for the app's own project, ranna-shikhun-app (made on
 * 2026-12-20 to replace the AI Studio project, which kept hitting the daily
 * free read limit). These are public web settings, not secrets.
 */
export const firebaseConfig = {
  projectId: 'ranna-shikhun-app',
  appId: '1:236481050131:web:746ceb2ab90f86ca7431e6',
  apiKey: 'AIzaSyB3iHrOF_5K7v-Wj440M7oAYhN5ZnEEAjI',
  authDomain: 'ranna-shikhun-app.firebaseapp.com',
  storageBucket: 'ranna-shikhun-app.firebasestorage.app',
  messagingSenderId: '236481050131',
};

/** The project's default Firestore database (asia-south1). */
export const FIRESTORE_DATABASE_ID = '(default)';

/**
 * Web client id used for Google sign-in: the new project's own web client.
 * Its Android client (com.rannashikhun.app, preview keystore SHA-1) is in the
 * same project, so native sign-in works only in APKs built after 2026-12-23.
 */
export const GOOGLE_WEB_CLIENT_ID =
  '236481050131-a3eg2gkh8gkgkmm3fjq36t69o00neh6c.apps.googleusercontent.com';

/** Where the site lives; pictures saved as "/Cooking/..." are loaded from here. */
export const SITE_ORIGIN = 'https://rannashikhun.github.io';
export const SITE_URL = 'https://rannashikhun.github.io/Cooking/';

/** The public website (Google Blogger). appConfig.bloggerUrl can override it from the admin app. */
export const BLOGGER_URL = 'https://ranna-shikhun.blogspot.com';
/** Privacy policy for the site and the app, on the Blogger site; account deletion is #delete-account. */
export const PRIVACY_URL = `${BLOGGER_URL}/p/privacy-policy.html`;
