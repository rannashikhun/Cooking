# v23 rollback (live 2026-12-24 ~18:35Z)

What v23 changed (two small inserts in Edit HTML):
1. CSS block after `/* v22 end */`, ending with `/* v23 end */` (mobile drawer tips/blog tabs, PC premium carousel).
2. `<script>` block just before `</body>` starting with the comment `/* v23 (2026-12-24): mobile menu tips/blog tabs ...`.

Undo, option A (whole theme as it was, from the owner's Chrome):
- Open Blogger > Theme > Edit HTML (blog 2907974948282740490) in the owner's Chrome.
- In the console: `document.querySelector('.CodeMirror').CodeMirror.setValue(localStorage['rs-theme-backup-v22-before-v23'])` then Save.
  (Backup is 246594 chars, equal to blogger/v22 candidate.)

Undo, option B (by hand): delete the CSS lines from `/* v23 (2026-12-24)` to `/* v23 end */`, and delete the v23 `<script>...</script>` before `</body>`, then Save.

Source of the edits: v23-edits.js (window.rsV23).
