// Checks the Windows app shell's notification key and FCM sending (windows/electron/main.cjs) in plain Node,
// with Electron and the network replaced by stand-ins: nothing goes to Google. Run: node handoff/fcm-main-test.cjs
const Module = require('module');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fcm-'));
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const keyJson = (over = {}) => ({
  type: 'service_account',
  project_id: 'ranna-shikhun-app',
  private_key_id: 'k1',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  client_email: 'firebase-adminsdk-x@ranna-shikhun-app.iam.gserviceaccount.com',
  ...over,
});
const keyFile = path.join(dir, 'key.json');
const otherFile = path.join(dir, 'other.json');
fs.writeFileSync(keyFile, JSON.stringify(keyJson()));
fs.writeFileSync(otherFile, JSON.stringify(keyJson({ project_id: 'someone-else' })));

const handlers = {};
let pickPath = keyFile;
const calls = { token: 0, send: 0 };
const seen503 = new Set();
let refuseAll = false;
let lastKeys = '';
const electron = {
  app: { requestSingleInstanceLock: () => true, whenReady: () => new Promise(() => {}), on: () => {}, getPath: () => dir, getVersion: () => '0' , quit: () => {} },
  BrowserWindow: function () {},
  Menu: { setApplicationMenu: () => {} },
  shell: { openExternal: () => {} },
  ipcMain: { handle: (name, fn) => (handlers[name] = fn), on: () => {} },
  dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: [pickPath] }) },
  safeStorage: {
    isEncryptionAvailable: () => true,
    encryptString: (s) => Buffer.from('ENC:' + Buffer.from(s).toString('base64')),
    decryptString: (b) => Buffer.from(String(b).slice(4), 'base64').toString('utf8'),
  },
  net: {
    fetch: async (url, init) => {
      if (url === 'https://oauth2.googleapis.com/token') {
        calls.token++;
        const assertion = decodeURIComponent(init.body.split('assertion=')[1]);
        const [h, p, sig] = assertion.split('.');
        const ok = crypto.createVerify('RSA-SHA256').update(`${h}.${p}`).verify(publicKey, Buffer.from(sig, 'base64url'));
        const claims = JSON.parse(Buffer.from(p, 'base64url').toString());
        const good = ok && claims.scope === 'https://www.googleapis.com/auth/firebase.messaging' && claims.aud === url && claims.exp - claims.iat === 3600;
        return { ok: good, status: good ? 200 : 400, json: async () => (good ? { access_token: 'AT' } : { error: 'invalid_grant' }) };
      }
      if (url === 'https://fcm.googleapis.com/v1/projects/ranna-shikhun-app/messages:send') {
        calls.send++;
        const m = JSON.parse(init.body).message;
        lastKeys = Object.keys(m.data || {}).sort().join(',');
        const r = (status, text = '') => ({ ok: status === 200, status, text: async () => text, headers: { get: () => null } });
        if (init.headers.Authorization !== 'Bearer AT' || refuseAll) return r(403, 'PERMISSION_DENIED');
        if (m.notification || !m.data || m.android.priority !== 'HIGH') return r(400, 'bad shape');
        if (m.token.startsWith('dead')) return r(404, '{"error":{"status":"NOT_FOUND","details":[{"errorCode":"UNREGISTERED"}]}}');
        if (m.token.startsWith('busy') && !seen503.has(m.token)) {
          seen503.add(m.token);
          return r(503, 'try later');
        }
        return r(200, '{"name":"projects/x/messages/1"}');
      }
      throw new Error('unexpected url ' + url);
    },
  },
};
const origLoad = Module._load;
Module._load = function (req, ...rest) {
  return req === 'electron' ? electron : origLoad.call(this, req, ...rest);
};
require(path.join(__dirname, '..', 'windows', 'electron', 'main.cjs'));

let n = 0;
let ok = 0;
const t = (name, cond, extra = '') => {
  n++;
  if (cond) ok++;
  console.log(cond ? 'PASS' : 'FAIL', name, cond ? '' : extra);
};
const data = { title: 'নতুন রেসিপি: ডিম', message: 'দেখে নিন', channelId: 'recipes', body: '{"type":"recipe","recipeId":"abc"}' };

(async () => {
  t('no key at first', (await handlers['fcm-key-status']()).ok === false);
  const none = await handlers['fcm-send'](null, { tokens: [{ id: 'a', token: 'tok-aaaaaaaaaaaa' }], data });
  t('send without key says no-key', none.error === 'no-key' && none.sent === 0);
  pickPath = otherFile;
  t('other project refused', (await handlers['fcm-key-pick']()).error === 'wrong-project');
  pickPath = keyFile;
  const picked = await handlers['fcm-key-pick']();
  t('key picked, only email back', picked.ok && picked.email.endsWith('iam.gserviceaccount.com') && !JSON.stringify(picked).includes('PRIVATE'));
  const stored = fs.readFileSync(path.join(dir, 'fcm-key.bin'), 'utf8');
  t('stored encrypted, not plain', stored.startsWith('ENC:') && !stored.includes('PRIVATE KEY'));
  const status = await handlers['fcm-key-status']();
  t('status has no secret', status.ok && !JSON.stringify(status).includes('PRIVATE'));
  t('bad channel refused', (await handlers['fcm-send'](null, { tokens: [], data: { ...data, channelId: 'x' } })).error === 'bad-request');
  t('too long refused', (await handlers['fcm-send'](null, { tokens: [], data: { ...data, title: 'x'.repeat(101) } })).error === 'bad-request');
  const tokens = [];
  for (let i = 0; i < 45; i++) tokens.push({ id: `i${i}`, token: (i === 3 ? 'dead' : i === 7 ? 'busy' : 'tok') + `-${i}-aaaaaaaaaaaa` });
  const r = await handlers['fcm-send'](null, { tokens, data: { ...data, evil: 'x' } });
  t('45 phones: 44 sent, 1 dead', r.sent === 44 && r.failed === 1 && r.dead.join() === 'i3' && !r.error, JSON.stringify(r));
  t('only the agreed data keys sent', lastKeys === 'body,channelId,message,title', lastKeys);
  t('503 was tried again', seen503.size === 1 && calls.send === 46, `sends=${calls.send}`);
  t('one access token reused', calls.token === 1, `tokens=${calls.token}`);
  refuseAll = true;
  const ref = await handlers['fcm-send'](null, { tokens: tokens.slice(0, 30), data });
  t('403 stops and says key-refused', ref.error === 'key-refused' && ref.sent === 0 && ref.failed === 30, JSON.stringify(ref));
  refuseAll = false;
  await handlers['fcm-key-delete']();
  t('key deleted', (await handlers['fcm-key-status']()).ok === false && !fs.existsSync(path.join(dir, 'fcm-key.bin')));
  console.log(`${ok}/${n} passed`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(ok === n ? 0 : 1);
})();
