#!/usr/bin/env node
/* Versioned TAC shards. The upstream project publishes its database under MIT;
   its upstream/community data is not an authoritative GSMA register. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), https = require('node:https'), crypto = require('node:crypto');
const SOURCE = Object.freeze({
  repo: 'MoazEb/tac-database', commit: 'f5e453f4fbd1b174bd6476bc6acd04783e0ee651',
  blob: '1f201935574c603e351ff5c7d83db3dde655186e', date: '2026-12-03', license: 'MIT'
});
const SRC = 'https://raw.githubusercontent.com/' + SOURCE.repo + '/' + SOURCE.commit + '/tac_full.csv';
const OUT = path.join(__dirname, '..', 'shared', 'tac');
const MAX_BYTES = 64 * 1024 * 1024;
function get(url) {
  return new Promise((ok, bad) => {
    const req = https.get(url, r => {
      if (r.statusCode !== 200) { r.resume(); bad(new Error('HTTP ' + r.statusCode)); return; }
      const chunks = []; let size = 0;
      r.on('data', c => { size += c.length; if (size > MAX_BYTES) req.destroy(new Error('TAC CSV exceeds size limit')); else chunks.push(c); });
      r.on('error', bad);
      r.on('end', () => ok(Buffer.concat(chunks)));
    });
    req.setTimeout(30000, () => req.destroy(new Error('TAC download timeout')));
    const deadline = setTimeout(() => req.destroy(new Error('TAC download deadline exceeded')), 120000);
    req.on('close', () => clearTimeout(deadline)).on('error', bad);
  });
}
function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false, closed = false;
  text = text.replace(/^\uFEFF/, '');
  const cell = () => { row.push(cur); cur = ''; closed = false; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else { q = false; closed = true; } } else cur += c; continue; }
    if (c === ',' ) cell();
    else if (c === '\n') { cell(); rows.push(row); row = []; }
    else if (c === '\r' && text[i+1] === '\n') continue;
    else if (closed) throw new Error('Invalid quoted CSV cell at ' + i);
    else if (c === '"' && !cur) q = true;
    else if (c === '"') throw new Error('Invalid CSV quote at ' + i);
    else cur += c;
  }
  if (q) throw new Error('Unclosed CSV quote');
  if (cur || row.length || closed) { cell(); rows.push(row); }
  return rows;
}
function build(text) {
  const rows = parseCsv(text);
  const head = (rows.shift() || []).map(x => x.trim().toLowerCase());
  const iB = head.indexOf('brand'), iT = head.indexOf('tac'), iS = head.indexOf('specs');
  if (iB < 0 || iT < 0 || iS < 0) throw new Error('Unexpected TAC CSV header');
  const shards = Object.create(null); let count = 0, ambiguous = 0, skipped = 0;
  for (const r of rows) {
    const tac = String(r[iT] || '').trim(), brand = String(r[iB] || '').trim().replace(/\|/g, '/'), specs = String(r[iS] || '').trim().replace(/\s+/g,' ');
    if (!/^\d{6,8}$/.test(tac) || !brand || !specs || brand.length > 200 || specs.length > 2000) { skipped++; continue; }
    const key = tac.padStart(8, '0'), val = brand + '|' + specs;
    const shard = shards[key.slice(0,4)] ||= Object.create(null);
    const old = shard[key];
    if (!old) { shard[key] = val; count++; }
    else if (Array.isArray(old)) { if (!old.includes(val)) old.push(val); }
    else if (old !== val) { shard[key] = [old, val]; ambiguous++; }
  }
  for (const shard of Object.values(shards)) for (const value of Object.values(shard)) if (Array.isArray(value)) value.sort();
  return { shards, count, ambiguous, skipped };
}
/* Oznaczenie modelu -> nazwa (do rozpoznawania części po napisie). Tylko marki, których części trafiają do serwisu. */
const BRANDS = /^(samsung|xiaomi|redmi|poco|huawei|honor|oppo|realme|oneplus|vivo|iqoo|motorola|apple|google|sony|nokia|hmd|lg|nothing)$/i;
function modelIndex(shards) {
  const C = require('../shared/core.js'), all = new Map();
  for (const shard of Object.values(shards)) for (const value of Object.values(shard)) for (const v of [].concat(value)) {
    const i = v.indexOf('|'), s = C.parseSpecs(v.slice(0, i), v.slice(i + 1)), code = s.code.toUpperCase().split('/')[0];
    if (!BRANDS.test(s.brand) || !/^(?=.*[A-Z])(?=.*\d)[A-Z0-9-]{5,16}$/.test(code) || s.name.toUpperCase().includes(code)) continue;
    if (!all.has(code)) all.set(code, new Map());
    const names = all.get(code); names.set(s.name, (names.get(s.name) || 0) + 1);
  }
  return Object.fromEntries([...all].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([c, n]) => [c, [...n].sort((a, b) => b[1] - a[1])[0][0]]));
}
function gitBlobHash(bytes) {
  return crypto.createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
}
async function main() {
  const local = process.argv[2];
  const bytes = local ? fs.readFileSync(local) : await get(SRC);
  if (bytes.length > MAX_BYTES) throw new Error('TAC CSV exceeds size limit');
  if (!local && gitBlobHash(bytes) !== SOURCE.blob) throw new Error('Pinned TAC source does not match expected Git blob');
  const data = build(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  if (!data.count || (!local && data.count < 200000)) throw new Error('TAC database incomplete');
  const prefixes = Object.keys(data.shards).sort();
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  const tmp = fs.mkdtempSync(path.join(path.dirname(OUT), '.tac-'));
  try {
    for (const k of prefixes) fs.writeFileSync(path.join(tmp, k + '.json'), JSON.stringify({ sha256, records: data.shards[k] }));
    fs.writeFileSync(path.join(tmp, 'models.json'), JSON.stringify(modelIndex(data.shards)));
    fs.writeFileSync(path.join(tmp, 'meta.json'), JSON.stringify({
      format: 2, count: data.count, ambiguous: data.ambiguous, skipped: data.skipped, shards: prefixes.length, prefixes,
      built: new Date().toISOString().slice(0,10), source: local ? 'local CSV' : SOURCE.repo, sourceDate: local ? null : SOURCE.date,
      sourceCommit: local ? null : SOURCE.commit, license: local ? null : SOURCE.license,
      sha256
    }));
    // Only replace the previous database after all files have been validated/written.
    fs.rmSync(OUT, { recursive: true, force: true });
    fs.renameSync(tmp, OUT);
  } finally { fs.rmSync(tmp, {recursive:true,force:true}); }
  console.log('TAC:', data.count, 'entries,', data.ambiguous, 'ambiguous,', prefixes.length, 'shards');
}
if (require.main === module) main().catch(e => { console.error(e.message); process.exitCode = 1; });
module.exports = { build, modelIndex, parseCsv, gitBlobHash, SOURCE };
