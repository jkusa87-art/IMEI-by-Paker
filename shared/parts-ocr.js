/* Odczyt napisów z części: zdjęcie bywa obrócone, przekrzywione i pokazuje też stół.
   1) z krawędzi liczymy przekrzywienie, 2) próbujemy czterech ustawień i obu polaryzacji na pomniejszeniu,
   3) miejsce, w którym czytają się prawdziwe słowa, wycinamy z pełnego zdjęcia i czytamy dokładnie. */
(function (root) {
  'use strict';
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  function scale(src, max) {
    const k = Math.min(1, max / Math.max(src.width, src.height)), c = canvas(src.width * k, src.height * k), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); return c;
  }
  function rotate(src, deg) {
    const a = deg * Math.PI / 180, s = Math.abs(Math.sin(a)), k = Math.abs(Math.cos(a));
    const c = canvas(src.width * k + src.height * s, src.width * s + src.height * k), g = c.getContext('2d');
    g.fillStyle = '#777'; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high'; g.translate(c.width / 2, c.height / 2); g.rotate(a); g.drawImage(src, -src.width / 2, -src.height / 2);
    return c;
  }
  /* Przekrzywienie modulo 90°: kierunek, w którym układa się najwięcej wyraźnych krawędzi (napisy i brzegi części). */
  function skew(src) {
    const c = scale(src, 700), w = c.width, h = c.height, a = c.getContext('2d').getImageData(0, 0, w, h).data;
    const g = new Float32Array(w * h), bins = new Float64Array(180);
    for (let i = 0; i < g.length; i++) g[i] = (a[4 * i] * 299 + a[4 * i + 1] * 587 + a[4 * i + 2] * 114) / 1000;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const dx = g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - 1] - g[i + w - 1];
      const dy = g[i + w - 1] + 2 * g[i + w] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - w] - g[i - w + 1];
      const m = Math.hypot(dx, dy); if (m < 60) continue;
      let t = Math.atan2(dy, dx) * 180 / Math.PI; t = ((t % 90) + 90) % 90;
      bins[Math.floor(t * 2) % 180] += Math.min(m, 400);
    }
    let best = 0, top = -1;
    for (let b = 0; b < 180; b++) { let s = 0; for (let k = -3; k <= 3; k++) s += bins[(b + k + 180) % 180] * (4 - Math.abs(k)); if (s > top) { top = s; best = b; } }
    const t = (best + 0.5) / 2;
    return t > 45 ? t - 90 : t;
  }
  /* Dwie tanie wskazówki, od czego zacząć (kolejność prób, niczego nie wykluczają):
     light – cienkie jasne kreski na ciemnym tle dają dodatnią asymetrię po odjęciu tła;
     vertical – wiersze tekstu zostają widoczne po rozmyciu wzdłuż wiersza, a znikają po rozmyciu w poprzek. */
  function hints(img) {
    const w = img.width, h = img.height, a = img.getContext('2d').getImageData(0, 0, w, h).data, n = w * h, g = new Float32Array(n), d = new Float32Array(n);
    for (let i = 0; i < n; i++) g[i] = (a[4 * i] * 299 + a[4 * i + 1] * 587 + a[4 * i + 2] * 114) / 1000;
    let cube = 0; const r = 6;
    for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) {
      const i = y * w + x, v = g[i] - (g[i - r] + g[i + r] + g[i - r * w] + g[i + r * w]) / 4;
      if (Math.abs(v) > 15) { d[i] = v; cube += v * v * v; }
    }
    const light = cube > 0; for (let i = 0; i < n; i++) d[i] = Math.min(60, Math.max(0, light ? d[i] : -d[i]));
    const spread = (step, line, count, len) => { // wariancja średniej kroczącej (41 px) wzdłuż danego kierunku
      const L = 41; let s1 = 0, s2 = 0, m = 0;
      for (let c = 0; c < count; c++) {
        let sum = 0; const o = c * line;
        for (let k = 0; k < len; k++) { sum += d[o + k * step]; if (k >= L) sum -= d[o + (k - L) * step]; if (k >= L) { const v = sum / L; s1 += v; s2 += v * v; m++; } }
      }
      return m ? s2 / m - (s1 / m) ** 2 : 0;
    };
    return { vertical: spread(w, 1, w, h) > spread(1, w, h, w), light };
  }
  function parseWords(tsv) {
    const out = [];
    for (const line of String(tsv || '').split('\n')) {
      const f = line.split('\t'); if (f[0] !== '5' || f.length < 12) continue;
      const text = f.slice(11).join(' ').trim(), conf = +f[10];
      if (text) out.push({ text, conf, x: +f[6], y: +f[7], w: +f[8], h: +f[9] });
    }
    return out;
  }
  // „Prawdziwe” słowo: dobrze ocenione i złożone z liter lub cyfr, nie z przypadkowych kresek.
  const good = w => w.conf >= 60 && /^[^A-Za-z0-9]?[A-Za-z0-9][A-Za-z0-9.,:/()+-]{2,}$/.test(w.text) && !/(.)\1\1/.test(w.text) && w.w > w.h * 0.8;
  const score = words => words.filter(good).reduce((s, w) => s + (w.conf - 40) / 60 * Math.min(8, w.text.length), 0);

  /* onText(text, words) po każdym przebiegu; zwraca true, gdy wynik jest już pewny i można skończyć. */
  async function read(src, { engine, enhance, clone, onText, onStep, alive, quick, budget = quick ? 20000 : 45000 }) {
    const end = Date.now() + budget, live = () => alive() && Date.now() < end;
    const small = scale(src, 1500), tilt = skew(small);
    let step = 0; const total = quick ? 7 : 11, tick = () => onStep(Math.min(0.97, ++step / total));
    const pass = async (img) => {
      let r;
      // Zdjęcie samej faktury (pianka, dywan) potrafi zająć OCR na bardzo długo – taki przebieg pomijamy.
      try { r = await engine.recognize(img, true, 18000); }
      catch (e) { if (!alive()) throw e; await engine.init(); r = {}; }
      const words = parseWords(r.tsv); tick();
      return { text: r.text || '', words, score: score(words) };
    };
    let best = null;
    const hint = hints(rotate(small, -tilt)), turns = hint.vertical ? [90, 270, 0, 180] : [0, 180, 90, 270];
    search: for (const inv of quick ? [hint.light] : [hint.light, !hint.light]) for (const turn of turns) {
      if (!live()) break search;
      const img = rotate(small, turn - tilt), r = await pass(enhance(clone(img), inv, 1));
      if (!alive()) return;
      if (r.score > 6 && onText(r.text, r.words)) return;
      if (!best || r.score > best.score) best = Object.assign(r, { turn, inv, W: img.width });
      if (best.score > 12) break search; // sama faktura tła daje najwyżej kilka punktów
    }
    if (!alive() || !best || best.score < 8) return;
    step = Math.max(step, total - 4);
    // obszar z czytelnymi słowami, z zapasem – duży kod bywa obok drobnego tekstu
    const big = rotate(src, best.turn - tilt), k = big.width / best.W, ws = best.words.filter(good);
    let box = { x: 0, y: 0, w: big.width, h: big.height };
    if (ws.length >= 2) {
      const x0 = Math.min(...ws.map(w => w.x)), y0 = Math.min(...ws.map(w => w.y)), x1 = Math.max(...ws.map(w => w.x + w.w)), y1 = Math.max(...ws.map(w => w.y + w.h));
      const pad = Math.max(60, Math.max(x1 - x0, y1 - y0) * 0.3);
      const X = Math.max(0, x0 - pad) * k, Y = Math.max(0, y0 - pad) * k;
      box = { x: X, y: Y, w: Math.min(big.width, (x1 + pad) * k) - X, h: Math.min(big.height, (y1 + pad) * k) - Y };
    }
    const cut = canvas(box.w, box.h); cut.getContext('2d').drawImage(big, box.x, box.y, box.w, box.h, 0, 0, cut.width, cut.height);
    const fine = scale(cut, 2600);
    for (const make of [() => enhance(clone(fine), best.inv, 1), () => scale(fine, 1500), () => enhance(clone(fine), !best.inv, 1), () => enhance(scale(fine, 1000), best.inv, 2)]) {
      if (!alive() || Date.now() > end + 20000) return;
      const r = await pass(make());
      if (!alive()) return;
      if (onText(r.text, r.words)) return;
    }
  }
  root.PakerPartsOCR = { read, hints, skew, rotate, scale, parseWords };
})(window);
