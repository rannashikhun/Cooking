// রান্না শিখুন অ্যাপ অ্যাডমিন — Windows app shell (Electron main process).
// The screens are the same as the Android admin app (Expo, exported for web).
//
// The admin screens are served from a small web server on this computer
// (http://localhost:<port>) instead of file://, because Firebase sign-in only
// works on web addresses it trusts, and "localhost" is trusted by default.
// The server listens on the loopback address only, so nothing on the network
// can reach it.
//
// Google sign-in: Google does not allow its sign-in page inside apps like this
// one, so the app opens the user's normal browser at
// http://localhost:<port>/index.html?glogin=<state>. That page signs in with Google and
// hands the one-time Google token back to this server, which passes it to the
// app window. A random code (state) ties the browser page to this app. The
// page asks this server which Firebase project to sign in to, so a switched
// project (সেটিংস → Firebase সংযোগ) works without a new build.
//
// Google permission for Blogger, Drive and the usage meter ("সাইট ও অ্যাপে
// পাঠান"): asked once in the normal browser with Google's own sign-in for
// desktop apps (a "Desktop app" OAuth client, code + PKCE, answer comes back to
// http://127.0.0.1:<port>/oauth2/callback). The refresh token is kept in the
// app's data folder encrypted by Windows for this user only (safeStorage), so
// the person isn't asked again; it never goes to the screens, only short-lived
// access tokens do. "সংযোগ বিচ্ছিন্ন করুন" deletes it and tells Google.

const { app, BrowserWindow, ipcMain, shell, Menu, safeStorage, net, dialog } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SITE_URL = 'https://rannashikhun.github.io/Cooking/';
const RENDERER_DIR = path.join(__dirname, '..', 'app', 'web');
// A fixed port keeps the sign-in remembered between launches.
const PORT_CANDIDATES = [47841, 47842, 47843, 47844, 47845, 47846, 47847, 47848];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.map': 'application/json; charset=utf-8',
};

function stateMatches(state) {
  return (
    !!pendingGoogleState &&
    typeof state === 'string' &&
    state.length === pendingGoogleState.length &&
    crypto.timingSafeEqual(Buffer.from(state), Buffer.from(pendingGoogleState))
  );
}

let mainWindow = null;
let serverPort = null;
let pendingGoogleState = null;
let pendingFirebaseConfig = null;
// 'signin' = log in to the admin app; 'access' = only a Google access token for Blogger, Drive and the usage meter.
let pendingPurpose = 'signin';
let pendingScopes = [];
const servers = [];

// An error in the background part must not show a crash box or close the software; note it and go on.
process.on('uncaughtException', (e) => console.error('[admin] error:', e));
process.on('unhandledRejection', (e) => console.error('[admin] unhandled:', e));

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

function handleRequest(req, res) {
  // Only answer requests addressed to this app's own local address.
  const host = String(req.headers.host || '');
  if (host !== `localhost:${serverPort}` && host !== `127.0.0.1:${serverPort}`) {
    res.writeHead(403);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://localhost:${serverPort}`);

  if (url.pathname === '/api/login-config') {
    if (!stateMatches(url.searchParams.get('state') || '') || !pendingFirebaseConfig) {
      sendJson(res, 403, { ok: false });
      return;
    }
    sendJson(res, 200, { ok: true, firebase: pendingFirebaseConfig, purpose: pendingPurpose, scopes: pendingScopes });
    return;
  }

  if (url.pathname === '/oauth2/callback') {
    handleOAuthCallback(url, res);
    return;
  }

  if (url.pathname === '/api/google-token') {
    if (req.method !== 'POST') {
      res.writeHead(405);
      res.end();
      return;
    }
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 64 * 1024) req.destroy();
    });
    req.on('end', () => {
      let data = null;
      try {
        data = JSON.parse(body);
      } catch {
        sendJson(res, 400, { ok: false });
        return;
      }
      if (!stateMatches(data.state)) {
        sendJson(res, 403, { ok: false, reason: 'state' });
        return;
      }
      const purpose = pendingPurpose;
      pendingGoogleState = null;
      pendingFirebaseConfig = null;
      pendingPurpose = 'signin';
      pendingScopes = [];
      const idToken = typeof data.idToken === 'string' ? data.idToken : '';
      const accessToken = typeof data.accessToken === 'string' ? data.accessToken : '';
      if (!idToken && !accessToken) {
        sendJson(res, 400, { ok: false });
        return;
      }
      if (mainWindow) {
        mainWindow.webContents.send('google-token', {
          idToken: purpose === 'signin' ? idToken : '',
          accessToken,
          purpose,
          email: typeof data.email === 'string' ? data.email.slice(0, 200) : '',
        });
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
      }
      sendJson(res, 200, { ok: true });
    });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    res.end();
    return;
  }

  // Pictures saved on the site with a site address (/Cooking/...) live on the
  // site, not in this app: send the window there.
  if (url.pathname.startsWith('/Cooking/')) {
    res.writeHead(302, { Location: new URL(url.pathname + url.search, SITE_URL).href });
    res.end();
    return;
  }

  let rel;
  try {
    rel = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400);
    res.end();
    return;
  }
  if (rel === '/' || rel === '') rel = '/index.html';
  // A single-page app: unknown paths without a file extension get index.html.
  if (!path.extname(rel)) rel = '/index.html';
  const filePath = path.normalize(path.join(RENDERER_DIR, rel));
  if (!filePath.startsWith(RENDERER_DIR + path.sep)) {
    res.writeHead(403);
    res.end();
    return;
  }
  fs.readFile(filePath, (err, buf) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : buf);
  });
}

function listenOn(port, hostname) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(handleRequest);
    server.once('error', reject);
    server.listen(port, hostname, () => {
      servers.push(server);
      resolve(server);
    });
  });
}

async function startServer() {
  for (const port of PORT_CANDIDATES) {
    try {
      serverPort = port;
      await listenOn(port, '127.0.0.1');
      // Browsers may try the IPv6 loopback for "localhost" first.
      await listenOn(port, '::1').catch(() => null);
      return port;
    } catch {
      // Port busy, try the next one.
    }
  }
  throw new Error('No free local port');
}

function isAllowedExternal(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'mailto:';
  } catch {
    return false;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 900,
    minHeight: 620,
    title: 'রান্না শিখুন অ্যাপ অ্যাডমিন',
    backgroundColor: '#F4F6F2',
    icon: path.join(__dirname, '..', 'app', 'icon.png'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });

  // If the page itself crashes (out of memory, a broken image…), bring it back instead of leaving a
  // blank or frozen window. Saved work is in Firebase, so a reload loses only what was not saved yet.
  let lastCrash = 0;
  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    console.error('[admin] page stopped:', details.reason);
    if (details.reason === 'clean-exit' || !mainWindow || mainWindow.isDestroyed()) return;
    const now = Date.now();
    if (now - lastCrash < 15000) return; // crashing again at once: don't loop
    lastCrash = now;
    mainWindow.webContents.reload();
  });

  // Links to the site or anywhere else open in the normal browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternal(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(`http://localhost:${serverPort}/`)) {
      event.preventDefault();
      if (isAllowedExternal(url)) shell.openExternal(url);
    }
  });

  mainWindow.loadURL(`http://localhost:${serverPort}/index.html`);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('open-external', (_event, url) => {
  if (typeof url === 'string' && isAllowedExternal(url)) {
    shell.openExternal(url);
    return true;
  }
  return false;
});

const FIREBASE_KEYS = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
// The only extra Google permissions the admin app may ask for.
const ALLOWED_SCOPES = [
  'https://www.googleapis.com/auth/blogger',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/monitoring.read',
];

ipcMain.handle('start-google-login', (_event, opts) => {
  const fbIn = opts && typeof opts === 'object' && opts.firebase && typeof opts.firebase === 'object' ? opts.firebase : null;
  if (!fbIn) return false;
  const firebase = {};
  for (const k of FIREBASE_KEYS) {
    if (typeof fbIn[k] === 'string') firebase[k] = fbIn[k].slice(0, 300);
  }
  if (!firebase.apiKey || !firebase.projectId) return false;
  pendingFirebaseConfig = firebase;
  pendingPurpose = opts.purpose === 'access' ? 'access' : 'signin';
  pendingScopes = Array.isArray(opts.scopes) ? opts.scopes.filter((x) => ALLOWED_SCOPES.includes(x)) : [];
  pendingGoogleState = crypto.randomBytes(24).toString('hex');
  shell.openExternal(`http://localhost:${serverPort}/index.html?glogin=${pendingGoogleState}`);
  return true;
});

ipcMain.handle('cancel-google-login', () => {
  pendingGoogleState = null;
  pendingFirebaseConfig = null;
  pendingPurpose = 'signin';
  pendingScopes = [];
  return true;
});

// ---- Google permission kept between launches (see the note at the top) ----

const GA_FILE = () => path.join(app.getPath('userData'), 'google-access.bin');
const CLIENT_ID_RE = /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/;
let gaAccess = null; // { token, until, clientId, scopes }
let gaPending = null; // the browser sign-in waiting for Google's answer

function b64url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function gaLoad() {
  try {
    if (!safeStorage.isEncryptionAvailable()) return null;
    const rec = JSON.parse(safeStorage.decryptString(fs.readFileSync(GA_FILE())));
    return rec && typeof rec.refreshToken === 'string' ? rec : null;
  } catch {
    return null;
  }
}

function gaSave(rec) {
  try {
    if (!safeStorage.isEncryptionAvailable()) return false;
    fs.writeFileSync(GA_FILE(), safeStorage.encryptString(JSON.stringify(rec)), { mode: 0o600 });
    return true;
  } catch {
    return false;
  }
}

function gaClear() {
  gaAccess = null;
  try {
    fs.unlinkSync(GA_FILE());
  } catch {
    /* nothing saved */
  }
}

async function tokenCall(params) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  const j = await res.json().catch(() => ({}));
  return { ok: res.ok, j };
}

function emailFromIdToken(idToken) {
  try {
    const part = String(idToken || '').split('.')[1];
    const p = JSON.parse(Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    return typeof p.email === 'string' ? p.email.slice(0, 200) : '';
  } catch {
    return '';
  }
}

const hasAll = (have, want) => want.every((x) => have.includes(x));

function gaAnswer(token, expiresIn, clientId, scopes, email) {
  const secs = Math.max(60, Math.min(Number(expiresIn) || 3600, 3600));
  gaAccess = { token, until: Date.now() + (secs - 120) * 1000, clientId, scopes, email };
  return { accessToken: token, expiresIn: secs, email };
}

function gaPage(res, ok, text) {
  res.writeHead(ok ? 200 : 400, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(
    `<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>রান্না শিখুন অ্যাডমিন</title></head>` +
      `<body style="font-family:'Hind Siliguri','Noto Sans Bengali',sans-serif;background:#F4F6F2;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">` +
      `<div style="background:#fff;border-radius:16px;padding:28px;max-width:420px;text-align:center;box-shadow:0 2px 12px rgba(0,0,0,.08)">` +
      `<h2 style="color:${ok ? '#2E7D32' : '#C62828'};margin:0 0 10px">${ok ? 'Google অ্যাকাউন্ট যুক্ত হয়েছে' : 'যুক্ত করা যায়নি'}</h2>` +
      `<p style="font-size:16px;color:#333;margin:0">${text}</p></div></body></html>`
  );
}

function gaFinish(err, value) {
  const p = gaPending;
  gaPending = null;
  if (!p) return;
  clearTimeout(p.timer);
  if (err) p.reject(err);
  else p.resolve(value);
}

async function handleOAuthCallback(url, res) {
  const p = gaPending;
  const state = url.searchParams.get('state') || '';
  if (!p || state.length !== p.state.length || !crypto.timingSafeEqual(Buffer.from(state), Buffer.from(p.state))) {
    gaPage(res, false, 'এই পেজটি পুরনো। সফটওয়্যারে আবার "সাইট ও অ্যাপে পাঠান" চাপুন।');
    return;
  }
  const error = url.searchParams.get('error');
  const code = url.searchParams.get('code');
  if (error || !code) {
    gaPage(res, false, 'Google-এ অনুমতি দেওয়া হয়নি। সফটওয়্যারে ফিরে আবার চেষ্টা করুন।');
    gaFinish(null, { error: 'Google-এ অনুমতি দেওয়া হয়নি। আবার চেষ্টা করে শেষ পর্যন্ত "Continue" চাপুন।' });
    return;
  }
  try {
    const { ok, j } = await tokenCall({
      code,
      client_id: p.clientId,
      client_secret: p.clientSecret,
      redirect_uri: p.redirect,
      grant_type: 'authorization_code',
      code_verifier: p.verifier,
    });
    if (!ok || typeof j.access_token !== 'string') throw new Error(String(j.error_description || j.error || 'token'));
    const granted = String(j.scope || '').split(/\s+/);
    if (!hasAll(granted, p.scopes)) {
      gaPage(res, false, 'সব অনুমতি দেওয়া হয়নি। সফটওয়্যারে ফিরে আবার চেষ্টা করুন, আর Google-এর পাতায় সব ঘরে টিক দিন।');
      gaFinish(null, { error: 'Google-এর পাতায় সব ঘরে টিক দেওয়া হয়নি। আবার চেষ্টা করে সব ঘরে টিক দিয়ে "Continue" চাপুন।' });
      return;
    }
    const email = emailFromIdToken(j.id_token);
    let saved = false;
    if (typeof j.refresh_token === 'string') {
      saved = gaSave({ clientId: p.clientId, refreshToken: j.refresh_token, scopes: granted, email, savedAt: new Date().toISOString() });
    }
    gaPage(res, true, saved ? 'আর বারবার লগইন করতে হবে না। এখন সফটওয়্যারে ফিরে যান, এই ট্যাবটি বন্ধ করতে পারেন।' : 'এখন সফটওয়্যারে ফিরে যান, এই ট্যাবটি বন্ধ করতে পারেন।');
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
    gaFinish(null, gaAnswer(j.access_token, j.expires_in, p.clientId, granted, email));
  } catch {
    gaPage(res, false, 'Google থেকে অনুমতি নেওয়া যায়নি। সফটওয়্যারে ফিরে আবার চেষ্টা করুন।');
    gaFinish(null, { error: 'Google থেকে অনুমতি নেওয়া যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।' });
  }
}

function gaAskInBrowser(clientId, clientSecret, scopes, hint) {
  if (gaPending) gaFinish(null, { error: 'আগের Google জানালাটি বাতিল হয়েছে। আবার চেষ্টা করুন।' });
  const verifier = b64url(crypto.randomBytes(48));
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
  const state = crypto.randomBytes(24).toString('hex');
  const redirect = `http://127.0.0.1:${serverPort}/oauth2/callback`;
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    response_type: 'code',
    scope: ['openid', 'email', ...scopes].join(' '),
    access_type: 'offline',
    prompt: 'consent',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
  });
  if (hint && /^[^\s@]+@[^\s@]+$/.test(hint)) q.set('login_hint', hint);
  return new Promise((resolve, reject) => {
    gaPending = {
      clientId,
      clientSecret,
      scopes,
      verifier,
      state,
      redirect,
      resolve,
      reject,
      timer: setTimeout(() => gaFinish(null, { error: 'Google অ্যাকাউন্ট যুক্ত করা হয়নি (সময় শেষ)। আবার চেষ্টা করুন।' }), 5 * 60 * 1000),
    };
    shell.openExternal(`https://accounts.google.com/o/oauth2/v2/auth?${q.toString()}`);
  });
}

ipcMain.handle('google-access', async (_event, opts) => {
  const clientId = String((opts && opts.clientId) || '').slice(0, 200);
  const clientSecret = String((opts && opts.clientSecret) || '').slice(0, 200);
  const scopes = Array.isArray(opts && opts.scopes) ? opts.scopes.filter((x) => ALLOWED_SCOPES.includes(x)) : [];
  const interactive = !!(opts && opts.interactive);
  if (!CLIENT_ID_RE.test(clientId) || !clientSecret || !scopes.length) return { error: 'Google সংযোগের সেটিং ঠিক নেই।' };

  if (gaAccess && gaAccess.clientId === clientId && gaAccess.until > Date.now() && hasAll(gaAccess.scopes, scopes)) {
    return { accessToken: gaAccess.token, expiresIn: Math.round((gaAccess.until - Date.now()) / 1000), email: gaAccess.email };
  }
  const rec = gaLoad();
  if (rec && rec.clientId === clientId && hasAll(rec.scopes || [], scopes)) {
    let r;
    try {
      r = await tokenCall({ client_id: clientId, client_secret: clientSecret, refresh_token: rec.refreshToken, grant_type: 'refresh_token' });
    } catch {
      return { error: 'ইন্টারনেট সংযোগ পাওয়া যায়নি। সংযোগ দেখে আবার চেষ্টা করুন।' };
    }
    if (r.ok && typeof r.j.access_token === 'string') return gaAnswer(r.j.access_token, r.j.expires_in, clientId, rec.scopes, rec.email || '');
    // invalid_grant: the permission was taken back or ran out; ask again.
    if (r.j && r.j.error === 'invalid_grant') gaClear();
    else return { error: `Google থেকে নতুন অনুমতি আনা যায়নি (${String((r.j && r.j.error) || 'HTTP')})। আবার চেষ্টা করুন।` };
  }
  if (!interactive) return null;
  return gaAskInBrowser(clientId, clientSecret, scopes, String((opts && opts.hint) || (rec && rec.email) || '').slice(0, 200));
});

ipcMain.handle('google-access-drop-token', () => {
  gaAccess = null;
  return true;
});

ipcMain.handle('google-access-forget', async () => {
  const rec = gaLoad();
  gaClear();
  if (gaPending) gaFinish(null, { error: 'বাতিল করা হয়েছে।' });
  if (rec) {
    try {
      await fetch('https://oauth2.googleapis.com/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: rec.refreshToken }).toString(),
      });
    } catch {
      /* offline: the saved copy is gone anyway */
    }
  }
  return true;
});

ipcMain.handle('app-info', () => ({ version: app.getVersion() }));

// ---- Push notifications to the phone app's users, straight through Firebase Cloud Messaging (HTTP v1) ----
// The owner picks the Firebase service account key file (JSON) once. It is kept only on this PC, in the app's data
// folder, encrypted by Windows for this user (safeStorage), and read only here in the main process. The screens
// never see it: they get the key's email, and the send counts. It goes nowhere but to Google, as a signed JWT for a
// short access token. Never in the repo, the build, Firestore or the Android app.
const FCM_PROJECT = 'ranna-shikhun-app';
const FCM_KEY_FILE = () => path.join(app.getPath('userData'), 'fcm-key.bin');
const FCM_SEND_URL = `https://fcm.googleapis.com/v1/projects/${FCM_PROJECT}/messages:send`;
const FCM_TOKEN_URL = 'https://oauth2.googleapis.com/token';
let fcmCached = { token: '', exp: 0 };

function fcmKeyProblem(k) {
  if (!k || typeof k !== 'object') return 'not-json';
  if (k.type !== 'service_account') return 'not-service-account';
  if (k.project_id !== FCM_PROJECT) return 'wrong-project';
  if (typeof k.client_email !== 'string' || typeof k.private_key !== 'string' || !k.private_key.includes('PRIVATE KEY')) return 'incomplete';
  return '';
}

function readFcmKey() {
  if (!fs.existsSync(FCM_KEY_FILE()) || !safeStorage.isEncryptionAvailable()) return null;
  try {
    const k = JSON.parse(safeStorage.decryptString(fs.readFileSync(FCM_KEY_FILE())));
    return fcmKeyProblem(k) ? null : k;
  } catch {
    return null;
  }
}

ipcMain.handle('fcm-key-pick', async () => {
  if (!safeStorage.isEncryptionAvailable()) return { ok: false, error: 'no-encryption' };
  const r = await dialog.showOpenDialog(mainWindow || undefined, {
    title: 'Firebase service account কী ফাইল বাছাই করুন',
    filters: [{ name: 'JSON', extensions: ['json'] }],
    properties: ['openFile'],
  });
  if (r.canceled || !r.filePaths[0]) return { ok: false, error: 'canceled' };
  let raw;
  let k;
  try {
    if (fs.statSync(r.filePaths[0]).size > 20000) return { ok: false, error: 'not-json' };
    raw = fs.readFileSync(r.filePaths[0], 'utf8');
    k = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'not-json' };
  }
  const bad = fcmKeyProblem(k);
  if (bad) return { ok: false, error: bad };
  fs.writeFileSync(FCM_KEY_FILE(), safeStorage.encryptString(raw), { mode: 0o600 });
  fcmCached = { token: '', exp: 0 };
  return { ok: true, email: k.client_email };
});

ipcMain.handle('fcm-key-status', () => {
  const k = readFcmKey();
  return k ? { ok: true, email: k.client_email } : { ok: false };
});

ipcMain.handle('fcm-key-delete', () => {
  fcmCached = { token: '', exp: 0 };
  try {
    fs.unlinkSync(FCM_KEY_FILE());
  } catch {
    /* already gone */
  }
  return { ok: true };
});

const b64u = (x) => Buffer.from(x).toString('base64url');

async function fcmAccessToken() {
  if (fcmCached.token && Date.now() < fcmCached.exp) return fcmCached.token;
  const k = readFcmKey();
  if (!k) throw Object.assign(new Error('no-key'), { code: 'no-key' });
  const now = Math.floor(Date.now() / 1000);
  const unsigned =
    b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) +
    '.' +
    b64u(JSON.stringify({ iss: k.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: FCM_TOKEN_URL, iat: now, exp: now + 3600 }));
  const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(k.private_key).toString('base64url');
  const res = await net.fetch(FCM_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${unsigned}.${sig}`,
  });
  const j = await res.json().catch(() => ({}));
  if (!j.access_token) throw Object.assign(new Error('key-refused'), { code: 'key-refused' });
  fcmCached = { token: j.access_token, exp: Date.now() + 55 * 60 * 1000 };
  return fcmCached.token;
}

const FCM_DATA_KEYS = { title: 100, message: 400, channelId: 20, body: 600, tag: 60 };
const FCM_CHANNELS = ['recipes', 'notices', 'updates'];

// tokens: [{ id, token }] (at most 500 a call), data: { title, message, channelId, body, tag? } (strings).
// Returns { sent, failed, dead: [id], error? } where error is 'no-key' | 'key-refused' | 'bad-request'.
ipcMain.handle('fcm-send', async (_event, req) => {
  const tokens = req && Array.isArray(req.tokens) ? req.tokens : null;
  const data = req && req.data && typeof req.data === 'object' ? req.data : null;
  if (!tokens || !data || tokens.length > 500) return { sent: 0, failed: 0, dead: [], error: 'bad-request' };
  const clean = {};
  for (const [key, max] of Object.entries(FCM_DATA_KEYS)) {
    if (data[key] === undefined) continue;
    if (typeof data[key] !== 'string' || data[key].length > max) return { sent: 0, failed: 0, dead: [], error: 'bad-request' };
    clean[key] = data[key];
  }
  if (!clean.title || !FCM_CHANNELS.includes(clean.channelId)) return { sent: 0, failed: 0, dead: [], error: 'bad-request' };
  const list = tokens.filter((t) => t && typeof t.id === 'string' && typeof t.token === 'string' && t.token.length > 10 && t.token.length < 400);
  let at;
  try {
    at = await fcmAccessToken();
  } catch (e) {
    return { sent: 0, failed: list.length, dead: [], error: e.code || 'key-refused' };
  }
  let sent = 0;
  let failed = 0;
  let stop = '';
  const dead = [];
  const one = async (t, tries = 0) => {
    if (stop) return void failed++;
    let res;
    try {
      res = await net.fetch(FCM_SEND_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${at}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: { token: t.token, android: { priority: 'HIGH', ttl: '86400s' }, data: clean } }),
      });
    } catch {
      if (tries < 3) {
        await new Promise((r) => setTimeout(r, 1000 * 2 ** tries));
        return one(t, tries + 1);
      }
      return void failed++;
    }
    if (res.ok) return void sent++;
    const txt = await res.text().catch(() => '');
    if (res.status === 404 || (res.status === 400 && /UNREGISTERED|registration token|INVALID_ARGUMENT/i.test(txt))) {
      dead.push(t.id);
      return void failed++;
    }
    if (res.status === 401 || res.status === 403) {
      fcmCached = { token: '', exp: 0 };
      stop = 'key-refused';
      return void failed++;
    }
    if ((res.status === 429 || res.status >= 500) && tries < 3) {
      const wait = Number(res.headers.get('retry-after')) * 1000 || 1000 * 2 ** tries;
      await new Promise((r) => setTimeout(r, Math.min(wait, 30000)));
      return one(t, tries + 1);
    }
    failed++;
  };
  for (let i = 0; i < list.length; i += 20) await Promise.all(list.slice(i, i + 20).map((t) => one(t)));
  return { sent, failed, dead, ...(stop ? { error: stop } : {}) };
});

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  await startServer();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  servers.forEach((s) => s.close());
  app.quit();
});
