# Push notifications: the admin apps' side

For the phone app's thread (mobile app, branch `mobile-app`). The admin apps (Android `com.rannashikhun.admin` and
the Windows software, one codebase in `admin-app/src`) send the notifications; the free Spark plan has no Cloud
Functions. Everything below that the app has to match lives in one object, `PUSH` in `admin-app/src/lib/push.ts`,
so if `mobile/docs/PUSH_SENDING.md` says otherwise, only that object changes.

## How the admin apps send (no secret in any build)

- Firebase Cloud Messaging HTTP v1: `POST https://fcm.googleapis.com/v1/projects/ranna-shikhun-app/messages:send`.
- Authorization: an OAuth access token of the admin's **own Google account**, from the same Google connect the admin
  apps already use for Blogger, with the extra scope `https://www.googleapis.com/auth/firebase.messaging`
  (asked for only when a notification is first sent). Google accepts it when that account is an Owner or Firebase
  Admin of `ranna-shikhun-app` (the role gives `cloudmessaging.messages.create`).
- No service-account key anywhere: not in the APK, the EXE, the repo, or on the device. The PC keeps only the Google
  refresh token it already kept, encrypted by Windows (Electron safeStorage); Android keeps it in Google Play services.
- Topics, so one request reaches every phone and no device tokens are read (no Firestore reads per user).
- A "অনুমতি পরীক্ষা" button sends with `validate_only: true` (Google checks everything, nothing reaches a phone).

## What the app needs to do (proposal; tell us if you chose differently)

1. **Topics.** Every install subscribes to `all`. If the app lets users switch kinds off, it also subscribes to
   `recipes`, `updates`, `notices` and unsubscribes from the ones turned off.
   The admin apps send to the condition `'all' in topics || '<kind>' in topics` (FCM delivers once per phone).
   Once the app uses the per-kind topics for opting out, set `PUSH.alsoAll = false` so the admin sends to the kind's
   topic alone (otherwise `all` overrides the user's choice).
2. **Android channel.** `android.notification.channel_id` is `default`. Create a channel with that id (high
   importance), or tell us the id.
3. **Message shape** (FCM v1 `message`):
   ```json
   {
     "condition": "'all' in topics || 'recipes' in topics",
     "notification": { "title": "নতুন রেসিপি: ডিম বিরিয়ানি", "body": "…", "image": "https://… (optional)" },
     "data": {
       "type": "recipe | update | notice",
       "recipeId": "<Firestore id> (recipe only)",
       "rsId": "<the id the app knows the recipe by = blog post data-rs-id> (recipe only)",
       "url": "https://… (optional; for update it is the Play Store page)",
       "sentAt": "<ms since 1970, as a string>"
     },
     "android": { "priority": "HIGH", "ttl": "86400s", "collapse_key": "recipe (recipe only)",
                  "notification": { "channel_id": "default", "sound": "default", "image": "…" } }
   }
   ```
   On tap: `type=recipe` opens the recipe by `rsId` (fall back to `recipeId`), `url` opens that page, otherwise the
   app's home. Title is at most 65 characters, body at most 240.
4. **Counting phones (optional).** If the app keeps one document per phone (proposed collection `pushTokens`), the
   admin's preview shows "প্রায় N টি ফোন" with one aggregate count query. That needs `allow list: if isAdmin();` on
   that collection. Without it the preview says "অ্যাপের সব ইউজার" and nothing breaks.

## When notifications go out

- **By hand**: "নোটিফিকেশন পাঠান" page in both admin apps. Kinds: ঘোষণা (notice), নতুন ভার্সন (update, Play Store
  link filled in), রেসিপি (pick one). Preview as on a phone, recipient count, and a confirm box before sending.
  Limits: 5 a day, 10 minutes apart.
- **By itself**: when a recipe goes live on the site for the first time from "সাইট ও অ্যাপে পাঠান" (a switch on
  that sheet, on by default) or from publishing drafts (one notice for the whole batch: "৩টি নতুন রেসিপি এসেছে").
  The publish confirm says a notification will go. At most 4 a day. A per-device switch on the notifications page
  turns this off.
- Every send is logged in `pushLog` (admins only) and on the device. Rules: `handoff/pushlog-rules.rules`, tested by
  `handoff/pushlog-rules-test.mjs` (10/10 on the emulator). Not published; until it is, each device sees only its own
  log and the limits count per device.
