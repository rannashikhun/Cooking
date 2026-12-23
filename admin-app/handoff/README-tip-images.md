# Pictures on tips in the phone app (patch for branch `mobile-app`)

The admin app's "খসড়া টিপস ও ব্লগ" publishes tips with the draft's picture, but today the phone app has no place
for a picture on a tip, and the database rules refuse a tip that carries one. Until this patch is in, the admin app
publishes tips **without** the picture (it tries with it, and on the rules' refusal saves the text alone).
Blog posts already have pictures and need nothing.

`mobile-tip-images.patch` (apply on `mobile-app` with `git apply`):

- `mobile/src/lib/types.ts`: optional `imageUrl` on `CookingTip`.
- `mobile/src/app/tips/index.tsx`: a tip with a picture shows it (78x78) in place of the coloured icon.
- `mobile/src/app/tips/[id].tsx`: the picture on top of the tip, like a blog post.
- `mobile/firebase/firestore.rules`: `isValidTip` takes an optional `imageUrl` string of up to 350,000 characters
  (the same limit as a blog post's picture). The rules must be published in Firebase for the pictures to be saved.

Order: publish the rules, then tips published after that keep their pictures. A tip published before keeps none
(it can be deleted and published again from a new draft slug). Old app versions ignore the new field.
