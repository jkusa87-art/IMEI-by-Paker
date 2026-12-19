/* node tests/test.js */
const assert = require('assert');
const C = require('../shared/core.js');
let n = 0; const t = (name, f) => { f(); n++; };
t('luhn', () => {
  assert.strictEqual(C.luhnDigit('49015420323751'), '8');
  assert.ok(C.luhnOk('490154203237518'));
  assert.ok(!C.luhnOk('490154203237519'));
});
t('parseImei', () => {
  let r = C.parseImei('35-209900-176148-1');
  assert.ok(r.ok); assert.strictEqual(r.tac, '35209900'); assert.strictEqual(r.rbi[0], 'BABT');
  r = C.parseImei('35209900176148'); assert.ok(r.ok && r.added); assert.strictEqual(r.imei, '352099001761481');
  r = C.parseImei('3520990017614823'); assert.ok(r.isSv); assert.strictEqual(r.svn, '23'); assert.strictEqual(r.imei, '352099001761481');
  r = C.parseImei('352099001761482'); assert.ok(!r.ok); assert.strictEqual(r.error, 'luhn'); assert.strictEqual(r.expected, '1');
  assert.strictEqual(C.parseImei('123').error, 'length');
});
t('parseSpecs', () => {
  let s = C.parseSpecs('SAMSUNG', 'SAMSUNG GALAXY S24+, Samsung SM-S926B/DS2024');
  assert.strictEqual(s.name, 'Samsung Galaxy S24+'); assert.strictEqual(s.code, 'SM-S926B/DS'); assert.strictEqual(s.year, '2024');
  s = C.parseSpecs('APPLE', 'APPLE IPHONE 15 PRO MAX, Apple iPhone 15 Pro Max, A3108, 2023');
  assert.strictEqual(s.name, 'Apple iPhone 15 Pro Max'); assert.strictEqual(s.code, 'A3108'); assert.strictEqual(s.year, '2023');
  s = C.parseSpecs('XIAOMI', 'XIAOMI REDMI NOTE 14S, Xiaomi 2502FRA65G, Global Model, 2025');
  assert.strictEqual(s.name, 'Xiaomi Redmi Note 14S'); assert.strictEqual(s.year, '2025'); assert.ok(s.variants.includes('Global Model'), JSON.stringify(s));
  s = C.parseSpecs('REALME', 'REALME GT MASTER EDITION, Realme Chongqing RMX33632021, QC SD 778G 5G');
  assert.strictEqual(s.year, '2021'); assert.strictEqual(s.code, 'RMX3363');
  s = C.parseSpecs('SIMCOM', 'SIMCOM, SIMCOM SIM7600G'); assert.strictEqual(s.name, 'SIMCOM SIM7600G'.replace('SIMCOM SIM','Simcom SIM'));
  s = C.parseSpecs('ONEPLUS', '1+ OPD2481, OnePlus OPD2481'); assert.ok(/^OnePlus/.test(s.name), s.name);
  s = C.parseSpecs('NOKIA', 'NOKIA 8250'); assert.strictEqual(s.name, 'Nokia 8250');
  console.log('   ', C.parseSpecs('SAMSUNG', 'SAMSUNG GALAXY A14, Samsung Galaxy A14 4G, SM-A145F (Telstra?), 2023'));
});
t('samsung region', () => {
  assert.strictEqual(C.samsungRegion('SM-S926B/DS').region, 'EU');
  assert.strictEqual(C.samsungRegion('SM-S926U').region, 'US');
  assert.ok(C.samsungRegion('SM-S926B/DS').dual);
});
t('serials', () => {
  let g = C.guessVendor('C02XK1ABJGH5'); assert.strictEqual(g[0].vendor, 'apple');
  let d = C.decodeApple('C02XK1ABJGH5'); assert.strictEqual(d.year, 2018); assert.strictEqual(d.plant, 'CN');
  g = C.guessVendor('5CD1234XYZ'); assert.strictEqual(g[0].vendor, 'hp');
  d = C.decodeHp('5CD1234XYZ', 2026); assert.strictEqual(d.year, 2021); assert.strictEqual(d.week, 23);
  g = C.guessVendor('PF1ABCDE'); assert.strictEqual(g[0].vendor, 'lenovo');
  g = C.guessVendor('1ABC234'); assert.strictEqual(g[0].vendor, 'dell');
  assert.strictEqual(C.decodeDell('1ABC234').esc, String(parseInt('1ABC234', 36)).replace(/\B(?=(\d{3})+(?!\d))/g, '-'));
  g = C.guessVendor('20XW004GPB'); assert.strictEqual(g[0].vendor, 'lenovo-mtm');
  assert.strictEqual(C.decodeSerial('lenovo-mtm', '20XW004GPB').mtm, '20XW');
});
t('extract', () => {
  const txt = 'Model: SM-S926B/DS\nIMEI 1: 35 209900 176148 1\nIMEI2: 3S2O99OO17614 99\nS/N: R5CX12ABCDE\nMade in Vietnam';
  const e = C.extractIds(txt);
  assert.strictEqual(e.imeis[0].value, '352099001761481'); assert.strictEqual(e.imeis[0].label, 'IMEI 1');
  assert.ok(e.serials.some((x) => x.value === 'R5CX12ABCDE'), JSON.stringify(e));
  const e2 = C.extractIds('Lenovo\nMTM: 20XW-004GPB\nS/N: PF2ABCDE\nP/N 5B10W13900');
  assert.ok(e2.serials.some((x) => x.kind === 'mtm' && x.value === '20XW004GPB'), JSON.stringify(e2));
  assert.ok(e2.serials.some((x) => x.kind === 'sn' && x.value === 'PF2ABCDE'));
  console.log('    IMEI2 ->', e.imeis[1] && e.imeis[1].value);
  assert.deepStrictEqual(C.classifyCode('352099001761481'), { type: 'imei', value: '352099001761481' });
  assert.strictEqual(C.classifyCode('S/N:PF2ABCDE').value, 'PF2ABCDE');
});
t('wiki', () => {
  const wt = `{{Short description|x}}{{Infobox mobile phone
| name = Samsung Galaxy S24
| image = File:Galaxy S24.png
| brand = Samsung Galaxy
| manufacturer = [[Samsung Electronics]]
| released = {{start date and age|2024|01|31}}
| os = '''Original:''' [[Android 14]] with [[One UI]] 6.1<br>'''Current:''' Android 16 with One UI 8.0<ref>{{cite web|url=x}}</ref>
| soc = {{plainlist|
* [[Qualcomm Snapdragon]] 8 Gen 3
* [[Exynos]] 2400}}
| memory = 8&nbsp;GB [[LPDDR5X]]
| dimensions = {{convert|147|x|70.6|x|7.6|mm|in|abbr=on}}
| weight = {{convert|167|g|oz|abbr=on}}
| colors = {{hlist|Onyx Black|Marble Grey}}
}}
Text`;
  const r = C.infoboxSpecs(wt);
  const m = Object.fromEntries(r.specs);
  assert.strictEqual(m.released, '2024-01-31');
  assert.strictEqual(m.dimensions, '147 × 70.6 × 7.6 mm');
  assert.strictEqual(m.weight, '167 g');
  assert.ok(/Original: Android 14 with One UI 6\.1\nCurrent: Android 16/.test(m.os), m.os);
  assert.strictEqual(m.soc, 'Qualcomm Snapdragon 8 Gen 3\nExynos 2400');
  assert.strictEqual(m.memory, '8 GB LPDDR5X');
  assert.strictEqual(r.image, 'Galaxy S24.png');
  assert.strictEqual(r.manufacturer, 'Samsung Electronics');
  assert.ok(C.titleMatches('Samsung Galaxy S24+', 'Samsung Galaxy S24') > 0.6);
  assert.strictEqual(C.titleMatches('Samsung Galaxy S24', 'Samsung Galaxy S23'), 0);
});
console.log('OK, testów:', n);
// sterowniki
{
  const C = require('../shared/core.js');
  const d = C.driverLinks('dell', 'ABC1234', '');
  if (!/servicetag\/ABC1234\/drivers$/.test(d[0].url)) throw new Error('dell drivers');
  if (!C.driverLinks('hp', '5CD1234XYZ', '').length) throw new Error('hp drivers');
  const p = C.phoneDriverLinks('Samsung');
  if (!/samsung/.test(p[0].url) || p.length < 2) throw new Error('phone drivers');
  if (C.phoneDriverLinks('')[0].url.indexOf('oem-usb') < 0) throw new Error('fallback');
  console.log('OK driver');
}
{
  const C = require('../shared/core.js');
  const r = C.extractIds('IMEI\n359\n\n824371234568\nS/N RSCX12ABCDE');
  if (!r.imeis.some((x) => x.value === '359824371234568') && !r.imeis.some((x) => x.value.length === 15)) throw new Error('split imei');
  console.log('OK split', JSON.stringify(r.imeis));
}
t('TAC conflicts, missing records and source integrity', () => {
  const B = require('../tools/build-tac');
  const data = B.build('Brand,TAC,SPECS\r\n"ACME",12345678,"A, 2025"\r\nACME,12345678,B\r\nACME,12345678,B\r\nACME,12345679,C\r\n');
  assert.strictEqual(data.count, 2);
  assert.strictEqual(data.ambiguous, 1);
  assert.strictEqual(C.tacRecord(data.shards['1234']['12345678']).ambiguous.length, 2);
  assert.strictEqual(C.tacRecord(data.shards['1234']['12345679']).specs, 'C');
  assert.strictEqual(C.tacRecord(undefined), null);
  assert.throws(() => B.parseCsv('A,B\n"bad'));
  assert.strictEqual(B.gitBlobHash(Buffer.from('test\n')), '9daeafb9864cf43055ae93beb0afd6c7d144bfa4');
});
t('privacy and IMEISV', () => {
  assert.strictEqual(C.maskId('123456789012345'), '•••• 2345');
  assert.ok(C.containsIdentifier('https://www.dell.com/servicetag/ABC%31%32%33%34', 'ABC1234'));
  assert.strictEqual(C.externalUrl('https://example.com').hostname, 'example.com');
  assert.strictEqual(C.externalUrl('https://example.net@evil.example/'), null);
  assert.strictEqual(C.externalUrl('http://example.com'), null);
  const x = C.parseImei('4901542032375189');
  assert.ok(x.isSv && x.added);
  assert.strictEqual(x.svn, '89');
  assert.strictEqual(C.parseImei('abc490154203237518').ok, false);
  assert.strictEqual(C.classifyCode('4901542032375189').value, '4901542032375189');
});
console.log('OK, testów łącznie:', n);
