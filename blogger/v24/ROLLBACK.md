# v24 rollback (live 2026-12-24 ~18:45Z)

What v24 changed: one `<script>` block just before `</body>`, starting with the comment
`/* v24 (2026-12-25): contact page form sends to Firestore contactMessages ...`.
The contact page form (Blogger ContactForm1) now writes to Firestore collection `contactMessages`
(project gen-lang-client-0377471276, database ai-studio-4db24193-...), which the Windows admin app
shows under "বার্তা". Existing Firestore rules already allow this create (no rule change).
Blogger's own form send is blocked by Blogger on the custom domain (CORS), so undoing v24 makes the form fail again.

Undo, option A: in the owner's Chrome, Blogger > Theme > Edit HTML, console:
`document.querySelector('.CodeMirror').CodeMirror.setValue(localStorage['rs-theme-backup-v23-before-v24'])` then Save.
Undo, option B: delete the v24 `<script>...</script>` before `</body>` and Save.
Source: v24-edits.js (window.rsV24).
