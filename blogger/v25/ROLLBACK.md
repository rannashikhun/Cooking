# v25 rollback (live 2026-12-25 ~16:50Z)

Theme editor: Blogger account at https://www.blogger.com/u/4/blog/themes/edit/2907974948282740490 (u/4 in the owner's Chrome).

What v25 changed (three small edits, nothing else):
1. CSS block inserted right after `/* v23 end */`, starting `/* v25 (2026-12-25): tip and blog reading pages (single post only) */`
   and ending `/* v25 end */`. All rules are scoped to `body.rs-read` (set by the v25 script only on single tip/blog posts),
   so recipe pages, home and list pages are not affected.
2. `<script>` block just before `</body>`, starting `/* v25 (2026-12-25): tip and blog reading pages: ...`.
   It turns the admin-app post format (summary, meta list, numbered paragraphs, "heading<br>text" paragraphs)
   into lead text, chips, numbered cards, sub-headings, wrap-up box, share/end row, top reading-progress bar,
   placeholder art on image-less related cards.
3. App card small text (PC side card `.rs-side-app` and post-page green band `.rs-ab-text`) changed from
   "আরও রেসিপি আর প্রিমিয়াম রেসিপি পেতে অ্যাপটি নিন।" to
   "আরও রেসিপি আর প্রিমিয়াম রেসিপি পেতে অ্যাপটি ডাউনলোড করে নিন।" (user's ask 2026-12-25 16:32Z). App popup text unchanged.

Theme length before 268004, after 283719 (editor text before Blogger re-encodes on save).

Undo, option A (everything): in the owner's Chrome, Blogger > Theme > Edit HTML (u/4), console:
`document.querySelector('.CodeMirror').CodeMirror.setValue(localStorage['rs-theme-backup-v24-before-v25'])` then Save.
Undo, option B: delete the v25 CSS block and the v25 `<script>` block; put the old app-card sentence back; Save.
Source: v25.css, v25.js, v25-edits.js (window.rsV25). Branch blogger-theme of rannashikhun/Cooking.
Note: blogger.com blocks eval (CSP); load v25-edits.js via a <script> element with the page's nonce.
