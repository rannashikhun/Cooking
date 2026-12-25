/* v25 (2026-12-25): tip and blog reading pages: summary, info chips, sub-headings, numbered points, end row */
(function () {
function q(s, r) { return (r || document).querySelector(s); }
function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function sv(p) { return '<svg class="rs-svg" viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>'; }
var IC = {
tag: sv('<path d="M3.5 12.5V4.5h8l9 9-8 8z"/><circle cx="8" cy="9" r="1.3"/>'),
clock: sv('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
user: sv('<circle cx="12" cy="8" r="3.6"/><path d="M5 20c1.2-3.6 4-5.4 7-5.4s5.8 1.8 7 5.4"/>'),
share: sv('<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1"/>'),
bulb: sv('<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>'),
pen: sv('<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>'),
list: sv('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>')
};
var NUM = /^\s*([\u09E6-\u09EF0-9]{1,2})\s*[.\u0964)]\s*/;
function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function txt(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
function isEmpty(p) { return !p.textContent.replace(/[\s\u00a0]/g, '') && !q('img,iframe,video', p); }
/* "heading<br>text" inside one paragraph -> [heading text, rest nodes] */
function splitHead(p) {
var n = p.firstChild;
while (n && n.nodeType === 3 && !n.nodeValue.trim()) n = n.nextSibling;
if (!n) return null;
var h = '';
if (n.nodeType === 3) h = n.nodeValue;
else if (/^(B|STRONG)$/.test(n.nodeName)) h = n.textContent;
else return null;
var br = n.nextSibling;
while (br && br.nodeType === 3 && !br.nodeValue.trim()) br = br.nextSibling;
if (!br || br.nodeName !== 'BR') return null;
h = h.trim();
if (h.length < 2 || h.length > 70 || /[\u0964.!?:]$/.test(h)) return null;
var rest = br.nextSibling;
var has = false;
for (var r = rest; r; r = r.nextSibling) if ((r.textContent || '').trim()) { has = true; break; }
if (!has) return null;
return { h: h, first: n, br: br };
}
function run() {
var b = document.body;
if (!b || !b.classList.contains('is-post') || !b.classList.contains('is-art')) return true;
var post = q('.rs-post.rs-art');
if (!post) return false;
var sheet = q('.rs-sheet', post), head = sheet && q('.rs-post-head', sheet), content = sheet && q('.rs-art-body', sheet);
if (!sheet || !head || !content) return false;
if (post.getAttribute('data-v25')) return true;
post.setAttribute('data-v25', '1');
var inner = q('[data-rs-type]', content);
var kind = post.getAttribute('data-kind');
if (kind !== 'tip' && kind !== 'blog') kind = inner && inner.getAttribute('data-rs-type') === 'blog' ? 'blog' : 'tip';
b.classList.add('rs-read', 'rs-read-' + kind);
var title = q('.rs-title', head);
/* summary -> lead under the title */
var sum = q('.rs-post-summary', content);
if (sum) {
if (sum.textContent.trim() && !q('.rs-lead', head)) {
var lead = el('p', 'rs-lead');
while (sum.firstChild) lead.appendChild(sum.firstChild);
if (title && title.nextSibling) head.insertBefore(lead, title.nextSibling); else head.appendChild(lead);
}
sum.remove();
}
/* info list -> small chips */
var meta = q('.rs-post-meta', content);
if (meta) {
var chips = [];
qa('li', meta).forEach(function (li) {
var k = li.getAttribute('data-key') || '';
var v = q('.rs-v', li);
var val = v ? v.textContent.trim() : li.textContent.replace(/^[^:]*:/, '').trim();
if (!val) return;
var ic = k === 'readTime' ? IC.clock : (/author/i.test(k) ? IC.user : IC.tag);
chips.push('<span class="rs-rchip">' + ic + txt(val) + '</span>');
});
if (chips.length && !q('.rs-ichips', head)) head.appendChild(el('div', 'rs-rchips', chips.join('')));
meta.remove();
}
if (q('.rs-hero', post)) qa('.rs-post-cover', content).forEach(function (i) { i.remove(); });
var body = q('.rs-post-body', content) || content;
qa(':scope > p', body).forEach(function (p) { if (isEmpty(p)) p.remove(); });
/* numbered points -> cards */
var kids = Array.prototype.slice.call(body.children), list = null;
kids.forEach(function (p) {
var m = p.nodeName === 'P' && NUM.exec(p.textContent);
if (!m) { list = null; return; }
var t = p.firstChild;
while (t && t.nodeType !== 3) t = t.firstChild;
if (!t || !NUM.test(t.nodeValue)) { list = null; return; }
t.nodeValue = t.nodeValue.replace(NUM, '');
if (!list) { list = el('ol', 'rs-steps'); body.insertBefore(list, p); }
var li = el('li'), st = el('div', 'rs-st');
li.appendChild(el('span', 'rs-sn', txt(m[1])));
var sh = splitHead(p);
if (sh) {
st.appendChild(el('span', 'rs-stt', txt(sh.h)));
sh.first.remove();
sh.br.remove();
}
while (p.firstChild) st.appendChild(p.firstChild);
if (!sh) {
var t2 = st.firstChild;
var m2 = t2 && t2.nodeType === 3 && /^([^:\u0964.!?]{2,32}):\s+/.exec(t2.nodeValue);
if (m2) {
st.insertBefore(el('strong', 'rs-stl', txt(m2[1] + ':')), t2);
t2.nodeValue = ' ' + t2.nodeValue.slice(m2[0].length);
}
}
li.appendChild(st);
list.appendChild(li);
p.remove();
});
/* "heading<br>text" paragraphs -> sub-heading + paragraph */
qa(':scope > p', body).forEach(function (p) {
var sh = splitHead(p);
if (!sh) return;
var h = el('h2', 'rs-sh', txt(sh.h));
sh.first.remove();
sh.br.remove();
body.insertBefore(h, p);
});
var first = body.firstElementChild;
if (first && first.nodeName === 'P') first.classList.add('rs-intro');
var last = body.lastElementChild;
if (last && last.nodeName === 'P' && last.previousElementSibling && last.previousElementSibling.classList.contains('rs-steps')) last.classList.add('rs-wrapup');
/* end row: all posts + share */
var kick = q('.rs-kicker', head);
var listUrl = kick ? kick.getAttribute('href') : '/';
var end = el('div', 'rs-endrow', '<span class="t">' + (kind === 'blog' ? '\u09b2\u09c7\u0996\u09be\u099f\u09bf \u09ad\u09be\u09b2\u09cb \u09b2\u09be\u0997\u09b2\u09c7 \u09b6\u09c7\u09df\u09be\u09b0 \u0995\u09b0\u09c1\u09a8' : '\u099f\u09bf\u09aa\u09b8\u099f\u09bf \u0995\u09be\u099c\u09c7 \u09b2\u09be\u0997\u09b2\u09c7 \u09b6\u09c7\u09df\u09be\u09b0 \u0995\u09b0\u09c1\u09a8') + '</span><span class="b"></span>');
var bx = q('.b', end);
var sb = q('.rs-share');
if (sb) {
var bt = el('button', '', IC.share + '\u09b6\u09c7\u09df\u09be\u09b0 \u0995\u09b0\u09c1\u09a8');
bt.type = 'button';
bt.addEventListener('click', function () { sb.click(); });
bx.appendChild(bt);
}
var a = el('a', '', IC.list + (kind === 'blog' ? '\u09b8\u09ac \u09b2\u09c7\u0996\u09be' : '\u09b8\u09ac \u099f\u09bf\u09aa\u09b8'));
a.href = listUrl;
bx.appendChild(a);
content.parentNode.insertBefore(end, content.nextSibling);
/* reading progress */
var bar = el('div', 'rs-rprog', '<i></i>'), bi = bar.firstChild;
b.appendChild(bar);
var tick = false;
function prog() {
tick = false;
var r = sheet.getBoundingClientRect(), tot = r.height - window.innerHeight * 0.6;
var v = tot > 0 ? Math.min(1, Math.max(0, -r.top / tot)) : 1;
bi.style.width = (v * 100).toFixed(1) + '%';
}
window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(prog); } }, { passive: true });
prog();
/* more posts: whole rows only */
var rel = q('.rs-related', post);
if (rel) {
var fix = function () {
var g = q('.rs-grid', rel);
if (!g || !g.children.length) return false;
rel.setAttribute('data-n', g.children.length);
qa('.rs-card-img', g).forEach(function (im) {
if (q('img', im) || q('.rs-ph', im)) return;
var bk = q('.rs-badge.blog', im) ? 'blog' : 'tip';
im.classList.add('rs-noimg', bk);
im.appendChild(el('span', 'rs-ph', bk === 'blog' ? IC.pen : IC.bulb));
});
return true;
};
if (!fix() && window.MutationObserver) {
var mo = new MutationObserver(function () { if (fix()) mo.disconnect(); });
mo.observe(rel, { childList: true, subtree: true });
setTimeout(function () { mo.disconnect(); }, 20000);
}
}
return true;
}
var tries = 0;
function go() { var ok = false; try { ok = run(); } catch (e) { ok = true; } if (!ok && ++tries < 60) setTimeout(go, 100); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
