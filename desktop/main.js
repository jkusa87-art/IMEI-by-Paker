/* IMEI by Paker – okno programu (Electron). Interfejs: wspólny kod z shared/ (folder app/). GPL-3.0, (C) 2026 PakerSoft (pakersoft.com) */
const { app, BrowserWindow, Menu, shell, session, protocol, net } = require('electron');
require('./menu-pol.js'); // Wklej pod prawym przyciskiem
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
function local(url) { try { const u = new URL(url); return u.protocol === 'paker:' && u.hostname === 'app' && !u.port && !u.username && !u.password; } catch { return false; } }
function openExternal(url) { try { const u = new URL(url); if (u.protocol === 'https:' && !u.username && !u.password) shell.openExternal(u.href).catch(() => {}); } catch {} }

function createWindow() {
  win = new BrowserWindow({
    width: 1240, height: 800, minWidth: 760, minHeight: 540, backgroundColor: '#0f1420',
    title: appTitle(), icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadURL('paker://app/index.html');
  win.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!local(url)) { e.preventDefault(); openExternal(url); } });
}

Menu.setApplicationMenu(null);
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('paker', (req) => {
      try {
        if (!local(req.url) || !['GET', 'HEAD'].includes(req.method)) return new Response('', { status: 403 });
        const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '');
        if (/[\\:\0]/.test(rel) || rel.split('/').some(x => x === '..' || x === '.')) return new Response('', { status: 403 });
        const file = path.resolve(APP, rel || 'index.html');
        const relative = path.relative(APP, file);
        if (!relative || relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative)) return new Response('', { status: 403 });
        return net.fetch(pathToFileURL(file).toString());
      } catch { return new Response('', { status: 400 }); }
    });
    const allowed = (wc, permission, origin, details) => {
      if (!wc || !local(wc.getURL()) || !local(origin) || details?.isMainFrame === false) return false;
      if (permission === 'media') {
        return details?.mediaTypes ? details.mediaTypes.length === 1 && details.mediaTypes[0] === 'video' : details?.mediaType === 'video';
      }
      return ['clipboard-read','clipboard-sanitized-write'].includes(permission);
    };
    session.defaultSession.setPermissionRequestHandler((wc,p,cb,d) => cb(allowed(wc,p,d?.requestingUrl || d?.securityOrigin || wc?.getURL(),d)));
    session.defaultSession.setPermissionCheckHandler((wc,p,origin,d) => allowed(wc,p,origin,d));

    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
