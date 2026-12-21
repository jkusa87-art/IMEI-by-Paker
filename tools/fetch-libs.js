#!/usr/bin/env node
/* Kopiuje biblioteki z tools/node_modules do shared/: OCR (Tesseract.js + angielski model) i ZXing (kody kreskowe).
   Najpierw: cd tools && npm install */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const NM = path.join(__dirname, 'node_modules'), SH = path.join(__dirname, '..', 'shared');
const cp = (a, b) => { fs.mkdirSync(path.dirname(path.join(SH, b)), { recursive: true }); fs.copyFileSync(path.join(NM, a), path.join(SH, b)); };
cp('tesseract.js/dist/tesseract.min.js', 'ocr/tesseract.min.js');
cp('tesseract.js/dist/worker.min.js', 'ocr/worker.min.js');
for (const f of ['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js']) cp('tesseract.js-core/' + f, 'ocr/' + f);
// The Android APK asset packager may strip/transform a .gz asset. Supply the
// raw traineddata bytes consistently on every platform; APK compression is
// independent of Tesseract's model decoding.
const model = zlib.gunzipSync(fs.readFileSync(path.join(NM, '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz')));
fs.writeFileSync(path.join(SH, 'ocr/eng.traineddata'), model);
fs.rmSync(path.join(SH, 'ocr/eng.traineddata.gz'), { force: true });
cp('@zxing/library/umd/index.min.js', 'zxing.min.js');
console.log('Biblioteki skopiowane do shared/.');
