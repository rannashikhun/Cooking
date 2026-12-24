/* ---------- v16 (2026-12-24): most viewed picks, mobile brand, night mode, English ---------- */
function vPicks(cats) {
var box = $('#rs-side-picksbox'), ol = $('#rs-side-picks');
if (!box || !ol) return;
var pop = $$('#rs-pop-data li').map(function (li, i) {
return { url: li.getAttribute('data-url') || '', rank: i };
}).filter(function (p) { return p.url; });
function path(u) { try { return new URL(u, location.href).pathname; } catch (e) { return u; } }
vFeed({ max: 40 }).then(function (all) {
var rec = all.filter(function (p) { return p.kind === 'recipe' && p.img; });
if (!rec.length) return;
var byPath = {};
rec.forEach(function (p) { byPath[path(p.url)] = p; });
var pick = [], seen = {};
pop.forEach(function (q) {
var p = byPath[path(q.url)];
if (p && !seen[p.url] && pick.length < 5) { seen[p.url] = 1; pick.push(p); }
});
for (var j = 0; pick.length < 5 && j < rec.length; j++) if (!seen[rec[j].url]) { seen[rec[j].url] = 1; pick.push(rec[j]); }
ol.innerHTML = pick.map(function (p) {
return '<li><a href="' + esc(p.url) + '"><img loading="lazy" alt="" src="' + esc(p.img) + '"><span><strong>' + esc(p.title) + '</strong><small>' +
(p.premium ? '<span class="pr">\uD83D\uDC51 ' + esc(PREMIUM) + '</span>' : (p.time ? icon('clock') + esc(rsTime(p.time)) : esc(p.cat))) + '</small></span></a></li>';
}).join('');
box.hidden = false;
}).catch(function () {});
}
var RS_MOON = '<svg class="rs-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
var RS_SUN = '<svg class="rs-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>';
function rsIsEn() { return /(^|;\s*)googtrans=\/[a-z-]+\/en/.test(document.cookie); }
function rsSetLang(en) {
var host = location.hostname, dom = host.replace(/^www\./, '');
var v = en ? '/bn/en' : '', end = en ? '; path=/' : '; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
document.cookie = 'googtrans=' + v + end;
document.cookie = 'googtrans=' + v + end + '; domain=.' + dom;
document.cookie = 'googtrans=' + v + end + '; domain=' + host;
location.reload();
}
function rsTheme(dark, save) {
document.documentElement.classList.toggle('rs-dark', dark);
if (save) { try { localStorage.setItem('rs-theme', dark ? 'dark' : 'light'); } catch (e) {} }
$$('.rs-tg').forEach(function (b) {
b.innerHTML = dark ? RS_SUN : RS_MOON;
b.setAttribute('aria-label', dark ? '\u09A6\u09BF\u09A8\u09C7\u09B0 \u09AE\u09CB\u09A1' : '\u09B0\u09BE\u09A4\u09C7\u09B0 \u09AE\u09CB\u09A1');
});
}
function rsExtras() {
$$('.rs-header .rs-brand, .rs-drawer-top .rs-brand, .rs-footer .rs-brand').forEach(function (a) {
a.classList.add('notranslate');
a.setAttribute('translate', 'no');
var sp = $$('span', a).filter(function (s) { return !s.classList.contains('rs-logo') && !s.children.length; }).pop();
if (!sp) return;
var t = sp.textContent.trim(), k = t.indexOf(' ');
if (k < 1) return;
sp.innerHTML = '<b class="rs-b1">' + esc(t.slice(0, k)) + '</b> <b class="rs-b2">' + esc(t.slice(k + 1)) + '</b>';
});
var en = rsIsEn();
var sb = $('.rs-header [data-rs="search"]');
if (sb && !$('.rs-header .rs-tg')) {
var tg = el('button', 'rs-icon-btn rs-tg');
tg.type = 'button';
tg.addEventListener('click', function () { rsTheme(!document.documentElement.classList.contains('rs-dark'), true); });
var lg = el('button', 'rs-icon-btn rs-lg notranslate', '<span>' + (en ? '\u09AC\u09BE\u0982' : 'EN') + '</span>');
lg.type = 'button';
lg.setAttribute('translate', 'no');
lg.setAttribute('aria-label', en ? '\u09AC\u09BE\u0982\u09B2\u09BE' : 'English');
lg.addEventListener('click', function () { rsSetLang(!rsIsEn()); });
sb.parentNode.insertBefore(tg, sb);
sb.parentNode.insertBefore(lg, sb);
}
rsTheme(document.documentElement.classList.contains('rs-dark'), false);
if (en && !window.rsGtInit) {
var box = el('div');
box.id = 'rs-gt';
document.body.appendChild(box);
window.rsGtInit = function () {
try { new window.google.translate.TranslateElement({ pageLanguage: 'bn', includedLanguages: 'en', autoDisplay: false }, 'rs-gt'); } catch (e) {}
};
var s = document.createElement('script');
s.src = 'https://translate.google.com/translate_a/element.js?cb=rsGtInit';
s.async = true;
document.body.appendChild(s);
}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { try { rsExtras(); } catch (e) {} });
else { try { rsExtras(); } catch (e) {} }
