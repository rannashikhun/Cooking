# Sending push notifications to the Ranna Shikhun app

For the admin apps (admin-app/, Android and Windows). Written 2026-12-26 with the
app side on branch `mobile-app` (mobile/src/lib/push.ts, components/PushHost.tsx).

Everything here is free on the Firebase Spark plan: no Cloud Functions, no server.
The phones save their push address in Firestore; an admin app reads the addresses
and sends through Expo's free push service, which hands the message to Google (FCM).

## 1. One-time setup (owner's clicks, not code)

Expo needs the Firebase project's FCM key once, or every send comes back with
`InvalidCredentials`:

1. Firebase console, project `ranna-shikhun-app` → Project settings → Service accounts →
   **Generate new private key** (a JSON file). Keep it private; never put it in the repo.
2. expo.dev → account `rannashikhun` → project `rannashikhun`
   (projectId `9543b213-2d82-48c8-9cd1-819333b6d02a`) → Credentials → Android →
   `com.rannashikhun.app` → **FCM V1 service account key** → upload that file.

Leave Expo's "Enhanced security for push notifications" off. With it off, sending
needs no secret in the admin apps; the addresses themselves are readable only by admins.
(If it is ever turned on, every request needs `Authorization: Bearer <token>`, and that
token must stay out of the repo.)

The Firestore rules for the new collection (section 8b in mobile/firebase/firestore.rules)
must also be published before phones can save their address. Not published yet.

## 2. Where the addresses are

Collection `pushTokens`, one document per app install, id = random install id.

| field | type | note |
|---|---|---|
| installId | string | same as the document id |
| expoToken | string | `ExponentPushToken[...]`; send to this. Can be empty if Expo was unreachable |
| fcmToken | string | raw FCM token (kept for a future direct FCM sender; not needed now) |
| platform | `android` | |
| enabled | bool | false = the person turned notifications off in the app: **skip** |
| topics | map | `{ recipes, notices, updates }`, all equal to `enabled` for now |
| userId | string or null | signed-in user's uid, else null (guests get pushes too) |
| appVersion, versionCode | string, int | app build on that phone |
| lastSeen | timestamp | refreshed at most every 3 days while the app is used |
| createdAt | timestamp | first save |

Rules: only admins can list/get/delete; phones create and update only their own document.

Read them once per send: `query(collection(db, 'pushTokens'), where('enabled', '==', true))`
(single-field filter, no index needed). Each document is one read, so 2,000 phones = 2,000
of the 50,000 free daily reads. Optionally skip phones whose `lastSeen` is older than ~90 days.

## 3. The message

POST `https://exp.host/--/api/v2/push/send`, headers `Content-Type: application/json`,
`Accept: application/json`. Body: an array of up to **100** messages:

```json
{
  "to": "ExponentPushToken[xxxxxxxx]",
  "title": "নতুন রেসিপি: আলুর খাস্তা কচুরি",
  "body": "আজই রান্না করে দেখুন, ধাপে ধাপে ছবিসহ।",
  "data": { "type": "recipe", "recipeId": "AbC123" },
  "channelId": "recipes",
  "sound": "default",
  "priority": "high"
}
```

`to` may also be an array of up to 100 tokens when every phone gets the same text.

| kind | data | channelId | what a tap does in the app |
|---|---|---|---|
| new recipe | `{ "type": "recipe", "recipeId": "<id>" }` | `recipes` | opens that recipe |
| new tip | `{ "type": "tip", "postId": "<id>" }` (postId optional) | `recipes` | opens the tip, or the tips list |
| new blog post | `{ "type": "blog", "postId": "<id>" }` (optional) | `recipes` | opens the post, or the blog list |
| new app version | `{ "type": "update" }` (optional `"url"` starting `https://play.google.com/`) | `updates` | opens the app's Play Store page |
| notice | `{ "type": "notice" }` (optional `"url"` starting `https://`) | `notices` | opens the url, or shows the full title and text in the app |

- `recipeId` is the app's recipe id (Firestore recipe id, the same as `data-rs-id` in the
  Blogger post). Send the push **after** the recipe is live in the app (after the
  "অ্যাপে এখনই পাঠান" refresh signal), so the page opens at once.
- Keep `title` under ~60 characters and `body` under ~200; the whole message must stay
  under 4 KB.
- The three channels show in Android settings as "নতুন রেসিপি", "গুরুত্বপূর্ণ নোটিস",
  "অ্যাপ আপডেট", so a person can mute one kind. Always set `channelId`.
- For a new version, also raise `appConfig/main.appUpdate.latestVersionCode` (Customize
  screen); the app then shows its own "আপডেট করুন" dialog even to people who missed the push.

## 4. Sending many

- Split the tokens into batches of 100 and send the batches one after another, about
  200 ms apart. Expo's limit is 600 notifications a second per project.
- On HTTP 429 or 5xx, wait a few seconds and retry that batch (2-3 tries).
- The answer has `data`: one ticket per message, in the same order:
  `{ "status": "ok", "id": "<ticket id>" }` or
  `{ "status": "error", "message": "...", "details": { "error": "DeviceNotRegistered" } }`.
- `DeviceNotRegistered` (app removed): delete that `pushTokens` document.
- Receipts (optional, better clean-up): ~15 minutes later POST
  `https://exp.host/--/api/v2/push/getReceipts` with `{ "ids": [...] }` (up to 1,000 ids).
  Again delete documents whose receipt says `DeviceNotRegistered`. `InvalidCredentials`
  means step 1 was not done. `MessageRateExceeded` means slow down. `MessageTooBig` means
  shorten the text.
- Show the admin a short result: how many sent, how many failed, how many removed.

## 5. Where to call it from

- **Android admin app**: plain `fetch` works.
- **Windows admin app (Electron)**: the screens run as a web page, and a page's `fetch` to
  exp.host can be blocked by the browser's cross-site (CORS) check. Send from the Electron
  main process instead: add an `ipcMain.handle('expo-push', ...)` in
  windows/electron/main.cjs that POSTs with `net.fetch` and returns the JSON, and expose
  it in preload.cjs as `rsAdmin.expoPush(messages)`. Accept only that one URL.

Example (TypeScript, shared code):

```ts
type PushMsg = { to: string; title: string; body: string; data: Record<string, string>; channelId: string; sound?: 'default'; priority?: 'high' };

async function postExpo(path: 'send' | 'getReceipts', body: unknown) {
  const url = `https://exp.host/--/api/v2/push/${path}`;
  const w = globalThis as any;
  if (w.rsAdmin?.expoPush) return w.rsAdmin.expoPush(path, body); // Windows: through main process
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`expo ${r.status}`);
  return r.json();
}

export async function sendToAll(tokens: { id: string; expoToken: string }[], msg: Omit<PushMsg, 'to'>) {
  const list = tokens.filter((t) => t.expoToken);
  let sent = 0, failed = 0;
  const dead: string[] = [];
  for (let i = 0; i < list.length; i += 100) {
    const part = list.slice(i, i + 100);
    const res = await postExpo('send', part.map((t) => ({ ...msg, to: t.expoToken, sound: 'default', priority: 'high' })));
    (res.data || []).forEach((ticket: any, k: number) => {
      if (ticket.status === 'ok') sent++;
      else {
        failed++;
        if (ticket.details?.error === 'DeviceNotRegistered') dead.push(part[k].id);
      }
    });
    await new Promise((r) => setTimeout(r, 200));
  }
  // then: deleteDoc(doc(db, 'pushTokens', id)) for each id in dead
  return { sent, failed, dead };
}
```

## 6. Suggested admin screens

- In "সাইট ও অ্যাপে পাঠান" (recipe publish): a ticked-by-default box "সব ইউজারকে নোটিফিকেশন পাঠান",
  with editable title/text prefilled from the recipe; sent after the publish succeeds.
- A "নোটিফিকেশন পাঠান" screen: kind (নোটিস / নতুন ভার্সন / টিপস / ব্লগ), title, text,
  optional link, a count of phones that will get it, a confirm step, then the result.
- Testing one phone: the screen can list the newest few addresses, or paste one token into
  Expo's own tool at https://expo.dev/notifications.

## 7. What only a real phone build can show

The web preview never gets pushes. Permission, the address, channels and tap handling only
work in an installed APK built after this change, with step 1 done and the rules published.
