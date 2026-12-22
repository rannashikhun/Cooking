# Mobile app patch for the admin app's 2026-12-22 changes

File: `mobile-visitors-and-faster-settings.patch` (made against `origin/mobile-app` at e39139e).
Apply on branch `mobile-app` with `git am admin-app/handoff/mobile-visitors-and-faster-settings.patch`.

## What it changes in the app
1. **Settings arrive faster.** `appConfig/main` is read every 15 minutes while the app is used (was 12 hours).
   The theme doc stays at 12 hours. Cost: 1 read per phone per check.
2. **"অ্যাপে এখনই পাঠান".** New field `appConfig.catalogVersion` (int). When the admin app raises it, phones read
   the catalog (premium recipes, categories, tips, blog posts, site settings) again at their next settings check,
   instead of waiting `catalogRefreshDays`. Cost: about (catalog docs) reads per active phone, once per push.
3. **Visitor numbers.** `mobile/src/lib/visitStats.ts`: one write per visit to `appStats/d-YYYY-MM-DD`
   (Bangladesh day). A visit = app opened, or brought back after 30+ minutes away. Not run on web.
   Counters: opens, users (first visit of the day on this phone), newUsers, signedIn, h.hN (visits per hour),
   live.bN (visits per 5-minute slot), minutes + hm.hN (length of the previous visit), views (recipes opened in it).
   Phones never read these docs. Example: 1,000 daily users × 3 visits ≈ 3,000 writes a day (Spark limit 20,000).

## Database rules (must be published in Firebase for 2 and 3 to work)
- `catalogVersion` added to the appConfig allowed fields (int ≥ 0).
- New block 15 `match /appStats/{statId}`: admins read; anyone may add one visit to today's doc
  (opens exactly +1, other counters capped per write, one hour/slot key per write); admins write `m-YYYY-MM` month totals.
- Tested with the Firestore emulator: 13 checks pass (valid visits accepted; +2, wrong day, extra field,
  two hours at once, guest reads, guest month writes and a non-int catalogVersion refused).

## Known limits
- Anyone with the app's public config could send fake visits; the rules cap each write but can't stop many writes,
  which would also use the daily 20,000-write quota. The numbers are an estimate, not an audit.
- "এখন অ্যাপে" is an estimate: visits that started within the last N minutes.
