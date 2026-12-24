# Replies from the admin apps: optional app + rules change (2026-12-24)

File: `mobile-admin-comment-reply.patch`, made with `git diff` against `origin/mobile-app` at 9c662e8.
Apply on branch `mobile-app` with `git apply admin-app/handoff/mobile-admin-comment-reply.patch`.

**Nothing needs this patch to work.** The admin apps (Android and PC) now have "উত্তর দিন" under each comment
(মন্তব্য page and রিপোর্ট ইনবক্স). The reply is saved exactly like a reply written in the app
(`recipes/{id}/comments/cmt_…` with `parentCommentId` = the top comment, `replyToUid`, `replyToName`), with the name
**রান্না শিখুন (অ্যাডমিন)**, so the app as it is today shows it under that comment, and the person gets the usual
"আপনার মন্তব্যে নতুন রিপ্লাই এসেছে" notification.

## What the patch adds
1. **App (`mobile/src`)**: a small green "অ্যাডমিন" badge next to the name when a comment has `byAdmin: true`
   (`Comments.tsx`, `types.ts`).
2. **Rules (`mobile/firebase/firestore.rules`)**: comments may carry `byAdmin`, but only `true` and only when
   written by an admin. Must be published for the badge to show.

The admin apps first try to save the reply with `byAdmin: true`; while the rules don't allow it yet, they save it
without that field (the badge then just doesn't show). Nothing else changes for users.

## Tested on the Firestore emulator (`admin-reply-rules-test.mjs`)
- Today's rules: admin reply without `byAdmin` saved, with `byAdmin` refused (so the fallback is used), user replies
  still work, reply in someone else's name refused, admin reply notice saved; contact messages: admin lists, counts
  unread, marks read/unread, can't change the text, deletes; users can't list them. 12/12 pass.
- Patched rules: the same, plus admin may set `byAdmin: true`, a user may not, `byAdmin: false` refused. 14/14 pass.
