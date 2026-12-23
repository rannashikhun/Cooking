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
 * Web client id used for Google sign-in. Still the old project's client (the
 * site uses it too); the new project trusts it. Switch to the new project's
 * own client once the old project is retired.
 */
export const GOOGLE_WEB_CLIENT_ID =
  '521802958923-lhp8fc2fpopkag8mv3p88rcvbljon7uc.apps.googleusercontent.com';

/** Where the site lives; pictures saved as "/Cooking/..." are loaded from here. */
export const SITE_ORIGIN = 'https://rannashikhun.github.io';
export const SITE_URL = 'https://rannashikhun.github.io/Cooking/';

/** The public website (Google Blogger). appConfig.bloggerUrl can override it from the admin app. */
export const BLOGGER_URL = 'https://ranna-shikhun.blogspot.com';
/** Privacy policy for the site and the app, on the Blogger site; account deletion is #delete-account. */
export const PRIVACY_URL = `${BLOGGER_URL}/p/privacy-policy.html`;
