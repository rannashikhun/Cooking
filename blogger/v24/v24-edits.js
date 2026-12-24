/* v24 (2026-12-25) edit. window.rsV24(t) returns the edited text; throws if the anchor is not found exactly once. */
window.rsV24Js =
"<script>//<![CDATA[\n" +
"/* v24 (2026-12-25): contact page form sends to Firestore contactMessages (admin app inbox), Blogger form does not work on the custom domain */\n" +
"(function () {\n" +
"var P = 'gen-lang-client-0377471276', D = 'ai-studio-4db24193-56bc-4d6e-aace-0daba88069a3', K = 'AIzaSyATcZ4IFtvw5qV8W8FUv-NR5ZrlcrpdKSA';\n" +
"var BTN = 'ContactForm1_contact-form-submit';\n" +
"var busy = false;\n" +
"function g(id) { return document.getElementById('ContactForm1_contact-form-' + id); }\n" +
"function say(ok, t) {\n" +
"var e = g('error-message'), s = g('success-message');\n" +
"if (e) e.textContent = ok ? '' : t;\n" +
"if (s) s.textContent = ok ? t : '';\n" +
"var el = ok ? s : e;\n" +
"if (el) el.style.display = 'block';\n" +
"}\n" +
"function send() {\n" +
"if (busy) return;\n" +
"var nm = g('name'), em = g('email'), ms = g('email-message'), btn = document.getElementById(BTN);\n" +
"if (!em || !ms) return;\n" +
"var n = (nm ? nm.value : '').trim().slice(0, 100), m = em.value.trim(), t = ms.value.trim();\n" +
"if (n.length < 2) n = 'নাম দেননি';\n" +
"if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(m) || m.length > 160) { say(false, 'একটি সঠিক ইমেইল ঠিকানা লিখুন।'); em.focus(); return; }\n" +
"if (t.length < 5) { say(false, 'বার্তাটি একটু বিস্তারিত লিখুন (কমপক্ষে ৫ অক্ষর)।'); ms.focus(); return; }\n" +
"if (t.length > 2000) { say(false, 'বার্তাটি ২০০০ অক্ষরের মধ্যে লিখুন।'); ms.focus(); return; }\n" +
"busy = true;\n" +
"if (btn) btn.disabled = true;\n" +
"say(true, 'পাঠানো হচ্ছে...');\n" +
"var id = 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);\n" +
"var base = 'projects/' + P + '/databases/' + D + '/documents';\n" +
"var body = { writes: [{\n" +
"update: { name: base + '/contactMessages/' + id, fields: {\n" +
"name: { stringValue: n }, email: { stringValue: m }, subject: { stringValue: 'ওয়েবসাইটের যোগাযোগ পাতা' },\n" +
"message: { stringValue: t }, status: { stringValue: 'unread' } } },\n" +
"updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],\n" +
"currentDocument: { exists: false } }] };\n" +
"fetch('https://firestore.googleapis.com/v1/' + base + ':commit?key=' + K, {\n" +
"method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)\n" +
"}).then(function (r) {\n" +
"if (!r.ok) throw new Error('http ' + r.status);\n" +
"if (nm) nm.value = '';\n" +
"em.value = ''; ms.value = '';\n" +
"say(true, 'ধন্যবাদ! আপনার বার্তা পৌঁছেছে। আমরা শীঘ্রই উত্তর দেব।');\n" +
"}).catch(function () {\n" +
"say(false, 'দুঃখিত, বার্তাটি পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন।');\n" +
"}).then(function () { busy = false; if (btn) btn.disabled = false; });\n" +
"}\n" +
"document.addEventListener('click', function (e) {\n" +
"var b = e.target && e.target.closest ? e.target.closest('#' + BTN) : null;\n" +
"if (!b) return;\n" +
"e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();\n" +
"send();\n" +
"}, true);\n" +
"document.addEventListener('submit', function (e) {\n" +
"if (!e.target || !e.target.querySelector || !e.target.querySelector('#' + BTN)) return;\n" +
"e.preventDefault(); e.stopImmediatePropagation();\n" +
"send();\n" +
"}, true);\n" +
"})();\n" +
"//]]></script>\n";

window.rsV24 = function (t) {
function rep(a, b) {
var i = t.indexOf(a);
if (i < 0 || t.indexOf(a, i + 1) >= 0) throw new Error('anchor count != 1: ' + a.slice(0, 40));
t = t.slice(0, i) + b + t.slice(i + a.length);
}
rep("</body>", window.rsV24Js + "</body>");
return t;
};
