'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const expected = {
  'ocr/worker.min.js': 100000,
  'ocr/tesseract-core-lstm.wasm.js': 3000000,
  'ocr/tesseract-core-simd-lstm.wasm.js': 3000000,
  'ocr/eng.traineddata': 5199098,
  'paker-kody.js': 15000,
  'paker-kody2d.js': 15000,
  'paker-qr-odczyt.js': 20000,
  'ocr-engine.js': 1000,
};
function verify(read) {
  for (const [file, min] of Object.entries(expected)) {
    const bytes = read(file); assert.ok(bytes.length >= min, `Missing/truncated OCR asset: ${file}`);
    if (file === 'ocr/eng.traineddata') {
      assert.equal(bytes.length, min, 'Raw model length');
      assert.equal(createHash('sha256').update(bytes).digest('hex'), '5dc5d8d640a212c9d6184921ba103b186f50e0fed9ee716c53e6b312b400d747', 'Exact pinned model SHA-256');
    }
  }
}
if (require.main === module) {
  const dir = process.argv[2] || path.join(__dirname, '../shared');
  verify(name => fs.readFileSync(path.join(dir, name)));
  console.log('Local OCR assets verified');
}
module.exports = { verify, expected };
