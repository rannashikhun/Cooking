# New recipes in the app within seconds: app change (2026-12-23)

File: `mobile-instant-pulse.patch`, made with `git diff` against `origin/mobile-app` at 3c5af17.
Apply on branch `mobile-app` with `git apply admin-app/handoff/mobile-instant-pulse.patch`.
Only `mobile/src/context/DataContext.tsx` changes. `npx tsc --noEmit` passes. No rules change is needed.

## Why
The app reads the Blogger feed every 30 minutes (`BLOGGER_EVERY_MS`) and only when a sync round runs, so a
recipe posted from the admin app shows on the site at once but in the app up to 30+ minutes later.

## What the admin apps now do
After every change that should reach the app (recipe published on the blog, recipe hidden or deleted, tip or blog
post written, edited, hidden or deleted, "অ্যাপে এখনই পাঠান"), the admin app writes
`appConfig/pulse` = `{ appName: 'pulse', colors: {}, homeSections: [], catalogVersion: <ms time>, updatedBy, updatedAt }`.
This fits the published appConfig rules as they are (any `appConfig/{configId}`, admins only, anyone may `get`).
When the Firebase list changed too (premium recipe, tips, blog posts), it also raises `appConfig/main.catalogVersion`
first, as before.

## What the patch does in the app
While the app is in front, it keeps a live listener on `appConfig/pulse` (1 read when it starts, 1 per change;
stopped in the background). On a newer value it reads the blog feed and `appConfig/main` 4 seconds later (so a
raised catalogVersion brings the Firebase list too), and the blog once more 60 seconds later in case the feed was
a moment behind. The first value seen on a phone only acts if it is newer than that phone's last blog read.

## Cost
Per open phone per admin change: 1 read for the listener, 1 for appConfig/main, plus the catalog reads only when
catalogVersion went up (as with "অ্যাপে এখনই পাঠান"). Blog feed reads are not Firestore reads.

## Until this ships
Admin side is harmless without it: the pulse doc is just never read, and phones keep the 30-minute blog timer.
Pull to refresh on the home screen still reads the blog at once.
