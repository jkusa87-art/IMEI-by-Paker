/* IMEI by Paker — interfejs (strona, Electron, WebView Androida). GPL-3.0, (C) 2026 PakerSoft (pakersoft.com) */
// Etykiety z core.js (dla skryptu tłumaczeń): T('Sterowniki i BIOS') T('Sterowniki dla Twojego numeru (Dell)') T('Sterowniki USB i program na komputer') T('Sterowniki USB dla Androida (producenci)')
(function () {
  'use strict';
  const C = window.PakerIMEI, I = window.PakerI18n;
  const android = !!window.PakerAndroid;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('paker-imei-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('paker-imei-' + k, JSON.stringify(v)); } catch (e) { /* brak miejsca */ } },
  };

  /* ====================== język ====================== */
  let saved = '';
  try { saved = localStorage.getItem('paker-lang') || ''; } catch (e) { /* brak dostępu */ }
  if (saved === 'system') saved = '';
  const LANG = I.pick(saved, navigator.languages && navigator.languages.length ? navigator.languages : navigator.language);
  const T = I.translator(LANG);
  const NAME = I.APP_NAMES[LANG] || I.APP_NAMES.en;
  document.documentElement.lang = LANG;
  document.title = NAME;
  if (android && window.PakerAndroid.setLang) window.PakerAndroid.setLang(LANG);
  let regionName = (c) => c;
  try { const dn = new Intl.DisplayNames([LANG, 'en'], { type: 'region' }); regionName = (c) => { try { return dn.of(c); } catch (e) { return c; } }; } catch (e) { /* stara przeglądarka */ }
  const fmtDate = (iso) => { try { return new Date(iso + 'T12:00:00Z').toLocaleDateString(LANG, { year: 'numeric', month: 'long', day: 'numeric' }); } catch (e) { return iso; } };
  const REGION_LABEL = { EU: () => T('Europa'), GLOBAL: () => T('wersja globalna'), US: () => regionName('US'), CA: () => regionName('CA'), KR: () => regionName('KR'), CN: () => regionName('CN') + ' / ' + regionName('HK'), ASIA: () => T('Azja'), JP: () => regionName('JP'), LATAM: () => T('Ameryka Łacińska'), IN: () => regionName('IN') };

  /* ====================== układ ====================== */
  $('#app').innerHTML = `
  <header>
    <img class="logo" src="icon.png" alt="">
    <div class="ttl"><h1>${esc(NAME)}</h1><small>${T('telefon, komputer i część ze zdjęcia')}</small></div>
  </header>
  <nav class="tabsbar" role="tablist">
    <button class="mtab on" id="tabPhone" role="tab" aria-selected="true" title="${T('Telefon / tablet (IMEI)')}"><span class="ti" aria-hidden="true">📱</span>${T('Telefon')}</button>
    <button class="mtab" id="tabPc" role="tab" aria-selected="false" title="${T('Komputer (numer seryjny)')}"><span class="ti" aria-hidden="true">💻</span>${T('Komputer')}</button>
    <button class="mtab" id="tabParts" role="tab" aria-selected="false" title="${T('Identyfikacja ze zdjęcia')}"><span class="ti" aria-hidden="true">🔎</span>${T('Część')}</button>
    <button class="mtab" id="howTo" type="button"><span class="ti" aria-hidden="true">❔</span>${T('Pomoc')}</button>
  </nav>
  <main id="numberMain">
    <section class="card left">
      <div class="pad grow">
        <form id="form" autocomplete="off">
          <label class="lbl" for="num" id="numLbl"></label>
          <div class="inrow">
            <input id="num" maxlength="80" inputmode="numeric" spellcheck="false" autocapitalize="characters">
            <button class="btn pri" type="submit">${T('Sprawdź')}</button>
          </div>
          <div id="pcExtra" hidden>
            <div class="two">
              <label><span class="lbl">${T('Producent')}</span><select id="vendor"></select></label>
              <label><span class="lbl">${T('Model (opcjonalnie)')}</span><input id="model" maxlength="100" placeholder="${T('np. ThinkPad T14 Gen 2')}" spellcheck="false"></label>
            </div>
          </div>
          <p class="hint" id="hint"></p>
        </form>
        <div class="bigrow three">
          <button class="btn pri big" id="btnCam"><span aria-hidden="true">📷</span>${T('Zrób zdjęcie')}</button>
          <button class="btn big" id="btnPhoto"><span aria-hidden="true">🖼️</span>${T('Z galerii')}</button>
          <button class="btn big" id="btnPaste"><span aria-hidden="true">📋</span>${T('Wklej')}</button>
          <input type="file" id="file" accept="image/*" hidden><input type="file" id="shotFile" accept="image/*" capture="environment" hidden>
        </div>
        <div class="vwrap" id="vwrap" hidden>
          <video id="vid" playsinline muted></video><div class="aim"></div>
          <div class="vbar"><button class="btn pri" id="btnShot">${T('Zrób zdjęcie')}</button><button class="btn" id="btnCamOff">${T('Wyłącz kamerę')}</button></div>
        </div>
        <p class="hint center onlytouch">${T('Wystarczy zdjęcie naklejki, pudełka lub ekranu z numerem.')}</p>
        <div class="drop notouch" id="drop">${T('Zrób zdjęcie naklejki, pudełka lub ekranu z numerem – program sam go odczyta. Możesz też przeciągnąć tu zdjęcie albo wkleić je (Ctrl+V).')}</div>
        <div id="ocr" hidden>
          <div class="ocrrow"><img id="ocrImg" alt="" hidden><div class="grow"><div id="ocrMsg" role="status" aria-live="polite"></div><div class="prog" role="progressbar" aria-label="OCR" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="ocrBar"></i></div></div></div>
          <div class="cands" id="cands"></div>
        </div>
      </div>
      <div class="histbox">
        <h2>${T('Ostatnio sprawdzane')} <span class="sp"></span><button class="lnk" id="histClr">${T('Wyczyść')}</button></h2>
        <label class="hint"><input type="checkbox" id="histSave"> ${T('Zapisuj historię na tym urządzeniu')}</label>
        <ul class="hist" id="hist"></ul>
        <button class="more" id="histMore" hidden></button>
      </div>
    </section>
    <section class="card right">
      <h2>${T('Wynik')}</h2>
      <div class="pad scroll" id="res"></div>
    </section>
  </main>
  <main id="partsMain" hidden></main>
  <p class="foot">${T('Numer jest analizowany lokalnie. Odnośniki zewnętrzne mogą przekazać numer po Twoim potwierdzeniu; Wikipedia otrzymuje nazwę modelu.')}</p>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>`;

  let tab = ['phone','pc','parts'].includes(store.get('tab','phone')) ? store.get('tab','phone') : 'phone';
  let partsUI = null;
  let activeIdentifier = '';
  const vendorSel = $('#vendor');
  vendorSel.innerHTML = `<option value="">${T('Rozpoznaj automatycznie')}</option>` + Object.keys(C.VENDORS).filter((k) => k !== 'lenovo-mtm').map((k) => `<option value="${k}">${esc(C.VENDORS[k])}</option>`).join('') + `<option value="other">${T('Inny')}</option>`;

  function emptyState() {
    if (window.PakerIconMotion) window.PakerIconMotion.stopAll();
    $('#numberMain').classList.remove('hasres');
    $('#res').innerHTML = `<div class="empty"><img class="hero-ico" src="icon.png" data-anim="icon-anim.webp" alt=""><p>${tab === 'phone' ? T('Wpisz numer IMEI albo zrób zdjęcie naklejki – tu pojawi się model, zdjęcie, parametry i system telefonu.') : T('Wpisz numer seryjny albo zrób zdjęcie naklejki – tu pojawi się producent, data produkcji, gwarancja i parametry.')}</p></div>`;
    if (window.PakerIconMotion) window.PakerIconMotion.attach($('#res'));
  }
  function setTab(t) {
    camOff();
    if (partsUI && t !== 'parts') partsUI.leave();
    ++reqId; activeIdentifier = '';
    tab = t; store.set('tab', t);
    $('#tabPhone').classList.toggle('on', t === 'phone'); $('#tabPhone').setAttribute('aria-selected', t === 'phone');
    $('#tabPc').classList.toggle('on', t === 'pc'); $('#tabPc').setAttribute('aria-selected', t === 'pc');
    $('#tabParts').classList.toggle('on', t === 'parts'); $('#tabParts').setAttribute('aria-selected', t === 'parts');
    $('#numberMain').hidden = t === 'parts'; $('#partsMain').hidden = t !== 'parts';
    if (t === 'parts') { if (window.PakerIconMotion) window.PakerIconMotion.stopAll(); if (partsUI) partsUI.enter(); return; }
    $('#pcExtra').hidden = t !== 'pc';
    const n = $('#num');
    n.value = '';
    n.inputMode = t === 'phone' ? 'numeric' : 'text';
    n.placeholder = t === 'phone' ? T('15 cyfr, np. 35 209900 176148 1') : T('np. PF2ABCDE, 5CD1234XYZ, C02XK1ABJGH5');
    $('#numLbl').textContent = t === 'phone' ? T('Numer IMEI') : T('Numer seryjny (S/N, Service Tag)');
    $('#hint').textContent = t === 'phone' ? T('Wybierz *#06# na telefonie, aby wyświetlić IMEI. Jest też na pudełku, na tacce karty SIM i w Ustawieniach → Informacje o telefonie.') : T('Numer seryjny jest na naklejce pod spodem laptopa, pod baterią lub w BIOS. W Windows: PowerShell → Get-CimInstance Win32_BIOS.');
    $('#ocr').hidden = true;
    emptyState(); renderHist();
  }
  $('#tabPhone').onclick = () => setTab('phone');
  $('#tabPc').onclick = () => setTab('pc');
  $('#tabParts').onclick = () => setTab('parts');

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600);
  }
  async function copy(text) {
    try { if (android && window.PakerAndroid.copyText) window.PakerAndroid.copyText(text); else await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
  }
  function openUrl(url) {
    const u = C.externalUrl(url);
    if (!u) return;
    if (android && window.PakerAndroid.openUrl) window.PakerAndroid.openUrl(u.href);
    else window.open(u.href, '_blank', 'noopener,noreferrer');
  }

  /* ====================== historia ====================== */
  let histOpen = false;
  function historyItems() {
    const h = store.get('hist', []);
    return Array.isArray(h) ? h.filter(x => x && typeof x.v === 'string' && ['phone','pc'].includes(x.t)).slice(0,50) : [];
  }
  $('#histSave').checked = store.get('saveHistory', false) === true;
  $('#histSave').onchange = () => store.set('saveHistory', $('#histSave').checked);
  function addHist(item) {
    if (!$('#histSave').checked) return;
    const h = historyItems().filter((x) => !(x.v === item.v && x.t === item.t));
    h.unshift(Object.assign({ d: Date.now() }, item));
    store.set('hist', h.slice(0, 50)); renderHist();
  }
  function renderHist() {
    const all = historyItems().filter((x) => x.t === tab);
    const list = histOpen ? all : all.slice(0, 3);
    $('#hist').innerHTML = all.length ? list.map((x, i) => `<li><button data-i="${i}"><b>${esc(C.maskId(x.v))}</b><span>${esc(x.n || '')}</span></button></li>`).join('') : `<li class="none">${T('Brak sprawdzonych numerów.')}</li>`;
    $('#hist').querySelectorAll('button').forEach((b) => { b.onclick = () => { const x = list[+b.dataset.i]; $('#num').value = x.v; if (x.vendor) vendorSel.value = x.vendor; if (x.model) $('#model').value = x.model; check(); }; });
    const more = $('#histMore');
    more.hidden = all.length <= 3;
    more.textContent = histOpen ? T('Pokaż mniej') : T('Pokaż więcej') + ' (' + (all.length - 3) + ')';
    $('#histClr').hidden = !all.length;
  }
  $('#histMore').onclick = () => { histOpen = !histOpen; renderHist(); };
  $('#histClr').onclick = () => { store.set('hist', historyItems().filter((x) => x.t !== tab)); renderHist(); };

  /* ====================== sieć ====================== */
  async function getJSON(url, ms) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tm = ctl ? setTimeout(() => ctl.abort(), ms || 12000) : 0;
    try {
      const r = await fetch(url, { ...(ctl ? { signal: ctl.signal } : {}), referrerPolicy: 'no-referrer', credentials: 'omit' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(tm); }
  }
  const tacCache = new Map();
  let tacMeta = null;
  let metaPending = null;
  function loadMeta() {
    if (tacMeta) return Promise.resolve(tacMeta);
    if (!metaPending) metaPending = getJSON('tac/meta.json', 8000).then(m => {
      if (!m || m.format !== 2 || !Array.isArray(m.prefixes) || !Number.isInteger(m.count) || !/^[0-9a-f]{64}$/.test(m.sha256 || '')) return null;
      tacMeta = m; return m;
    }).catch(() => null).finally(() => { metaPending = null; });
    return metaPending;
  }
  function learnedRecord(tac) {
    const learned = store.get('learned', {});
    const item = learned && typeof learned === 'object' && learned[tac];
    return item && typeof item.name === 'string' ? { brand: item.brand || '', specs: item.name, learned: true } : null;
  }
  async function tacLookup(tac) {
    if (!/^\d{8}$/.test(tac)) return { offline: true };
    const meta = await loadMeta();
    if (!meta) return learnedRecord(tac) || { offline: true };
    const key = tac.slice(0, 4);
    if (!meta.prefixes.includes(key)) return learnedRecord(tac);
    if (!tacCache.has(key)) {
      try {
        const shard = await getJSON('tac/' + key + '.json', 15000);
        if (!shard || shard.sha256 !== meta.sha256 || !shard.records || typeof shard.records !== 'object' || Array.isArray(shard.records)) throw new Error('Invalid TAC shard');
        if (tacCache.size >= 24) tacCache.delete(tacCache.keys().next().value);
        tacCache.set(key, shard.records);
      } catch { return { offline: true }; }
    }
    const shard = tacCache.get(key);
    return C.tacRecord(shard[tac]) || learnedRecord(tac);
  }
  function databaseNote() {
    if (!tacMeta) return '';
    return '<p class="src">' + esc(T('Źródło')) + ': <a href="https://github.com/MoazEb/tac-database" target="_blank" rel="noopener noreferrer">MoazEb/tac-database</a> (MIT) · ' +
      esc(tacMeta.sourceDate || tacMeta.built || '') + ' · ' + esc((tacMeta.sourceCommit || '').slice(0, 10)) + ' · ' + esc(T('Baza społecznościowa – nie jest oficjalnym rejestrem GSMA.')) + '</p>';
  }
  loadMeta();

  /* Wikipedia: artykuł o modelu, zdjęcie, parametry z infoboksu, opis w języku użytkownika */
  const wikiCache = {};
  async function wikiLookup(query, pc) {
    if (C.containsIdentifier(query, activeIdentifier) || /\d{14,}/.test(query.replace(/[\s-]/g, ''))) return null;
    const ck = query + '|' + LANG;
    if (wikiCache[ck]) return wikiCache[ck];
    const enc = encodeURIComponent;
    const api = (host, q) => getJSON('https://' + host + '/w/api.php?' + q + '&format=json&formatversion=2&origin=*');
    const tries = [query];
    const short = query.replace(/\b(5G|4G|LTE|Dual SIM|DS)\b/gi, '').replace(/\s+/g, ' ').trim();
    if (short !== query) tries.push(short);
    let title = '', score = 0;
    for (const q of tries) {
      const s = await api('en.wikipedia.org', 'action=query&list=search&srlimit=6&srsearch=' + enc(q));
      for (const h of (s.query && s.query.search) || []) {
        let sc = C.titleMatches(q, h.title);
        if (/\b(list of|comparison of|disambiguation)\b/i.test(h.title)) sc = 0;
        if (sc > score) { score = sc; title = h.title; }
      }
      if (score >= 0.5) break;
    }
    if (!title || score < (pc ? 0.4 : 0.5)) { wikiCache[ck] = null; return null; }
    const out = { title, url: 'https://en.wikipedia.org/wiki/' + enc(title.replace(/ /g, '_')), lang: 'en' };
    const tasks = [];
    tasks.push(api('en.wikipedia.org', 'action=parse&prop=wikitext&section=0&redirects=1&page=' + enc(title)).then((p) => { out.info = C.infoboxSpecs(p.parse && p.parse.wikitext); }).catch(() => {}));
    tasks.push((async () => {
      let host = 'en.wikipedia.org', t = title;
      if (LANG !== 'en') {
        try {
          const ll = await api('en.wikipedia.org', 'action=query&prop=langlinks&redirects=1&lllang=' + LANG + '&titles=' + enc(title));
          const pg = ll.query && ll.query.pages && ll.query.pages[0];
          if (pg && pg.langlinks && pg.langlinks[0]) { host = LANG + '.wikipedia.org'; t = pg.langlinks[0].title; }
        } catch (e) { /* zostaje angielski */ }
      }
      const sum = await getJSON('https://' + host + '/api/rest_v1/page/summary/' + enc(t.replace(/ /g, '_')));
      out.extract = sum.extract || ''; out.lang = host.slice(0, 2);
      if (sum.content_urls && sum.content_urls.desktop) out.url = sum.content_urls.desktop.page;
      if (sum.thumbnail) out.img = sum.thumbnail.source;
      if (sum.originalimage) out.imgFull = sum.originalimage.source;
    })().catch(() => {}));
    await Promise.all(tasks);
    if (!out.img && out.info && out.info.image) {
      try {
        const f = await api('en.wikipedia.org', 'action=query&prop=imageinfo&iiprop=url&iiurlwidth=480&titles=' + enc('File:' + out.info.image));
        const pg = f.query.pages[0]; if (pg.imageinfo) { out.img = pg.imageinfo[0].thumburl || pg.imageinfo[0].url; out.imgFull = pg.imageinfo[0].url; }
      } catch (e) { /* bez zdjęcia */ }
    }
    wikiCache[ck] = out;
    return out;
  }
  async function commonsImage(query) {
    try {
      const r = await getJSON('https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=6&gsrsearch=' + encodeURIComponent(query + ' filetype:bitmap') + '&prop=imageinfo&iiprop=url&iiurlwidth=480&format=json&formatversion=2&origin=*');
      const pages = (r.query && r.query.pages) || [];
      pages.sort((a, b) => (a.index || 0) - (b.index || 0));
      for (const p of pages) if (p.imageinfo && C.titleMatches(query, p.title.replace(/^File:|\.\w+$/g, '')) > 0.3) return { img: p.imageinfo[0].thumburl, imgFull: p.imageinfo[0].url, page: p.imageinfo[0].descriptionurl || '' };
    } catch (e) { /* brak */ }
    return null;
  }

  /* Zdjęcie tyłu: z przodu telefony wyglądają tak samo, po tyle widać model. */
  async function backImage(query) {
    try {
      const r = await getJSON('https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=30&gsrsearch=' + encodeURIComponent(query.replace(/^(Samsung|Xiaomi|Apple)\s+/i, '') + ' back filetype:bitmap') + '&prop=imageinfo&iiprop=url&iiurlwidth=480&format=json&formatversion=2&origin=*', 9000);
      let best = null, top = 0;
      for (const p of (r.query && r.query.pages) || []) {
        const score = p.imageinfo ? C.backPhotoScore(query, p.title) : 0;
        if (score > top) { top = score; best = p.imageinfo[0]; }
      }
      return best && { img: best.thumburl, imgFull: best.url, page: best.descriptionurl || '', back: true };
    } catch (e) { return null; }
  }

  /* ====================== wynik: wspólne kawałki ====================== */
  const SPEC_LABEL = {
    type: 'Typ', series: 'Seria', released: 'Premiera', os: 'System', soc: 'Układ (SoC)', cpu: 'Procesor', gpu: 'Grafika', memory: 'Pamięć RAM', storage: 'Pamięć wewnętrzna', card: 'Karta pamięci',
    display: 'Ekran', battery: 'Bateria', rear_camera: 'Aparat tylny', front_camera: 'Aparat przedni', dimensions: 'Wymiary', weight: 'Waga', networks: 'Sieci', connectivity: 'Łączność', water: 'Odporność na wodę', colors: 'Kolory', predecessor: 'Poprzednik', successor: 'Następca',
  };
  const kv = (rows) => '<table class="kv">' + rows.filter((r) => r && r[1] !== '' && r[1] != null).map((r) => `<tr><th>${esc(r[0])}</th><td>${r[2] ? r[1] : esc(r[1]).replace(/\n/g, '<br>')}</td></tr>`).join('') + '</table>';
  const sect = (title, body, id) => `<section class="blk"${id ? ` id="${id}"` : ''}><h3>${esc(title)}</h3>${body}</section>`;
  /* problemy opisywane przez innych właścicieli tego modelu */
  const TOPIC = [['all', 'Wszystkie'], ['start', 'Nie włącza się'], ['battery', 'Bateria i ładowanie'], ['heat', 'Przegrzewanie'], ['screen', 'Ekran'], ['sound', 'Dźwięk'], ['wifi', 'Wi-Fi i zasięg'], ['slow', 'Zacina się']];
  function forumBox(model, maker) {
    const el = document.createElement('div'); let topic = 'all';
    const draw = () => {
      el.innerHTML = sect(T('Problemy z tym modelem'), `<p class="note">${T('Zobacz, co piszą inni właściciele. Wybierz temat, a potem miejsce.')}</p><div class="row topics" role="group">${TOPIC.map(([k, n]) => `<button class="btn sm" data-topic="${k}" aria-pressed="${k === topic}">${T(n)}</button>`).join('')}</div><div class="row">${C.forumLinks(model, maker, topic).map((l) => linkBtn(l[0], l[1])).join('')}</div>`, 'forum');
      wireLinks(el); for (const b of el.querySelectorAll('[data-topic]')) b.onclick = () => { topic = b.dataset.topic; draw(); };
    };
    draw(); return el;
  }
  /* numer trafia do producenta tego sprzętu, więc nie pytamy o zgodę drugi raz */
  const maker = (u) => /^https:\/\/(www\.dell\.com|pcsupport\.lenovo\.com)\//.test(u);
  const linkBtn = (label, url, copyVal) => `<button class="btn sm ext" data-url="${esc(url)}"${copyVal ? ` data-copy="${esc(copyVal)}"` : ''}>${esc(label)} ↗</button>`;
  function wireLinks(root) {
    root.querySelectorAll('button.ext').forEach((b) => {
      b.onclick = async () => {
        if (!maker(b.dataset.url) && C.containsIdentifier(b.dataset.url, activeIdentifier) && !window.confirm(T('Ta strona otrzyma pełny numer urządzenia. Kontynuować?'))) return;
        if (b.dataset.copy && await copy(b.dataset.copy)) toast(T('Numer skopiowany – wklej go na stronie producenta (Ctrl+V).'));
        openUrl(b.dataset.url);
      };
    });
    root.querySelectorAll('[data-copyval]').forEach((b) => { b.onclick = async () => { if (await copy(b.dataset.copyval)) toast(T('Skopiowano')); }; });
  }
  const copyBtn = (v) => ` <button class="cp" data-copyval="${esc(v)}" title="${T('Kopiuj')}" aria-label="${T('Kopiuj')}">⧉</button>`;

  /* opis i parametry z Wikipedii (wspólne dla telefonu i laptopa) */
  let reqId = 0;
  async function fillWiki(query, my, pc, extra) {
    const box = $('#wiki'); if (!box) return;
    box.innerHTML = `<div class="loading">${T('Pobieram opis i zdjęcie z Wikipedii…')}</div>`;
    let w = null;
    const back = pc || C.containsIdentifier(query, activeIdentifier) ? Promise.resolve(null) : backImage(query);
    if (C.containsIdentifier(query, activeIdentifier) || /\d{14,}/.test(query.replace(/[\s-]/g, ''))) { box.textContent = T('Nie znalazłem opisu tego modelu w Wikipedii.'); return; }
    try { w = await wikiLookup(query, pc); } catch (e) { w = undefined; }
    if (my !== reqId) return;
    const photo = $('#photo');
    let img = await back;
    if (!img && w && w.img) img = { img: w.img, imgFull: w.imgFull, page: w.url };
    if (!img) img = await commonsImage(query);
    if (my !== reqId) return;
    if (photo) {
      if (img && C.externalUrl(img.img) && C.externalUrl(img.imgFull || img.img)) { photo.innerHTML = `<a href="${esc(img.imgFull || img.img)}" target="_blank" rel="noopener noreferrer"><img src="${esc(img.img)}" alt="${esc(query)}" referrerpolicy="no-referrer"></a>`; photo.classList.add('has'); }
      else photo.innerHTML = '<span class="noimg">' + (pc ? '💻' : '📱') + '</span>';
      if (!pc && !(img && img.back)) {
        photo.insertAdjacentHTML('afterend', `<div class="backlink">${linkBtn(T('Zobacz tył telefonu'), 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(query + ' back'))}</div>`);
        wireLinks(photo.parentElement.querySelector('.backlink'));
      }
    }
    if (w === undefined) { box.innerHTML = `<p class="mut">${T('Brak połączenia z internetem – opis i zdjęcie pojawią się, gdy będzie sieć.')}</p>`; return; }
    if (!w) { box.innerHTML = `<p class="mut">${T('Nie znalazłem opisu tego modelu w Wikipedii.')}</p>` + (extra || ''); return; }
    let h = '';
    if (w.extract) h += `<p class="extract">${esc(w.extract)}</p>`;
    const specs = (w.info && w.info.specs) || [];
    if (specs.length) h += kv(specs.map(([k, v]) => [T(SPEC_LABEL[k] || k), v]));
    if (!pc) h += `<p class="note">ℹ️ ${T('Aktualnej wersji oprogramowania nie da się odczytać z samego IMEI. Na telefonie: Ustawienia → Informacje o telefonie → Informacje o oprogramowaniu. Wyżej: system, z którym model był sprzedawany, i najnowszy, jaki dostał.')}</p>`;
    h += `<p class="src">${T('Źródło')}: <a href="${esc(w.url)}" target="_blank" rel="noopener noreferrer">Wikipedia – ${esc(w.title)}</a> (CC BY-SA)` + (img ? ` · ${T('Zdjęcie')}: ` + (img.back && C.externalUrl(img.page) ? `<a href="${esc(img.page)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>` : 'Wikimedia Commons') : '') + '</p>';
    box.innerHTML = h + (extra || '');
    wireLinks(box);
  }

  /* ====================== telefon ====================== */
  const fmtImei = (s) => s.slice(0, 2) + ' ' + s.slice(2, 8) + ' ' + s.slice(8, 14) + ' ' + s.slice(14);
  /* Części do sprawdzonego telefonu: ten sam model trafia do zakładki „Część”. */
  function partsBox(code, name) {
    const q = /^SM-/i.test(code) ? code.split('/')[0] : name, shops = window.PakerPartsCore.shopLinks('all', q);
    if (partsUI) partsUI.setPhone(q);
    if (!shops.length) return '';
    return sect(T('Części do tego telefonu'), `<div class="partShops">${shops.map((s) => `<button class="btn ext" data-url="${esc(s.url)}">${esc(s.name)} ↗</button>`).join('')}</div><button class="btn wide" data-findpart>🔎 ${T('Rozpoznaj część ze zdjęcia')}</button>`, 'parts');
  }
  function wireParts(root) { const b = root.querySelector('[data-findpart]'); if (b) b.onclick = () => { setTab('parts'); scrollTo(0, 0); }; }
  let modelsReady = null;
  const loadModels = () => modelsReady || (modelsReady = getJSON('tac/models.json', 15000).catch(() => { modelsReady = null; return null; }));
  /* Symbol telefonu (np. SM-A326B) zamiast IMEI: ten sam opis i zdjęcie, bez danych o konkretnym egzemplarzu. */
  function showModel(code, name) {
    const my = ++reqId; activeIdentifier = '';
    const brand = name.split(' ')[0], res = $('#res'), sr = /^SM-/i.test(code) ? C.samsungRegion(code) : null;
    $('#numberMain').classList.add('hasres');
    res.innerHTML = `<div class="hero"><div class="photo" id="photo"><span class="noimg spin">📱</span></div><div class="htxt"><h3 id="mName">${esc(name)}</h3><div class="chips"><span class="chip">${esc(code)}</span></div>
      <div class="alert ok">${T('Model odczytany z symbolu, bez numeru IMEI.')}</div></div></div>`
      + sect(T('Model'), kv([[T('Model'), name], [T('Oznaczenie'), code], sr && sr.region ? [T('Rynek (wersja)'), REGION_LABEL[sr.region] ? REGION_LABEL[sr.region]() : sr.region] : null]))
      + partsBox(code, name)
      + sect(T('Opis i parametry'), '<div id="wiki"></div>')
      + sect(T('Sprawdź też'), `<div class="row">${linkBtn(T('Pełna specyfikacja (GSMArena)'), 'https://www.gsmarena.com/results.php3?sQuickSearch=yes&sName=' + encodeURIComponent(name.replace(/^Apple\s+/i, '')))}</div>`)
      + sect(T('Sterowniki i oprogramowanie'), `<div class="row">${C.phoneDriverLinks(brand).map((l) => linkBtn(T(l.label), l.url, '')).join('')}</div>`);
    wireLinks(res); wireParts(res); res.append(forumBox(name, brand));
    fillWiki(name, my, false); toResult();
  }
  async function modelFrom(text) {
    if (!/[A-Z]/i.test(text)) return null;
    const h = window.PakerPartsCore.identify(text, await loadModels()).hits.find((x) => x.type === 'model');
    return h ? { code: h.code, name: h.models[0], n: h.n } : null;
  }
  async function checkPhone(raw) {
    const my = ++reqId;
    if (/[A-Z]/i.test(raw) && !/IMEI/i.test(raw)) {
      const m = await modelFrom(raw);
      if (my !== reqId) return;
      if (m) { showModel(m.code, m.name); return; }
    }
    const p = C.parseImei(raw);
    activeIdentifier = p.imei;
    const res = $('#res');
    if (p.error === 'length') {
      res.innerHTML = `<div class="alert bad">${T('IMEI ma 15 cyfr (bez cyfry kontrolnej – 14, z wersją oprogramowania IMEISV – 16). Wpisano: {n}.', { n: p.input.length })}</div>`;
      return;
    }
    let status;
    if (p.test) status = `<div class="alert warn">${T('To numer testowy lub zmyślony, nie prawdziwego telefonu.')}</div>`;
    else if (!p.ok) status = `<div class="alert bad">${T('Cyfra kontrolna się nie zgadza – numer jest źle przepisany albo fałszywy. Przy tych 14 cyfrach ostatnia powinna być: {d}.', { d: p.expected })}</div>`;
    else if (p.added) status = `<div class="alert warn">${T('Obliczono cyfrę kontrolną – nie zweryfikowano oryginalnego IMEI.')}</div>`;
    else status = `<div class="alert ok">✓ ${T('IMEI poprawny – suma kontrolna się zgadza.')}</div>`;

    const rbiTxt = p.rbi ? p.rbi[0] + (p.rbi[1] ? ' (' + regionName(p.rbi[1]) + ')' : '') : T('nieznany');
    const build = kv([
      ['IMEI', esc(fmtImei(p.imei)) + copyBtn(p.imei), true],
      ['TAC', esc(p.tac) + ' <span class="mut">– ' + T('typ i model') + '</span>', true],
      [T('Numer seryjny'), p.snr],
      [T('Cyfra kontrolna'), p.check],
      p.svn ? [T('Wersja oprogramowania (SVN z IMEISV)'), p.svn] : null,
      [T('Kto nadał TAC'), rbiTxt],
    ]);
    res.innerHTML = `<div class="hero"><div class="photo" id="photo"><span class="noimg spin">📱</span></div><div class="htxt"><h3 id="mName">${T('Szukam modelu…')}</h3><div class="chips" id="mChips"></div>${status}</div></div>
      <div id="mdl"></div>${sect(T('Budowa numeru'), build + `<p class="note">${T('Kraj organu, który nadał TAC, to nie kraj produkcji ani sprzedaży telefonu.')}</p>`)}<div id="wikiSec"></div><div id="links"></div>`;
    wireLinks(res);
    const t = await tacLookup(p.tac);
    if (my !== reqId) return;
    let name = '', brand = '';
    if (t && t.offline) {
      $('#mName').textContent = T('Nieznany model');
      $('#mdl').innerHTML = `<div class="alert warn">${T('Brak połączenia z internetem – baza modeli niedostępna.')}</div>`;
      $('#photo').innerHTML = '<span class="noimg">📱</span>';
    } else if (t && t.ambiguous) {
      $('#mName').textContent = T('Nieznany model');
      $('#photo').innerHTML = '<span class="noimg">📱</span>';
      const options = t.ambiguous.map(item => C.parseSpecs(item.brand, item.specs));
      $('#mdl').innerHTML = sect(T('Model'), '<div class="alert warn">' + esc(T('Baza zawiera kilka rekordów dla tego TAC. Nie można jednoznacznie ustalić modelu.')) + '</div>' +
        '<ul>' + options.map(x => '<li>' + esc([x.name, x.code, x.year].filter(Boolean).join(' · ')) + '</li>').join('') + '</ul>');
    } else if (!t) {
      $('#mName').textContent = T('Nieznany model');
      $('#photo').innerHTML = '<span class="noimg">📱</span>';
      $('#mdl').innerHTML = sect(T('Model'), `<p>${T('Tego TAC nie ma w bazie ({n} modeli). Wpisz nazwę telefonu – program pobierze jego dane i zapamięta ją dla tego TAC na tym urządzeniu.', { n: tacMeta ? tacMeta.count.toLocaleString(LANG) : '—' })}</p>
        <form class="inrow" id="learnF"><input id="learnName" placeholder="${T('np. Samsung Galaxy S24')}"><button class="btn pri">${T('Szukaj')}</button></form>`);
      $('#learnF').onsubmit = (e) => {
        e.preventDefault();
        const v = $('#learnName').value.trim(); if (!v || v.length > 100 || C.containsIdentifier(v, p.imei) || /\d{14,}/.test(v.replace(/[\s-]/g,''))) return;
        const saved = store.get('learned', {}); const L = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}; L[p.tac] = { name: v, brand: v.split(' ')[0] }; store.set('learned', L);
        checkPhone(p.imei);
      };
    } else {
      const s = C.parseSpecs(t.brand, t.specs);
      name = s.name; brand = s.brand;
      $('#mName').textContent = name;
      const chips = [s.brand, s.year, s.code].filter(Boolean).map((x) => `<span class="chip">${esc(x)}</span>`).join('');
      $('#mChips').innerHTML = chips; $('#mChips').dataset.code = s.code || '';
      const sr = /^SM-/i.test(s.code) ? C.samsungRegion(s.code) : null;
      const cc = C.brandCountry(s.brand) || C.brandCountry(t.brand);
      const rows = [
        [T('Producent'), s.brand + (cc ? ' (' + regionName(cc) + ')' : '')],
        [T('Model'), name],
        [T('Oznaczenie'), s.code],
        [T('Rok premiery'), s.year],
        [T('Układ (SoC)'), s.chip],
        sr && sr.region ? [T('Rynek (wersja)'), (REGION_LABEL[sr.region] ? REGION_LABEL[sr.region]() : sr.region) + ' – ' + T('litera {s} w oznaczeniu', { s: sr.suffix }) + (sr.dual ? ', Dual SIM' : '')] : sr && sr.dual ? [T('Rynek (wersja)'), 'Dual SIM'] : null,
        s.variants.length ? [T('Wariant'), s.variants.join(', ')] : null,
        t.learned ? [T('Źródło'), T('nazwa wpisana przez Ciebie')] : null,
      ];
      $('#mdl').innerHTML = sect(T('Model'), kv(rows) + (t.learned ? `<button class="lnk" id="forget">${T('Zapomnij tę nazwę')}</button>` : ''));
      if (t.learned) $('#forget').onclick = () => { const L = store.get('learned', {}); delete L[p.tac]; store.set('learned', L); checkPhone(p.imei); };
    }
    $('#mdl').insertAdjacentHTML('beforeend', databaseNote() + '<p class="note">' + esc(T('Zgodność sumy kontrolnej i TAC nie potwierdza autentyczności ani legalności urządzenia.')) + '</p>');
    if (name) { $('#mdl').insertAdjacentHTML('beforeend', partsBox($('#mChips').dataset.code || '', name)); wireLinks($('#mdl')); wireParts($('#mdl')); }
    // linki
    const q = name && !C.containsIdentifier(name, p.imei) && !/\d{14,}/.test(name.replace(/[\s-]/g,'')) ? name : '';
    const links = p.ok && !p.test && !p.added ? [linkBtn(T('Blokada i kradzież (imei.info)'), 'https://www.imei.info/?imei=' + p.imei, '')] : [];
    if (q) links.push(linkBtn(T('Pełna specyfikacja (GSMArena)'), 'https://www.gsmarena.com/results.php3?sQuickSearch=yes&sName=' + encodeURIComponent(q.replace(/^Apple\s+/i, ''))));
    if (/apple/i.test(brand)) links.push(linkBtn(T('Gwarancja Apple'), 'https://checkcoverage.apple.com/', ''));
    $('#links').innerHTML = sect(T('Sprawdź też'), `<div class="row">${links.join('')}</div><p class="note">${T('Czy telefon jest zgłoszony jako skradziony lub zablokowany przez operatora, sprawdzają płatne bazy – program tego nie wie.')}</p>`);
    const dl = C.phoneDriverLinks(brand || (t && t.brand) || '').map((l) => linkBtn(T(l.label), l.url, '')).join('');
    $('#links').innerHTML += sect(T('Sterowniki i oprogramowanie'), `<div class="row">${dl}</div><p class="note">${T('Przyciski otwierają oficjalne strony producentów, skąd pobierasz najnowsze sterowniki. Program niczego nie pobiera ani nie instaluje sam, więc nie dostaniesz przestarzałej ani podejrzanej wersji.')}</p>`);
    wireLinks($('#links'));
    if (q) $('#links').prepend(forumBox(/^apple|^samsung/i.test(q) || !brand || q.toLowerCase().includes(brand.toLowerCase()) ? q : brand + ' ' + q, brand));
    if (p.ok && !p.test && !p.added) addHist({ t: 'phone', v: p.imei, n: name });
    if (name) {
      $('#wikiSec').innerHTML = sect(T('Opis i parametry'), '<div id="wiki"></div>');
      fillWiki(name, my, false);
    }
  }

  /* ====================== komputer ====================== */
  const plantTxt = (d) => (d.plant ? regionName(d.plant) : T('nieznany')) + (d.plantCode ? ' <span class="mut">(' + esc(d.plantCode) + ')</span>' : '');
  function checkPc(raw) {
    const my = ++reqId;
    const sn = String(raw || '').toUpperCase().replace(/[\s]/g, '').replace(/^(S\/?N|SN)[:#]?/, '');
    activeIdentifier = sn;
    const res = $('#res');
    if (sn.length < 4 || sn.length > 40 || !/^[A-Z0-9-]+$/.test(sn)) { res.innerHTML = `<div class="alert bad">${T('Numer seryjny jest za krótki.')}</div>`; return; }
    const guesses = C.guessVendor(sn);
    let vendor = vendorSel.value || (guesses[0] && guesses[0].vendor) || '';
    const model = $('#model').value.trim();
    const dec = vendor ? C.decodeSerial(vendor, sn) : null;
    const isMtm = dec && dec.format === 'lenovo-mtm';
    const vName = C.VENDORS[vendor] || (vendor === 'other' ? T('Inny') : '');
    let guessTxt = '';
    if (!vendorSel.value) {
      guessTxt = guesses.length ? `<div class="alert ok">${T('Wygląda na numer: {b}', { b: esc(guesses.map((g) => C.VENDORS[g.vendor]).filter((v, i, a) => a.indexOf(v) === i).join(' / ')) })}. ${T('Jeśli to inny producent, wybierz go z listy.')}</div>`
        : `<div class="alert warn">${T('Nie rozpoznano producenta po formacie numeru – wybierz go z listy.')}</div>`;
    }
    const rows = [[T('Numer'), esc(sn) + copyBtn(sn), true], [T('Producent'), vName + (C.brandCountry(vName) ? ' (' + regionName(C.brandCountry(vName)) + ')' : '')]];
    if (dec) {
      if (dec.format === 'apple10') rows.push([T('Format'), T('Nowy, losowy numer Apple (od 2021) – nie zawiera daty ani fabryki.')]);
      if (dec.year) {
        rows.push([T('Fabryka / kraj produkcji'), plantTxt(dec), true]);
        rows.push([T('Data produkcji'), T('tydzień {w}, {y}', { w: dec.week, y: dec.year }) + ' <span class="mut">(' + T('ok.') + ' ' + esc(fmtDate(dec.date)) + ')</span>' + (dec.approxDecade ? '<br><span class="mut">' + T('Numer podaje tylko ostatnią cyfrę roku – rok może być o 10 lat inny.') + '</span>' : ''), true]);
      }
      if (dec.modelCode) rows.push([T('Kod konfiguracji'), dec.modelCode]);
      if (dec.esc) rows.push(['Express Service Code', esc(dec.esc) + copyBtn(dec.esc.replace(/-/g, '')), true]);
      if (isMtm) rows.push([T('Typ maszyny (MTM)'), dec.mtm + ' <span class="mut">– ' + T('to numer modelu, nie seryjny; numer seryjny Lenovo ma zwykle 8 znaków (np. PF2ABCDE)') + '</span>', true]);
    }
    const links = vendor ? C.vendorLinks(vendor, sn, isMtm ? dec.mtm : '', LANG) : [];
    const LBL = { warranty: T('Sprawdź gwarancję'), config: T('Konfiguracja'), psref: T('Specyfikacja (PSREF)'), partsurfer: T('Części i konfiguracja (HP PartSurfer)'), everymac: T('Model po numerze (EveryMac)') };
    const lk = links.filter((l) => !l.same).map((l) => linkBtn(LBL[l.k] || l.k, l.url, l.copy ? sn : '')).join('');
    const dls = vendor ? C.driverLinks(vendor, sn, isMtm ? dec.mtm : '', LANG).map((l) => linkBtn(T(l.label), l.url, l.copy ? sn : '')).join('') : '';
    const drv = vendor ? sect(T('Sterowniki i oprogramowanie'), `<div class="row">${dls}</div><p class="note">${T('Przyciski otwierają oficjalne strony producentów, skąd pobierasz najnowsze sterowniki. Program niczego nie pobiera ani nie instaluje sam, więc nie dostaniesz przestarzałej ani podejrzanej wersji.')}</p>`) : '';
    const warr = sect(T('Gwarancja i pełna konfiguracja'), (lk ? `<div class="row">${lk}</div>` : `<p class="mut">${T('Wybierz producenta z listy, aby zobaczyć odnośniki.')}</p>`)
      + `<p class="note">${T('Gwarancję sprawdzasz na stronie producenta. Niektóre odnośniki przekazują numer po potwierdzeniu.')}</p>`);
    const q = model;
    res.innerHTML = `<div class="hero"><div class="photo" id="photo"><span class="noimg">💻</span></div><div class="htxt"><h3>${esc(model || vName || T('Komputer'))}</h3><div class="chips">${vName && model ? `<span class="chip">${esc(vName)}</span>` : ''}<span class="chip">${esc(sn)}</span></div>${guessTxt}</div></div>`
      + sect(T('Co mówi numer'), kv(rows)) + warr + drv
      + sect(T('Opis i parametry'), q ? '<div id="wiki"></div>' : `<p class="mut">${T('Wpisz model w polu „Model”, aby zobaczyć zdjęcie, opis i parametry. Model znajdziesz na naklejce albo na stronie producenta po sprawdzeniu numeru.')}</p>`);
    wireLinks(res);
    if (q && !C.containsIdentifier(q, sn)) res.append(forumBox((vName && !new RegExp('^' + vName.split(' ')[0], 'i').test(q) ? vName.split(' ')[0] + ' ' : '') + q, vendor));
    addHist({ t: 'pc', v: sn, n: [vName, model].filter(Boolean).join(' '), vendor: vendorSel.value, model });
    if (q) fillWiki((vName && !new RegExp('^' + vName.split(' ')[0], 'i').test(q) ? vName.split(' ')[0] + ' ' : '') + q, my, true);
  }

  function toResult() { if (matchMedia('(max-width: 860px)').matches) setTimeout(() => $('#numberMain .right').scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }
  function check() {
    const v = $('#num').value.trim();
    if (!v) { $('#num').focus(); return; }
    $('#numberMain').classList.add('hasres');
    if (tab === 'phone') checkPhone(v); else checkPc(v);
    toResult();
  }
  $('#form').onsubmit = (e) => { e.preventDefault(); check(); };
  vendorSel.onchange = () => { if ($('#num').value.trim()) check(); };

  /* ====================== zdjęcie -> numer ====================== */
  const scripts = {};
  function loadScript(src) {
    if (!scripts[src]) scripts[src] = new Promise((ok, bad) => {
      const s = document.createElement('script'); s.src = new URL(src, document.baseURI).href;
      const fail = () => { clearTimeout(timer); s.remove(); delete scripts[src]; bad(new Error('Local scanner library unavailable')); };
      const timer = setTimeout(fail, 15000);
      s.onload = () => { clearTimeout(timer); ok(); }; s.onerror = fail; document.head.appendChild(s);
    });
    return scripts[src];
  }
  const setBar = (f) => {
    const pct = Math.max(0, Math.min(100, Math.round(f * 100)));
    $('#ocrBar').style.width = pct + '%';
    $('#ocrBar').parentElement.setAttribute('aria-valuenow', String(pct));
  };
  const ocrMsg = (t) => { if ($('#ocrMsg').textContent !== t) $('#ocrMsg').textContent = t; };
  let scan = null;
  function alive(ctx) { return scan === ctx; }
  function cancelScan() {
    const old = scan; scan = null;
    if (old) { clearTimeout(old.timer); if (old.cleanup) old.cleanup(); old.engine.close(); }
    $('#ocrImg').removeAttribute('src'); $('#ocrImg').hidden = true;
  }
  function startScan() {
    cancelScan();
    const ctx = { tab, timer: null, engine: null, previous: '', count: 0 };
    ctx.engine = new window.PakerLocalOCR(m => {
      if (!alive(ctx)) return;
      if (m.status === 'recognizing text') setBar(0.25 + (m.progress || 0) * 0.75);
      else if (/load|initializ/.test(m.status)) setBar(Math.min(0.25, (m.progress || 0) * 0.25));
    });
    scan = ctx;
    $('#ocr').hidden = false; $('#cands').innerHTML = ''; setBar(0);
    return ctx;
  }
  function toCanvas(src, maxW) {
    const w0 = src.videoWidth || src.naturalWidth || src.width, h0 = src.videoHeight || src.naturalHeight || src.height;
    if (!w0 || !h0) throw new Error('Image dimensions unavailable');
    const k = Math.min(1, (maxW || 2200) / Math.max(w0, h0));
    const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return c;
  }
  /* kody kreskowe: natywny BarcodeDetector albo ZXing (pasy obrazu + obrót, bo na naklejce jest kilka kodów) */
  let detector = null;
  try { if ('BarcodeDetector' in window) detector = new window.BarcodeDetector({ formats: ['code_128', 'code_39', 'ean_13', 'qr_code', 'data_matrix', 'itf', 'code_93'] }); } catch (e) { detector = null; }
  let zx = null;
  function zxReader() {
    if (zx || !window.ZXing) return zx;
    const Z = window.ZXing, hints = new Map();
    hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.CODE_128, Z.BarcodeFormat.CODE_39, Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.QR_CODE, Z.BarcodeFormat.DATA_MATRIX, Z.BarcodeFormat.ITF, Z.BarcodeFormat.CODE_93]);
    hints.set(Z.DecodeHintType.TRY_HARDER, true);
    zx = new Z.MultiFormatReader(); zx.setHints(hints);
    return zx;
  }
  function zxDecode(canvas) {
    const r = zxReader(); if (!r) return null;
    try {
      const Z = window.ZXing;
      return r.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(canvas)))).getText();
    } catch (e) { return null; } finally { try { r.reset(); } catch (e) { /* nic */ } }
  }
  function crop(c, x, y, w, h, rot) {
    const o = document.createElement('canvas');
    if (rot) { o.width = h; o.height = w; const g = o.getContext('2d'); g.translate(h, 0); g.rotate(Math.PI / 2); g.drawImage(c, x, y, w, h, 0, 0, w, h); }
    else { o.width = w; o.height = h; o.getContext('2d').drawImage(c, x, y, w, h, 0, 0, w, h); }
    return o;
  }
  async function findCodes(canvas, quick) {
    const out = new Set();
    if (detector) {
      try { (await detector.detect(canvas)).forEach((b) => out.add(b.rawValue)); } catch (e) { /* brak */ }
      if (out.size && quick) return [...out];
    }
    if (!window.ZXing) { try { await loadScript('zxing.min.js'); } catch (e) { if (!out.size) throw e; return [...out]; } }
    const W = canvas.width, H = canvas.height;
    if (quick) { const one = zxDecode(canvas); if (one) out.add(one); return [...out]; }
    const n = 6, bh = Math.round(H / n * 1.8);
    for (let i = 0; i < n; i++) {
      const y = Math.max(0, Math.min(H - bh, Math.round(i * H / n - bh * 0.2)));
      const v = zxDecode(crop(canvas, 0, y, W, bh)); if (v) out.add(v);
    }
    const one = zxDecode(canvas); if (one) out.add(one);
    const bw = Math.round(W / n * 1.8);
    for (let i = 0; i < n; i++) { // pionowe naklejki
      const x = Math.max(0, Math.min(W - bw, Math.round(i * W / n - bw * 0.2)));
      const v = zxDecode(crop(canvas, x, 0, bw, H, true)); if (v) out.add(v);
    }
    return [...out];
  }
  function preprocess(c) { // szarość + kontrast – lepiej dla OCR
    const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), a = d.data;
    let min = 255, max = 0;
    for (let i = 0; i < a.length; i += 4) { const v = (a[i] * 299 + a[i + 1] * 587 + a[i + 2] * 114) / 1000; a[i] = v; if (v < min) min = v; if (v > max) max = v; }
    const k = 255 / Math.max(40, max - min);
    for (let i = 0; i < a.length; i += 4) { const v = Math.max(0, Math.min(255, (a[i] - min) * k)); a[i] = a[i + 1] = a[i + 2] = v; }
    g.putImageData(d, 0, 0);
    return c;
  }

  const clone = (c) => { const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); return o; };
  /* Grawer i słaby nadruk: odejmujemy rozmyte tło (równa nierówne oświetlenie i odblaski), rozciągamy kontrast;
     inv = jasny napis na ciemnym tle zamieniamy na ciemny na jasnym, który Tesseract czyta najlepiej */
  function enhance(c, inv, rad) {
    const w = c.width, h = c.height, g = c.getContext('2d');
    const sm = document.createElement('canvas'); sm.width = Math.max(8, Math.round(w / 18)); sm.height = Math.max(8, Math.round(h / 18));
    const sg = sm.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(c, 0, 0, sm.width, sm.height);
    const bgc = document.createElement('canvas'); bgc.width = w; bgc.height = h;
    const bg2 = bgc.getContext('2d'); bg2.imageSmoothingEnabled = true; bg2.imageSmoothingQuality = 'high'; bg2.drawImage(sm, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h), a = d.data, b = bg2.getImageData(0, 0, w, h).data;
    const n = w * h, diff = new Float32Array(n), hist = new Uint32Array(512), gr = new Float32Array(n);
    for (let i = 0, j = 0; i < a.length; i += 4, j++) gr[j] = (a[i] * 299 + a[i + 1] * 587 + a[i + 2] * 114) / 1000;
    // lekkie wygładzenie 3x3 (usuwa ziarno matrycy, które zagłusza słaby grawer); przy powiększeniu mocniejsze
    let sg3 = gr;
    for (let k = 0; k < (rad || 1); k++) {
      const nx = new Float32Array(n);
      for (let y = 0; y < h; y++) {
        const y0 = Math.max(0, y - 1) * w, y1 = y * w, y2 = Math.min(h - 1, y + 1) * w;
        for (let x = 0; x < w; x++) {
          const xa = Math.max(0, x - 1), xb = Math.min(w - 1, x + 1);
          nx[y1 + x] = (sg3[y0 + xa] + sg3[y0 + x] + sg3[y0 + xb] + sg3[y1 + xa] + sg3[y1 + x] + sg3[y1 + xb] + sg3[y2 + xa] + sg3[y2 + x] + sg3[y2 + xb]) / 9;
        }
      }
      sg3 = nx;
    }
    for (let i = 0, j = 0; i < a.length; i += 4, j++) {
      const bb = (b[i] * 299 + b[i + 1] * 587 + b[i + 2] * 114) / 1000;
      const df = sg3[j] - bb; diff[j] = df; hist[Math.max(0, Math.min(511, Math.round(df) + 256))]++;
    }
    let lo = 0, hi = 511, acc = 0;
    for (let i = 0; i < 512; i++) { acc += hist[i]; if (acc >= n * 0.01) { lo = i; break; } }
    acc = 0;
    for (let i = 511; i >= 0; i--) { acc += hist[i]; if (acc >= n * 0.01) { hi = i; break; } }
    const span = Math.max(16, hi - lo);
    for (let i = 0, j = 0; i < a.length; i += 4, j++) {
      let v = ((Math.round(diff[j]) + 256 - lo) / span) * 255;
      v = Math.max(0, Math.min(255, v)); if (inv) v = 255 - v;
      a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return c;
  }
  function tile(src, tx, ty, nx, ny, up) { // fragment zdjęcia z zakładką, powiększony – dla drobnego napisu
    const W = src.width, H = src.height, ow = W * 0.12, oh = H * 0.12;
    const x0 = Math.max(0, (W / nx) * tx - ow), y0 = Math.max(0, (H / ny) * ty - oh);
    const x1 = Math.min(W, (W / nx) * (tx + 1) + ow), y1 = Math.min(H, (H / ny) * (ty + 1) + oh);
    const o = document.createElement('canvas'); o.width = Math.round((x1 - x0) * up); o.height = Math.round((y1 - y0) * up);
    const c = o.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(src, x0, y0, x1 - x0, y1 - y0, 0, 0, o.width, o.height);
    return o;
  }

  const emptyFound = () => ({ imeis: [], serials: [], models: [], text: '', model: null });
  function mergeFound(found, ex) {
    for (const x of ex.imeis) {
      const old = found.imeis.find(y => y.value === x.value);
      if (!old) found.imeis.push(x); else if (x.label && (!old.label || /^IMEI/.test(x.label))) old.label = x.label;
    }
    for (const x of ex.serials) {
      const old = found.serials.find(y => y.value === x.value);
      if (!old) found.serials.push(x); else if (x.kind === 'sn') old.kind = 'sn';
    }
    for (const m of ex.models) if (!found.models.includes(m)) found.models.push(m);
  }
  function choices(f, type) {
    if (type === 'phone') return f.imeis;
    const labeled = f.serials.filter(x => x.kind === 'sn');
    return labeled.length ? labeled : f.serials.filter(x => x.kind === 'code');
  }
  // Estimate contrast and edge strength at a bounded sampling resolution.
  function unclear(canvas) {
    const sm = toCanvas(canvas, 320), w = sm.width, h = sm.height;
    if (w < 20 || h < 20) return true;
    const a = sm.getContext('2d').getImageData(0, 0, w, h).data;
    const gray = new Float32Array(w * h); let sum = 0, sum2 = 0, edge = 0;
    for (let i = 0; i < gray.length; i++) {
      const v = (a[4*i]*299 + a[4*i+1]*587 + a[4*i+2]*114) / 1000;
      gray[i] = v; sum += v; sum2 += v*v;
      if (i % w) edge += Math.abs(v - gray[i-1]);
      if (i >= w) edge += Math.abs(v - gray[i-w]);
    }
    const n = gray.length;
    return Math.sqrt(Math.max(0, sum2/n-(sum/n)**2)) < 8 || edge/n < 2;
  }
  async function recognize(ctx, canvas, quick) {
    const found = emptyFound();
    let barcodeFailed = false;
    try {
      let codes = await findCodes(quick ? canvas : toCanvas(canvas, 2200), quick);
      if (!quick && !codes.length && canvas.width > 2200) codes = await findCodes(canvas, true); // mała naklejka na dużym zdjęciu
      for (const c of codes) { mergeFound(found, C.scanCode(c)); found.text += '\n' + c; }
    } catch (e) { barcodeFailed = true; }
    if (!alive(ctx)) return found;
    // IMEI z kodu kreskowego lub QR ma sumę kontrolną – nie ma na co czekać.
    if (!quick && ctx.tab === 'phone' && found.imeis.length) return found;
    const base = toCanvas(canvas, quick ? 1100 : 2000);
    if (quick && ctx.frame % 3 !== 0 && unclear(base) && !choices(found, ctx.tab).length) return found;
    ocrMsg(T('Rozpoznaję tekst…'));
    // Symbol telefonu zastępuje IMEI, gdy dwa przebiegi przeczytały go tak samo.
    const enough = async (last) => {
      if (choices(found, ctx.tab).length) return true;
      if (quick || ctx.tab !== 'phone') return false;
      const m = await modelFrom(found.text);
      if (m && (last || m.n >= 2)) { found.model = m; return true; }
      return false;
    };
    const add = (text) => { mergeFound(found, C.extractIds(text)); found.text += '\n' + text; };
    try {
      await ctx.engine.init();
      if (!alive(ctx)) return found;
      const run = async (passes, from) => {
        for (let i = 0; i < passes.length; i++) {
          if (!alive(ctx)) return true;
          const r = await ctx.engine.recognize(passes[i]());
          if (!alive(ctx)) return true;
          add(r.text || '');
          if ((quick || i + from >= 1) && await enough(false)) return true;
        }
        return false;
      };
      if (quick) { await run([() => preprocess(clone(base)), () => enhance(clone(base), ctx.frame % 2 === 0, 1)], 0); }
      else {
        // 1) prosto ze zdjęcia, 2) z prostowaniem, obracaniem i powiększeniem miejsca z napisem, 3) wycinki – grawer.
        let done = await run([() => clone(base), () => preprocess(clone(base))], 0);
        if (!done && alive(ctx)) {
          if (ctx.tab === 'phone') await loadModels();
          let ok = false;
          await window.PakerPartsOCR.read(canvas, { engine: ctx.engine, enhance, clone, alive: () => alive(ctx), onStep: setBar, onText: (text) => { add(text); return (ok = choices(found, ctx.tab).length > 0); } });
          done = !alive(ctx) || ok || await enough(true);
        }
        if (!done) {
          const passes = [];
          for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) passes.push(() => enhance(tile(base, tx, ty, 2, 2, 1.5), true, 1), () => enhance(tile(base, tx, ty, 2, 2, 1.5), false, 1));
          await run(passes, 1);
        }
      }
    } catch (e) {
      // Keep genuine barcode results but disclose an incomplete OCR search.
      if (!alive(ctx)) return found;
      if (!choices(found, ctx.tab).length) throw e;
      found.partial = true;
    }
    if (barcodeFailed) found.partial = true;
    return found;
  }
  async function processImage(ctx, src) {
    try {
      if (!alive(ctx)) return;
      const canvas = toCanvas(src, 4000);
      $('#ocrImg').src = toCanvas(canvas, 900).toDataURL('image/jpeg', 0.7); $('#ocrImg').hidden = false;
      setBar(0.03); ocrMsg(T('Szukam kodów kreskowych…'));
      const found = await recognize(ctx, canvas, false);
      if (!alive(ctx)) return;
      setBar(1); showCands(found);
    } catch (_) {
      if (alive(ctx)) { setBar(0); ocrMsg(T('Nie udało się odczytać zdjęcia.') + ' ' + T('Spróbuj ponownie lub wpisz numer ręcznie.')); }
    } finally { if (alive(ctx)) { ctx.engine.close(); scan = null; } }
  }
  function showCands(f) {
    const items = [];
    f.imeis.forEach(x => items.push({ t: 'phone', v: x.value, l: x.label || 'IMEI' }));
    const KIND = { sn: 'S/N', mtm: 'MTM', pn: 'P/N', code: T('kod kreskowy') };
    f.serials.sort((a, b) => Number(b.kind === 'sn') - Number(a.kind === 'sn')).forEach(x => items.push({ t: 'pc', v: x.value, l: KIND[x.kind] || 'S/N', kind: x.kind }));
    if (tab === 'phone' && !f.imeis.length && f.model) { $('#cands').innerHTML = ''; ocrMsg(T('Odczytano. Model poniżej.')); $('#num').value = f.model.code; showModel(f.model.code, f.model.name); return; }
    if (!items.length) { ocrMsg(T('Nie znalazłem numeru na zdjęciu. Zrób ostrzejsze zdjęcie z bliska, prosto, bez odblasków – albo wpisz numer ręcznie.') + ' ' + T('Przy wygrawerowanym numerze oświetl telefon z boku i zrób zdjęcie z bliska.')); return; }
    // Jeden numer albo dwa IMEI tego samego telefonu: sprawdzamy od razu. Różne numery: wybór należy do użytkownika.
    const best = choices(f, tab);
    const auto = tab === 'phone' ? best.length > 0 && best.every(x => x.value.slice(0, 8) === best[0].value.slice(0, 8)) : best.length === 1 && best[0].kind === 'sn';
    ocrMsg(auto ? T('Odczytano. Model poniżej.') : T('Znalazłem kilka numerów. Dotknij tego, który chcesz sprawdzić.'));
    $('#cands').innerHTML = items.map((x, i) => `<button class="cand${x.t === tab ? '' : ' other'}" data-i="${i}"><small>${esc(x.l)}</small>${esc(x.v)}</button>`).join('')
      + (f.models.length ? `<div class="mut small">${T('Model z naklejki')}: ${f.models.map(m => `<button class="lnk" data-m="${esc(m)}">${esc(m)}</button>`).join(', ')}</div>` : '');
    $('#cands').querySelectorAll('.cand').forEach(b => {
      b.onclick = () => { const x = items[+b.dataset.i]; if (x.t !== tab) setTab(x.t); $('#num').value = x.v; if (x.kind === 'mtm') vendorSel.value = 'lenovo'; check(); };
    });
    $('#cands').querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { if (tab !== 'pc') setTab('pc'); $('#model').value = b.dataset.m; }; });
    if (auto) { $('#num').value = best[0].value; check(); }
  }
  function loadFile(file) {
    if (!file) return;
    camOff();
    const ctx = startScan();
    const bad = () => { if (alive(ctx)) { ctx.engine.close(); scan = null; ocrMsg(T('To nie jest obraz.') + ' ' + T('Spróbuj ponownie lub wpisz numer ręcznie.')); } };
    if ((file.type && file.type !== 'application/octet-stream' && !/^image\//.test(file.type)) || !file.size || file.size > 40 * 1024 * 1024) { bad(); return; }
    ocrMsg(T('Rozpoznaję tekst…'));
    const img = new Image(), url = URL.createObjectURL(file);
    const timer = setTimeout(() => { ctx.cleanup(); bad(); }, 15000);
    ctx.cleanup = () => { clearTimeout(timer); URL.revokeObjectURL(url); img.onload = img.onerror = null; };
    img.onload = () => { ctx.cleanup(); if (!img.naturalWidth || img.naturalWidth * img.naturalHeight > 110_000_000) { bad(); return; } processImage(ctx, img); };
    img.onerror = () => { ctx.cleanup(); bad(); };
    img.src = url;
  }
  // Gallery/file selection must be available on touch devices as well.
  $('#btnPhoto').onclick = () => { camOff(); $('#file').click(); };
  $('#file').onchange = e => { loadFile(e.target.files[0]); e.target.value = ''; };
  $('#shotFile').onchange = e => { loadFile(e.target.files[0]); e.target.value = ''; };
  $('#btnPaste').onclick = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.read) {
        const items = await navigator.clipboard.read();
        for (const it of items) { const ty = it.types.find((x) => /^image\//.test(x)); if (ty) { loadFile(await it.getType(ty)); return; } }
      }
      const txt = await navigator.clipboard.readText();
      if (txt) { handleText(txt); return; }
    } catch (e) { /* brak uprawnień */ }
    toast(T('Schowek jest pusty albo przeglądarka nie pozwala go odczytać – użyj Ctrl+V.'));
  };
  function handleText(txt) {
    const ex = C.extractIds(txt);
    const k = C.classifyCode(txt);
    if (k && k.type === 'imei') { if (tab !== 'phone') setTab('phone'); $('#num').value = k.value; check(); return; }
    if (ex.imeis.length) { if (tab !== 'phone') setTab('phone'); $('#num').value = ex.imeis[0].value; check(); return; }
    $('#num').value = (k && k.value) || txt.trim().slice(0, 40); check();
  }
  document.addEventListener('paste', (e) => {
    if (tab === 'parts') return;
    const items = (e.clipboardData && e.clipboardData.items) || [];
    for (const it of items) if (it.kind === 'file' && /^image\//.test(it.type)) { e.preventDefault(); loadFile(it.getAsFile()); return; }
  });
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach((ev) => document.addEventListener(ev, (e) => { if (tab === 'parts') return; e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => document.addEventListener(ev, (e) => { if (tab === 'parts') return; e.preventDefault(); if (ev === 'drop' || e.target === drop) drop.classList.remove('over'); }));
  document.addEventListener('drop', (e) => { if (tab === 'parts') return; const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) loadFile(f); });
  drop.onclick = () => $('#btnPhoto').click();

  /* Live scan: exactly one job at a time, next frame only after processing
     and a delay. Two matching candidate sets are required before stopping. */
  let stream = null, opening = false, cameraEpoch = 0;
  function releaseCamera() {
    ++cameraEpoch; opening = false;
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null; $('#vid').srcObject = null;
    $('#vwrap').hidden = true; $('#drop').hidden = false; $('#btnCam').classList.remove('on');
  }
  function camOff() {
    const active = !!stream || opening || !!scan;
    releaseCamera(); cancelScan();
    if (active) { $('#ocr').hidden = true; $('#cands').innerHTML = ''; }
    return active;
  }
  function frameInAim(v) {
    // CSS uses object-fit: cover; map the visible overlay back to sensor pixels.
    const w = v.videoWidth, h = v.videoHeight, box = v.getBoundingClientRect();
    const k = Math.max(box.width/w, box.height/h);
    const offsetX = (w*k-box.width)/2, offsetY = (h*k-box.height)/2;
    const x = (offsetX+box.width*.1)/k, y = (offsetY+box.height*.25)/k;
    const rw = box.width*.8/k, rh = box.height*.5/k;
    const scale = Math.min(1, 1280/Math.max(rw,rh)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(rw*scale)); c.height = Math.max(1, Math.round(rh*scale));
    c.getContext('2d').drawImage(v,x,y,rw,rh,0,0,c.width,c.height);
    return c;
  }
  async function camOn() {
    camOff(); const ctx = startScan(), epoch = ++cameraEpoch;
    opening = true; ctx.frame = 0;
    ocrMsg(T('Ustaw numer w ramce. Odczyt na żywo…'));
    let acquired;
    try {
      acquired = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      if (epoch !== cameraEpoch || !alive(ctx)) { acquired.getTracks().forEach(t => t.stop()); return; }
      stream = acquired; opening = false;
      const v = $('#vid'); v.srcObject = stream;
      $('#vwrap').hidden = false; $('#drop').hidden = true; $('#btnCam').classList.add('on');
      await v.play();
      if (!alive(ctx)) return;
      acquired.getVideoTracks().forEach(t => t.addEventListener('ended', () => { if (alive(ctx)) { camOff(); toast(T('Nie udało się włączyć kamery.')); } }));
      const tick = async () => {
        if (!alive(ctx) || !stream) return;
        try {
          if (v.videoWidth && v.videoHeight && v.readyState >= 2 && v.clientWidth && v.clientHeight) {
            ctx.frame++; const c = frameInAim(v);
            setBar(0.03); ocrMsg(T('Ustaw numer w ramce. Odczyt na żywo…'));
            const blurry = unclear(c);
            const found = await recognize(ctx, c, true);
            if (!alive(ctx)) return;
            const key = choices(found, ctx.tab).map(x => x.value).sort().join('|');
            ctx.count = key && key === ctx.previous ? ctx.count + 1 : key ? 1 : 0;
            ctx.previous = key;
            if (ctx.count >= 2) {
              ctx.engine.close(); scan = null; releaseCamera(); setBar(1); showCands(found); return;
            }
            ocrMsg(key ? T('Trzymaj kamerę nieruchomo, potwierdzam odczyt…') : blurry ? T('Obraz nieostry lub mały kontrast. Przybliż numer i unikaj odblasków.') : T('Ustaw numer w ramce. Odczyt na żywo…'));
          }
        } catch (_) {
          if (alive(ctx)) { ctx.engine.close(); scan = null; releaseCamera(); setBar(0); ocrMsg(T('Nie udało się odczytać zdjęcia.') + ' ' + T('Spróbuj ponownie lub wpisz numer ręcznie.')); }
          return;
        }
        if (alive(ctx)) ctx.timer = setTimeout(tick, 700);
      };
      tick();
    } catch (e) {
      if (!alive(ctx)) return;
      ctx.engine.close(); scan = null; releaseCamera();
      ocrMsg((e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? T('Brak uprawnień do kamery.') : T('Nie udało się włączyć kamery.')) + ' ' + T('Spróbuj ponownie lub wpisz numer ręcznie.'));
    }
  }
  // Na telefonie zdjęcie robi aplikacja aparatu; podgląd na żywo zostaje dla kamery w komputerze.
  const touch = (android || matchMedia('(pointer: coarse)').matches) && !(android && window.PakerAndroid.hasCamera && !window.PakerAndroid.hasCamera());
  $('#btnCam').onclick = () => { if (touch) { camOff(); $('#shotFile').click(); } else if (stream || opening) camOff(); else camOn(); };
  $('#btnCamOff').onclick = camOff;
  $('#btnShot').onclick = () => {
    const v = $('#vid'); if (!v.videoWidth || !v.videoHeight || v.readyState < 2) { toast(T('Spróbuj ponownie lub wpisz numer ręcznie.')); return; }
    try { const c = toCanvas(v, 2200); camOff(); processImage(startScan(), c); }
    catch (_) { camOff(); toast(T('Nie udało się odczytać zdjęcia.')); }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden && (stream || opening)) camOff(); });
  window.addEventListener('pagehide', camOff);
  window.addEventListener('orientationchange', () => { if (scan && stream) { scan.previous = ''; scan.count = 0; } });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && ((partsUI && tab === 'parts' && partsUI.stop()) || camOff())) e.preventDefault(); });
  // Native Android Back/onStop: close camera and cancel OCR before navigating.
  window.pakerStopScanner = () => { const g = $('.guide .ghead .btn'); if (g) { g.click(); return true; } return (partsUI && tab === 'parts' && partsUI.stop()) || camOff(); };

  // Android onStop: wyłączamy tylko kamerę. Odczyt gotowego zdjęcia trwa dalej i wynik czeka po powrocie.
  window.pakerPause = () => { if (partsUI) partsUI.pause(); if (stream || opening) camOff(); };

  /* ====================== instrukcja „Jak to działa” (wspólna: pakersoft.com/pomoc) ====================== */
  $('#howTo').onclick = () => {
    const title = T('Jak to działa');
    if (!navigator.onLine) { toast(T('Do obejrzenia instrukcji potrzebny jest internet.')); return; }
    const g = tab === 'pc' ? 2 : 0;
    camOff(); if (partsUI && tab === 'parts') partsUI.stop();
    const d = document.createElement('div'); d.className = 'guide'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', title);
    d.innerHTML = `<div class="gbox"><div class="ghead"><h2>${title}</h2><button class="btn sm" aria-label="${T('Zamknij')}">✕</button></div><iframe title="${title}" src="https://pakersoft.com/pomoc/?app=imei&amp;embed=1&amp;g=${g}&amp;lang=${LANG}&amp;theme=${document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'}"></iframe></div>`;
    const key = (e) => { if (e.key === 'Escape') close(); }, close = () => { d.remove(); document.removeEventListener('keydown', key); $('#howTo').focus(); };
    document.addEventListener('keydown', key); d.onclick = (e) => { if (e.target === d || e.target.closest('.ghead .btn')) close(); };
    document.body.appendChild(d); $('.ghead .btn', d).focus();
  };

  /* start */
  partsUI = window.PakerPartsUI({T, esc, openUrl, getJSON, toCanvas, findCodes, enhance, clone, toast, copy, store, lang: () => LANG});
  setTab(tab);
  const qs = new URLSearchParams(location.search);
  if (qs.has('imei') || qs.has('sn')) { try { history.replaceState(null, '', location.pathname + location.hash); } catch {} }
  if (qs.get('imei')) { setTab('phone'); $('#num').value = qs.get('imei'); check(); }
  else if (qs.get('sn')) { setTab('pc'); $('#num').value = qs.get('sn'); check(); }
  if ('serviceWorker' in navigator && window.isSecureContext && !window.PakerAndroid && !window.paker && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();

