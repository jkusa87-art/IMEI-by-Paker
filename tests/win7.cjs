/* Wydanie dla starszych Windows: prawdziwy program na Electronie 22 (32 bity w Windows) otwiera pliki przez paker://, zna model z TAC i czyta IMEI ze zdjęcia.
   Uruchamianie: cd desktop && <electron 22> ../tests/win7.cjs */
const { app, BrowserWindow } = require('electron'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'paker7-')));
process.on('unhandledRejection', (e) => { console.error(e); process.exit(1); });
setTimeout(() => { console.error('Za długo'); process.exit(1); }, 150000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), errs = [];
app.on('web-contents-created', (_e, wc) => { wc.on('console-message', (e, l, m) => { if (l > 2 && !/net::|Failed to load resource/.test(m)) errs.push(m); }); wc.on('preload-error', (e, p, x) => errs.push('preload: ' + x)); });
require('../desktop/main.js');
(async () => {
  assert.equal(parseInt(process.versions.electron, 10), 22); if (process.platform === 'win32') assert.equal(process.arch, 'ia32');
  await app.whenReady(); let w; for (let i = 0; i < 60 && !((w = BrowserWindow.getAllWindows()[0]) && !w.webContents.isLoading()); i++) await wait(300); await wait(1500);
  const js = (c) => w.webContents.executeJavaScript(c, true), until = async (c, what, n = 80) => { for (let i = 0; i < n; i++) { if (await js(c)) return; await wait(500); } throw new Error(what); };
  assert.equal(w.webContents.getURL().startsWith('paker://app/'), true);
  assert.equal(await js("document.querySelector('#num') !== null"), true, 'okno ma być narysowane');
  assert.equal(await js("fetch('tac/meta.json').then((r) => r.json()).then((m) => typeof m)"), 'object');
  for (const bad of ['..%2fmain.js', '..%5cmain.js', 'brak.json']) assert.equal(await js(`fetch('paker://app/${bad}').then((r) => r.ok, () => false)`), false, bad);
  await js(`(async () => { const c = document.createElement('canvas'); c.width = 1250; c.height = 340; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1250, 340); x.fillStyle = '#000'; x.font = 'bold 54px monospace'; x.fillText('IMEI 1: 00 123456 789012 8', 40, 90);
    const b = await new Promise((r) => c.toBlob(r)), d = new DataTransfer(); d.items.add(new File([b], 'proba.png', { type: 'image/png' })); const f = document.querySelector('#file'); f.files = d.files; f.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await until("document.querySelector('#num').value === '001234567890128'", 'IMEI ze zdjęcia nie został odczytany', 200);
  if (process.env.OBRAZ) fs.writeFileSync(process.env.OBRAZ, (await w.webContents.capturePage()).toPNG());
  assert.deepEqual(errs, []); console.log('Wydanie dla starszych Windows: OK'); app.exit(0);
})().catch((e) => { console.error(e, errs); process.exit(1); });
