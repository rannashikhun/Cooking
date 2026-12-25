/* v26 (2026-12-25): tip and blog reading pages: full layout (small header picture, PC sidebar) */
(function () {
var TIP = '\u099f\u09bf\u09aa\u09b8', BLOG = '\u09ac\u09cd\u09b2\u0997';
function q(s, r) { return (r || document).querySelector(s); }
function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function bn(n) { return String(n).replace(/\d/g, function (d) { return '\u09e6\u09e7\u09e8\u09e9\u09ea\u09eb\u09ec\u09ed\u09ee\u09ef'.charAt(+d); }); }
var IC = {
list: '<svg class="rs-svg" viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>',
grid: '<svg class="rs-svg" viewBox="0 0 24 24"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/></svg>',
bulb: '<svg class="rs-svg" viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
pen: '<svg class="rs-svg" viewBox="0 0 24 24"><path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20z"/></svg>',
clock: '<svg class="rs-svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>'
};
function run() {
var bc = document.body.classList;
if (!bc.contains('rs-read')) return !(bc.contains('is-post') && bc.contains('is-art'));
var post = q('.rs-post.rs-art');
if (!post || post.getAttribute('data-v26')) return true;
var grid = q('.rs-post-grid', post), main = q('.rs-post-main', post), sheet = q('.rs-sheet', post), head = sheet && q('.rs-post-head', sheet);
if (!grid || !main || !sheet || !head) return false;
post.setAttribute('data-v26', '1');
var kind = document.body.classList.contains('rs-read-blog') ? 'blog' : 'tip';
document.body.classList.add('rs-v26');
/* 1. header: text left, picture right (PC); picture on top inside the card (mobile) */
var hero = q('.rs-hero', main);
var txt = el('div', 'rs-rh-txt');
while (head.firstChild) txt.appendChild(head.firstChild);
head.appendChild(txt);
if (hero && q('img', hero)) {
var pic = el('div', 'rs-rh-pic');
pic.appendChild(hero);
head.appendChild(pic);
head.classList.add('rs-rh-has');
}
/* 2. sidebar (PC) */
var kick = q('.rs-kicker', head), listHref = kick ? kick.getAttribute('href') : '/search/label/' + encodeURIComponent(kind === 'blog' ? BLOG : TIP);
var side = el('aside', 'rs-rside');
grid.appendChild(side);
grid.classList.add('rs-rgrid');
/* 2a. contents */
var items = [];
qa('.rs-art-body h2.rs-sh', sheet).forEach(function (h) { items.push([h, h.textContent.trim()]); });
if (!items.length) qa('.rs-art-body ol.rs-steps > li', sheet).forEach(function (li) {
var lab = q('.rs-stl, .rs-stt', li), t = (lab ? lab.textContent : (q('.rs-st', li) || li).textContent).trim().replace(/[:\u0983]\s*$/, '');
if (!lab) { var s1 = t.split(/[\u0964.!?]/)[0].trim(); if (s1.length >= 8 && s1.length <= 48) t = s1; else { var w = t.split(/\s+/); t = w.slice(0, 6).join(' ') + (w.length > 6 ? '\u2026' : ''); } }
items.push([li, t]);
});
var toc = null;
if (items.length >= 2) {
toc = el('div', 'rs-rw rs-rtoc', '<div class="rs-rw-t">' + IC.list + '\u098f\u0987 \u09b2\u09c7\u0996\u09be\u09df \u09af\u09be \u0986\u099b\u09c7</div>');
var ol = el('ol');
items.forEach(function (it, i) {
var a = el('a', null, '<span class="n">' + bn(i + 1) + '</span><span class="x">' + esc(it[1]) + '</span>');
a.href = '#';
a.addEventListener('click', function (e) { e.preventDefault(); var y = it[0].getBoundingClientRect().top + window.pageYOffset - 96; window.scrollTo({ top: y, behavior: 'smooth' }); });
var li = el('li'); li.appendChild(a); ol.appendChild(li); it.push(a);
});
toc.appendChild(ol);
side.appendChild(toc);
var tick = false;
var mark = function () { tick = false; var cur = -1; items.forEach(function (it, i) { if (it[0].getBoundingClientRect().top < 140) cur = i; }); items.forEach(function (it, i) { it[2].classList.toggle('on', i === cur); }); };
window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(mark); } }, { passive: true });
}
/* 2b. newest posts + categories, from the feed */
var newW = el('div', 'rs-rw rs-rnew', '<div class="rs-rw-t">' + (kind === 'blog' ? IC.pen + '\u09a8\u09a4\u09c1\u09a8 \u09b2\u09c7\u0996\u09be' : IC.bulb + '\u09a8\u09a4\u09c1\u09a8 \u099f\u09bf\u09aa\u09b8') + '</div><div class="rs-rnew-l"></div><a class="rs-rw-more" href="' + esc(listHref) + '">' + (kind === 'blog' ? '\u09b8\u09ac \u09b2\u09c7\u0996\u09be \u09a6\u09c7\u0996\u09c1\u09a8' : '\u09b8\u09ac \u099f\u09bf\u09aa\u09b8 \u09a6\u09c7\u0996\u09c1\u09a8') + ' \u203a</a>');
var catW = el('div', 'rs-rw rs-rcat', '<div class="rs-rw-t">' + IC.grid + (kind === 'blog' ? '\u09ac\u09cd\u09b2\u0997\u09c7\u09b0 \u09ac\u09bf\u09ad\u09be\u0997' : '\u099f\u09bf\u09aa\u09b8\u09c7\u09b0 \u09ac\u09bf\u09ad\u09be\u0997') + '</div><div class="rs-rcat-l"></div>');
newW.style.display = 'none'; catW.style.display = 'none';
side.appendChild(newW); side.appendChild(catW);
/* 2c. app card */
var app = el('button', 'rs-side-app rs-rapp', '<b>\u09b0\u09be\u09a8\u09cd\u09a8\u09be \u09b6\u09bf\u0996\u09c1\u09a8 \u0985\u09cd\u09af\u09be\u09aa</b><small>\u0986\u09b0\u0993 \u09b0\u09c7\u09b8\u09bf\u09aa\u09bf \u0986\u09b0 \u09aa\u09cd\u09b0\u09bf\u09ae\u09bf\u09df\u09be\u09ae \u09b0\u09c7\u09b8\u09bf\u09aa\u09bf \u09aa\u09c7\u09a4\u09c7 \u0985\u09cd\u09af\u09be\u09aa\u099f\u09bf \u09a1\u09be\u0989\u09a8\u09b2\u09cb\u09a1 \u0995\u09b0\u09c7 \u09a8\u09bf\u09a8\u0964</small><span>\u0985\u09cd\u09af\u09be\u09aa \u09a1\u09be\u0989\u09a8\u09b2\u09cb\u09a1</span>');
app.type = 'button'; app.setAttribute('data-rs', 'app');
app.addEventListener('click', function (e) { var c = q('.rs-app-cta') || q('.rs-drawer-app'); if (c) { e.preventDefault(); e.stopPropagation(); c.click(); } });
side.appendChild(app);
/* keep the sidebar in view while reading, when it fits the screen */
var fit = function () {
var hh = 82, h = side.offsetHeight, vh = window.innerHeight;
side.classList.add('rs-stick');
side.style.top = (h + hh + 20 <= vh ? hh : vh - h - 20) + 'px';
};
window.addEventListener('resize', fit);
var here = location.pathname;
var label = kind === 'blog' ? BLOG : TIP;
var x = new XMLHttpRequest();
x.open('GET', '/feeds/posts/default/-/' + encodeURIComponent(label) + '?alt=json&max-results=60');
x.onload = function () {
var es = [];
try { es = JSON.parse(x.responseText).feed.entry || []; } catch (e) { return; }
var cats = {}, order = [], list = [];
es.forEach(function (en) {
var href = '', i;
for (i = 0; i < (en.link || []).length; i++) if (en.link[i].rel === 'alternate') href = en.link[i].href;
var c = (en.content && en.content.$t) || (en.summary && en.summary.$t) || '';
var m = /data-key=["']category["'][\s\S]*?class=["']rs-v["']>([^<]+)</.exec(c);
var rt = /data-key=["']readTime["'][\s\S]*?class=["']rs-v["']>([^<]+)</.exec(c);
var cat = m ? m[1].trim() : '';
if (cat) { if (!cats[cat]) { cats[cat] = 0; order.push(cat); } cats[cat]++; }
var img = en.media$thumbnail ? en.media$thumbnail.url : '';
if (!img) { var im = /<img[^>]+src=["']([^"']+)["']/.exec(c); if (im) img = im[1]; }
if (img) img = img.replace(/\/s\d+(-c)?\//, '/w160-h160-c/').replace(/=s\d+(-c)?$/, '=w160-h160-c');
var path = href.replace(/^https?:\/\/[^\/]+/, '').split('?')[0];
if (path && path !== here) list.push({ href: href, t: (en.title && en.title.$t) || '', img: img, rt: rt ? rt[1].trim() : '' });
});
if (list.length) {
q('.rs-rnew-l', newW).innerHTML = list.slice(0, 4).map(function (p) {
return '<a class="rs-rn" href="' + esc(p.href) + '"><span class="rs-rn-i' + (p.img ? '' : ' rs-noimg ' + kind) + '">' + (p.img ? '<img alt="" loading="lazy" src="' + esc(p.img) + '"/>' : (kind === 'blog' ? IC.pen : IC.bulb)) + '</span><span class="rs-rn-b"><b>' + esc(p.t) + '</b>' + (p.rt ? '<small>' + IC.clock + esc(p.rt) + '</small>' : '') + '</span></a>';
}).join('');
newW.style.display = '';
}
if (order.length) {
order.sort(function (a, b) { return cats[b] - cats[a]; });
q('.rs-rcat-l', catW).innerHTML = order.map(function (n) {
return '<a href="' + esc(listHref + (listHref.indexOf('?') < 0 ? '?' : '&') + 'cat=' + encodeURIComponent(n)) + '">' + esc(n) + '<b>' + bn(cats[n]) + '</b></a>';
}).join('');
catW.style.display = '';
}
fit();
};
x.send();
if (window.ResizeObserver) new ResizeObserver(function () { fit(); }).observe(side);
fit();
return true;
}
var tries = 0;
function go() { var ok = false; try { ok = run(); } catch (e) { ok = true; } if (!ok && ++tries < 80) setTimeout(go, 100); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
