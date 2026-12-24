/* v23 (2026-12-24) edits. window.rsV23(t) returns the edited text; throws if any anchor is not found exactly once. */
window.rsV23Css =
"/* v23 (2026-12-24): mobile menu tips/blog tabs above categories; PC home premium carousel with arrows */\n" +
".rs-dtabs{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:2px 0 4px}\n" +
".rs-dtab{display:flex;align-items:center;justify-content:center;gap:8px;padding:11px 8px;border-radius:14px;border:1px solid #F0DDC2;background:#FFF6E9;color:#5A3A1A;font-size:15px;font-weight:700;text-decoration:none;line-height:1.2}\n" +
".rs-dtab i{font-style:normal;font-size:18px;line-height:1}\n" +
".rs-dtab.blog{background:#F4F0FB;border-color:#DED5F0;color:#4B3486}\n" +
".rs-dtab.on{background:var(--rs-primary);border-color:var(--rs-primary);color:#fff}\n" +
".rs-dtab.blog.on{background:#4B3486;border-color:#4B3486;color:#fff}\n" +
"html.rs-dark .rs-dtab{background:#302B26;border-color:#433B33;color:#E9E1D6}\n" +
"html.rs-dark .rs-dtab.on{background:var(--rs-primary);border-color:var(--rs-primary);color:#fff}\n" +
"html.rs-dark .rs-dtab.blog.on{background:#4B3486;border-color:#4B3486}\n" +
".rs-pcar-arr{display:none}\n" +
"@media (min-width:1024px){\n" +
".rs-pcar{position:relative}\n" +
".rs-pcar-vp{overflow:hidden;padding:6px 6px 14px;margin:-6px -6px 16px}\n" +
".rs-pcar-vp>.rs-row{overflow:visible;margin-bottom:0;padding-bottom:0;gap:16px;scrollbar-width:none}\n" +
".rs-pcar-vp>.rs-row>.rs-card{width:calc((100% - 32px) / 3)}\n" +
".rs-pcar-arr{display:inline-flex;position:absolute;top:38%;z-index:3;width:46px;height:46px;margin-top:-23px;border-radius:50%;border:0;background:#fff;color:#5A3A1A;align-items:center;justify-content:center;cursor:pointer;padding:0;box-shadow:0 6px 18px rgba(0,0,0,.28);transition:transform .15s}\n" +
".rs-pcar-arr:hover{transform:scale(1.08)}\n" +
".rs-pcar-arr svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}\n" +
".rs-pcar-arr.prev{left:-20px}\n" +
".rs-pcar-arr.next{right:-20px}\n" +
"html.rs-dark .rs-pcar-arr{background:#302B26;color:#F4A261}\n" +
"}\n" +
"/* v23 end */\n";

window.rsV23Js =
"<script>//<![CDATA[\n" +
"/* v23 (2026-12-24): mobile menu tips/blog tabs above categories; PC home premium carousel (up to 10, arrows, random start, turns by itself) */\n" +
"(function () {\n" +
"function q(s, r) { return (r || document).querySelector(s); }\n" +
"function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }\n" +
"function path(u) { try { return decodeURIComponent(new URL(u, location.href).pathname); } catch (e) { return ''; } }\n" +
"function drawerTabs() {\n" +
"var body = q('.rs-drawer-body'), list = q('.rs-drawer .rs-read-list');\n" +
"if (!body || !list || q('.rs-dtabs', body)) return;\n" +
"var links = qa('a', list);\n" +
"if (!links.length) return;\n" +
"var catH = null;\n" +
"qa('h4', body).forEach(function (h) { if (!catH && h.textContent.trim() === 'ক্যাটাগরি') catH = h; });\n" +
"var here = decodeURIComponent(location.pathname);\n" +
"var nav = document.createElement('nav');\n" +
"nav.className = 'rs-dtabs';\n" +
"nav.setAttribute('aria-label', 'টিপস ও ব্লগ');\n" +
"links.forEach(function (a) {\n" +
"var p = path(a.href), blog = /ব্লগ/.test(p);\n" +
"var t = document.createElement('a');\n" +
"t.href = a.href;\n" +
"t.className = 'rs-dtab ' + (blog ? 'blog' : 'tip') + (p === here ? ' on' : '');\n" +
"t.innerHTML = '<i>' + (blog ? '📝' : '💡') + '</i><span>' + (blog ? 'ব্লগ' : 'টিপস') + '</span>';\n" +
"nav.appendChild(t);\n" +
"});\n" +
"if (catH) body.insertBefore(nav, catH); else body.insertBefore(nav, list);\n" +
"var h = list.previousElementSibling;\n" +
"if (h && h.tagName === 'H4' && h.textContent.trim() === 'পড়ুন') h.parentNode.removeChild(h);\n" +
"list.parentNode.removeChild(list);\n" +
"}\n" +
"var ARR = '<svg viewBox=\"0 0 24 24\"><path d=\"M9 5l7 7-7 7\"/></svg>';\n" +
"function premCarousel() {\n" +
"var row = q('#rs-premium-row');\n" +
"if (!row || row.getAttribute('data-v23') || !window.matchMedia('(min-width:1024px)').matches) return;\n" +
"var cards = qa('.rs-card', row);\n" +
"if (cards.length < 4) return;\n" +
"row.setAttribute('data-v23', '1');\n" +
"var off = Math.floor(Math.random() * cards.length);\n" +
"for (var i = 0; i < off; i++) row.appendChild(row.firstElementChild);\n" +
"var box = document.createElement('div');\n" +
"box.className = 'rs-pcar';\n" +
"var vp = document.createElement('div');\n" +
"vp.className = 'rs-pcar-vp';\n" +
"row.parentNode.insertBefore(box, row);\n" +
"box.appendChild(vp);\n" +
"vp.appendChild(row);\n" +
"box.insertAdjacentHTML('beforeend', '<button type=\"button\" class=\"rs-pcar-arr prev\" aria-label=\"আগের প্রিমিয়াম রেসিপি\"><svg viewBox=\"0 0 24 24\"><path d=\"M15 5l-7 7 7 7\"/></svg></button><button type=\"button\" class=\"rs-pcar-arr next\" aria-label=\"পরের প্রিমিয়াম রেসিপি\">' + ARR + '</button>');\n" +
"var busy = false, hold = false;\n" +
"function stepW() { var c = row.firstElementChild; return c ? c.getBoundingClientRect().width + 16 : 0; }\n" +
"function go(dir) {\n" +
"if (busy || !window.matchMedia('(min-width:1024px)').matches) return;\n" +
"var w = stepW();\n" +
"if (!w) return;\n" +
"busy = true;\n" +
"var done = function () {\n" +
"row.removeEventListener('transitionend', done);\n" +
"clearTimeout(tm);\n" +
"row.style.transition = 'none';\n" +
"if (dir > 0) { row.appendChild(row.firstElementChild); row.style.transform = 'none'; }\n" +
"busy = false;\n" +
"};\n" +
"if (dir < 0) {\n" +
"row.style.transition = 'none';\n" +
"row.insertBefore(row.lastElementChild, row.firstElementChild);\n" +
"row.style.transform = 'translateX(' + (-w) + 'px)';\n" +
"void row.offsetWidth;\n" +
"}\n" +
"row.addEventListener('transitionend', done);\n" +
"var tm = setTimeout(done, 900);\n" +
"row.style.transition = 'transform .5s ease';\n" +
"row.style.transform = dir > 0 ? 'translateX(' + (-w) + 'px)' : 'none';\n" +
"}\n" +
"q('.rs-pcar-arr.prev', box).addEventListener('click', function () { go(-1); });\n" +
"q('.rs-pcar-arr.next', box).addEventListener('click', function () { go(1); });\n" +
"box.addEventListener('mouseenter', function () { hold = true; });\n" +
"box.addEventListener('mouseleave', function () { hold = false; });\n" +
"box.addEventListener('focusin', function () { hold = true; });\n" +
"box.addEventListener('focusout', function () { hold = false; });\n" +
"setInterval(function () {\n" +
"if (hold || document.hidden) return;\n" +
"var r = box.getBoundingClientRect();\n" +
"if (r.bottom < 0 || r.top > window.innerHeight) return;\n" +
"go(1);\n" +
"}, 5000);\n" +
"}\n" +
"function start() {\n" +
"drawerTabs();\n" +
"premCarousel();\n" +
"var row = q('#rs-premium-row');\n" +
"if (row && !row.getAttribute('data-v23') && window.MutationObserver) {\n" +
"var mo = new MutationObserver(function () { premCarousel(); if (row.getAttribute('data-v23')) mo.disconnect(); });\n" +
"mo.observe(row, { childList: true });\n" +
"}\n" +
"}\n" +
"if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();\n" +
"})();\n" +
"//]]></script>\n";

window.rsV23 = function (t) {
function rep(a, b) {
var i = t.indexOf(a);
if (i < 0 || t.indexOf(a, i + 1) >= 0) throw new Error('anchor count != 1: ' + a.slice(0, 40));
t = t.slice(0, i) + b + t.slice(i + a.length);
}
rep("/* v22 end */\n", "/* v22 end */\n" + window.rsV23Css);
rep("</body>", window.rsV23Js + "</body>");
return t;
};
