/**
 * রান্না শিখুন — email codes for the app (Google Apps Script web app).
 *
 * Runs free in the rannashikhun@gmail.com Google account, so the code emails come
 * from that Gmail address with the sender name "রান্না শিখুন" (Gmail shows that
 * Google account's own profile picture beside it).
 *
 * What it does:
 *   add-send / add-verify     A signed-in app user adds or changes their email:
 *                             a 6-digit code goes to the new address, and when the
 *                             right code comes back the account's email is set and
 *                             marked as checked.
 *   reset-send / reset-verify Mobile-number account forgot the password: a code goes
 *                             to the email added to that account, and with the right
 *                             code the password is changed.
 *
 * Setup (once): paste this file and appsscript.json into a new Apps Script project
 * made in the Google account that owns the Firebase project, then
 * Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
 * Admin calls use that account's own Google sign-in (no key file needed). A
 * SERVICE_ACCOUNT script property with a service-account key still works instead.
 * Full steps: SETUP.md beside this file.
 */

var PROJECT_ID = 'ranna-shikhun-app';
// The app's public web API key (the same one inside the app; not a secret).
var API_KEY = 'AIzaSyB3iHrOF_5K7v-Wj440M7oAYhN5ZnEEAjI';
var APP_NAME = 'রান্না শিখুন';
var LOGO_URL = 'https://raw.githubusercontent.com/rannashikhun/Cooking/mobile-app/mobile/assets/logo-icon.png';
var PHONE_DOMAIN = '@phone.rannashikhun.app';
var CODE_MINUTES = 10;
var MAX_TRIES = 5;
var COOLDOWN_SECONDS = 60;
var MAX_SENDS_PER_6H = 5;

function doGet() {
  return out_({ ok: true, service: 'ranna-shikhun-email-code', ready: true });
}

function doPost(e) {
  var res;
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    res = handle_(body);
  } catch (err) {
    var msg = String((err && err.message) || err);
    res = { ok: false, error: /^[a-z-]+$/.test(msg) ? msg : 'server', detail: msg.slice(0, 200) };
  }
  return out_(res);
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function handle_(b) {
  switch (b.action) {
    case 'add-send':
      return addSend_(b);
    case 'add-verify':
      return addVerify_(b);
    case 'reset-send':
      return resetSend_(b);
    case 'reset-verify':
      return resetVerify_(b);
    default:
      throw new Error('bad-request');
  }
}

// ---------- add / change email ----------

function addSend_(b) {
  var user = userFromIdToken_(b.idToken);
  var email = cleanEmail_(b.email);
  if (!email) throw new Error('bad-email');
  if (user.email && user.email.toLowerCase() === email) throw new Error('same-email');
  limit_('add:' + user.localId);
  var code = newCode_();
  putCode_('add:' + user.localId, { email: email, hash: hash_(code), tries: 0 });
  sendCodeMail_(email, code, 'আপনার রান্না শিখুন একাউন্টে এই ইমেইলটি যুক্ত করতে নিচের কোডটি অ্যাপে লিখুন।');
  return { ok: true };
}

function addVerify_(b) {
  var user = userFromIdToken_(b.idToken);
  var key = 'add:' + user.localId;
  var rec = checkCode_(key, b.code);
  adminUpdate_({ localId: user.localId, email: rec.email, emailVerified: true });
  CacheService.getScriptCache().remove('code:' + key);
  return { ok: true, email: rec.email };
}

// ---------- forgot password (mobile-number accounts) ----------

function resetSend_(b) {
  var phone = String(b.phone || '').replace(/\D/g, '');
  if (!/^\d{7,15}$/.test(phone)) throw new Error('bad-phone');
  limit_('reset:' + phone);
  var target = resetTarget_(phone);
  var code = newCode_();
  putCode_('reset:' + phone, { uid: target.uid, hash: hash_(code), tries: 0 });
  sendCodeMail_(target.email, code, 'আপনার রান্না শিখুন একাউন্টের পাসওয়ার্ড বদলাতে নিচের কোডটি অ্যাপে লিখুন। আপনি না চাইলে এই মেইলটি এড়িয়ে যান, কিছুই বদলাবে না।');
  return { ok: true, sentTo: mask_(target.email) };
}

function resetVerify_(b) {
  var phone = String(b.phone || '').replace(/\D/g, '');
  var password = String(b.password || '');
  if (password.length < 6 || password.length > 100) throw new Error('weak-password');
  var key = 'reset:' + phone;
  var rec = checkCode_(key, b.code);
  adminUpdate_({ localId: rec.uid, password: password });
  CacheService.getScriptCache().remove('code:' + key);
  return { ok: true };
}

/** The account behind a mobile number (phoneLogins/{digits}) and its real, added email. */
function resetTarget_(phone) {
  var url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID + '/databases/(default)/documents/phoneLogins/' + phone + '?key=' + API_KEY;
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('no-email');
  var f = JSON.parse(r.getContentText()).fields || {};
  var uid = f.uid && f.uid.stringValue;
  if (!uid) throw new Error('no-email');
  var res = adminCall_('accounts:lookup', { localId: [uid] });
  var u = res.users && res.users[0];
  var email = u && u.email ? String(u.email).toLowerCase() : '';
  if (!email || email.slice(-PHONE_DOMAIN.length) === PHONE_DOMAIN) throw new Error('no-email');
  return { uid: uid, email: email };
}

// ---------- codes ----------

function newCode_() {
  var n = 0;
  var bytes = Utilities.getUuid().replace(/-/g, '');
  for (var i = 0; i < 12; i++) n = (n * 16 + parseInt(bytes.charAt(i), 16)) % 1000000;
  return ('000000' + n).slice(-6);
}

function hash_(code) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'rs-code:' + code, Utilities.Charset.UTF_8);
  return Utilities.base64Encode(raw);
}

function putCode_(key, rec) {
  CacheService.getScriptCache().put('code:' + key, JSON.stringify(rec), CODE_MINUTES * 60);
}

function checkCode_(key, code) {
  var cache = CacheService.getScriptCache();
  var raw = cache.get('code:' + key);
  if (!raw) throw new Error('code-expired');
  var rec = JSON.parse(raw);
  if (rec.tries >= MAX_TRIES) {
    cache.remove('code:' + key);
    throw new Error('too-many-tries');
  }
  var clean = String(code || '').replace(/\D/g, '');
  if (hash_(clean) !== rec.hash) {
    rec.tries++;
    cache.put('code:' + key, JSON.stringify(rec), CODE_MINUTES * 60);
    throw new Error('wrong-code');
  }
  return rec;
}

/** At most one code a minute and five in six hours for each account or number. */
function limit_(key) {
  var cache = CacheService.getScriptCache();
  if (cache.get('cool:' + key)) throw new Error('wait');
  var n = Number(cache.get('count:' + key) || 0);
  if (n >= MAX_SENDS_PER_6H) throw new Error('too-many-codes');
  if (MailApp.getRemainingDailyQuota() < 1) throw new Error('mail-quota');
  cache.put('cool:' + key, '1', COOLDOWN_SECONDS);
  cache.put('count:' + key, String(n + 1), 21600);
}

// ---------- mail ----------

function sendCodeMail_(to, code, line) {
  var spaced = code.slice(0, 3) + ' ' + code.slice(3);
  var html =
    '<div style="background:#F7F4EE;padding:24px 12px;font-family:Arial,\'Noto Sans Bengali\',sans-serif">' +
    '<div style="max-width:460px;margin:0 auto;background:#FFFFFF;border-radius:16px;border:1px solid #ECE7DC;overflow:hidden">' +
    '<div style="padding:20px;text-align:center;border-bottom:1px solid #F0ECE3">' +
    '<img src="' + LOGO_URL + '" alt="' + APP_NAME + '" width="96" style="display:inline-block;max-width:96px;height:auto">' +
    '<div style="font-size:20px;font-weight:bold;color:#1F2937;margin-top:6px">' + APP_NAME + '</div></div>' +
    '<div style="padding:22px 22px 8px;color:#374151;font-size:15px;line-height:1.6">' + line + '</div>' +
    '<div style="text-align:center;padding:8px 22px 6px"><div style="display:inline-block;background:#F1F6EF;border-radius:12px;padding:12px 22px;font-size:32px;letter-spacing:6px;font-weight:bold;color:#1F2937">' + spaced + '</div></div>' +
    '<div style="padding:8px 22px 22px;color:#6B7280;font-size:13px;line-height:1.6;text-align:center">কোডটি ' + toBn_(CODE_MINUTES) + ' মিনিট কাজ করবে। কাউকে এই কোড জানাবেন না।</div>' +
    '</div><div style="text-align:center;color:#9C9385;font-size:12px;margin-top:12px">' + APP_NAME + ' · www.rannashikhun.com</div></div>';
  MailApp.sendEmail({
    to: to,
    subject: APP_NAME + ' কোড: ' + code,
    name: APP_NAME,
    htmlBody: html,
    body: APP_NAME + '\n\n' + line + '\n\nকোড: ' + code + '\n\nকোডটি ' + toBn_(CODE_MINUTES) + ' মিনিট কাজ করবে।',
  });
}

function toBn_(n) {
  return String(n).replace(/\d/g, function (d) {
    return '০১২৩৪৫৬৭৮৯'.charAt(Number(d));
  });
}

function mask_(e) {
  var p = e.split('@');
  var keep = p[0].length <= 2 ? 1 : 2;
  return p[0].slice(0, keep) + new Array(Math.max(3, p[0].length - keep) + 1).join('*') + '@' + p[1];
}

function cleanEmail_(v) {
  var e = String(v || '').trim().toLowerCase();
  if (e.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return '';
  if (e.slice(-PHONE_DOMAIN.length) === PHONE_DOMAIN) return '';
  return e;
}

// ---------- Firebase Auth ----------

/** Checks the app's sign-in token with Firebase and returns that account. */
function userFromIdToken_(idToken) {
  if (!idToken || String(idToken).length > 4000) throw new Error('signed-out');
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + API_KEY, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ idToken: idToken }),
    muteHttpExceptions: true,
  });
  if (r.getResponseCode() !== 200) throw new Error('signed-out');
  var u = (JSON.parse(r.getContentText()).users || [])[0];
  if (!u || !u.localId) throw new Error('signed-out');
  return u;
}

function adminUpdate_(payload) {
  try {
    return adminCall_('accounts:update', payload);
  } catch (err) {
    if (/EMAIL_EXISTS/.test(String(err && err.message))) throw new Error('email-in-use');
    throw err;
  }
}

function adminCall_(method, payload) {
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/projects/' + PROJECT_ID + '/' + method, {
    method: 'post',
    contentType: 'application/json',
    headers: serviceAccount_()
      ? { Authorization: 'Bearer ' + adminToken_() }
      : { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Goog-User-Project': PROJECT_ID },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  if (r.getResponseCode() !== 200) throw new Error('auth-admin ' + r.getContentText().slice(0, 300));
  return JSON.parse(r.getContentText());
}

function serviceAccount_() {
  var raw = PropertiesService.getScriptProperties().getProperty('SERVICE_ACCOUNT');
  if (!raw) return null;
  try {
    var sa = JSON.parse(raw);
    return sa.client_email && sa.private_key ? sa : null;
  } catch (e) {
    return null;
  }
}

/** A short-lived Google access token for the service account (signed JWT). */
function adminToken_() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('admin-token');
  if (cached) return cached;
  var sa = serviceAccount_();
  var now = Math.floor(Date.now() / 1000);
  var enc = function (o) {
    return Utilities.base64EncodeWebSafe(JSON.stringify(o)).replace(/=+$/, '');
  };
  var input =
    enc({ alg: 'RS256', typ: 'JWT' }) +
    '.' +
    enc({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/identitytoolkit',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    });
  var sig = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(input, sa.private_key)).replace(/=+$/, '');
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post',
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: input + '.' + sig },
    muteHttpExceptions: true,
  });
  if (r.getResponseCode() !== 200) throw new Error('auth-admin token ' + r.getContentText().slice(0, 200));
  var token = JSON.parse(r.getContentText()).access_token;
  cache.put('admin-token', token, 3000);
  return token;
}

/** Run once from the editor: checks that this Google account can manage the app's sign-ins. */
function selfTest() {
  var res = adminCall_('accounts:lookup', { localId: ['self-test-none'] });
  Logger.log('Admin access OK: ' + JSON.stringify(res).slice(0, 120));
  Logger.log('Mail left today: ' + MailApp.getRemainingDailyQuota());
}
