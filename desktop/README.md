# রান্না শিখুন অ্যাডমিন (Windows)

A Windows app for running and styling the রান্না শিখুন site: recipes, categories,
tips and blog, members and payments, plans, messages, fonts, site info, SEO,
social sharing, backup, recycle bin, plus colours, logo, home page sections
and a home banner.

It uses the site's own admin screens (`src/components/AdminPanel.tsx`) inside an
Electron window, so admin features added to the site come to the app with the
next build.

## Build the installer

Needs Node 20+ and NSIS (`makensis`) on the PATH.

```
cd desktop
npm install
npm run dist:win
```

The installer is written to `desktop/dist/RannaShikhunAdmin-Setup-<version>.exe`.
Bump `version` in `desktop/package.json` before each new installer.

## How it works

- `electron/main.cjs` serves the built screens from `http://localhost:47821`
  (loopback only), because Firebase sign-in trusts `localhost` by default.
- Google sign-in opens the normal browser at `/google-login.html`; the page
  hands the one-time Google token back to the app (tied by a random code).
- Look settings (colours, logo, home sections, banner) are saved in the
  Firestore document `siteSettings/siteTheme`; the site reads it live
  (`src/utils/siteTheme.ts`). No database rule change is needed.
- Dashboard "মোট আয়" and the "আয় ও খরচ" screen: income is the sum of approved
  payments (`subscriptionOrders`, status `active`); expenses the admin writes
  are kept in `adminExpenses/{id}` (admins only).
- "অ্যাপ কাস্টমাইজ" saves the Android app's look in `appConfig/main`; fields are
  in `docs/ANDROID_APP_CONFIG.md`.
- These two need the rules block in `docs/firestore-rules-admin-finance-and-app.rules`
  published in the Firebase console (Firestore → Rules). Rules in this repo are
  not deployed automatically.
- The installer is not code-signed, so Windows SmartScreen may warn on first run
  ("More info" → "Run anyway").
