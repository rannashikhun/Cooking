/* v29 (2026-12-25): tip and blog reading pages: related posts as a grid like recipe pages (mobile 6, PC 6) + button below */
(function () {
var n = 0;
function run() {
var bc = document.body.classList;
if (!bc.contains('rs-read')) return n > 50;
var grid = document.querySelector('.rs-related .rs-grid.rs-rel-row'), more = grid && grid.querySelector('.rs-rel-more');
if (!more) return false;
var rel = grid.closest('.rs-related');
var href = more.getAttribute('href'), sm = more.querySelector('small'), b = more.querySelector('b');
var txt = (sm && sm.textContent.trim()) || (b && b.textContent.trim()) || '';
more.parentNode.removeChild(more);
var cards = grid.querySelectorAll('.rs-card');
for (var i = 6; i < cards.length; i++) grid.removeChild(cards[i]);
grid.classList.remove('rs-rel-row');
grid.classList.add('rs-rel-grid');
grid.scrollLeft = 0;
var nav = rel.querySelector('.rs-rel-nav');
if (nav) nav.parentNode.removeChild(nav);
if (!rel.querySelector('.rs-v-relmore')) {
var d = document.createElement('div');
d.className = 'rs-v-relmore';
var a = document.createElement('a');
a.href = href;
a.textContent = txt;
a.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>');
d.appendChild(a);
rel.appendChild(d);
}
bc.add('rs-v29');
return true;
}
function go() { var ok = false; try { ok = run(); } catch (e) { ok = true; } if (!ok && ++n < 200) setTimeout(go, 100); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
