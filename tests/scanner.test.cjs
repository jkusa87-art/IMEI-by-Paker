'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const C = require('../shared/core.js');
// ISO test-range TAC 00; no actual device identifiers.
const A = '001234567890128', B = '009876543210987';
test('strict 15-digit Luhn scan; no guessing, trimming or check-digit synthesis', () => {
  assert.ok(C.luhnOk(A) && C.luhnOk(B));
  for (const bad of [A.slice(0,14), A+'1', A.slice(0,-1)+'9', 'X'+A, A+'X', A.replace('0','O'), 'IMEI '+A.slice(0,14), 'IMEISV '+A+'1']) {
    assert.deepEqual(C.extractIds(bad).imeis, [], bad);
    assert.deepEqual(C.scanCode(bad).imeis, [], bad);
  }
  assert.deepEqual(C.extractIds('IMEI 1: 00 123456 789012 8\nIMEI2: '+B).imeis, [{value:A,label:'IMEI 1'},{value:B,label:'IMEI 2'}]);
  assert.equal(C.extractIds('IMEI: \n00123456\n7890128').imeis[0].value,A);
  assert.equal(C.extractIds('IMEI 1: 00123456\nModel Z9\nIMEI 2: 7890128').imeis.length,0);
  assert.equal(C.scanCode(A).imeis[0].value,A);
});
test('back photo must show exactly this model',()=>{
  const ok=(q,t)=>C.backPhotoScore(q,'File:'+t)>0;
  assert.ok(ok('Redmi Note 10 Pro','Redmi Note 10 Pro back (5).jpg'));
  assert.ok(ok('Samsung Galaxy S21 Ultra 5G','Back S21 Ultra.png'));
  assert.ok(ok('Samsung Galaxy S20+','S20+ back blue.png'));
  assert.ok(ok('Samsung Galaxy A50','Samsung Galaxy A50 back 2.jpg'));
  assert.ok(ok('Samsung Galaxy A12','Galaxy A12 front and Back.png'));
  for(const [q,t] of [['Redmi Note 10','Redmi Note 10 Pro back.jpg'],['Redmi Note 10','Redmi Note 10T (Back panel).jpg'],['Samsung Galaxy A32 5G','Back of the Samsung Galaxy A32.jpg'],
    ['Samsung Galaxy A3','Samsung Galaxy A3 2016 back.jpg'],['Samsung Galaxy Note 10','Back of Galaxy Note 10, Galaxy Note 10+ and Galaxy Note 10 Lite 20200220a.jpg'],
    ['Redmi Note 10 Pro','Redmi Note 10 Pro back with in-box cover.jpg'],['Samsung Galaxy A32','Samsung-Galaxy-A32-2021.jpg']]) assert.equal(ok(q,t),false,q+' / '+t);
});
test('serial labels and non-IMEI barcodes are separate', () => {
  const r = C.extractIds('Model TEST-Z9\nS/N: TESTA12345\nP/N: ABC1234\nSerial Number: TESTA99887');
  assert.ok(r.serials.some(x=>x.kind==='sn' && x.value==='TESTA12345'));
  assert.ok(r.serials.some(x=>x.kind==='sn' && x.value==='TESTA99887'));
  assert.equal(C.scanCode('TESTB12345').serials[0].kind,'code');
  assert.deepEqual(C.scanCode('0012345678901').serials, []);
  assert.equal(C.scanCode('SN: 12345678').serials[0].kind,'sn');
});
