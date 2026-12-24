# v17 (live 2026-12-24 ~07:58Z UTC) - how to undo

Changed only in Blogger > Theme > Edit HTML (never theme upload/restore).
Backups before the change: Blogger "Backup" download in the owner's Chrome, and
localStorage key `rs-theme-backup-v16-before-v17` on blogger.com (same Chrome profile, account u/4).

1. CSS (inside b:skin): the block from `/* night mode (v17 2026-12-24)` down to `/* v17 end */`
   (just before `/* English`). Put back old-night.css in its place to return to v16.
   The block holds: generated dark palette (html.rs-dark ... rules, made by gen-dark.js from the
   live light CSS: page #FFF9F1 -> warm dark grey, white cards -> lighter warm grey, text lightened,
   photos untouched, no invert filter), two hand rules, pc.css (night + EN buttons on PC;
   901-1100px app button shows icon only), fix-premium.css (mobile store buttons on one line).
2. JS (Recipe JSON-LD script): the line
   `var d = txt(rec.querySelector('.rs-summary')); if (d) r.description = d;`
   now also sets meta description / og:description / twitter:description to the summary
   (so Google's description stops at the summary, before "রান্নার সময়"). Undo = restore that line.
