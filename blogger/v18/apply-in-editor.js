var cm=document.querySelector('.CodeMirror').CodeMirror;
var t=cm.getValue(); var orig=localStorage.getItem('rs-theme-backup-v17-before-v18');
if (t!==orig) throw new Error('editor differs from backup');
function cnt(s){return t.split(s).length-1}
var NEW_ICON=String.raw`function catIcon(name) {
var nf = function (s) { s = String(s || ''); return s.normalize ? s.normalize('NFC') : s; };
var n = nf(name).toLowerCase();
var map = [
['কেক|কাপকেক|পেস্ট্রি|\\bcakes?\\b', '🎂'], ['পিঠা|পুলি|\\bpitha', '🥮'], ['বিস্কুট|কুকি|\\bcookie|\\bbiscuit', '🍪'],
['আইসক্রিম|আইস ক্রিম|কুলফি|\\bice ?cream', '🍨'], ['ডিম|\\beggs?\\b', '🍳'], ['চিংড়ি|চিংড়ী|\\bprawn|\\bshrimp', '🦐'], ['কাঁকড়া|\\bcrab', '🦀'],
['মাছ|ইলিশ|রুই|শুটকি|শুঁটকি|\\bfish', '🐟'], ['মুরগি|মুরগী|চিকেন|\\bchicken', '🍗'],
['মাংস|গরু|খাসি|বিফ|মাটন|কাবাব|কোফতা|\\bbeef|\\bmutton|\\bmeat|\\bkabab|\\bkebab', '🍖'],
['বিরিয়ানি|বিরিয়ানী|তেহারি|তেহারী|কাচ্চি|পোলাও|\\bbiryani|\\bpolao', '🍛'], ['ভাত|খিচুড়ি|খিচুড়ী|\\brice\\b', '🍚'],
['পিৎজা|পিজা|পিজ্জা|\\bpizza', '🍕'], ['বার্গার|\\bburger', '🍔'], ['স্যান্ডউইচ|\\bsandwich', '🥪'],
['পাস্তা|ম্যাকারনি|\\bpasta', '🍝'], ['চাইনিজ|থাই|\\bchinese|\\bthai\\b', '🥡'], ['নুডলস|নুডুলস|\\bnoodle', '🍜'], ['ফাস্ট ?ফুড|\\bfast ?food', '🍟'],
['স্যুপ|সুপ|\\bsoup', '🍲'], ['সালাদ|\\bsalad', '🥗'], ['আচার|চাটনি|\\bpickle|\\bchutney', '🥫'],
['রুটি|পরোটা|নান|লুচি|আটা|\\broti|\\bparatha', '🫓'],
['নাস্তা|স্ন্যাক|সিঙ্গারা|সমুচা|কচুরি|পাকোড়া|পিয়াজু|পেঁয়াজু|চপ|বড়া|\\bsnack|\\bnasta', '🥟'],
['মিষ্টি|মিষ্টান্ন|ডেজার্ট|পায়েস|পুডিং|ফিরনি|সেমাই|হালুয়া|জর্দা|\\bdessert|\\bsweet|\\bpudding', '🍮'],
['পানীয়|জুস|শরবত|লাচ্ছি|লাসসি|স্মুদি|মিল্কশেক|\\bdrink|\\bjuice', '🥤'], ['(^|\\s)(চা|কফি)(\\s|$)|\\btea\\b|\\bcoffee', '☕'],
['ভর্তা|ভাজি|\\bbhorta|\\bbhaji', '🥘'], ['সবজি|শাক|নিরামিষ|\\bveg', '🥦'], ['ডাল|\\bdal\\b', '🥣'],
['মসলা|মশলা|\\bspice', '🌶️'], ['বেকিং|\\bbak(e|ing)', '🧁'], ['ইফতার|রমজান|ঈদ|\\biftar|\\beid\\b', '🌙']
];
for (var i = 0; i < map.length; i++) if (new RegExp(nf(map[i][0])).test(n)) return map[i][1];
return '🍽️';
}`;
var a=t.indexOf('function catIcon(name) {'); var endMark="return '\u{1F37D}\uFE0F';\n}"; var b=t.indexOf(endMark,a);
if (cnt('function catIcon(name) {')!==1 || a<0 || b<0 || b-a>2000) throw new Error('catIcon not found '+a+' '+b);
b+=endMark.length;
t=t.slice(0,a)+NEW_ICON+t.slice(b);
var s1='var h2 = cats.slice(0, 6).map(function (c) {';
if (cnt(s1)!==1) throw new Error('s1 '+cnt(s1));
t=t.split(s1).join("var h2 = cats.slice().sort(function (a, b) { return (b.count || 0) - (a.count || 0) || String(a.name).localeCompare(String(b.name), 'bn'); }).map(function (c) {");
var s2='vc.innerHTML = h2;';
if (cnt(s2)!==1) throw new Error('s2 '+cnt(s2));
t=t.split(s2).join("vc.innerHTML = h2;\n/* v18: PC shows the first 5 circles (most recipes first), mobile shows all */\n$$('.rs-v-cat', vc).forEach(function (el, i) { if (i >= 5) el.classList.add('rs-v-more'); });");
var s3=']]></b:skin>';
if (cnt(s3)!==1) throw new Error('s3 '+cnt(s3));
t=t.split(s3).join("/* v18 (2026-12-24): home category circles - PC (901px+) shows 5 in one row, most recipes first; mobile shows all */\n@media (min-width:901px){.rs-v-cats{grid-template-columns:repeat(5,minmax(0,1fr))}.rs-v-cats .rs-v-more{display:none}}\n/* v18 end */\n"+s3);
window.__v18=t; localStorage.setItem('rs-theme-v18-candidate', t);
[orig.length, t.length, t.length-orig.length]