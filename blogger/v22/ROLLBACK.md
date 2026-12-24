# v22 rollback (live 2026-12-24 ~17:50Z)

What v22 changed: roti/parota icon (drawn icon where the device can't show the emoji), no tips/blog on home,
tips/blog category row with arrows (?cat=), 12 posts a page on tips/blog, category chip row with arrows
(chosen chip never cut off), PC-only filter row on recipe lists (?f=popular|quick|easy|medium|hard|premium|free).

Backup of the theme as it was just before v22 (= v21):
- owner's Chrome, blogger.com localStorage key `rs-theme-backup-v21-before-v22` (234970 chars)
- the v22 text that went live: localStorage key `rs-theme-v22-candidate` (246594 chars)

To undo (Edit HTML only, never theme upload/restore):
1. Open Blogger > Theme > Edit HTML for blog 2907974948282740490 in the owner's Chrome.
2. In the console: `document.querySelector('.CodeMirror').CodeMirror.setValue(localStorage['rs-theme-backup-v21-before-v22'])`
3. Press Save.

The edits themselves are in v22-edits.js (window.rsV22 applied to the v21 theme text).
