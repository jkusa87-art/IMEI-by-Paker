/* IMEI by Paker — interfejs (strona, Electron, WebView Androida). GPL-3.0, (C) 2026 jkusa87-art */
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
    <div class="ttl"><h1>${esc(NAME)}</h1><small>${T('telefon i tablet po IMEI, laptop po numerze seryjnym, sterowniki')}</small></div>
  </header>
  <nav class="tabsbar" role="tablist">
    <button class="mtab on" id="tabPhone" role="tab" aria-selected="true">📱 ${T('Telefon / tablet (IMEI)')}</button>
    <button class="mtab" id="tabPc" role="tab" aria-selected="false">💻 ${T('Komputer (numer seryjny)')}</button>
  </nav>
  <main>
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
        <div class="row">
          <button class="btn" id="btnPhoto">📷 ${T('Zdjęcie')}</button>
          <button class="btn" id="btnCam">🎥 ${T('Kamera')}</button>
          <button class="btn" id="btnPaste">📋 ${T('Wklej')}</button>
          <input type="file" id="file" accept="image/*" hidden>
          <input type="file" id="fileCap" accept="image/*" capture="environment" hidden>
        </div>
        <div class="vwrap" id="vwrap" hidden>
          <video id="vid" playsinline muted></video><div class="aim"></div>
          <div class="vbar"><button class="btn pri" id="btnShot">${T('Zrób zdjęcie')}</button><button class="btn" id="btnCamOff">${T('Wyłącz kamerę')}</button></div>
        </div>
        <div class="drop" id="drop">${T('Zrób zdjęcie naklejki, pudełka lub ekranu z numerem – program sam go odczyta. Możesz też przeciągnąć tu zdjęcie albo wkleić je (Ctrl+V).')}</div>
        <div id="ocr" hidden>
          <div class="ocrrow"><img id="ocrImg" alt=""><div class="grow"><div id="ocrMsg"></div><div class="prog"><i id="ocrBar"></i></div></div></div>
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
  <p class="foot">${T('Numer jest analizowany lokalnie. Odnośniki zewnętrzne mogą przekazać numer po Twoim potwierdzeniu; Wikipedia otrzymuje nazwę modelu.')}</p>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>`;

  let tab = store.get('tab', 'phone') === 'pc' ? 'pc' : 'phone';
  let activeIdentifier = '';
  const vendorSel = $('#vendor');
  vendorSel.innerHTML = `<option value="">${T('Rozpoznaj automatycznie')}</option>` + Object.keys(C.VENDORS).filter((k) => k !== 'lenovo-mtm').map((k) => `<option value="${k}">${esc(C.VENDORS[k])}</option>`).join('') + `<option value="other">${T('Inny')}</option>`;

  function emptyState() {
    if (window.PakerIconMotion) window.PakerIconMotion.stopAll();
    $('#res').innerHTML = `<div class="empty"><img class="hero-ico" src="icon.png" data-anim="icon-anim.webp" alt=""><p>${tab === 'phone' ? T('Wpisz numer IMEI albo zrób zdjęcie naklejki – tu pojawi się model, zdjęcie, parametry i system telefonu.') : T('Wpisz numer seryjny albo zrób zdjęcie naklejki – tu pojawi się producent, data produkcji, gwarancja i parametry.')}</p></div>`;
    if (window.PakerIconMotion) window.PakerIconMotion.attach($('#res'));
  }
  function setTab(t) {
    ++reqId; activeIdentifier = '';
    tab = t; store.set('tab', t);
    $('#tabPhone').classList.toggle('on', t === 'phone'); $('#tabPhone').setAttribute('aria-selected', t === 'phone');
    $('#tabPc').classList.toggle('on', t === 'pc'); $('#tabPc').setAttribute('aria-selected', t === 'pc');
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

  /* ====================== wynik: wspólne kawałki ====================== */
  const SPEC_LABEL = {
    type: 'Typ', series: 'Seria', released: 'Premiera', os: 'System', soc: 'Układ (SoC)', cpu: 'Procesor', gpu: 'Grafika', memory: 'Pamięć RAM', storage: 'Pamięć wewnętrzna', card: 'Karta pamięci',
    display: 'Ekran', battery: 'Bateria', rear_camera: 'Aparat tylny', front_camera: 'Aparat przedni', dimensions: 'Wymiary', weight: 'Waga', networks: 'Sieci', connectivity: 'Łączność', water: 'Odporność na wodę', colors: 'Kolory', predecessor: 'Poprzednik', successor: 'Następca',
  };
  const kv = (rows) => '<table class="kv">' + rows.filter((r) => r && r[1] !== '' && r[1] != null).map((r) => `<tr><th>${esc(r[0])}</th><td>${r[2] ? r[1] : esc(r[1]).replace(/\n/g, '<br>')}</td></tr>`).join('') + '</table>';
  const sect = (title, body, id) => `<section class="blk"${id ? ` id="${id}"` : ''}><h3>${esc(title)}</h3>${body}</section>`;
  const linkBtn = (label, url, copyVal) => `<button class="btn sm ext" data-url="${esc(url)}"${copyVal ? ` data-copy="${esc(copyVal)}"` : ''}>${esc(label)} ↗</button>`;
  function wireLinks(root) {
    root.querySelectorAll('button.ext').forEach((b) => {
      b.onclick = async () => {
        if (C.containsIdentifier(b.dataset.url, activeIdentifier) && !window.confirm(T('Ta strona otrzyma pełny numer urządzenia. Kontynuować?'))) return;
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
    if (C.containsIdentifier(query, activeIdentifier) || /\d{14,}/.test(query.replace(/[\s-]/g, ''))) { box.textContent = T('Nie znalazłem opisu tego modelu w Wikipedii.'); return; }
    try { w = await wikiLookup(query, pc); } catch (e) { w = undefined; }
    if (my !== reqId) return;
    const photo = $('#photo');
    let img = w && w.img ? { img: w.img, imgFull: w.imgFull, page: w.url } : null;
    if (!img) img = await commonsImage(query);
    if (my !== reqId) return;
    if (photo) {
      if (img && C.externalUrl(img.img) && C.externalUrl(img.imgFull || img.img)) { photo.innerHTML = `<a href="${esc(img.imgFull || img.img)}" target="_blank" rel="noopener noreferrer"><img src="${esc(img.img)}" alt="${esc(query)}" referrerpolicy="no-referrer"></a>`; photo.classList.add('has'); }
      else photo.innerHTML = '<span class="noimg">' + (pc ? '💻' : '📱') + '</span>';
    }
    if (w === undefined) { box.innerHTML = `<p class="mut">${T('Brak połączenia z internetem – opis i zdjęcie pojawią się, gdy będzie sieć.')}</p>`; return; }
    if (!w) { box.innerHTML = `<p class="mut">${T('Nie znalazłem opisu tego modelu w Wikipedii.')}</p>` + (extra || ''); return; }
    let h = '';
    if (w.extract) h += `<p class="extract">${esc(w.extract)}</p>`;
    const specs = (w.info && w.info.specs) || [];
    if (specs.length) h += kv(specs.map(([k, v]) => [T(SPEC_LABEL[k] || k), v]));
    if (!pc) h += `<p class="note">ℹ️ ${T('Aktualnej wersji oprogramowania nie da się odczytać z samego IMEI. Na telefonie: Ustawienia → Informacje o telefonie → Informacje o oprogramowaniu. Wyżej: system, z którym model był sprzedawany, i najnowszy, jaki dostał.')}</p>`;
    h += `<p class="src">${T('Źródło')}: <a href="${esc(w.url)}" target="_blank" rel="noopener noreferrer">Wikipedia – ${esc(w.title)}</a> (CC BY-SA)` + (img ? ` · ${T('Zdjęcie')}: Wikimedia Commons` : '') + '</p>';
    box.innerHTML = h + (extra || '');
    wireLinks(box);
  }

  /* ====================== telefon ====================== */
  const fmtImei = (s) => s.slice(0, 2) + ' ' + s.slice(2, 8) + ' ' + s.slice(8, 14) + ' ' + s.slice(14);
  async function checkPhone(raw) {
    const my = ++reqId;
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
      $('#mChips').innerHTML = chips;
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
    // linki
    const q = name && !C.containsIdentifier(name, p.imei) && !/\d{14,}/.test(name.replace(/[\s-]/g,'')) ? name : '';
    const links = p.ok && !p.test && !p.added ? [linkBtn(T('Blokada i kradzież (imei.info)'), 'https://www.imei.info/?imei=' + p.imei, '')] : [];
    if (q) links.push(linkBtn(T('Pełna specyfikacja (GSMArena)'), 'https://www.gsmarena.com/results.php3?sQuickSearch=yes&sName=' + encodeURIComponent(q.replace(/^Apple\s+/i, ''))));
    if (/apple/i.test(brand)) links.push(linkBtn(T('Gwarancja Apple'), 'https://checkcoverage.apple.com/', ''));
    $('#links').innerHTML = sect(T('Sprawdź też'), `<div class="row">${links.join('')}</div><p class="note">${T('Czy telefon jest zgłoszony jako skradziony lub zablokowany przez operatora, sprawdzają płatne bazy – program tego nie wie.')}</p>`);
    const dl = C.phoneDriverLinks(brand || (t && t.brand) || '').map((l) => linkBtn(T(l.label), l.url, '')).join('');
    $('#links').innerHTML += sect(T('Sterowniki i oprogramowanie'), `<div class="row">${dl}</div><p class="note">${T('Przyciski otwierają oficjalne strony producentów, skąd pobierasz najnowsze sterowniki. Program niczego nie pobiera ani nie instaluje sam, więc nie dostaniesz przestarzałej ani podejrzanej wersji.')}</p>`);
    wireLinks($('#links'));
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
    const links = vendor ? C.vendorLinks(vendor, sn, isMtm ? dec.mtm : '') : [];
    const LBL = { warranty: T('Sprawdź gwarancję'), config: T('Konfiguracja'), psref: T('Specyfikacja (PSREF)'), partsurfer: T('Części i konfiguracja (HP PartSurfer)'), everymac: T('Model po numerze (EveryMac)') };
    const lk = links.filter((l) => !l.same).map((l) => linkBtn(LBL[l.k] || l.k, l.url, l.copy ? sn : '')).join('');
    const dls = vendor ? C.driverLinks(vendor, sn, isMtm ? dec.mtm : '').map((l) => linkBtn(T(l.label), l.url, l.copy ? sn : '')).join('') : '';
    const drv = vendor ? sect(T('Sterowniki i oprogramowanie'), `<div class="row">${dls}</div><p class="note">${T('Przyciski otwierają oficjalne strony producentów, skąd pobierasz najnowsze sterowniki. Program niczego nie pobiera ani nie instaluje sam, więc nie dostaniesz przestarzałej ani podejrzanej wersji.')}</p>`) : '';
    const warr = sect(T('Gwarancja i pełna konfiguracja'), (lk ? `<div class="row">${lk}</div>` : `<p class="mut">${T('Wybierz producenta z listy, aby zobaczyć odnośniki.')}</p>`)
      + `<p class="note">${T('Gwarancję sprawdzasz na stronie producenta. Niektóre odnośniki przekazują numer po potwierdzeniu.')}</p>`);
    const q = model;
    res.innerHTML = `<div class="hero"><div class="photo" id="photo"><span class="noimg">💻</span></div><div class="htxt"><h3>${esc(model || vName || T('Komputer'))}</h3><div class="chips">${vName && model ? `<span class="chip">${esc(vName)}</span>` : ''}<span class="chip">${esc(sn)}</span></div>${guessTxt}</div></div>`
      + sect(T('Co mówi numer'), kv(rows)) + warr + drv
      + sect(T('Opis i parametry'), q ? '<div id="wiki"></div>' : `<p class="mut">${T('Wpisz model w polu „Model”, aby zobaczyć zdjęcie, opis i parametry. Model znajdziesz na naklejce albo na stronie producenta po sprawdzeniu numeru.')}</p>`);
    wireLinks(res);
    addHist({ t: 'pc', v: sn, n: [vName, model].filter(Boolean).join(' '), vendor: vendorSel.value, model });
    if (q) fillWiki((vName && !new RegExp('^' + vName.split(' ')[0], 'i').test(q) ? vName.split(' ')[0] + ' ' : '') + q, my, true);
  }

  function check() {
    const v = $('#num').value.trim();
    if (!v) { $('#num').focus(); return; }
    if (tab === 'phone') checkPhone(v); else checkPc(v);
    if (matchMedia('(max-width: 860px)').matches) setTimeout(() => $('.right').scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }
  $('#form').onsubmit = (e) => { e.preventDefault(); check(); };
  vendorSel.onchange = () => { if ($('#num').value.trim()) check(); };

  /* ====================== zdjęcie -> numer ====================== */
  const scripts = {};
  function loadScript(src) {
    if (!scripts[src]) scripts[src] = new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete scripts[src]; bad(new Error(src)); }; document.head.appendChild(s); });
    return scripts[src];
  }
  let workerP = null;
  function getWorker() {
    if (workerP) return workerP;
    workerP = loadScript('ocr/tesseract.min.js').then(() => window.Tesseract.createWorker('eng', 1, {
      workerPath: 'ocr/worker.min.js', corePath: 'ocr/', langPath: 'ocr/', gzip: true, workerBlobURL: false,
      logger: (m) => { if (m.status === 'recognizing text') { setBar(0.25 + m.progress * 0.75); } else if (/load|initializ/.test(m.status)) setBar(Math.min(0.25, (m.progress || 0) * 0.25)); },
    })).then(async (w) => { await w.setParameters({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' }); return w; })
      .catch((e) => { workerP = null; throw e; });
    return workerP;
  }
  const setBar = (f) => { $('#ocrBar').style.width = Math.round(f * 100) + '%'; };
  const ocrMsg = (t) => { $('#ocrMsg').textContent = t; };

  function toCanvas(src, maxW) {
    const w0 = src.videoWidth || src.naturalWidth || src.width, h0 = src.videoHeight || src.naturalHeight || src.height;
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
      if (out.size || quick) return [...out];
    }
    if (!window.ZXing) { try { await loadScript('zxing.min.js'); } catch (e) { return [...out]; } }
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
  function scaleTo(src, longSide) {
    const k = longSide / Math.max(src.width, src.height), o = document.createElement('canvas');
    o.width = Math.round(src.width * k); o.height = Math.round(src.height * k);
    const c = o.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(src, 0, 0, o.width, o.height);
    return o;
  }
  function tile(src, tx, ty, nx, ny, up) { // fragment zdjęcia z zakładką, powiększony – dla drobnego napisu
    const W = src.width, H = src.height, ow = W * 0.12, oh = H * 0.12;
    const x0 = Math.max(0, (W / nx) * tx - ow), y0 = Math.max(0, (H / ny) * ty - oh);
    const x1 = Math.min(W, (W / nx) * (tx + 1) + ow), y1 = Math.min(H, (H / ny) * (ty + 1) + oh);
    const o = document.createElement('canvas'); o.width = Math.round((x1 - x0) * up); o.height = Math.round((y1 - y0) * up);
    const c = o.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(src, x0, y0, x1 - x0, y1 - y0, 0, 0, o.width, o.height);
    return o;
  }

  let busy = false;
  async function processImage(src) {
    if (busy) return;
    busy = true;
    const box = $('#ocr'); box.hidden = false;
    $('#cands').innerHTML = '';
    const canvas = toCanvas(src, 2200);
    $('#ocrImg').src = canvas.toDataURL('image/jpeg', 0.6);
    setBar(0.03); ocrMsg(T('Szukam kodów kreskowych…'));
    const found = { imeis: [], serials: [], models: [] };
    const addFrom = (ex) => {
      ex.imeis.forEach((x) => { if (!found.imeis.some((y) => y.value === x.value)) found.imeis.push(x); });
      ex.serials.forEach((x) => { if (!found.serials.some((y) => y.value === x.value)) found.serials.push(x); });
      ex.models.forEach((x) => { if (!found.models.includes(x)) found.models.push(x); });
    };
    try {
      const codes = await findCodes(canvas);
      for (const c of codes) {
        const k = C.classifyCode(c);
        if (k && k.type === 'imei') addFrom({ imeis: [{ value: k.value, label: T('kod kreskowy') }], serials: [], models: [] });
        else if (k && k.type === 'serial') addFrom({ imeis: [], serials: [{ value: k.value, kind: 'code' }], models: [] });
      }
      const enough = tab === 'phone' ? found.imeis.length >= 1 : found.serials.length >= 1;
      if (!enough || !codes.length) {
        ocrMsg(T('Rozpoznaję tekst… (pierwszy raz pobieram moduł, ok. 10 MB)'));
        const w = await getWorker();
        const done = () => (tab === 'phone' ? found.imeis.length >= 1 : found.serials.some((x) => x.kind === 'sn' || x.kind === 'code'));
        const base = toCanvas(canvas, 2000);
        // kolejne podejścia: zwykłe, wyrównane tło (dwie polaryzacje), potem powiększone fragmenty (grawer, drobny druk)
        const passes = [() => preprocess(clone(base)), () => enhance(scaleTo(canvas, 2000), false, 1), () => enhance(scaleTo(canvas, 2000), true, 1),
          () => enhance(scaleTo(canvas, 1600), false, 1), () => enhance(scaleTo(canvas, 2400), false, 2), () => enhance(scaleTo(canvas, 3000), false, 3)];
        for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
          passes.push(() => enhance(tile(canvas, tx, ty, 2, 2, 1.7), false, 2));
          passes.push(() => enhance(tile(canvas, tx, ty, 2, 2, 1.7), true, 2));
        }
        for (let i = 0; i < passes.length && !done(); i++) {
          ocrMsg(T('Rozpoznaję tekst…') + ' (' + (i + 1) + '/' + passes.length + ')');
          const r = await w.recognize(passes[i]());
          addFrom(C.extractIds(r.data.text || ''));
        }
      }
      setBar(1);
      showCands(found);
    } catch (e) {
      ocrMsg(T('Nie udało się odczytać zdjęcia.') + ' ' + (e && e.message ? e.message : ''));
    } finally { busy = false; }
  }
  function showCands(f) {
    const items = [];
    f.imeis.forEach((x) => items.push({ t: 'phone', v: x.value, l: x.label || 'IMEI' }));
    const KIND = { sn: 'S/N', mtm: 'MTM', pn: 'P/N', code: T('kod kreskowy') };
    f.serials.forEach((x) => items.push({ t: 'pc', v: x.value, l: KIND[x.kind] || 'S/N', kind: x.kind }));
    const mine = items.filter((x) => x.t === tab);
    if (!items.length) { ocrMsg(T('Nie znalazłem numeru na zdjęciu. Zrób ostrzejsze zdjęcie z bliska, prosto, bez odblasków – albo wpisz numer ręcznie.') + ' ' + T('Przy wygrawerowanym numerze oświetl telefon z boku i zrób zdjęcie z bliska.')); return; }
    ocrMsg(T('Znalezione numery – kliknij, aby sprawdzić:'));
    $('#cands').innerHTML = items.map((x, i) => `<button class="cand${x.t === tab ? '' : ' other'}" data-i="${i}"><small>${esc(x.l)}</small>${esc(x.v)}</button>`).join('')
      + (f.models.length ? `<div class="mut small">${T('Model z naklejki')}: ${f.models.map((m) => `<button class="lnk" data-m="${esc(m)}">${esc(m)}</button>`).join(', ')}</div>` : '');
    $('#cands').querySelectorAll('.cand').forEach((b) => {
      b.onclick = () => { const x = items[+b.dataset.i]; if (x.t !== tab) setTab(x.t); $('#num').value = x.v; if (x.kind === 'mtm') vendorSel.value = 'lenovo'; check(); };
    });
    $('#cands').querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { if (tab !== 'pc') setTab('pc'); $('#model').value = b.dataset.m; if ($('#num').value) check(); }; });
    // jeden pewny wynik – od razu sprawdzamy
    const best = mine.filter((x) => x.t === 'phone' || x.kind === 'sn' || x.kind === 'code');
    if (best.length) {
      $('#num').value = best[0].v;
      if (tab === 'pc' && f.models.length && !$('#model').value) $('#model').value = f.models[0];
      check();
    }
  }
  function loadFile(file) {
    if (!file || !/^image\//.test(file.type) || file.size > 25 * 1024 * 1024) { toast(T('To nie jest obraz.')); return; }
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { if (img.naturalWidth * img.naturalHeight > 40_000_000) { URL.revokeObjectURL(url); toast(T('To nie jest obraz.')); return; } processImage(img).finally(() => URL.revokeObjectURL(url)); };
    img.onerror = () => { URL.revokeObjectURL(url); toast(T('To nie jest obraz.')); };
    img.src = url;
  }
  const touch = matchMedia('(pointer: coarse)').matches;
  $('#btnPhoto').onclick = () => (touch ? $('#fileCap') : $('#file')).click();
  $('#file').onchange = (e) => { loadFile(e.target.files[0]); e.target.value = ''; };
  $('#fileCap').onchange = (e) => { loadFile(e.target.files[0]); e.target.value = ''; };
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
    const items = (e.clipboardData && e.clipboardData.items) || [];
    for (const it of items) if (it.kind === 'file' && /^image\//.test(it.type)) { e.preventDefault(); loadFile(it.getAsFile()); return; }
  });
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach((ev) => document.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => document.addEventListener(ev, (e) => { e.preventDefault(); if (ev === 'drop' || e.target === drop) drop.classList.remove('over'); }));
  document.addEventListener('drop', (e) => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) loadFile(f); });
  drop.onclick = () => $('#btnPhoto').click();

  /* kamera na żywo: kod kreskowy odczytuje się sam, napisy – przyciskiem „Zrób zdjęcie” */
  let stream = null, loop = 0;
  async function camOn() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    } catch (e) { toast(T('Nie udało się włączyć kamery.')); return; }
    const v = $('#vid'); v.srcObject = stream; await v.play().catch(() => {});
    $('#vwrap').hidden = false; $('#drop').hidden = true; $('#btnCam').classList.add('on');
    const tick = async () => {
      if (!stream) return;
      if (v.videoWidth && !busy) {
        const c = toCanvas(v, 1280);
        const w = c.width, h = c.height;
        const mid = crop(c, Math.round(w * 0.1), Math.round(h * 0.25), Math.round(w * 0.8), Math.round(h * 0.5));
        const codes = await findCodes(mid, true);
        for (const raw of codes) {
          const k = C.classifyCode(raw);
          if (k && ((tab === 'phone' && k.type === 'imei') || (tab === 'pc' && k.type === 'serial'))) {
            if (navigator.vibrate) navigator.vibrate(60);
            camOff(); $('#num').value = k.value; check(); return;
          }
        }
      }
      loop = setTimeout(tick, 350);
    };
    tick();
  }
  function camOff() {
    clearTimeout(loop);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null; $('#vwrap').hidden = true; $('#drop').hidden = false; $('#btnCam').classList.remove('on');
  }
  $('#btnCam').onclick = () => (stream ? camOff() : camOn());
  $('#btnCamOff').onclick = camOff;
  $('#btnShot').onclick = () => { const v = $('#vid'); if (!v.videoWidth) return; const c = toCanvas(v, 2200); camOff(); processImage(c); };

  /* start */
  setTab(tab);
  const qs = new URLSearchParams(location.search);
  if (qs.has('imei') || qs.has('sn')) { try { history.replaceState(null, '', location.pathname + location.hash); } catch {} }
  if (qs.get('imei')) { setTab('phone'); $('#num').value = qs.get('imei'); check(); }
  else if (qs.get('sn')) { setTab('pc'); $('#num').value = qs.get('sn'); check(); }
  if ('serviceWorker' in navigator && window.isSecureContext && !window.PakerAndroid && !window.paker && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
