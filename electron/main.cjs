/* Stormfall — the desktop shell.
 *
 * The game is a page, so the window is a page: index.html, css/, js/, fonts/,
 * assets/ and vendor/ are served from a loopback server inside the app, which
 * is what lets the game load its ES modules (Chromium refuses module imports
 * over file://). The window is a real app around it: a splash while the island
 * opens, a tray, a menu with profile backup and restore, deep links, a
 * notification when a friend joins the room, and updates from GitHub Releases.
 */
const {
  app,
  BrowserWindow,
  Menu,
  Notification,
  Tray,
  clipboard,
  dialog,
  ipcMain,
  nativeImage,
  net,
  shell,
} = require('electron');
const { fork, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PARTY_PORT = process.env.STORMFALL_PARTY_PORT || '8787';
const PROFILE_FILE = 'stormfall-profile.json';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.glb': 'model/gltf-binary',
  '.txt': 'text/plain; charset=utf-8',
};

let win = null;
let splash = null;
let tray = null;
let server = null;
let party = null;
let base = '';

app.setName('Stormfall');

// ---- the page, over http on the loopback ---------------------------------
function serve() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const pathname = decodeURIComponent(String(req.url || '/').split('?')[0].split('#')[0]);
      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const file = path.join(ROOT, rel);
      if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }).end('forbidden');
        return;
      }
      fs.readFile(file, (err, data) => {
        if (err) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('not found: ' + rel);
          return;
        }
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
          'Cache-Control': 'no-store',
        });
        res.end(data);
      });
    });
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

// ---- the party relay, from the game's own server/party-server.js ----------
function startPartyServer() {
  const script = path.join(ROOT, 'server', 'party-server.js')
    .replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
  try {
    party = fork(script, [], {
      env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1', PORT: PARTY_PORT }),
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true,
    });
    party.stdout.on('data', (bytes) => {
      const line = String(bytes);
      if (line.indexOf('friend joined') >= 0) {
        note('A friend joined your room', 'MULTIPLAYER → JOIN, then the six-digit code.');
      }
    });
    party.on('error', () => { party = null; });
    party.on('exit', () => { party = null; });
  } catch (err) {
    party = null; // the game falls back to Supabase, as it does in a tab
  }
  return party;
}

function note(title, body) {
  if (!Notification.isSupported()) return;
  try {
    new Notification({ title: 'Stormfall — ' + title, body: body || '', silent: false }).show();
  } catch (err) { /* no notification on this Windows setup */ }
}

// ---- the splash while the island opens -----------------------------------
function createSplash() {
  splash = new BrowserWindow({
    width: 640,
    height: 360,
    frame: false,
    resizable: false,
    show: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: '#050b14',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  splash.once('ready-to-show', () => { if (splash) splash.show(); });
  splash.loadURL(base + 'splash.html').catch(() => {});
}

function dropSplash() {
  if (!splash) return;
  try { splash.close(); } catch (err) { /* already closed */ }
  splash = null;
}

// ---- the game window ------------------------------------------------------
function createWindow() {
  win = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#050b14',
    title: 'Stormfall — Season 10',
    show: false,
    fullscreen: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
    },
  });

  win.once('ready-to-show', () => {
    dropSplash();
    win.show();
    win.focus();
  });

  // Nothing navigates the window away from the game; links out to the web (the
  // announcement and weapon-stat Gists, for one) open in the browser.
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(base)) event.preventDefault();
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url) && !url.startsWith(base)) shell.openExternal(url);
    return { action: 'deny' };
  });

  // F11 belongs to the window: the game keeps the F row for its own keys.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    }
  });

  win.webContents.on('did-fail-load', (_event, code, description) => {
    if (code === -3) return; // aborted, the window moved on to another load
    dropSplash();
    dialog.showErrorBox('Stormfall could not start', description || String(code));
  });

  win.on('closed', () => { win = null; });

  win.loadURL(base + 'index.html');
}

// ---- profile: back it up to a file, or put it back -----------------------
async function backUpProfile() {
  if (!win) return;
  let storage = {};
  try {
    const dump = await win.webContents.executeJavaScript('JSON.stringify(localStorage)');
    storage = dump ? JSON.parse(dump) : {};
  } catch (err) {
    dialog.showErrorBox('Stormfall', 'The profile could not be read: ' + err.message);
    return;
  }
  const picked = await dialog.showSaveDialog(win, {
    title: 'Back up the Stormfall profile',
    defaultPath: path.join(app.getPath('documents'), PROFILE_FILE),
    filters: [{ name: 'Stormfall profile', extensions: ['json'] }],
  });
  if (picked.canceled || !picked.filePath) return;
  const data = { app: 'stormfall', season: 10, exported: new Date().toISOString(), storage };
  try {
    fs.writeFileSync(picked.filePath, JSON.stringify(data, null, 2) + '\n');
  } catch (err) {
    dialog.showErrorBox('Stormfall', 'The profile could not be written: ' + err.message);
    return;
  }
  note('Profile backed up', path.basename(picked.filePath));
}

async function restoreProfile() {
  if (!win) return;
  const picked = await dialog.showOpenDialog(win, {
    title: 'Restore the Stormfall profile',
    properties: ['openFile'],
    filters: [{ name: 'Stormfall profile', extensions: ['json'] }],
  });
  if (picked.canceled || !picked.filePaths.length) return;
  let storage;
  try {
    const data = JSON.parse(fs.readFileSync(picked.filePaths[0], 'utf8'));
    storage = data && data.storage ? data.storage : data;
    if (!storage || typeof storage !== 'object') throw new Error('no storage in that file');
  } catch (err) {
    dialog.showErrorBox('Stormfall', 'That file is not a Stormfall profile: ' + err.message);
    return;
  }
  const put = '(() => { const data = ' + JSON.stringify(storage) + ';' +
    ' localStorage.clear();' +
    ' Object.keys(data).forEach((key) => localStorage.setItem(key, String(data[key])));' +
    ' return true; })()';
  try {
    await win.webContents.executeJavaScript(put);
  } catch (err) {
    dialog.showErrorBox('Stormfall', 'The profile could not be restored: ' + err.message);
    return;
  }
  win.webContents.reload();
  note('Profile restored', path.basename(picked.filePaths[0]));
}

// ---- deep links: stormfall://room/123456 ---------------------------------
function openLink(url) {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  }
  const room = /^stormfall:\/\/room\/(\d{6})/i.exec(url);
  if (!room) {
    if (win) dialog.showMessageBox(win, { type: 'info', message: 'That Stormfall link is not a room link.' });
    return;
  }
  clipboard.writeText(room[1]);
  if (!win) return;
  dialog.showMessageBox(win, {
    type: 'info',
    title: 'Join a room',
    message: 'Room code ' + room[1] + ' is on the clipboard.',
    detail: 'Open MULTIPLAYER, type the code into JOIN, and press JOIN.',
    buttons: ['OK'],
  });
}

// ---- the menu and the tray -----------------------------------------------
function about() {
  dialog.showMessageBox(win, {
    type: 'info',
    title: 'Stormfall',
    message: 'Stormfall — Season 10c',
    detail: 'Version ' + app.getVersion() + ' · v10.05PT\n\n' +
      'A battle royale: drop, loot, build and outlast the storm.\n' +
      'The profile lives in ' + app.getPath('userData') + '.',
    buttons: ['OK'],
  });
}

function controls() {
  dialog.showMessageBox(win, {
    type: 'info',
    title: 'Controls',
    message: 'Controls',
    detail: 'WASD move · Shift sprint · Space jump · Mouse look, click to fire\n' +
      'R reload · Q build · E use · F pocket item · I inventory\n' +
      'H quick heal · G drop the held item · F11 fullscreen',
    buttons: ['OK'],
  });
}

function relayAddress() {
  dialog.showMessageBox(win, {
    type: 'info',
    title: 'Party relay',
    message: 'This PC runs the party relay on port ' + PARTY_PORT,
    detail: 'This PC:  ws://127.0.0.1:' + PARTY_PORT + '/party\n' +
      'Another PC on the same Wi-Fi:  ws://<this PC\'s IPv4>:' + PARTY_PORT + '/party\n\n' +
      'Paste it in MULTIPLAYER → PARTY SERVER, tap SAVE, then TEST. ' +
      'Allow Stormfall through the Windows firewall when it asks. ' +
      'A relay that cannot start leaves the game on Supabase.',
    buttons: ['OK'],
  });
}

function toggleFullscreen() {
  if (win) win.setFullScreen(!win.isFullScreen());
}

function buildMenu() {
  return Menu.buildFromTemplate([
    {
      label: 'Stormfall',
      submenu: [
        { label: 'About Stormfall', click: about },
        { type: 'separator' },
        { label: 'Quit', role: 'quit' },
      ],
    },
    {
      label: 'Game',
      submenu: [
        { label: 'Reload', accelerator: 'F5', click: () => win && win.webContents.reload() },
        { label: 'Fullscreen', accelerator: 'F11', click: toggleFullscreen },
        { label: 'Check for updates…', click: () => checkUpdates(true) },
        { type: 'separator' },
        { label: 'Back up profile…', click: backUpProfile },
        { label: 'Restore profile…', click: restoreProfile },
        { type: 'separator' },
        { label: 'Open data folder', click: () => shell.openPath(app.getPath('userData')) },
      ],
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Controls', click: controls },
        { label: 'Party relay address', click: relayAddress },
      ],
    },
  ]);
}

function makeTray() {
  let image = null;
  try { image = nativeImage.createFromPath(path.join(ROOT, 'assets', 'tray.png')); } catch (err) { image = null; }
  if (!image || image.isEmpty()) return;
  try {
    tray = new Tray(image.resize({ width: 16, height: 16 }));
  } catch (err) {
    tray = null; // no tray on this Windows setup, the window is still the game
    return;
  }
  tray.setToolTip('Stormfall — Season 10');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show Stormfall', click: () => { win.show(); win.focus(); } },
    { label: 'Fullscreen', click: toggleFullscreen },
    { label: 'Check for updates…', click: () => checkUpdates(true) },
    { type: 'separator' },
    { label: 'Back up profile…', click: backUpProfile },
    { label: 'Party relay address', click: relayAddress },
    { type: 'separator' },
    { label: 'Quit', role: 'quit' },
  ]));
  tray.on('click', () => { win.show(); win.focus(); });
}

// ---- updates, in the game -------------------------------------------------
const RELEASES_URL = 'https://api.github.com/repos/cannon164524/stormfall-battle-royale/releases/latest';

/* What the update bar in the game shows. It is sent to the page, so the update
   is part of the game and not a dialog: none, checking, current, available,
   downloading, ready or failed. */
let update = {
  phase: 'none',
  version: '',
  percent: 0,
  size: 0,
  portable: false,
  manual: false,
  error: '',
  releaseUrl: '',
  assetUrl: '',
};
let updater = null;      // electron-updater, for an installed copy
let installerFile = '';  // the downloaded exe, for a portable copy

function sendUpdate() {
  if (!win || win.isDestroyed()) return;
  try { win.webContents.send('stormfall:update', update); } catch (err) { /* not loaded yet */ }
}

function setUpdate(patch) {
  update = Object.assign({}, update, patch);
  sendUpdate();
}

/* 10.0.10 is newer than 10.0.5; anything that is not a version is not newer. */
function isNewer(remote, local) {
  const parse = (text) => String(text || '').replace(/^v/i, '').split(/[.+-]/).map((part) => parseInt(part, 10) || 0);
  const a = parse(remote);
  const b = parse(local);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

/* Every start asks GitHub for the newest release. A newer one is handed to the
   update bar: the download happens in the app, not in a browser. */
async function checkUpdates(manual) {
  const portable = !!process.env.PORTABLE_EXECUTABLE_FILE;
  setUpdate({ phase: 'checking', manual: !!manual, portable, percent: 0, error: '' });
  let release = null;
  try {
    const res = await net.fetch(RELEASES_URL, { headers: { Accept: 'application/vnd.github+json' } });
    if (res.ok) release = await res.json();
  } catch (err) {
    release = null; // no network, no nagging
  }
  const tag = release && release.tag_name ? String(release.tag_name) : '';
  if (!tag || !isNewer(tag, app.getVersion())) {
    setUpdate({ phase: manual ? 'current' : 'none', version: app.getVersion() });
    return;
  }
  const assets = (release && release.assets) || [];
  // The installer for an installed copy, the portable exe for a portable copy.
  // The setup installer is never the one a portable copy swaps itself with.
  const asset = portable
    ? assets.find((a) => /\.exe$/i.test(a.name) && !/setup/i.test(a.name))
    : assets.find((a) => /setup.*\.exe$/i.test(a.name)) || assets.find((a) => /\.exe$/i.test(a.name));
  setUpdate({
    phase: 'available',
    version: tag.replace(/^v/i, ''),
    size: asset ? asset.size : 0,
    assetUrl: asset ? asset.browser_download_url : '',
    releaseUrl: release.html_url || '',
  });

  // A release is published before its files finish uploading, so a build with no
  // file is asked about again rather than left as a bar with no GET behind it.
  if (!asset && (manual || update.autoRetries < 3)) {
    update.autoRetries = (update.autoRetries || 0) + 1;
    setTimeout(() => checkUpdates(), 20000);
  }
}

/* Download pressed in the game. An installed copy lets electron-updater fetch
   and run the installer; a portable copy downloads the new exe itself and
   swaps it in when the game quits. */
async function downloadUpdate() {
  if (update.phase !== 'available' || !app.isPackaged) return false;
  setUpdate({ phase: 'downloading', percent: 0, error: '' });
  return update.portable ? downloadPortable() : downloadInstalled();
}

function downloadInstalled() {
  try { updater = require('electron-updater').autoUpdater; } catch (err) { updater = null; }
  if (!updater) {
    setUpdate({ phase: 'failed', error: 'The installer could not start.' });
    return false;
  }
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = true;
  updater.on('download-progress', (progress) => setUpdate({ phase: 'downloading', percent: Math.floor(progress.percent || 0) }));
  updater.on('update-downloaded', () => setUpdate({ phase: 'ready', percent: 100 }));
  updater.on('error', (err) => setUpdate({ phase: 'failed', error: String((err && err.message) || err) }));
  // electron-updater downloads only what it has checked, so the check comes
  // first here: that is the step the Download button used to skip.
  updater.checkForUpdates()
    .then(() => updater.downloadUpdate())
    .catch((err) => setUpdate({ phase: 'failed', error: String((err && err.message) || err) }));
  return true;
}

async function downloadPortable() {
  try {
    // A release shows before its files finish uploading, so a missing file is
    // asked for again before the bar gives up.
    if (!update.assetUrl) {
      await checkUpdates();
      if (update.phase !== 'available' || !update.assetUrl) throw new Error('The release has no exe yet.');
    }
    const res = await net.fetch(update.assetUrl, { redirect: 'follow' });
    if (!res.ok || !res.body) throw new Error('The download answered ' + res.status + '.');
    const total = Number(res.headers.get('content-length') || update.size || 0);
    const file = path.join(app.getPath('temp'), 'Stormfall-' + update.version + '.exe');
    const out = fs.createWriteStream(file);
    let done = 0;
    let shown = -1;
    for await (const chunk of res.body) {
      done += chunk.length;
      if (!out.write(chunk)) await new Promise((resolve) => out.once('drain', resolve));
      const percent = total ? Math.min(100, Math.floor((done / total) * 100)) : 0;
      if (percent !== shown) {
        shown = percent;
        setUpdate({ percent });
      }
    }
    await new Promise((resolve) => out.end(resolve));
    installerFile = file;
    setUpdate({ phase: 'ready', percent: 100, size: done });
    return true;
  } catch (err) {
    setUpdate({ phase: 'failed', error: String((err && err.message) || err) });
    return false;
  }
}

/* Restart pressed in the game: the installer runs, or the new portable exe is
   moved over this one once the game has quit, and starts again. */
function installNow() {
  if (update.phase !== 'ready') return false;
  if (updater) {
    updater.quitAndInstall();
    return true;
  }
  if (!app.isPackaged || !installerFile) return false;
  const target = process.env.PORTABLE_EXECUTABLE_FILE || '';
  if (!target) {
    setUpdate({ phase: 'failed', error: 'This copy has nowhere to put the new build.' });
    return false;
  }
  try {
    const script = path.join(app.getPath('temp'), 'stormfall-update.cmd');
    fs.writeFileSync(script, [
      '@echo off',
      'set "PID=' + process.pid + '"',
      ':wait',
      'tasklist /fi "PID eq %PID%" 2>nul | find "%PID%" >nul',
      'if not errorlevel 1 (',
      '  ping -n 2 127.0.0.1 >nul',
      '  goto wait',
      ')',
      'move /y "' + installerFile + '" "' + target + '" >nul',
      'start "" "' + target + '"',
    ].join('\r\n'));
    const child = spawn('cmd.exe', ['/c', 'start', '/min', 'cmd', '/c', script], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
    app.quit();
    return true;
  } catch (err) {
    setUpdate({ phase: 'failed', error: String((err && err.message) || err) });
    return false;
  }
}

// ---- the window's side ---------------------------------------------------
ipcMain.handle('stormfall:fullscreen', (_event, on) => {
  if (!win) return false;
  if (on === 'toggle') win.setFullScreen(!win.isFullScreen());
  else win.setFullScreen(!!on);
  return win.isFullScreen();
});

ipcMain.handle('stormfall:party', () => ({ port: Number(PARTY_PORT), running: !!party }));

// ---- the update bar's own buttons ----------------------------------------
ipcMain.handle('stormfall:update:download', () => downloadUpdate());
ipcMain.handle('stormfall:update:install', () => installNow());
ipcMain.handle('stormfall:update:dismiss', () => { setUpdate({ phase: 'none' }); return true; });
ipcMain.handle('stormfall:open', (_event, url) => {
  if (typeof url === 'string' && /^https:\/\//i.test(url)) shell.openExternal(url);
  return true;
});

// ---- start ---------------------------------------------------------------
const locked = app.requestSingleInstanceLock();

if (!locked) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
    const link = argv.find((arg) => /^stormfall:\/\//i.test(arg));
    if (link) openLink(link);
  });

  app.on('open-url', (event, url) => {
    event.preventDefault();
    openLink(url);
  });

  app.setAppUserModelId('com.cannon.stormfall');

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(buildMenu());
    try {
      server = await serve();
      base = 'http://127.0.0.1:' + server.address().port + '/';
    } catch (err) {
      dialog.showErrorBox('Stormfall could not start', String(err && err.message ? err.message : err));
      app.quit();
      return;
    }
    if (process.defaultApp) {
      app.setAsDefaultProtocolClient('stormfall', process.execPath, [path.resolve(process.argv[1])]);
    } else {
      app.setAsDefaultProtocolClient('stormfall');
    }
    startPartyServer();
    makeTray();
    createSplash();
    createWindow();
    // The update bar is in the page, so the state is sent again whenever the
    // page loads, and the check runs a moment after the lobby paints.
    win.webContents.on('did-finish-load', sendUpdate);
    setTimeout(() => checkUpdates(), 6000);
  });

  app.on('window-all-closed', () => app.quit());

  app.on('before-quit', () => {
    if (server) server.close();
    if (party) {
      try { party.kill(); } catch (err) { /* already gone */ }
    }
  });
}
