# Comment reports and hidden comments: app + rules change (2026-12-23)

File: `mobile-comment-reports-and-hiding.patch`, made with `git diff` against `origin/mobile-app` at 7855626.
Apply on branch `mobile-app` with `git apply admin-app/handoff/mobile-comment-reports-and-hiding.patch`.

The admin apps already read reports the way the app sends them today (a message to the admin starting with
`[মন্তব্য রিপোর্ট]`), so the inbox works now, without this patch. The patch adds the reason, and lets hidden
comments disappear from the app.

## What it changes in the app (`mobile/src`)
1. **Report with a reason.** The report sheet asks why: অশালীন বা গালিগালাজ / ঘৃণা ছড়ানো বা কাউকে আঘাত /
   স্প্যাম বা বিজ্ঞাপন / ভুল বা বিভ্রান্তিকর তথ্য / অন্য কারণ, plus an optional note (300 letters).
   It writes `commentReports/rpt_<time>_<random>`. If that write is refused (rules not published yet),
   it sends the old message to the admin, with `\nকারণ: <label> · <note>` added (the admin app reads both).
2. **Hidden comments don't show.** A comment with `hidden: true` is left out for everyone, with its replies.
   The comment count shows only visible comments.

## Database rules (`mobile/firebase/firestore.rules`) — must be published for hiding to work
- `recipes/{id}/comments/{id}`: admins may update **only** `hidden` (bool), `hiddenAt` (= request.time) and
  `hiddenBy` (= their uid), or remove them. Nothing else about a comment can change. Before this, `update: false`.
- New `match /commentReports/{reportId}`: a signed-in person may create a report about someone else's comment,
  as themselves, status `open`, reason one of rude/hate/spam/wrong/other, fixed fields and sizes.
  Admins list/read/delete, and update only `status`, `action` (kept/hidden/deleted), `handledAt`, `handledBy`.
- Tested on the Firestore emulator: `comment-rules-test.mjs`, 22 checks pass (admin hide/unhide, no other edits,
  author/user can't hide, valid report, report as someone else / own comment / bad reason / extra field / guest
  refused, users can't read or change reports, admin marks done and reopens).

## Known limits
- Comments stay public in the database (`list: if true`), so a hidden comment can still be read by someone using
  the database directly; the app just doesn't show it.
- Reports from the app as it is now carry no reason; the inbox says so.
- Admin "done" marks for message reports are kept in `recycleBin/rptdone-<messageId>` (same trick as dismissed drafts).
