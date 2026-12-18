#!/usr/bin/env node
/* Baza TAC -> shared/tac/XXXX.json (podział po 4 pierwszych cyfrach) + meta.json.
   Źródło: tac_full.csv z github.com/MoazEb/tac-database (licencja MIT).
   Użycie: node tools/build-tac.js [plik.csv]   (bez argumentu pobiera najnowszą wersję) */
const fs = require('fs'), path = require('path'), https = require('https');
const SRC = 'https://raw.githubusercontent.com/MoazEb/tac-database/main/tac_full.csv';
const OUT = path.join(__dirname, '..', 'shared', 'tac');
function get(url) {
  return new Promise((ok, bad) => https.get(url, (r) => {
    if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) return get(r.headers.location).then(ok, bad);
    if (r.statusCode !== 200) return bad(new Error('HTTP ' + r.statusCode));
    const b = []; r.on('data', (c) => b.push(c)); r.on('end', () => ok(Buffer.concat(b).toString('utf8')));
  }).on('error', bad));
}
function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
(async () => {
  const text = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : await get(SRC);
  const rows = parseCsv(text);
  const head = rows.shift().map((x) => x.trim().toLowerCase());
  const iB = head.indexOf('brand'), iT = head.indexOf('tac'), iS = head.indexOf('specs');
  if (iB < 0 || iT < 0 || iS < 0) throw new Error('Nieznany układ kolumn: ' + head);
  const shards = {}; let n = 0;
  for (const r of rows) {
    const tac = String(r[iT] || '').trim();
    if (!/^\d{6,8}$/.test(tac)) continue;
    const key = tac.padStart(8, '0');
    const val = String(r[iB] || '').trim().replace(/\|/g, '/') + '|' + String(r[iS] || '').trim().replace(/\s+/g, ' ');
    const s = (shards[key.slice(0, 4)] = shards[key.slice(0, 4)] || {});
    if (!s[key]) { s[key] = val; n++; }
  }
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  for (const [k, v] of Object.entries(shards)) fs.writeFileSync(path.join(OUT, k + '.json'), JSON.stringify(v));
  fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({ count: n, shards: Object.keys(shards).length, built: new Date().toISOString().slice(0, 10), source: 'github.com/MoazEb/tac-database (MIT)' }));
  console.log('TAC:', n, 'wpisów w', Object.keys(shards).length, 'plikach');
})().catch((e) => { console.error(e); process.exit(1); });
