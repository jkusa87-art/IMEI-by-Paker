/* Local OCR client for the pinned Tesseract.js 5.1.1 worker protocol.
 * Own the Worker so startup/model/recognition failures and cancellation cannot
 * strand a pending promise (5.1.1 createWorker only rejects on its load step).
 * No image, extracted text or identifier is ever sent over HTTP. */
(function (root) {
  'use strict';
  const simd = () => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (_) { return false; } };
  class LocalOCR {
    constructor(progress) {
      this.progress = progress || (() => {});
      this.worker = null;
      this.pending = null;
      this.seq = 0;
      this.ready = false;
    }
    close() { this.closed = true; this.drop(); }
    drop() {
      if (this.worker) this.worker.terminate();
      this.worker = null;
      this.ready = false;
      const p = this.pending;
      this.pending = null;
      if (p) { clearTimeout(p.timer); p.reject(new Error('OCR stopped')); }
    }
    fail() { this.drop(); }
    request(action, payload, timeout = 30000) {
      if (!this.worker || this.pending) return Promise.reject(new Error('OCR unavailable'));
      const jobId = String(++this.seq);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => this.fail(), timeout);
        this.pending = { jobId, resolve, reject, timer };
        try { this.worker.postMessage({ jobId, workerId: 'local-ocr', action, payload }); }
        catch (_) { this.fail(); }
      });
    }
    /* SIMD jest kilka razy szybszy; gdy go nie ma albo się nie uruchomi, zostaje zwykła wersja. */
    async init() {
      if (this.ready) return;
      if (simd() && !LocalOCR.plain) {
        try { return await this.start('tesseract-core-simd-lstm.wasm.js'); }
        catch (e) { if (this.closed) throw e; LocalOCR.plain = true; }
      }
      return this.start('tesseract-core-lstm.wasm.js');
    }
    async start(core) {
      const local = (part) => new URL('ocr/' + part, document.baseURI).href;
      const worker = new Worker(local('worker.min.js'));
      this.worker = worker;
      worker.onmessage = ({ data: m }) => {
        const p = this.pending;
        if (worker !== this.worker || !p || p.jobId !== m.jobId) return;
        if (m.status === 'progress') { this.progress(m.data); return; }
        this.pending = null;
        clearTimeout(p.timer);
        if (m.status === 'resolve') p.resolve(m.data);
        else { p.reject(new Error('OCR ' + m.action + ' failed')); this.fail(); }
      };
      worker.onerror = worker.onmessageerror = () => { if (worker === this.worker) this.fail(); };
      try {
        // Standalone WASM JS bundle: no CDN fallback or separate binary/MIME guess.
        await this.request('load', { options: { lstmOnly: true, corePath: local(core), logging: false } });
        await this.request('loadLanguage', { langs: 'eng', options: { langPath: local(''), cacheMethod: 'none', gzip: false, lstmOnly: true } });
        await this.request('initialize', { langs: 'eng', oem: 1 });
        await this.request('setParameters', { params: { tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' } });
        this.ready = true;
      } catch (e) { this.drop(); throw e; }
    }
    async recognize(canvas, words, timeout) {
      const workerBefore = this.worker;
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(b => b ? resolve(b) : reject(new Error('Image encoding failed')), 'image/png');
      });
      const bytes = new Uint8Array(await new Promise((resolve, reject) => {
        const reader = new FileReader(); reader.onload = () => resolve(reader.result);
        reader.onerror = reject; reader.readAsArrayBuffer(blob);
      }));
      if (!this.ready || this.worker !== workerBefore) throw new Error('OCR stopped');
      return this.request('recognize', { image: bytes, options: {}, output: { text: true, blocks: false, hocr: false, tsv: !!words } }, timeout);
    }
  }
  root.PakerLocalOCR = LocalOCR;
})(window);
