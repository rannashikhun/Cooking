# Push notifications from the admin apps

Built 2026-12-26 on branch `claude/project-thread-fzc27t`, following the app's guide
`mobile/docs/PUSH_SENDING.md` (branch `mobile-app`, direct FCM HTTP v1 version). Not live.

## How it sends

- Phones save their FCM token in Firestore `pushTokens/{installId}` (app side).
- **Windows admin app**: the owner picks the Firebase service account key file once
  ("নোটিফিকেশন পাঠান" page → "কী ফাইল বাছাই করুন"). The app shell (`windows/electron/main.cjs`)
  checks it is a service account of `ranna-shikhun-app`, stores it in the app's data folder
  encrypted by Windows (`safeStorage`; refuses if that isn't available), and reads it only in the
  main process. The screens get only the key's email and the send counts. "কী মুছে ফেলুন" deletes it.
- To send, the screen reads switched-on tokens once
  (`where('enabled', '==', true)`, skips empty, duplicates, phones unseen for 90 days) and hands them
  to the shell in parts of 500 (`fcm-send`). The shell signs a JWT with the key, gets an access token
  (reused ~55 min), and sends one FCM data message per phone, 20 at a time; 429/5xx/network are tried
  again up to 3 times (honouring Retry-After); 404/UNREGISTERED tokens come back as dead and the screen
  deletes those `pushTokens` documents; 401/403 stops and says the key is refused.
- **Android admin app** never holds the key. It writes `pushQueue/{id}` (status `pending`). A Windows
  admin app that is open and has the key watches pending requests, claims each in a transaction
  (`sending`), sends it, and writes `sent`/`failed` with counts. Both apps show requests live.
  A Windows app without the key also leaves requests.

Data message (no `notification` block), all strings:
`{ title, message, channelId, body: JSON }`

| kind | channelId | body |
|---|---|---|
| recipe | recipes | `{"type":"recipe","recipeId":"<id the app knows>"}` |
| tip / blog | recipes | `{"type":"tip"}` / `{"type":"blog"}` (opens the list) |
| notice | notices | `{"type":"notice","url":"https://…"}` (url optional) |
| update | updates | `{"type":"update"}` (opens the Play Store page) |

`recipeId`: free recipe = the blog's `data-rs-id` (`rsIdFor(firestoreId)`, lower case), premium = the
Firestore id (the app keeps the Firestore id for premium ones, see its DataContext mergeRecipes).

## Security and cost

- The key file is the full key to the Firebase project. It is never in the repo, a build, Firestore
  or the Android app, and it goes to Google only as a signed JWT. Risk that stays: anyone who can use
  that Windows account on that PC can send notifications from the app. If the PC is lost or the key
  leaks: delete it in Google Cloud console → IAM → Service accounts → Keys, then make a new one.
- Each send: one Firestore read per phone (2,000 phones = 2,000 of 50,000 free reads a day), plus a
  write per dead token removed. The page's count uses one count query.

## Guard rails

- Preview; the confirm question shows the exact number of phones (PC with key) or the count and
  "a PC will send it" (Android). By hand: 5 a day, 10 minutes apart. Automatic new-recipe: 4 a day,
  one per bulk publish, after the app was told the recipe is live; editable title and text in the
  publish sheet; each device can turn the automatic one off.
- Log: `pushLog/{id}` (admins only, written once) plus a copy on the device.

## Checked

- `handoff/fcm-main-test.cjs` (Node, Electron and Google replaced by stand-ins): key pick/refuse
  other project/stored encrypted/no secret to the screen, JWT signature, token reuse, 45 phones with
  one dead and one 503, 403 stop, delete key. 14/14.
- `handoff/pushlog-rules-test.mjs` on the Firestore emulator with the app's rules + pushLog:
  26/26 with the 8c fix in `handoff/pushlog-rules.rules`, 24/26 without it.

## Not done yet (owner)

1. Fix 8c as noted in `handoff/pushlog-rules.rules`, then publish the app's 8b and 8c and the pushLog
   rules, together with the next app APK.
2. Pick the key file once in the Windows admin app.
3. A real send needs an installed app build with push whose phones saved tokens.
