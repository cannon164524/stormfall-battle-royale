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
const { fork } = require('node:child_process');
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

// ---- updates, on every start ---------------------------------------------
const RELEASES_URL = 'https://api.github.com/repos/cannon164524/stormfall-battle-royale/releases/latest';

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

/* An installed copy downloads and installs the release itself. A portable copy
   has no installer, so the release check below is what reaches it. */
function startInstaller() {
  if (!app.isPackaged) return;
  let autoUpdater = null;
  try { autoUpdater = require('electron-updater').autoUpdater; } catch (err) { return; }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', (info) => {
    if (!win) return;
    dialog.showMessageBox(win, {
      type: 'info',
      title: 'Stormfall ' + info.version + ' is ready',
      message: 'A new build has downloaded and is ready to play.',
      detail: 'Restart now, or install it when you quit.',
      buttons: ['Restart now', 'Later'],
      defaultId: 0,
      cancelId: 1,
    }).then((answer) => {
      if (answer.response === 0) autoUpdater.quitAndInstall();
    });
  });
  autoUpdater.checkForUpdatesAndNotify().catch(() => { /* offline is not an error */ });
}

/* The check every start makes, on the installed and the portable copy alike:
   ask GitHub for the newest release and compare it with this build. With the
   menu it also says when this build is the newest one. */
async function checkUpdates(manual) {
  startInstaller();
  let release = null;
  try {
    const res = await net.fetch(RELEASES_URL, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    });
    if (res.ok) release = await res.json();
  } catch (err) {
    release = null; // no network, no nagging
  }

  const tag = release && release.tag_name ? String(release.tag_name) : '';
  if (!tag || !isNewer(tag, app.getVersion())) {
    if (manual && win) {
      dialog.showMessageBox(win, {
        type: 'info',
        title: 'Stormfall',
        message: 'This is the newest build.',
        detail: 'Version ' + app.getVersion() + '.',
        buttons: ['OK'],
      });
    }
    return;
  }

  if (!win) return;
  const answer = await dialog.showMessageBox(win, {
    type: 'info',
    title: 'Stormfall ' + tag + ' is out',
    message: 'A newer build is on GitHub.',
    detail: 'Version ' + tag + ' replaces ' + app.getVersion() +
      '. An installed copy updates itself; this opens the download for the portable one.',
    buttons: ['Download', 'Later'],
    defaultId: 0,
    cancelId: 1,
  });
  if (answer.response !== 0) return;
  shell.openExternal(release.html_url || 'https://github.com/cannon164524/stormfall-battle-royale/releases/latest');
}

// ---- the window's side ---------------------------------------------------
ipcMain.handle('stormfall:fullscreen', (_event, on) => {
  if (!win) return false;
  if (on === 'toggle') win.setFullScreen(!win.isFullScreen());
  else win.setFullScreen(!!on);
  return win.isFullScreen();
});

ipcMain.handle('stormfall:party', () => ({ port: Number(PARTY_PORT), running: !!party }));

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
    // Every start asks for the newest release, a moment after the lobby paints,
    // so the answer lands over the game and not over the splash.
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
