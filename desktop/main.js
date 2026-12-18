/* IMEI by Paker – okno programu (Electron). Interfejs: wspólny kod z shared/ (folder app/). GPL-3.0, (C) 2026 jkusa87-art */
const { app, BrowserWindow, Menu, shell, session, protocol, net } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const APP = path.join(__dirname, 'app');
let win = null;

// własny adres paker://app/ – działa jak strona https (fetch, worker OCR, kamera), a pliki są lokalne
protocol.registerSchemesAsPrivileged([{ scheme: 'paker', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

function appTitle() {
  try { const I = require(path.join(APP, 'i18n.js')); return I.APP_NAMES[I.pick('', [app.getLocale()])]; }
  catch { return 'IMEI and Serial Number Check by Paker'; }
}
const OK_URL = /^https?:/i;

function createWindow() {
  win = new BrowserWindow({
    width: 1240, height: 800, minWidth: 760, minHeight: 540, backgroundColor: '#0f1420',
    title: appTitle(), icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadURL('paker://app/index.html');
  win.webContents.setWindowOpenHandler(({ url }) => { if (OK_URL.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('paker://app/')) { e.preventDefault(); if (OK_URL.test(url)) shell.openExternal(url); } });
}

Menu.setApplicationMenu(null);
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('paker', (req) => {
      const u = new URL(req.url);
      const rel = path.normalize(decodeURIComponent(u.pathname)).replace(/^([/\\])+/, '');
      const file = path.join(APP, rel);
      if (!file.startsWith(APP)) return new Response('', { status: 403 });
      return net.fetch(pathToFileURL(file).toString());
    });
    const ALLOW = ['media', 'clipboard-read', 'clipboard-sanitized-write'];
    session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(ALLOW.includes(permission)));
    session.defaultSession.setPermissionCheckHandler((wc, permission) => ALLOW.includes(permission));
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
