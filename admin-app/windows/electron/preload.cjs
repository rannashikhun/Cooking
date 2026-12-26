// Small, fixed bridge between the admin screens and the Windows app shell.
// The screens read it as window.rsAdmin (src/lib/desktop.ts).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rsAdmin', {
  openExternal: (url) => ipcRenderer.invoke('open-external', String(url)),
  startGoogleLogin: (opts) =>
    ipcRenderer.invoke('start-google-login', {
      firebase: opts && opts.firebase ? { ...opts.firebase } : null,
      purpose: opts && opts.purpose === 'access' ? 'access' : 'signin',
      scopes: opts && Array.isArray(opts.scopes) ? opts.scopes.map(String) : [],
    }),
  googleAccess: (opts) =>
    ipcRenderer.invoke('google-access', {
      clientId: String((opts && opts.clientId) || ''),
      clientSecret: String((opts && opts.clientSecret) || ''),
      scopes: opts && Array.isArray(opts.scopes) ? opts.scopes.map(String) : [],
      interactive: !!(opts && opts.interactive),
      hint: String((opts && opts.hint) || ''),
    }),
  googleAccessDropToken: () => ipcRenderer.invoke('google-access-drop-token'),
  googleAccessForget: () => ipcRenderer.invoke('google-access-forget'),
  cancelGoogleLogin: () => ipcRenderer.invoke('cancel-google-login'),
  appInfo: () => ipcRenderer.invoke('app-info'),
  fcmKeyPick: () => ipcRenderer.invoke('fcm-key-pick'),
  fcmKeyStatus: () => ipcRenderer.invoke('fcm-key-status'),
  fcmKeyDelete: () => ipcRenderer.invoke('fcm-key-delete'),
  fcmSend: (req) =>
    ipcRenderer.invoke('fcm-send', {
      tokens: req && Array.isArray(req.tokens) ? req.tokens.map((t) => ({ id: String(t.id), token: String(t.token) })) : [],
      data: req && req.data ? { ...req.data } : {},
    }),
  onGoogleToken: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('google-token', listener);
    return () => ipcRenderer.removeListener('google-token', listener);
  },
});
