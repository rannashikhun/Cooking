/* v22 (2026-12-24) edits. window.rsV22(t) returns the edited text; throws if any anchor is not found exactly once. */
window.rsV22 = function (t) {
var RS_FILTER_JS = "/* v22 (2026-12-24): chip rows with arrows; PC filter row (popular, new, under 30 minutes, easy, hard, premium...) */\nfunction rsFDefs() {\nreturn [\n['', 'নতুন', '🆕'],\n['popular', 'জনপ্রিয়', '🔥'],\n['quick', '৩০ মিনিটের কম', '⏱️'],\n['easy', 'সহজ', '👌'],\n['medium', 'মাঝারি', '🍳'],\n['hard', 'কঠিন', '💪'],\n['premium', 'প্রিমিয়াম', '👑'],\n['free', 'ফ্রি', '🆓']\n];\n}\nfunction rsFKey() {\nvar f = vParam('f');\nreturn f && rsFDefs().some(function (x) { return x[0] === f; }) ? f : '';\n}\nfunction rsMins(s) {\ns = String(s || '').replace(/[০-৯]/g, function (d) { return '০১২৩৪৫৬৭৮৯'.indexOf(d); });\nvar h = s.match(/(\\d+)\\s*ঘ/), m = s.match(/(\\d+)\\s*মি/);\nif (h || m) return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0);\nvar n = s.match(/^\\s*(\\d+)\\s*$/);\nreturn n ? +n[1] : 0;\n}\nfunction rsFilter(list, key) {\nif (key === 'popular') {\nvar rank = {};\n$$('#rs-pop-data li').forEach(function (li, i) {\nvar u = li.getAttribute('data-url') || '';\ntry { u = new URL(u, location.href).pathname; } catch (e) {}\nif (u && !(u in rank)) rank[u] = i;\n});\nvar rp = function (p) { try { return rank[new URL(p.url, location.href).pathname]; } catch (e) { return undefined; } };\nreturn list.filter(function (p) { return rp(p) !== undefined; }).sort(function (a, b) { return rp(a) - rp(b); });\n}\nvar t = {\nquick: function (p) { var m = rsMins(p.time); return m > 0 && m < 30; },\neasy: function (p) { return /সহজ/.test(p.diff || ''); },\nmedium: function (p) { return /মাঝারি/.test(p.diff || ''); },\nhard: function (p) { return /কঠিন/.test(p.diff || ''); },\npremium: function (p) { return p.premium; },\nfree: function (p) { return !p.premium; }\n}[key];\nreturn t ? list.filter(t) : list;\n}\nfunction rsArrowRow(track, cls) {\nvar box = el('div', 'rs-crow ' + cls, '<button type=\"button\" class=\"rs-ac-arr prev\" aria-label=\"বাঁ দিকে দেখুন\">' + icon('right') + '</button><button type=\"button\" class=\"rs-ac-arr next\" aria-label=\"ডান দিকে দেখুন\">' + icon('right') + '</button>');\ntrack.parentNode.insertBefore(box, track);\nbox.insertBefore(track, box.lastChild);\nvar upd = function () { var m = track.scrollWidth - track.clientWidth; box.classList.toggle('can-prev', track.scrollLeft > 4); box.classList.toggle('can-next', m > 4 && track.scrollLeft < m - 4); };\n$('.prev', box).addEventListener('click', function () { track.scrollBy({ left: -track.clientWidth * 0.7, behavior: 'smooth' }); });\n$('.next', box).addEventListener('click', function () { track.scrollBy({ left: track.clientWidth * 0.7, behavior: 'smooth' }); });\ntrack.addEventListener('scroll', upd, { passive: true });\nwindow.addEventListener('resize', function () { rsShowOn(track); upd(); });\nbox.rsUpd = upd;\nupd();\nsetTimeout(upd, 400);\nreturn box;\n}\nfunction rsShowOn(track) {\nvar on = $('.rs-chip.on', track);\nif (!on || !track.clientWidth || track.rsShown) return;\ntrack.rsShown = 1;\nvar l = on.offsetLeft, r = l + on.offsetWidth;\ntrack.scrollLeft = r > track.clientWidth - 10 ? Math.max(0, l - 50) : 0;\n}\nfunction rsChipRows(chips) {\nvar catRow = rsArrowRow(chips, 'rs-catrow-x');\nrsShowOn(chips);\ncatRow.rsUpd();\nvar label = vLabel();\nif (label === TIP || label === BLOG || vParam('q') || !document.body.classList.contains('is-list')) return;\ncatRow.classList.add('rs-catrow');\nvar rf = rsFKey(), base = location.pathname;\nvar tr = el('div', 'rs-chips rs-fchips', rsFDefs().map(function (f) {\nreturn '<a class=\"rs-chip' + (f[0] === rf ? ' on' : '') + '\" data-f=\"' + f[0] + '\" href=\"' + esc(base + (f[0] ? '?f=' + f[0] : '')) + '\"><span class=\"rs-cat-ico\">' + f[2] + '</span>' + esc(f[1]) + '<b class=\"rs-fc\"></b></a>';\n}).join(''));\ncatRow.parentNode.insertBefore(tr, catRow.nextSibling);\nvar fr = rsArrowRow(tr, 'rs-frow');\nrsShowOn(tr);\nfr.rsUpd();\nrsAllPosts(label).then(function (all) {\nvar rec = all.filter(function (p) { return p.kind === 'recipe'; });\n$$('.rs-chip', tr).forEach(function (a) {\nvar k = a.getAttribute('data-f');\n$('.rs-fc', a).textContent = bn((k ? rsFilter(rec, k) : rec).length);\n});\nfr.rsUpd();\n}).catch(function () {});\n}\n";
function cnt(s) { return t.split(s).length - 1; }
function rep(a, b) { if (cnt(a) !== 1) throw new Error('count ' + cnt(a) + ' for ' + a.slice(0, 60)); t = t.split(a).join(b); }
var ROTI = '<svg class="rs-emo" viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="34" cy="41" rx="26" ry="14" fill="#C98B3E"/><ellipse cx="30" cy="31" rx="27" ry="17" fill="#DDA157"/><ellipse cx="30" cy="30" rx="23" ry="14" fill="#F3C985"/><circle cx="21" cy="27" r="3.2" fill="#B8772F" opacity=".75"/><circle cx="34" cy="23" r="2.3" fill="#B8772F" opacity=".7"/><circle cx="38" cy="34" r="3.4" fill="#A86A28" opacity=".7"/><circle cx="25" cy="36" r="2.1" fill="#B8772F" opacity=".7"/><circle cx="45" cy="27" r="1.7" fill="#B8772F" opacity=".7"/><circle cx="15" cy="33" r="1.5" fill="#B8772F" opacity=".6"/></svg>';
/* 1. emoji this device can't draw (flatbread on Windows 10) -> drawn roti icon */
rep('function catIcon(name) {',
'/* v22 (2026-12-24): an emoji this device cannot draw (e.g. flatbread on Windows 10) gets a drawn icon instead */\n' +
'var RS_EMO_SVG = { "\u{1FAD3}": \'' + ROTI + '\' };\n' +
'var rsEmoOk = {};\n' +
'function rsEmo(e) {\n' +
'if (!RS_EMO_SVG[e]) return e;\n' +
'if (!(e in rsEmoOk)) {\n' +
'var ok = true;\n' +
'try { var c = document.createElement("canvas"); c.width = c.height = 32; var x = c.getContext("2d"); x.textBaseline = "top"; x.font = "26px \\"Segoe UI Emoji\\",\\"Apple Color Emoji\\",\\"Noto Color Emoji\\",sans-serif"; x.fillStyle = "#000"; x.fillText(e, 0, 2); var d = x.getImageData(0, 0, 32, 32).data; ok = false; for (var i = 0; i < d.length; i += 4) if (d[i + 3] > 40 && (Math.abs(d[i] - d[i + 1]) > 24 || Math.abs(d[i + 1] - d[i + 2]) > 24)) { ok = true; break; } } catch (er) { ok = true; }\n' +
'rsEmoOk[e] = ok;\n' +
'}\n' +
'return rsEmoOk[e] ? e : RS_EMO_SVG[e];\n' +
'}\n' +
'function catIcon(name) {');
rep('if (new RegExp(nf(map[i][0])).test(n)) return map[i][1];', 'if (new RegExp(nf(map[i][0])).test(n)) return rsEmo(map[i][1]);');
rep('if (ico) ico.textContent = catIcon(name);', 'if (ico) ico.innerHTML = catIcon(name);');
/* 2. home: no tips/blog band */
rep("var artRow = $('#rs-art-row');", "var artRow = null; /* v22: the home page never shows tips or blog posts */");
/* 3. pager links keep the tips/blog category */
rep("if (q) parts.push('q=' + encodeURIComponent(q));\nif (!isHome) parts.push('max-results=' + n);",
"if (q) parts.push('q=' + encodeURIComponent(q));\nif (vParam('cat')) parts.push('cat=' + encodeURIComponent(vParam('cat')));\nif (!isHome && rsFKey()) parts.push('f=' + rsFKey());\nif (!isHome) parts.push('max-results=' + n);");
/* 4. lists */
rep("var page = Math.max(1, parseInt(vParam('page'), 10) || 1);",
"var page = Math.max(1, parseInt(vParam('page'), 10) || 1);\n" +
"/* v22: home and the all-recipes list show recipes only; tips and blog pages get their own category row and smaller pages */\n" +
"var art = label === TIP || label === BLOG, onlyRec = !label && !q, acat = art ? vParam('cat') : '', rf = !art && !q && !isHome ? rsFKey() : '';\n" +
"if (art) n = V_ART_N;");
rep("if (page > 1 && grid) grid.style.visibility = 'hidden';", "if ((page > 1 || acat || rf) && grid) grid.style.visibility = 'hidden';");
rep("vFeed({ label: label, q: q, start: (page - 1) * n + 1, max: n }).then(function (items) {",
"(art || onlyRec || rf ? rsAllPosts(label).then(function (all) {\n" +
"if (art) { try { rsArtCats(all, acat); } catch (e) {} }\n" +
"var f = all.filter(function (p) { return art ? (!acat || p.cat === acat) : p.kind === 'recipe'; });\n" +
"if (rf) f = rsFilter(f, rf);\n" +
"var it = f.slice((page - 1) * n, page * n);\n" +
"it.total = f.length;\n" +
"return it;\n" +
"}) : vFeed({ label: label, q: q, start: (page - 1) * n + 1, max: n })).then(function (items) {");
rep("if (lc && total && !q) lc", "if (lc && total && !q && !art) lc");
rep("var V_HOME_N = 9, V_LIST_N = 12;",
"var V_HOME_N = 9, V_LIST_N = 12;\n" +
"/* v22 (2026-12-24): tips/blog pages show 12 posts a page; all posts of a list are read once and filtered here */\n" +
"var V_ART_N = 12;\n" +
"var rsAllCache = {};\n" +
"function rsAllPosts(label) {\n" +
"var k = label || '*';\n" +
"if (!rsAllCache) rsAllCache = {};\nif (rsAllCache[k]) return rsAllCache[k];\n" +
"var out = [];\n" +
"function step(start) {\n" +
"return vFeed({ label: label, start: start, max: 150 }).then(function (l) {\n" +
"out = out.concat(l);\n" +
"if (l.length === 150 && out.length < l.total && out.length < 3000) return step(start + 150);\n" +
"return out;\n" +
"});\n" +
"}\n" +
"rsAllCache[k] = step(1);\n" +
"return rsAllCache[k];\n" +
"}\n" +
"function rsArtCats(all, cur) {\n" +
"var hero = $('.rs-art-hero');\n" +
"if (!hero || $('.rs-ac')) return;\n" +
"var cnt = {}, order = [];\n" +
"all.forEach(function (p) { var c = String(p.cat || '').trim(); if (!c) return; if (!cnt[c]) { cnt[c] = 0; order.push(c); } cnt[c]++; });\n" +
"if (!order.length) return;\n" +
"order.sort(function (a, b) { return cnt[b] - cnt[a] || a.localeCompare(b, 'bn'); });\n" +
"var base = location.pathname;\n" +
"var chip = function (name, c, on) { return '<a class=\"rs-ac-chip' + (on ? ' on' : '') + '\" href=\"' + esc(base + (name ? '?cat=' + encodeURIComponent(name) : '')) + '\">' + esc(name || 'সব') + '<b>' + bn(c) + '</b></a>'; };\n" +
"var html = chip('', all.length, !cur) + order.map(function (c) { return chip(c, cnt[c], c === cur); }).join('');\n" +
"var box = el('div', 'rs-ac', '<button type=\"button\" class=\"rs-ac-arr prev\" aria-label=\"আগের ক্যাটাগরি\">' + icon('right') + '</button><div class=\"rs-ac-track\">' + html + '</div><button type=\"button\" class=\"rs-ac-arr next\" aria-label=\"পরের ক্যাটাগরি\">' + icon('right') + '</button>');\n" +
"hero.parentNode.insertBefore(box, hero.nextSibling);\n" +
"var tr = $('.rs-ac-track', box);\n" +
"var upd = function () { var m = tr.scrollWidth - tr.clientWidth; box.classList.toggle('can-prev', tr.scrollLeft > 4); box.classList.toggle('can-next', tr.scrollLeft < m - 4); };\n" +
"$('.prev', box).addEventListener('click', function () { tr.scrollBy({ left: -tr.clientWidth * 0.7, behavior: 'smooth' }); });\n" +
"$('.next', box).addEventListener('click', function () { tr.scrollBy({ left: tr.clientWidth * 0.7, behavior: 'smooth' }); });\n" +
"tr.addEventListener('scroll', upd, { passive: true });\n" +
"window.addEventListener('resize', upd);\n" +
"var on = $('.rs-ac-chip.on', tr);\n" +
"if (on && on.offsetLeft + on.offsetWidth > tr.clientWidth) tr.scrollLeft = on.offsetLeft - 40;\n" +
"upd();\n" +
"setTimeout(upd, 300);\n" +
"}");
/* 6. recipe difficulty kept from the feed */
rep("time: kind === 'recipe' ? cookTimeOf(html) : metaOf(html, 'readTime'),\n",
"time: kind === 'recipe' ? cookTimeOf(html) : metaOf(html, 'readTime'),\ndiff: kind === 'recipe' ? metaOf(html, 'difficulty') : '',\n");
/* 7. chip rows: the chosen chip is never cut off, arrows on both sides; PC (sidebar has the categories) gets filters instead */
rep("var onChip = $('.rs-chip.on', chips);\nif (onChip) chips.scrollLeft = onChip.offsetLeft - 20;", "rsChipRows(chips);");
rep("function vLists() {", RS_FILTER_JS + "function vLists() {");
/* 8. a filtered list keeps its own count in the heading */
rep('if (lc && !lc.textContent && !/\\/search\\/label\\//.test(location.pathname) && !/[?&]q=/.test(location.search)) {',
'if (lc && !lc.textContent && !/\\/search\\/label\\//.test(location.pathname) && !/[?&]q=/.test(location.search) && !/[?&]f=/.test(location.search)) {');
/* 5. CSS */
rep("/* v21 end */\n", "/* v21 end */\n" + window.rsV22Css);
return t;
};
window.rsV22Css =
"/* v22 (2026-12-24): roti icon fallback; no tips/blog on home; tips/blog category row with arrows */\n" +
".rs-emo{width:1.2em;height:1.2em;display:block}\n" +
"#rs-art-wrap{display:none!important}\n" +
".rs-ac{display:flex;align-items:center;gap:8px;margin:-6px 0 22px}\n" +
".rs-ac-track{flex:1;min-width:0;position:relative;display:flex;gap:10px;overflow-x:auto;scroll-behavior:smooth;scrollbar-width:none;padding:2px}\n" +
".rs-ac-track::-webkit-scrollbar{display:none}\n" +
".rs-ac-chip{flex:none;display:inline-flex;align-items:center;gap:8px;white-space:nowrap;border:1px solid var(--v-line);background:#fff;color:var(--v-ink);border-radius:999px;padding:6px 7px 6px 16px;font-size:14.5px;font-weight:600;text-decoration:none}\n" +
".rs-ac-chip b{min-width:24px;height:24px;padding:0 7px;border-radius:999px;background:var(--v-orange-soft);color:var(--v-orange);font-size:12.5px;display:inline-flex;align-items:center;justify-content:center}\n" +
".rs-ac-chip:hover{border-color:#E8C9A8}\n" +
".rs-ac-chip.on{background:var(--rs-primary);border-color:var(--rs-primary);color:#fff}\n" +
".rs-art-hero.blog+.rs-ac .rs-ac-chip.on{background:#4B3486;border-color:#4B3486}\n" +
".rs-ac-chip.on b{background:rgba(255,255,255,.22);color:#fff}\n" +
".rs-ac-arr{flex:none;width:38px;height:38px;border-radius:50%;border:1px solid var(--v-line);background:#fff;color:var(--v-ink);display:none;align-items:center;justify-content:center;cursor:pointer;padding:0;box-shadow:0 2px 8px rgba(120,80,30,.1)}\n" +
".rs-ac-arr .rs-svg{width:18px;height:18px}\n" +
".rs-ac-arr.prev .rs-svg{transform:scaleX(-1)}\n" +
".rs-ac.can-prev .rs-ac-arr.prev,.rs-ac.can-next .rs-ac-arr.next{display:inline-flex}\n" +
"html.rs-dark .rs-ac-chip,html.rs-dark .rs-ac-arr{background:#302B26;border-color:#433B33;color:#E9E1D6}\n" +
"html.rs-dark .rs-ac-chip b{background:#3A322B;color:#F4A261}\n" +
"html.rs-dark .rs-ac-chip.on{color:#fff}\n" +
"html.rs-dark .rs-ac-chip.on b{background:rgba(255,255,255,.18);color:#fff}\n" +
"@media (max-width:900px){.rs-ac{margin:-8px 0 16px;gap:6px}.rs-ac-chip{font-size:14px;padding:5px 6px 5px 13px}.rs-ac-arr{width:34px;height:34px}}\n" +
"/* v22 chip rows with arrows */\n" +
".rs-crow{display:flex;align-items:center;gap:8px;margin-bottom:16px}\n" +
".rs-crow>.rs-chips{flex:1;min-width:0;margin-bottom:0;position:relative;scroll-behavior:smooth}\n" +
".rs-crow.can-prev>.rs-ac-arr.prev,.rs-crow.can-next>.rs-ac-arr.next{display:inline-flex}\n" +
".rs-fchips .rs-chip{padding-right:7px}\n" +
".rs-fchips .rs-fc{min-width:24px;height:24px;padding:0 7px;border-radius:999px;background:var(--v-orange-soft);color:var(--v-orange);font-size:12.5px;display:inline-flex;align-items:center;justify-content:center}\n" +
".rs-fchips .rs-fc:empty{display:none}\n" +
".rs-fchips .rs-chip.on .rs-fc{background:rgba(255,255,255,.22);color:#fff}\n" +
"html.rs-dark .rs-fchips .rs-fc{background:#3A322B;color:#F4A261}\n" +
"html.rs-dark .rs-fchips .rs-chip.on .rs-fc{background:rgba(255,255,255,.18);color:#fff}\n" +
"@media (min-width:1024px){.rs-crow.rs-catrow{display:none}}\n" +
"@media (max-width:1023px){.rs-crow.rs-frow{display:none}}\n" +
"@media (max-width:900px){.rs-crow{margin-bottom:12px;gap:6px}}\n" +
"/* v22 end */\n";
