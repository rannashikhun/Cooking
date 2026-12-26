# Push notifications from the admin apps

Built 2026-12-26 on branch `claude/project-thread-fzc27t`, following the app's guide
`mobile/docs/PUSH_SENDING.md` (branch `mobile-app`). Code: `src/lib/push.ts`. Not live.

## How it sends

- Phones save their Expo push address in Firestore `pushTokens/{installId}` (app side).
- An admin app reads the switched-on ones once per send:
  `query(collection(db, 'pushTokens'), where('enabled', '==', true))`, skips empty or broken
  addresses, duplicates and phones not seen for 90 days.
- It posts them to `https://exp.host/--/api/v2/push/send` in batches of 100, 200 ms apart,
  3 tries on network trouble, 429 or 5xx. Tickets with `DeviceNotRegistered` delete that
  `pushTokens` document. The admin sees: sent, failed, removed, and a plain reason
  (`InvalidCredentials` = the FCM key is not uploaded to Expo yet).
- Android admin app: plain `fetch`. Windows admin app: the page asks the app shell
  (`windows/electron/main.cjs`, `ipcMain.handle('expo-push')`, `net.fetch`), which accepts only
  the `send` and `getReceipts` addresses. A plain browser can't send.

| kind | data | channelId |
|---|---|---|
| recipe | `{ type: 'recipe', recipeId }` | recipes |
| tip / blog | `{ type: 'tip' or 'blog' }` (opens the list) | recipes |
| update | `{ type: 'update', url? }` url only `https://play.google.com/...` | updates |
| notice | `{ type: 'notice', url? }` url `https://...` | notices |

`recipeId` is the id the app knows: free recipe = the blog's `data-rs-id` (`rsIdFor(firestoreId)`,
lower case), premium = the Firestore id (the app keeps the Firestore id for premium ones).

## Security and cost

- No secret anywhere: Expo's "Enhanced security" stays off, so a send needs no key. Nothing
  secret is in the APK, the EXE, the repo or the device. The Google sign-in is not touched.
- The sensitive thing is the list of phone addresses: with it, anyone could send to those
  phones. The rules let only admins read it.
- Each send costs one Firestore read per phone (2,000 phones = 2,000 of the 50,000 free daily
  reads). The page's count uses one count query (1 read per 1,000 phones).

## Guard rails

- "নোটিফিকেশন পাঠান" page: preview, the exact number of phones in the confirm question, then
  the result. By hand: 5 a day, 10 minutes apart. Automatic new-recipe: 4 a day, one per bulk
  publish, after the app was told the recipe is live. Each device can turn the automatic one off.
- Publish sheet ("সাইট ও অ্যাপে পাঠান"): a ticked box with editable title and text; it goes
  only on a first publish to the site, not for drafts or updates.
- Log: `pushLog/{id}` (admins only, written once) plus a copy on the device, so the limits hold
  before the rules are published.

## Not done yet (owner)

1. Upload the FCM V1 service account key to expo.dev (guide section 1). Until then every send
   reports `InvalidCredentials`.
2. Publish the rules: the app's section 8b (`pushTokens`) and `handoff/pushlog-rules.rules`
   (paste before "// 11. 30-Day Recycle Bin"). Checked on the emulator:
   `handoff/pushlog-rules-test.mjs`, 17/17.
3. A real send needs an installed app build with push, and that build's phones saving addresses.
