# v28 rollback (LIVE 2026-12-25 ~17:40Z)
Change: mobile-only CSS (max-width:599px) making related cards on tip/blog reading pages 180px wide like recipe pages (image 1.12/1, 2-line title, category chip hidden, small arrow on time row). PC unchanged.
Theme 308914 -> 310293 chars. CSS block sits right after "/* v27 end */" and ends with "/* v28 end */".

Undo A (full): in owner's Chrome on https://www.blogger.com/u/4/blog/themes/edit/2907974948282740490, backup is in IndexedDB db "rs-theme-backups", store "b", key "v27-before-v28" (localStorage was full). Read it, cm.setValue(it), Save, confirm "Update successful".
Undo B (small): in Edit HTML delete from "/* v28 (2026-12-25)" through "/* v28 end */" and Save.
