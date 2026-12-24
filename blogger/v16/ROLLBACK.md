# v16 (live 2026-12-24 ~02:52Z UTC) - how to undo

All changes were made in Blogger > Theme > Edit HTML (never theme upload/restore).
Every change is an insert except two deleted footer lines. To undo, remove the inserts and put the two lines back.

1. CSS: the block from `/* v16 (2026-12-24): ...` down to (not including) `]]></b:skin>` = v16.css.
2. Head: one line right before `</head>`:
   <script>try{if(localStorage.getItem('rs-theme')==='dark'){document.documentElement.classList.add('rs-dark')}}catch(e){}</script>
3. Footer (under <h5>রেসিপি</h5><ul>), two lines deleted. Put back:
   first li:  <li><a expr:href='data:blog.canonicalHomepageUrl + &quot;search&quot;'>সব র&#2503;স&#2495;প&#2495;</a></li>
   last li:   <li><button data-rs='app' type='button'>অ&#2509;য&#2494;প ড&#2494;উনল&#2507;ড</button></li>
4. Section `rs-pop-sec` with widget PopularPosts1 (pop.xml) before `<!-- ===== Mobile bottom menu ===== -->`.
5. JS: v16.js inserted right before `function init() {` (its own vPicks overrides v15's vPicks; delete the block to go back).
