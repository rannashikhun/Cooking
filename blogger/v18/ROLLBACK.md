# v18 (LIVE 2026-12-24 ~08:42Z UTC, "Update successful") - home category circles

Goal: PC hero shows the 5 categories with the most recipes (one row); mobile shows every category.
New labels get an icon automatically (catIcon), unknown ones get 🍽️.
Change only in Blogger > Theme > Edit HTML (never theme upload/restore).

Backup of the live v17 theme (before v18): localStorage key `rs-theme-backup-v17-before-v18`
on blogger.com in the owner's Chrome (Ranna Shikhun account, /u/4). Length 228245 chars.
Candidate v18 text: localStorage key `rs-theme-v18-candidate` (230026 chars).
apply-in-editor.js builds the candidate from the editor text and refuses if the editor differs from the backup.

Edits (all others untouched):
1. JS `function catIcon(name) {...}` replaced by caticon.js (NFC-normalised, 30+ kinds: ডিম, পিঠা, কেক, চিংড়ি, বিরিয়ানি ...).
   Old map (to undo):
   [/মাছ|চিংড়ি|ইলিশ/,'🐟'],[/মাংস|গরু|খাসি|মুরগি|চিকেন|বিফ|মাটন/,'🍖'],[/ভাত|পোলাও|বিরিয়ানি|খিচুড়ি/,'🍚'],
   [/সবজি|শাক|ভর্তা/,'🥦'],[/ডাল/,'🥣'],[/নাস্তা|স্ন্যাক|সিঙ্গারা|কচুরি|পিঠা/,'🥟'],[/মিষ্টি|মিষ্টান্ন|ডেজার্ট|কেক|পায়েস/,'🍮'],
   [/চাইনিজ|নুডলস/,'🥡'],[/পানীয়|জুস|শরবত|চা|কফি/,'🥤'],[/ডিম/,'🍳'],[/মসলা|মশলা/,'🌶️'],[/সালাদ/,'🥗'],[/স্যুপ/,'🍲'],[/রুটি|পরোটা|আটা/,'🫓']
   (each `map[i][0].test(name)`, fallback '🍽️')
2. In vSide: `var h2 = cats.slice(0, 6).map(function (c) {` became
   `var h2 = cats.slice().sort(by count desc, then name).map(function (c) {`
3. After `vc.innerHTML = h2;` added a line that gives class `rs-v-more` to circle 6 onwards.
   Order: categories by recipe count, then প্রিমিয়াম, then সব রেসিপি. With fewer than 5 categories, প্রিমিয়াম/সব রেসিপি fill the row.
4. CSS v18.css inserted right before `]]></b:skin>` (after the English/translation block).
Undo: revert 2 and 3, delete the v18 CSS block, put the old catIcon back.
