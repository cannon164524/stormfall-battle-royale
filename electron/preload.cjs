/* Stormfall — the bridge between the page and the window. One object, so the
 * page can ask the window for the screen, for the party relay it started, for
 * the update it found, and can tell it is not a browser tab. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('stormfall', {
  desktop: true,
  setFullscreen(on) {
    return ipcRenderer.invoke('stormfall:fullscreen', !!on);
  },
  toggleFullscreen() {
    return ipcRenderer.invoke('stormfall:fullscreen', 'toggle');
  },
  party() {
    return ipcRenderer.invoke('stormfall:party');
  },
  onUpdate(callback) {
    ipcRenderer.on('stormfall:update', (_event, state) => callback(state));
  },
  updateDownload() {
    return ipcRenderer.invoke('stormfall:update:download');
  },
  updateInstall() {
    return ipcRenderer.invoke('stormfall:update:install');
  },
  updateDismiss() {
    return ipcRenderer.invoke('stormfall:update:dismiss');
  },
  openExternal(url) {
    return ipcRenderer.invoke('stormfall:open', url);
  },
});
