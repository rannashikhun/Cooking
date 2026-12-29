# জিপ আপলোড (ZIP → খসড়া) — admin apps

The zip format itself is the রেসিপি-পোস্ট channel's `ai-zip/ZIP_FORMAT.md` (format v1). This file says how the
admin apps (Android + Windows, shared code in `src/lib/zipDraft.ts`) read it.

- Where: "রেসিপি খসড়া" and "টিপস ও ব্লগ খসড়া" pages, button **জিপ আপলোড** (admin only). Either page takes any kind of zip;
  the JSON file at the root decides the kind. A zip that holds one folder with these files is read the same way.
- Recipe zip → saved as a hidden draft in Firestore `recycleBin` (`hide-<id>` + `hidc-<id>-<n>`, meta `kind: "zip-draft"`,
  `slug`, `frames`, `thumb`, `warnings`). Shows under "নতুন খসড়া". Publishing works like any draft (single or bulk).
- Tip / blog zip → one `recycleBin` doc `ztip-<slug>` / `zblog-<slug>` (itemType tip/blog, payloadJson `{v:1, kind:"zip-post-draft", draft, warnings}`).
  Shows in the tips/blog draft list with the badge "জিপ থেকে"; deleted when published or removed.
- Fields read: as in the format. Also accepted: `summary` for a recipe subtitle, `image`/`thumbnail` for `coverImage`,
  `youtubeUrl`/`video` for `youtube`, and `imageTime` as plain seconds (`"75"`) besides mm:ss / hh:mm:ss.
- `coverTime` (format addition 12-29): when a recipe zip has no `coverImage`, the thumbnail is cut from the video at
  that time like a step's `imageTime` (kept in `frames` with `step: -1`). With neither, the YouTube thumbnail as before.
- Differences from the format text:
  - No YouTube download. On the PC software the admin picks the video file; the app's own video player cuts the
    full-size frames (no ffmpeg). The phone keeps the times with the draft; the editor shows "ভিডিও থেকে ছবি কাটুন" on the PC.
    A recipe whose frames are still missing can't be bulk-published.
  - Size limits: zip 60 MB, one file 40 MB, all files 250 MB unpacked.
  - Slug already used → `-2`, `-3`… added, with a note in the draft's warnings.
- Nothing in a zip is run; only the JSON and JPEG/PNG/WebP pictures are read.
