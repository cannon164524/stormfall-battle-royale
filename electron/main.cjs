/* Stormfall — the desktop shell.
 *
 * The game is a page, so the window is a page: index.html, css/, js/, fonts/
 * and vendor/ are served from a loopback server inside the app. Serving over
 * http://127.0.0.1 is what lets the game load its ES modules (Chromium refuses
 * module imports over file://), and it is also what the browser build does.
 */
const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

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
  '.txt': 'text/plain; charset=utf-8',
};

let win = null;
let server = null;

function serve() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const pathname = decodeURIComponent(String(req.url || '/').split('?')[0].split('#')[0]);
      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const file = path.join(ROOT, rel);
      if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
        res.writeHead(403).end('forbidden');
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

function createWindow(base) {
  win = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#050b14',
    title: 'Stormfall — Season 9',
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

  win.setMenuBarVisibility(false);

  win.once('ready-to-show', () => {
    win.show();
    win.focus();
  });

  // Nothing navigates the window away from the game, and links out to the web
  // (the credit gists, for one) open in the player's browser instead.
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(base)) event.preventDefault();
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url) && !url.startsWith(base)) shell.openExternal(url);
    return { action: 'deny' };
  });

  // F11 is the window's, not the page's: the game uses the F row for pockets.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    }
  });

  win.webContents.on('did-fail-load', (_event, code, description) => {
    if (code === -3) return; // aborted, the window moved on to another load
    dialog.showErrorBox('Stormfall could not start', description || String(code));
  });

  win.on('closed', () => { win = null; });

  win.loadURL(base + 'index.html');
}

ipcMain.handle('stormfall:fullscreen', (_event, on) => {
  if (!win) return false;
  if (on === 'toggle') win.setFullScreen(!win.isFullScreen());
  else win.setFullScreen(!!on);
  return win.isFullScreen();
});

const locked = app.requestSingleInstanceLock();

if (!locked) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  app.setAppUserModelId('com.cannon.stormfall');

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    let base;
    try {
      server = await serve();
      base = 'http://127.0.0.1:' + server.address().port + '/';
    } catch (err) {
      dialog.showErrorBox('Stormfall could not start', String(err && err.message ? err.message : err));
      app.quit();
      return;
    }
    createWindow(base);
  });

  app.on('window-all-closed', () => app.quit());

  app.on('before-quit', () => {
    if (server) server.close();
  });
}
