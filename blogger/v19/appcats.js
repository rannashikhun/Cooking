/* v19 (2026-12-24): every app category (app Firestore, 18) is on the site, even before it has a recipe */
window.RS_APP_CATS = ["ভাত ও পোলাও", "মাংসের রেসিপি", "মাছের রেসিপি", "সবজি রেসিপি", "ডালের রেসিপি", "নাস্তা ও স্ন্যাক্স", "মিষ্টান্ন", "পানীয়", "চাইনিজ রেসিপি", "ডিমের রেসিপি", "পিঠা পুলি", "কেক ও বেকিং", "বিরিয়ানি ও খিচুড়ি", "ভর্তা ও ভাজি", "স্যুপ ও সালাদ", "রুটি ও পরোটা", "আচার ও চাটনি", "ফাস্ট ফুড"];
window.rsCatOrder = function (n) { var nf = function (s) { s = String(s || '').trim(); return s.normalize ? s.normalize('NFC') : s; }; n = nf(n); for (var i = 0; i < RS_APP_CATS.length; i++) if (nf(RS_APP_CATS[i]) === n) return i; return 999; };
function rsAddAppCats() {
var ul = document.querySelector('.rs-cat-list');
if (!ul || ul.getAttribute('data-app')) return;
ul.setAttribute('data-app', '1');
var have = {};
Array.prototype.forEach.call(ul.querySelectorAll('a'), function (a) { have[rsCatOrder(a.getAttribute('data-name') || a.textContent)] = 1; });
RS_APP_CATS.forEach(function (n, i) {
if (have[i]) return;
var li = document.createElement('li'), a = document.createElement('a');
a.setAttribute('data-name', n);
a.href = location.origin + '/search/label/' + encodeURIComponent(n) + '?max-results=12';
a.innerHTML = '<span class="rs-cat-ico"></span><span class="rs-cat-name"></span>';
a.lastChild.textContent = n;
li.appendChild(a); ul.appendChild(li);
});
}
