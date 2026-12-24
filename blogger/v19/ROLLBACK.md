# v19 / v19b (2026-12-24) — what changed and how to undo

Live theme before: v18 (230026 chars). After v19: 234311. After v19b: 234678.
Full backups only in owner's Chrome localStorage on blogger.com (u/4):
rs-theme-backup-v18-before-v19, rs-theme-backup-v19-live, rs-theme-v19b-candidate.
Undo = Edit HTML small edits only (never theme upload/restore).

v19 theme edits:
1. catIcon: পোলাও/polao moved from biryani rule to rice rule.
2. Before `function categories() {`: window.RS_APP_CATS (18 app categories), window.rsCatOrder, rsAddAppCats() (adds missing app categories to .rs-cat-list); categories() calls it first.
3. vSide: sort tie-break by app order; zero-count circles get .rs-v-zero and move before "সব রেসিপি".
4. CSS before ]]></b:skin>: PC brand Hind Siliguri 2 colours (#2C1108/#1B4D24, dark #EBC4B7/#8DC292); .rs-fbrand/.rs-soc footer icons.
5. Footer brand wrapped in div.rs-fbrand + span.rs-soc (Facebook RannaPage, YouTube @RannaShikhun, TikTok @rannashikhun).
v19b: script before </head> adds <meta name="google" content="notranslate"> unless googtrans cookie is English. Remove that script to undo.

Pages (Blogger > Pages): privacy (6883853104811941777) removed "অন্য সাইটের লিংক" h2 + its paragraph; about (3244581974634462029) added "সোশ্যাল মিডিয়ায় আমরা" section before যোগাযোগ. Page backups in localStorage rs-privacy-backup-2026-12-24, rs-about-backup-2026-12-24.

Bare domain: GitHub Pages repo rannashikhun/rannashikhun-home, cert issued, Enforce HTTPS ON. http(s)://rannashikhun.com -> https://www.rannashikhun.com. The "www improperly configured" warning there is expected (www points to Blogger); don't change DNS.

v19c (2026-12-24 ~15:30Z, user's correction): PC brand font back to before (Noto Serif Bengali); removed the font-family/font-weight/letter-spacing part of the v19 PC brand rule, only the two colours stay. Theme 234678 -> 234491. Backup rs-theme-backup-v19b-live in localStorage.
