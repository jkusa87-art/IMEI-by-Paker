'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const expected = {
  'ocr/worker.min.js': 100000,
  'ocr/tesseract-core-lstm.wasm.js': 3000000,
  'ocr/tesseract-core-simd-lstm.wasm.js': 3000000,
  'ocr/eng.traineddata.gz': 2000000,
  'zxing.min.js': 100000,
  'ocr-engine.js': 1000,
};
function verify(read) {
  for (const [file, min] of Object.entries(expected)) {
    const bytes = read(file); assert.ok(bytes.length >= min, `Missing/truncated OCR asset: ${file}`);
    if (file.endsWith('.gz')) assert.equal(bytes.subarray(0, 2).toString('hex'), '1f8b', 'Model gzip magic');
  }
}
if (require.main === module) {
  const dir = process.argv[2] || path.join(__dirname, '../shared');
  verify(name => fs.readFileSync(path.join(dir, name)));
  console.log('Local OCR assets verified');
}
module.exports = { verify, expected };
