// Small, fixed bridge between the admin screens and the app shell.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rsDesktop', {
  openExternal: (url) => ipcRenderer.invoke('open-external', String(url)),
  openSite: (sitePath) => ipcRenderer.invoke('open-site', String(sitePath || '')),
  startGoogleLogin: () => ipcRenderer.invoke('start-google-login'),
  cancelGoogleLogin: () => ipcRenderer.invoke('cancel-google-login'),
  appInfo: () => ipcRenderer.invoke('app-info'),
  onGoogleToken: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('google-token', listener);
    return () => ipcRenderer.removeListener('google-token', listener);
  },
});
