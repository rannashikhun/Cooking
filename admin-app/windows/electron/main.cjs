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

const { app, BrowserWindow, ipcMain, shell, Menu } = require('electron');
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

ipcMain.handle('app-info', () => ({ version: app.getVersion() }));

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
