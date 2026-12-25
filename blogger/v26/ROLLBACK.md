# v26 rollback (LIVE 2026-12-25)

What v26 changed (Blogger theme, account u/4, Edit HTML):
1. CSS block added right after `/* v25 end */`, ending with `/* v26 end */`.
2. Script added right before `</body>`, starting `/* v26 (2026-12-25): tip and blog reading pages: full layout`.
Only tip and blog single reading pages change (body.rs-read). Recipe, list and home pages untouched.
Theme length 283971 -> 298755.

Undo A (whole theme as it was before v26):
Open https://www.blogger.com/u/4/blog/themes/edit/2907974948282740490 in the owner's Chrome, then in console:
`document.querySelector('.CodeMirror').CodeMirror.setValue(localStorage['rs-theme-backup-v25-before-v26'])` and press Save.
(blogger.com blocks eval; plain console statement is fine.)

Undo B (remove only v26): in Edit HTML delete the CSS from just after `/* v25 end */` through `/* v26 end */`, and the `<script>` block holding the v26 comment before `</body>`. Save.

Source: v26.css, v26.js, v26-edits.js in this folder; repo rannashikhun/Cooking branch blogger-theme, blogger/v26/.
