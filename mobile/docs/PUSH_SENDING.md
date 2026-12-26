# Sending push notifications to the Ranna Shikhun app

For the admin apps (admin-app/, Windows and Android). Updated 2026-12-26: the owner chose
to send **straight through Firebase Cloud Messaging (FCM HTTP v1)** from the Windows admin
app, with no Expo push service. App side: branch `mobile-app`
(mobile/src/lib/push.ts, components/PushHost.tsx).

Everything is free on the Firebase Spark plan: no Cloud Functions, no server.

- Phones save their FCM token in Firestore (`pushTokens`).
- The **Windows admin app** holds the Firebase service account key on that PC only, signs
  in to Google with it and sends one FCM request per phone.
- The **Android admin app** cannot hold the key, so it only writes a send request in
  `pushQueue`; the Windows app sends it when it is open (section 7).

## 1. The key (owner's step, already downloaded)

The owner generated the key: Firebase console → project `ranna-shikhun-app` →
Project settings → Service accounts → Generate new private key (a JSON file).

That file is the full key to the Firebase project. Rules for the admin app:

- The owner picks the file once in the Windows admin app (Settings → "নোটিফিকেশন কী").
- Keep it only on that PC, in the app's own data folder (`app.getPath('userData')`),
  encrypted with Electron `safeStorage` where available. Read it only in the **main
  process**; never pass it to the renderer, never log it.
- Never put it in the repo, in Firestore, in the Android admin app, in a build, or send it
  anywhere except Google's token endpoint (as a signed JWT, never the raw file).
- Offer "কী মুছে ফেলুন" (delete the stored copy). If the key ever leaks, the owner deletes
  it in Google Cloud console → IAM → Service accounts → Keys, and generates a new one.
- Nothing is needed at expo.dev.

Before phones can save tokens, the Firestore rules sections **8b** (`pushTokens`) and
**8c** (`pushQueue`) in mobile/firebase/firestore.rules must be published. Not published
yet (the owner will publish them together with the next APK).

## 2. Where the tokens are

Collection `pushTokens`, one document per app install, id = random install id.

| field | type | note |
|---|---|---|
| installId | string | same as the document id |
| fcmToken | string | **send to this** |
| expoToken | string | always empty now (kept for old installs) |
| platform | `android` | |
| enabled | bool | false = the person turned notifications off in the app: **skip** |
| topics | map | `{ recipes, notices, updates }`, all equal to `enabled` for now |
| userId | string or null | signed-in user's uid, else null (guests get pushes too) |
| appVersion, versionCode | string, int | app build on that phone |
| lastSeen | timestamp | refreshed at most every 3 days while the app is used |
| createdAt | timestamp | first save |

Rules: only admins can list/get/delete; phones create and update only their own document.

Read once per send: `query(collection(db, 'pushTokens'), where('enabled', '==', true))`
(single-field filter, no index needed). Skip documents with an empty `fcmToken`.
Each document is one read: 2,000 phones = 2,000 of the 50,000 free daily reads.
Optionally skip phones whose `lastSeen` is older than ~90 days.

## 3. Getting an access token (main process)

1. Build a JWT, header `{"alg":"RS256","typ":"JWT"}`, claims:
   `iss` = key's `client_email`, `scope` = `https://www.googleapis.com/auth/firebase.messaging`,
   `aud` = `https://oauth2.googleapis.com/token`, `iat` = now, `exp` = now + 3600.
2. Sign with the key's `private_key` (Node `crypto.createSign('RSA-SHA256')`), base64url.
3. POST `https://oauth2.googleapis.com/token`, form body
   `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=<jwt>`.
4. Use `access_token` for ~55 minutes, then get a new one.

(`google-auth-library`'s `JWT` class does the same in a few lines if the admin app
prefers a library.)

## 4. The message

POST `https://fcm.googleapis.com/v1/projects/ranna-shikhun-app/messages:send`,
headers `Authorization: Bearer <access_token>`, `Content-Type: application/json`.
One request per phone (FCM v1 has no batch endpoint).

**Send a data-only message** (no `notification` block). expo-notifications in the app
builds the notification itself from these keys, so taps open the right screen even when
the app was closed. All `data` values must be strings.

```json
{
  "message": {
    "token": "<fcmToken>",
    "android": { "priority": "HIGH", "ttl": "86400s" },
    "data": {
      "title": "নতুন রেসিপি: আলুর খাস্তা কচুরি",
      "message": "বিকেলের নাস্তায় মচমচে কচুরি, দেখে নিন রেসিপি",
      "channelId": "recipes",
      "body": "{\"type\":\"recipe\",\"recipeId\":\"<firestore recipe id>\"}"
    }
  }
}
```

- `title`: the notification's heading. `message`: its text (keep under ~180 characters).
- `channelId`: `recipes`, `notices` or `updates` (the app creates these three; a person can
  mute one kind in Android settings).
- `body`: a JSON **string** of what the tap should do:

| kind | channelId | body | tap opens |
|---|---|---|---|
| new recipe | recipes | `{"type":"recipe","recipeId":"<id>"}` | /recipe/<id> |
| new tip | recipes | `{"type":"tip","postId":"<id>"}` (no id = list) | /tips/<id> |
| new blog post | recipes | `{"type":"blog","postId":"<id>"}` (no id = list) | /blog/<id> |
| notice | notices | `{"type":"notice","url":"https://…"}` (url optional) | the url, or a popup with title + message |
| new app version | updates | `{"type":"update"}` | Play Store page of com.rannashikhun.app |

The recipe id is the Firestore recipe document id (the same as `data-rs-id` in the
Blogger post). For a new version, also raise `appConfig/main.appUpdate.latestVersionCode`
(the app already shows its own "আপডেট করুন" message from that).

Optional `"tag": "<same value>"` in `data` replaces an earlier notification with the same tag.

## 5. Sending to many phones, limits, dead tokens

- Send with a small pool (about 20 requests at a time). FCM allows about 600,000
  messages per minute per project, far above this app's needs.
- On HTTP 429 or 5xx: wait (honour `Retry-After`, else 1s, 2s, 4s…) and retry up to 3 times.
- Dead tokens: on **404 `UNREGISTERED`**, or **400 `INVALID_ARGUMENT`** that mentions the
  token, delete that `pushTokens/<installId>` document (admins may delete). Count them.
- On 401/403: the key is wrong or deleted; stop and tell the owner.
- Show the result: sent, failed, removed.
- Each deleted dead token is one Firestore write (20,000 free per day).

## 6. Windows admin app (Electron) sketch

Main process only; the renderer calls `window.rsAdmin.sendPush(payload)` and gets counts back.

```js
// main.cjs
const { app, ipcMain, dialog, safeStorage, net } = require('electron');
const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const KEY_FILE = () => path.join(app.getPath('userData'), 'fcm-key.bin');

ipcMain.handle('fcm-key-pick', async () => {
  const r = await dialog.showOpenDialog({ filters: [{ name: 'JSON', extensions: ['json'] }], properties: ['openFile'] });
  if (r.canceled) return { ok: false };
  const raw = fs.readFileSync(r.filePaths[0], 'utf8');
  const k = JSON.parse(raw);
  if (k.type !== 'service_account' || k.project_id !== 'ranna-shikhun-app') return { ok: false, error: 'wrong-file' };
  const data = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(raw) : Buffer.from(raw);
  fs.writeFileSync(KEY_FILE(), data, { mode: 0o600 });
  return { ok: true, email: k.client_email }; // never return the private key
});
ipcMain.handle('fcm-key-status', () => ({ ok: fs.existsSync(KEY_FILE()) }));
ipcMain.handle('fcm-key-delete', () => { try { fs.unlinkSync(KEY_FILE()); } catch {} return { ok: true }; });

function readKey() {
  const b = fs.readFileSync(KEY_FILE());
  return JSON.parse(safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(b) : b.toString('utf8'));
}
const b64u = (x) => Buffer.from(x).toString('base64url');
let cached = { token: '', exp: 0 };
async function accessToken() {
  if (cached.token && Date.now() < cached.exp) return cached.token;
  const k = readKey(); const now = Math.floor(Date.now() / 1000);
  const unsigned = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64u(JSON.stringify({
    iss: k.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(k.private_key).toString('base64url');
  const res = await net.fetch('https://oauth2.googleapis.com/token', { method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + unsigned + '.' + sig });
  const j = await res.json();
  if (!j.access_token) throw new Error('token');
  cached = { token: j.access_token, exp: Date.now() + 55 * 60 * 1000 };
  return cached.token;
}

// tokens: [{ installId, fcmToken }], data: { title, message, channelId, body }
ipcMain.handle('fcm-send', async (_e, { tokens, data }) => {
  const at = await accessToken(); const dead = []; let sent = 0, failed = 0;
  const url = 'https://fcm.googleapis.com/v1/projects/ranna-shikhun-app/messages:send';
  const one = async (t, tries = 0) => {
    const res = await net.fetch(url, { method: 'POST',
      headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { token: t.fcmToken, android: { priority: 'HIGH', ttl: '86400s' }, data } }) });
    if (res.ok) { sent++; return; }
    const txt = await res.text();
    if (res.status === 404 || (res.status === 400 && /registration token|UNREGISTERED|INVALID_ARGUMENT/.test(txt))) { dead.push(t.installId); failed++; return; }
    if ((res.status === 429 || res.status >= 500) && tries < 3) { await new Promise((r) => setTimeout(r, 1000 * 2 ** tries)); return one(t, tries + 1); }
    failed++;
  };
  for (let i = 0; i < tokens.length; i += 20) await Promise.all(tokens.slice(i, i + 20).map((t) => one(t)));
  return { sent, failed, dead }; // renderer deletes pushTokens/<dead id> with the admin's Firestore session
});
```

The renderer reads `pushTokens` with the signed-in admin's Firestore session, builds
`data`, calls `fcm-send`, then deletes the `dead` documents.

## 7. Android admin app: send requests (`pushQueue`)

The Android admin app never holds the key. Proposal:

1. Android admin fills the same form and writes `pushQueue/<auto id>`:
   `{ kind, title, message, recipeId?, postId?, url?, status: 'pending', createdBy: <uid>, createdAt: serverTimestamp() }`.
   It shows "পিসির এডমিন অ্যাপ খোলা থাকলে পাঠানো হবে".
2. The Windows admin app, while open and when a key is stored, listens to
   `where('status', '==', 'pending')`. For each request it first sets `status: 'sending'`,
   `claimedBy`, `claimedAt` (in a transaction, so two PCs never both send), sends as in
   section 6, then writes `status: 'sent'` (or `'failed'` + `error`), `sentAt`, `sentCount`,
   `failCount`, `removedCount`.
3. Android admin shows the request's status live. Old requests can be deleted by admins.

Rules for this are section 8c (admins only; created as `pending` by the signer;
`createdBy`/`createdAt` cannot change). Tested in the emulator.

If the owner would rather keep it simple, the Android app can skip sending entirely and
only the PC sends.

## 8. Suggested admin screens

- **নোটিফিকেশন পাঠান**: kind (নতুন রেসিপি / টিপস / ব্লগ / নোটিস / নতুন ভার্সন), title,
  text, recipe picker (fills recipeId), optional link for notices, preview, "সবাইকে পাঠান"
  with a confirm showing how many phones will get it.
- After publishing a recipe, offer "এই রেসিপির নোটিফিকেশন পাঠাবেন?" (never automatic).
- A small history (`pushQueue` doubles as the log; PC sends can write a `sent` record too).

## 9. Testing

Pushes only work on a real phone build (not the web preview, not an emulator without
Google Play). Test order once the rules are published and an APK is installed:
open the app twice, allow notifications, check a `pushTokens` document appears, send to
that one token from the PC, tap it with the app closed and open.
