/* Stormfall — the bridge between the page and the window. One object, so the
   page can ask the window for the screen, for the party relay it started, for
   the update it found, and can tell it is not a browser tab.
   The launcher's window uses it too: it starts the game on PLAY, draws the
   update the window found, and hands the game window its running state. */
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
  // the launcher: start the game, bring it forward, and know its state
  launchGame(mode) {
    return ipcRenderer.invoke('stormfall:launch', mode || '');
  },
  // VR: the exe has no OpenXR — the window opens the page in Chrome or Edge
  playVr() {
    return ipcRenderer.invoke('stormfall:playVr');
  },
  focusGame() {
    return ipcRenderer.invoke('stormfall:focusGame');
  },
  onRunning(callback) {
    ipcRenderer.on('stormfall:running', (_event, on) => callback(on));
  },
  onRoom(callback) {
    ipcRenderer.on('stormfall:room', (_event, code) => callback(code));
  },
  version() {
    return ipcRenderer.invoke('stormfall:version');
  },
  paths() {
    return ipcRenderer.invoke('stormfall:paths');
  },
  ready() {
    return ipcRenderer.invoke('stormfall:ready');
  },
  verify() {
    return ipcRenderer.invoke('stormfall:verify');
  },
  quit() {
    return ipcRenderer.invoke('stormfall:quit');
  },
  // the launcher's own settings rows
  backUpProfile() {
    return ipcRenderer.invoke('stormfall:profileBackup');
  },
  restoreProfile() {
    return ipcRenderer.invoke('stormfall:profileRestore');
  },
  openData() {
    return ipcRenderer.invoke('stormfall:openData');
  },
  // the update, drawn in the launcher
  onUpdate(callback) {
    ipcRenderer.on('stormfall:update', (_event, state) => callback(state));
  },
  checkUpdate() {
    return ipcRenderer.invoke('stormfall:update:check');
  },
  repair() {
    return ipcRenderer.invoke('stormfall:repair');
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