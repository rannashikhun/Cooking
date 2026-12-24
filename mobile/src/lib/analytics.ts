/**
 * App usage numbers for the "রান্না শিখুন" Google Analytics property, through Firebase Analytics
 * (the project's Android stream "Ranna Shikhun Android"). Only which screen is open is sent, by its
 * route pattern such as "recipe/[id]", never a name, email or what someone types. Firebase adds its
 * own app-instance id, device model, OS version, country and app version, as Google describes.
 *
 * The native module only exists in a real build (APK or Play), so it is looked up at run time and
 * everything here quietly does nothing in Expo Go. The browser preview uses analytics.web.ts instead.
 */
type Native = {
  getAnalytics: () => unknown;
  logScreenView: (a: unknown, p: { screen_name: string; screen_class: string }) => Promise<void>;
};

let native: Native | null | undefined;

function load(): Native | null {
  if (native !== undefined) return native;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const m = require('@react-native-firebase/analytics') as Native;
    native = typeof m.getAnalytics === 'function' && typeof m.logScreenView === 'function' ? m : null;
  } catch {
    native = null;
  }
  return native;
}

let last = '';

/** Records that a screen was opened (once per change of screen). */
export function logScreen(name: string): void {
  if (!name || name === last) return;
  last = name;
  const m = load();
  if (!m) return;
  try {
    m.logScreenView(m.getAnalytics(), { screen_name: name.slice(0, 100), screen_class: name.slice(0, 100) }).catch(() => {});
  } catch {
    // Analytics must never break the app.
  }
}
