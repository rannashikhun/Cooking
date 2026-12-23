/* ---------- v15: lists straight from the feed (exact count per page), sidebar, more recipes ---------- */
var V_HOME_N = 9, V_LIST_N = 12;
var V_SOMOY = '\u09B8\u09AE(?:\u09DF|\u09AF\u09BC)';
function rsTime(v) {
v = String(v || '').trim();
return /^[0-9\u09E6-\u09EF]+$/.test(v) ? v + ' মিনিট' : v;
}
function rsSnip(html) {
var d = document.createElement('div');
d.innerHTML = String(html || '').replace(/<(script|style|template)[\s\S]*?<\/\1>/gi, ' ');
var t = (d.textContent || '').replace(/\s+/g, ' ').trim();
var cut = t.search(new RegExp('রান্নার ' + V_SOMOY + '|প্রস্তুতির ' + V_SOMOY + '|পরিবেশন\\s*:'));
if (cut >= 0) t = t.slice(0, cut).trim();
if (t.length > 140) t = t.slice(0, 140).replace(/\s+\S*$/, '') + '...';
return esc(t);
}
function vEntry(e) {
var link = (e.link || []).filter(function (l) { return l.rel === 'alternate'; })[0];
var html = (e.content && e.content.$t) || (e.summary && e.summary.$t) || '';
var img = e.media$thumbnail && e.media$thumbnail.url;
if (img) img = img.replace(/\/s72(-c)?\//, '/w640-h480-c/').replace(/=s72(-c)?$/, '=w640-h480-c');
else { var m = html.match(/<img[^>]+src="([^"]+)"/); img = m ? m[1] : ''; }
var labels = (e.category || []).map(function (c) { return c.term; });
var sm = html.match(/class="rs-summary"[^>]*>([^<]*)</);
var kind = labels.indexOf(TIP) >= 0 ? 'tip' : labels.indexOf(BLOG) >= 0 ? 'blog' : 'recipe';
var p = {
kind: kind, title: e.title.$t, url: link ? link.href : '#', img: img, labels: labels,
premium: kind === 'recipe' && labels.indexOf(PREMIUM) >= 0,
cat: kind === 'recipe' ? (labels.filter(function (l) { return META_LABELS.indexOf(l) < 0; })[0] || '') : metaOf(html, 'category'),
summary: sm && sm[1].trim() ? sm[1] : rsSnip(html),
time: kind === 'recipe' ? cookTimeOf(html) : metaOf(html, 'readTime'),
date: (e.published && e.published.$t) || ''
};
return p;
}
function vFeed(o) {
var url = HOME + 'feeds/posts/default' + (o.label ? '/-/' + encodeURIComponent(o.label) : '') +
'?alt=json&max-results=' + o.max + '&start-index=' + (o.start || 1) + (o.q ? '&q=' + encodeURIComponent(o.q) : '');
return fetch(url, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
var list = ((j.feed && j.feed.entry) || []).map(vEntry);
list.total = j.feed && j.feed.openSearch$totalResults ? parseInt(j.feed.openSearch$totalResults.$t, 10) || 0 : list.length;
return list;
});
}
function vParam(k) {
var m = location.search.match(new RegExp('[?&]' + k + '=([^&#]*)'));
if (!m) return '';
try { return decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e) { return m[1]; }
}
function vLabel() {
var m = location.pathname.match(/^\/search\/label\/([^\/?#]+)/);
if (!m) return '';
try { return decodeURIComponent(m[1]).replace(/\+/g, ' '); } catch (e) { return m[1]; }
}
function vPageUrl(k, isHome, q, n) {
var base = isHome ? HOME : location.pathname.replace(/\/$/, '');
var parts = [];
if (q) parts.push('q=' + encodeURIComponent(q));
if (!isHome) parts.push('max-results=' + n);
if (k > 1) parts.push('page=' + k);
return base + (parts.length ? '?' + parts.join('&') : '');
}
function vPager(cur, pages, isHome, q, n) {
var html = '';
if (cur > 1) html += '<a class="rs-pg-prev" href="' + esc(vPageUrl(cur - 1, isHome, q, n)) + '">' + icon('right').replace('<svg', '<svg style="transform:scaleX(-1)"') + '<span class="t">আগের</span></a>';
var last = 0;
for (var k = 1; k <= pages; k++) {
if (!(pages <= 7 || k === 1 || k === pages || Math.abs(k - cur) <= 1)) continue;
if (k - last > 1) html += '<span class="gap">…</span>';
html += k === cur ? '<span class="cur" aria-current="page">' + bn(k) + '</span>' : '<a href="' + esc(vPageUrl(k, isHome, q, n)) + '">' + bn(k) + '</a>';
last = k;
}
if (cur < pages) html += '<a class="rs-pg-next" href="' + esc(vPageUrl(cur + 1, isHome, q, n)) + '"><span class="t">পরের পাতা</span>' + icon('right') + '</a>';
var nav = el('nav', 'rs-pager rs-v-pager', html);
nav.setAttribute('aria-label', 'পাতা');
return nav;
}
function vLists() {
var body = document.body.classList;
var grid = $('#rs-grid');
var isHome = body.contains('is-home');
if (!isHome && !body.contains('is-list')) return;
var label = vLabel(), q = vParam('q');
var n = isHome ? V_HOME_N : V_LIST_N;
var page = Math.max(1, parseInt(vParam('page'), 10) || 1);
var list = $('.rs-list');
if (!list) return;
var oldPager = $('.rs-pager', list);
if (grid) grid.classList.add('rs-v-loading');
if (page > 1 && grid) grid.style.visibility = 'hidden';
vFeed({ label: label, q: q, start: (page - 1) * n + 1, max: n }).then(function (items) {
var total = items.total, pages = Math.max(1, Math.ceil(total / n));
if (!items.length && grid && page === 1) { grid.classList.remove('rs-v-loading'); grid.style.visibility = ''; return; }
if (!grid) {
if (!items.length) return;
grid = el('div', 'rs-grid' + (isHome ? ' home' : ''));
grid.id = 'rs-grid';
var empty = $('.rs-empty', list);
if (empty) empty.replaceWith(grid); else list.appendChild(grid);
}
grid.innerHTML = items.length ? items.map(cardHtml).join('') : '<div class="rs-empty">এই পাতায় আর কোনো রেসিপি নেই।</div>';
grid.classList.remove('rs-v-loading');
grid.style.visibility = '';
var cards = $$('.rs-card', grid);
if (cards.length > 4) placeAd('feed', cards[3], 'after');
if (oldPager) oldPager.remove();
$$('.rs-v-pager,.rs-v-pageinfo', list).forEach(function (x) { x.remove(); });
if (pages > 1) {
var pg = vPager(Math.min(page, pages), pages, isHome, q, n);
grid.parentNode.insertBefore(pg, grid.nextSibling);
var info = el('div', 'rs-v-pageinfo', 'মোট ' + bn(total) + 'টি' + (label === TIP || label === BLOG ? ' লেখা' : ' রেসিপি') + ' · পাতা ' + bn(Math.min(page, pages)) + ' / ' + bn(pages));
pg.parentNode.insertBefore(info, pg.nextSibling);
}
var lc = $('#rs-list-count');
if (lc && total && !q) lc.textContent = bn(total) + (label === TIP || label === BLOG ? 'টি লেখা' : 'টি');
if (page > 1) {
document.title = document.title.replace(/ \| /, ' — পাতা ' + bn(page) + ' | ');
var h = $('.rs-list > .rs-sec-title, .rs-list-head .rs-sec-title, .rs-list-head .rs-sub-title', list);
if (h && !$('.rs-v-pg', h)) h.insertAdjacentHTML('beforeend', '<span class="rs-count rs-v-pg">পাতা ' + bn(page) + '</span>');
if (isHome) $$('#rs-premium-wrap,#rs-art-wrap').forEach(function (x) { x.remove(); });
}
}).catch(function () {
if (grid) { grid.classList.remove('rs-v-loading'); grid.style.visibility = ''; }
});
}
function vPicks(cats) {
var box = $('#rs-side-picksbox'), ol = $('#rs-side-picks');
if (!box || !ol) return;
vFeed({ max: 40 }).then(function (all) {
var rec = all.filter(function (p) { return p.kind === 'recipe' && p.img; });
if (!rec.length) return;
var day = Math.floor(Date.now() / 864e5);
var prem = rec.filter(function (p) { return p.premium; });
var free = rec.filter(function (p) { return !p.premium; });
var pick = [];
if (prem.length) pick.push(prem[day % prem.length]);
for (var i = 0; pick.length < 5 && i < free.length; i++) pick.push(free[(day * 3 + i * 2) % free.length]);
var seen = {};
pick = pick.filter(function (p) { if (!p || seen[p.url]) return false; seen[p.url] = 1; return true; });
for (var j = 0; pick.length < 5 && j < rec.length; j++) if (!seen[rec[j].url]) { seen[rec[j].url] = 1; pick.push(rec[j]); }
ol.innerHTML = pick.map(function (p) {
return '<li><a href="' + esc(p.url) + '"><img loading="lazy" alt="" src="' + esc(p.img) + '"><span><strong>' + esc(p.title) + '</strong><small>' +
(p.premium ? '<span class="pr">👑 প্রিমিয়াম</span>' : (p.time ? icon('clock') + esc(rsTime(p.time)) : esc(p.cat))) + '</small></span></a></li>';
}).join('');
box.hidden = false;
}).catch(function () {});
}
function vSide(cats) {
var cur = vLabel();
var ul = $('#rs-side-cats');
if (ul) {
var html = '<li><a href="' + esc(HOME + 'search?max-results=' + V_LIST_N) + '"' + (!cur && /^\/search\/?$/.test(location.pathname) && !vParam('q') ? ' class="on"' : '') + '><i>🍽️</i>সব রেসিপি</a></li>';
cats.forEach(function (c) {
html += '<li><a href="' + esc(c.url) + '"' + (c.name === cur ? ' class="on"' : '') + '><i>' + catIcon(c.name) + '</i>' + esc(c.name) + (c.count ? '<b>' + bn(c.count) + '</b>' : '') + '</a></li>';
});
html += '<li><a class="gold' + (cur === PREMIUM ? ' on' : '') + '" href="' + esc(HOME + 'search/label/' + encodeURIComponent(PREMIUM) + '?max-results=' + V_LIST_N) + '"><i>👑</i>প্রিমিয়াম রেসিপি</a></li>';
ul.innerHTML = html;
}
var vc = $('#rs-v-cats');
if (vc) {
var h2 = cats.slice(0, 6).map(function (c) {
return '<a class="rs-v-cat" href="' + esc(c.url) + '"><i>' + catIcon(c.name) + '</i><span>' + esc(c.name) + '</span>' + (c.count ? '<small>' + bn(c.count) + 'টি রেসিপি</small>' : '') + '</a>';
}).join('');
h2 += '<a class="rs-v-cat gold" href="' + esc(HOME + 'search/label/' + encodeURIComponent(PREMIUM) + '?max-results=' + V_LIST_N) + '"><i>👑</i><span>প্রিমিয়াম</span><small>বিশেষ রেসিপি</small></a>';
h2 += '<a class="rs-v-cat" href="' + esc(HOME + 'search?max-results=' + V_LIST_N) + '"><i>📖</i><span>সব রেসিপি</span><small>পুরো তালিকা</small></a>';
vc.innerHTML = h2;
}
if (window.innerWidth >= 1024) placeAd('side', $('#rs-side-ad'), 'append');
vPicks(cats);
}
function vLinks() {
$$('a[href]').forEach(function (a) {
var u;
try { u = new URL(a.href, location.href); } catch (e) { return; }
if (u.host !== location.host || u.search || u.hash || !/^\/search(\/label\/[^\/]+)?\/?$/.test(u.pathname)) return;
u.search = '?max-results=' + V_LIST_N;
a.href = u.href;
});
}
function vRelated() {
if (!$('.rs-post[data-kind="recipe"]')) return;
var rel = $('.rs-related');
if (!rel || $('.rs-v-relmore', rel)) return;
var crumb = $('.rs-crumb-cat');
var name = crumb ? crumb.textContent.trim() : '';
var h = $('.rs-sec-title', rel);
if (h && name && h.firstChild && h.firstChild.nodeType === 3) h.firstChild.nodeValue = 'এরকম আরও রেসিপি ';
if (h) h.insertAdjacentHTML('afterend', '<p class="rs-v-relsub">' + (name ? esc(name) + ' আর নতুন রেসিপি থেকে বাছাই করা' : 'নতুন রেসিপি থেকে বাছাই করা') + '</p>');
var more = el('div', 'rs-v-relmore', '<a href="' + esc(crumb && crumb.href ? crumb.href : HOME + 'search?max-results=' + V_LIST_N) + '">' + (name ? esc(name) + ' সব রেসিপি' : 'সব রেসিপি দেখুন') + icon('right') + '</a>');
rel.appendChild(more);
}
