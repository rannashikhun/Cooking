# v27 rollback (LIVE 2026-12-25 ~17:25Z)

What v27 changed (Blogger theme, account u/4, Edit HTML):
1. CSS block added right after `/* v26 end */`, ending with `/* v27 end */`.
2. Script added right before `</body>`, starting `/* v27 (2026-12-25): tip and blog reading pages: related posts row`.
Tip/blog reading pages only: related row shows up to 10 posts (same category first) in a side-scrolling row, PC arrows, a "see more" card after the last post linking to the list page ?cat=<category>; blog heading "আরও লেখা" -> "আরও পোস্ট".
Theme length 298755 -> 308914.

Undo A (theme as it was before v27): open https://www.blogger.com/u/4/blog/themes/edit/2907974948282740490 in the owner's Chrome, console:
`document.querySelector('.CodeMirror').CodeMirror.setValue(localStorage['rs-theme-backup-v26-before-v27'])` then Save.

Undo B (remove only v27): delete the CSS from just after `/* v26 end */` through `/* v27 end */`, and the `<script>` block with the v27 comment before `</body>`. Save.
