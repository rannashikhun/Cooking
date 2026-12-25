/* v27 (2026-12-25): tip and blog reading pages: related posts row (10 posts, arrows on PC) */
(function () {
var TIP = '\u099f\u09bf\u09aa\u09b8', BLOG = '\u09ac\u09cd\u09b2\u0997';
function q(s, r) { return (r || document).querySelector(s); }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
var SV = function (p) { return '<svg class="rs-svg" viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>'; };
var BADGE = {
tip: SV('<path d="M9 18h6M10 21h4"></path><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"></path>') + TIP,
blog: SV('<path d="M4 20l4-1 11-11-3-3L5 16z"></path><path d="M14 6l3 3"></path>') + BLOG
};
var PH = {
tip: SV('<path d="M9.5 18h5M10.5 21h3"></path><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"></path>'),
blog: SV('<path d="M4 20l4-1 11-11-3-3L5 16z"></path><path d="M14 6l3 3"></path>')
};
var CLOCK = SV('<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>');
var GO = SV('<path d="M9 6l6 6-6 6"></path>');
var AR = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
function card(p, kind) {
var img = p.img ? '<a class="rs-card-img" tabindex="-1" href="' + esc(p.href) + '"><img loading="lazy" src="' + esc(p.img) + '" alt="' + esc(p.t) + '"><span class="rs-badge ' + kind + '">' + BADGE[kind] + '</span></a>'
: '<a class="rs-card-img rs-noimg ' + kind + '" tabindex="-1" href="' + esc(p.href) + '"><span class="rs-badge ' + kind + '">' + BADGE[kind] + '</span><span class="rs-ph">' + PH[kind] + '</span></a>';
return '<article class="rs-card is-art">' + img + '<div class="rs-card-body"><h3><a href="' + esc(p.href) + '">' + esc(p.t) + '</a></h3><div class="rs-card-meta">' + (p.rt ? '<span>' + CLOCK + esc(p.rt) + '</span>' : '') + (p.cat ? '<span class="rs-art-cat">' + esc(p.cat) + '</span>' : '') + '</div></div><span class="rs-card-go">' + GO + '</span></article>';
}
var done = false, tries = 0;
function run() {
var bc = document.body.classList;
if (!bc.contains('rs-read')) return !(bc.contains('is-post') && bc.contains('is-art'));
var rel = q('.rs-related'), grid = rel && q('.rs-grid', rel);
if (!grid) return false;
/* wait for the page's own related posts (up to ~4 s) so ours are not overwritten */
if ((rel.hidden || !grid.children.length) && tries < 40) return false;
if (done) return true;
done = true;
var kind = bc.contains('rs-read-blog') ? 'blog' : 'tip';
bc.add('rs-v27');
var title = q('.rs-sec-title', rel);
if (title && kind === 'blog') {
for (var n = title.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.nodeValue.indexOf('\u0986\u09b0\u0993 \u09b2\u09c7\u0996\u09be') >= 0) n.nodeValue = n.nodeValue.replace('\u0986\u09b0\u0993 \u09b2\u09c7\u0996\u09be', '\u0986\u09b0\u0993 \u09aa\u09cb\u09b8\u09cd\u099f');
}
var here = location.pathname;
var x = new XMLHttpRequest();
x.open('GET', '/feeds/posts/default/-/' + encodeURIComponent(kind === 'blog' ? BLOG : TIP) + '?alt=json&max-results=40');
x.onload = function () {
var es = [];
try { es = JSON.parse(x.responseText).feed.entry || []; } catch (e) { return; }
var list = [], cur = '';
es.forEach(function (en) {
var href = '', i;
for (i = 0; i < (en.link || []).length; i++) if (en.link[i].rel === 'alternate') href = en.link[i].href;
var path = href.replace(/^https?:\/\/[^\/]+/, '').split('?')[0];
var c = (en.content && en.content.$t) || (en.summary && en.summary.$t) || '';
var m = /data-key=["']category["'][\s\S]*?class=["']rs-v["']>([^<]+)</.exec(c);
if (path === here) { if (m) cur = m[1].trim(); return; }
if (!path) return;
var rt = /data-key=["']readTime["'][\s\S]*?class=["']rs-v["']>([^<]+)</.exec(c);
var img = en.media$thumbnail ? en.media$thumbnail.url : '';
if (!img) { var im = /<img[^>]+src=["']([^"']+)["']/.exec(c); if (im) img = im[1]; }
if (img) img = img.replace(/\/s\d+(-c)?\//, '/w640-h360-c/').replace(/=s\d+(-c)?$/, '=w640-h360-c');
list.push({ href: href, t: (en.title && en.title.$t) || '', img: img, rt: rt ? rt[1].trim() : '', cat: m ? m[1].trim() : '' });
});
if (cur) list = list.filter(function (p) { return p.cat === cur; }).concat(list.filter(function (p) { return p.cat !== cur; }));
list = list.slice(0, 10);
if (!list.length) return;
var kick = q('.rs-kicker'), lh = kick ? kick.getAttribute('href') : '/search/label/' + encodeURIComponent(kind === 'blog' ? BLOG : TIP);
var moreHref = cur ? lh + (lh.indexOf('?') < 0 ? '?' : '&') + 'cat=' + encodeURIComponent(cur) : lh;
var moreTxt = kind === 'blog' ? '\u0986\u09b0\u0993 \u09aa\u09cb\u09b8\u09cd\u099f \u09a6\u09c7\u0996\u09c1\u09a8' : '\u0986\u09b0\u0993 \u099f\u09bf\u09aa\u09b8 \u09a6\u09c7\u0996\u09c1\u09a8';
var moreSub = cur ? esc(cur) + ' \u09ac\u09bf\u09ad\u09be\u0997\u09c7\u09b0 \u09b8\u09ac ' + (kind === 'blog' ? '\u09aa\u09cb\u09b8\u09cd\u099f' : '\u099f\u09bf\u09aa\u09b8') : (kind === 'blog' ? '\u09b8\u09ac \u09aa\u09cb\u09b8\u09cd\u099f' : '\u09b8\u09ac \u099f\u09bf\u09aa\u09b8');
grid.innerHTML = list.map(function (p) { return card(p, kind); }).join('') + '<a class="rs-rel-more ' + kind + '" href="' + esc(moreHref) + '"><span class="i">' + AR('M5 12h14M13 6l6 6-6 6') + '</span><b>' + moreTxt + '</b><small>' + moreSub + '</small></a>';
grid.classList.add('rs-rel-row');
rel.hidden = false;
if (title && !q('.rs-rel-nav', title)) {
var nav = document.createElement('span');
nav.className = 'rs-rel-nav';
nav.innerHTML = '<button type="button" class="p" aria-label="\u0986\u0997\u09c7\u09b0">' + AR('M15 6l-6 6 6 6') + '</button><button type="button" class="n" aria-label="\u09aa\u09b0\u09c7\u09b0">' + AR('M9 6l6 6-6 6') + '</button>';
title.appendChild(nav);
var bp = q('.p', nav), bn = q('.n', nav);
var step = function (d) { var c0 = grid.children[0], w = c0 ? c0.getBoundingClientRect().width + 16 : grid.clientWidth, k = Math.max(1, Math.floor((grid.clientWidth + 16) / w)); grid.scrollBy({ left: d * k * w, behavior: 'smooth' }); };
bp.addEventListener('click', function () { step(-1); });
bn.addEventListener('click', function () { step(1); });
var upd = function () { var max = grid.scrollWidth - grid.clientWidth - 2; bp.disabled = grid.scrollLeft <= 2; bn.disabled = grid.scrollLeft >= max; };
grid.addEventListener('scroll', function () { requestAnimationFrame(upd); }, { passive: true });
window.addEventListener('resize', upd);
upd(); setTimeout(upd, 300);
}
};
x.send();
return true;
}
function go() { var ok = false; try { ok = run(); } catch (e) { ok = true; } if (!ok && ++tries < 120) setTimeout(go, 100); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
