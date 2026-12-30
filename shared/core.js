/* IMEI by Paker – logika bez interfejsu (IMEI, TAC, numery seryjne, odczyt tekstu ze zdjęcia, Wikipedia).
   GPL-3.0, (C) 2026 PakerSoft (pakersoft.com). Działa w przeglądarce, w Electronie, w WebView Androida i w Node (testy). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PakerIMEI = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ====================== IMEI ====================== */
  function luhnDigit(body) { // cyfra kontrolna dla 14 cyfr
    let s = 0;
    for (let i = 0; i < body.length; i++) {
      let d = +body[body.length - 1 - i];
      if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; }
      s += d;
    }
    return String((10 - (s % 10)) % 10);
  }
  function luhnOk(n) { return /^\d{15}$/.test(n) && luhnDigit(n.slice(0, 14)) === n[14]; }

  /* Organy nadające TAC (pierwsze 2 cyfry) – kod kraju ISO organu, nie kraj produkcji. */
  const RBI = {
    '00': ['Test IMEI', ''], '01': ['PTCRB', 'US'], '10': ['DECT PP', ''], '30': ['Iridium', 'US'],
    '33': ['DGPT', 'FR'], '35': ['BABT', 'GB'], '44': ['BABT', 'GB'], '45': ['NTA', 'DK'],
    '49': ['BZT / BAPT', 'DE'], '50': ['BZT ETS', 'DE'], '51': ['Cetecom ICS', 'DE'], '52': ['Cetecom ICS', 'DE'],
    '53': ['TÜV', 'DE'], '54': ['Phoenix Test Lab', 'GB'], '86': ['TAF', 'CN'], '91': ['MSAI', 'IN'],
    '98': ['BABT', 'GB'], '99': ['GHA', ''],
  };

  /* Analiza wpisanego numeru: 14 cyfr (bez kontrolnej), 15 (IMEI), 16 (IMEISV) */
  function parseImei(raw) {
    const input = String(raw || '').trim();
    const digits = input.replace(/[\s-]/g, '');
    const r = { input: digits, ok: false, imei: '', tac: '', snr: '', check: '', svn: '', expected: '', error: '' };
    if (!/^\d+$/.test(digits)) { r.error = 'length'; return r; }
    if (digits.length === 14) { r.imei = digits + luhnDigit(digits); r.added = true; }
    else if (digits.length === 15) r.imei = digits;
    else if (digits.length === 16) {
      r.imei = digits.slice(0, 14) + luhnDigit(digits.slice(0, 14)); r.svn = digits.slice(14); r.isSv = true; r.added = true;
    } else { r.error = 'length'; return r; }
    r.tac = r.imei.slice(0, 8); r.snr = r.imei.slice(8, 14); r.check = r.imei[14];
    r.expected = luhnDigit(r.imei.slice(0, 14));
    r.ok = r.expected === r.check;
    if (!r.ok) r.error = 'luhn';
    r.rbi = RBI[r.imei.slice(0, 2)] || null;
    r.test = r.imei.slice(0, 2) === '00' || /^(\d)\1{14}$/.test(r.imei);
    return r;
  }

  function maskId(raw) {
    const value = String(raw || '');
    return value.length > 4 ? '•••• ' + value.slice(-4) : '••••';
  }
  function tacRecord(value) {
    const values = Array.isArray(value) ? value : [value];
    const records = values.filter(v => typeof v === 'string' && v.indexOf('|') > 0).map(v => {
      const i = v.indexOf('|'); return { brand: v.slice(0,i), specs: v.slice(i+1) };
    }).filter(v => v.specs);
    if (!records.length) return null;
    return records.length === 1 ? records[0] : { ambiguous: records };
  }
  function externalUrl(url) {
    try { const u = new URL(url); return u.protocol === 'https:' && !u.username && !u.password ? u : null; } catch { return null; }
  }
  function containsIdentifier(url, id) {
    if (!id) return false;
    try { return decodeURIComponent(String(url)).toUpperCase().includes(String(id).toUpperCase()); } catch { return true; }
  }
  /* ====================== wpis z bazy TAC ====================== */
  const UPPER_FIX = [
    [/\bIPHONE\b/g, 'iPhone'], [/\bIPAD\b/g, 'iPad'], [/\bIPOD\b/g, 'iPod'], [/\bONEPLUS\b/g, 'OnePlus'], [/\bTCL\b/g, 'TCL'],
    [/\bHTC\b/g, 'HTC'], [/\bLG\b/g, 'LG'], [/\bZTE\b/g, 'ZTE'], [/\bHMD\b/g, 'HMD'], [/\bPOCO\b/g, 'POCO'], [/\bIQOO\b/g, 'iQOO'],
    [/\bSE\b/g, 'SE'], [/\bFE\b/g, 'FE'], [/\bXL\b/g, 'XL'], [/\bXR\b/g, 'XR'], [/\bXS\b/g, 'XS'], [/\b5G\b/g, '5G'], [/\b4G\b/g, '4G'], [/\bLTE\b/g, 'LTE'],
    [/\bGT\b/g, 'GT'], [/\bNFC\b/g, 'NFC'], [/\bAI\b/g, 'AI'], [/\bRTX\b/g, 'RTX'], [/\bII\b/g, 'II'], [/\bIII\b/g, 'III'],
  ];
  function nice(s) {
    s = String(s).trim();
    if (s !== s.toUpperCase() || !/[A-Z]{3}/.test(s)) return s;
    let t = s.replace(/[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*/g, (w) => {
      if (!/\d/.test(w)) return w.split('-').map((x) => x[0] + x.slice(1).toLowerCase()).join('-');
      if (/^[A-Za-z]{3,}\d+$/.test(w)) return w[0] + w.slice(1).toLowerCase(); // FLIP7 -> Flip7
      return w.toUpperCase();
    });
    for (const [re, v] of UPPER_FIX) t = t.replace(new RegExp(re.source, 'gi'), v);
    return t;
  }
  const squash = (s) => String(s).toLowerCase().replace(/[^a-z0-9+]/g, '');
  const REGION_WORDS = /\b(global|us|usa|eu|europe|european|india|indian|china|chinese|japan|japanese|korea|korean|latam|latin|taiwan|hong kong|asia|international|intl|canada|australia|telstra|optus|vodafone|verizon|at&t|t-mobile|sprint|model|version|variant|carrier)\b/i;

  /* „SAMSUNG GALAXY S24+, Samsung SM-S926B/DS2024” -> { name, code, year, variants } */
  function parseSpecs(brand, specs) {
    brand = String(brand || '').trim();
    let parts = String(specs || '').split(/\s*,\s*/).map((x) => x.trim()).filter(Boolean);
    let year = '';
    parts = parts.map((p, i) => {
      if (/^(19[89]|20[0-4])\d$/.test(p)) { if (!year) year = p; return ''; }
      if (i === 0) return p;
      // „…SM-S926B/DS2024”, „RMX33632021” – rok doklejony na końcu
      const m = /^(.*?)\s*((?:19[89]|20[0-4])\d)$/.exec(p);
      if (m && m[1].length >= 3 && /[A-Za-z]/.test(m[1])) { if (!year) year = m[2]; return m[1].trim(); }
      return p;
    }).filter(Boolean);
    const bUp = brand.toUpperCase();
    let name = parts[0] || brand;
    let rest = parts.slice(1);
    if (name.toUpperCase() === bUp && rest.length) { name = rest[0]; rest = rest.slice(1); }
    // ta sama nazwa zapisana normalnymi literami?
    const sq = squash(name);
    let pretty = '';
    for (const p of rest) { if (p !== p.toUpperCase() && (squash(p) === sq || squash(brand + p) === sq)) { pretty = p; break; } }
    let disp = pretty || nice(name);
    if (!new RegExp('^' + bUp.replace(/[^A-Z0-9]/g, '.'), 'i').test(disp) && !/^1\+/.test(disp)) disp = nice(brand) + ' ' + disp;
    disp = disp.replace(/^1\+\s*/, 'OnePlus ');
    // oznaczenie modelu: słowo z cyframi z kolejnych części (SM-S926B/DS, A3108, RMX3363)
    let code = '';
    const variants = [];
    let chip = '';
    const CODE_RE = /\b((?:SM|GT|SC|SCH|SGH|SPH)-[A-Z0-9/]+|A\d{4}|RMX\d{3,5}|CPH\d{4}|[A-Z]{2,4}-[A-Z]?\d{2,4}[A-Z0-9/]*|\d{4,5}[A-Z0-9]{3,}[A-Z]\b|[A-Z]{1,4}\d{3,5}[A-Z]{0,3}(?:\/DS)?)\b/;
    for (let p of rest) {
      if (p === pretty) continue;
      p = p.replace(/\(([^)]*)\)/g, (m0, x) => { x = x.replace(/[?]/g, '').trim(); if (x) variants.push(x); return ' '; }).replace(/\s+/g, ' ').trim();
      if (!p) continue;
      if (/^(QC|MT|SD|Tensor|Exynos|Kirin|Unisoc|SPRD|Helio|Dimensity|Snapdragon|Apple A\d)\b/i.test(p)) { chip = p.replace(/^QC SD\b/i, 'Qualcomm Snapdragon').replace(/^QC\b/i, 'Qualcomm').replace(/^MT D\b/i, 'MediaTek Dimensity').replace(/^MT\b/i, 'MediaTek').replace(/^Tensor\b/i, 'Google Tensor'); continue; }
      const m = CODE_RE.exec(p);
      if (m && !code) { code = m[1]; const rest2 = p.slice(m.index + m[0].length).replace(/^[-\s]+/, '').trim(); if (rest2.length >= 3 && rest2.length < 30) variants.push(rest2); continue; }
      if (REGION_WORDS.test(p)) { variants.push(p); continue; }
      const sp = squash(p), sb = squash(brand + ' ' + name);
      if (!pretty && p !== p.toUpperCase() && (sp.startsWith(sq) || sp.startsWith(squash(name)) || squash(brand + p).startsWith(sq)) && sp.length > sq.length) { pretty = p; disp = p; continue; }
      if (!code && /\d/.test(p) && p.length < 30 && sp !== sq && sp !== sb) { code = p.replace(new RegExp('^' + brand.slice(0, 4).replace(/[^a-zA-Z0-9]/g, '.') + '\\S*\\s+', 'i'), ''); continue; }
      if (p.length < 40 && sp !== sq && !sp.includes(sq)) variants.push(p);
    }
    if (pretty && !new RegExp('^' + bUp.replace(/[^A-Z0-9]/g, '.'), 'i').test(disp)) disp = nice(brand) + ' ' + disp;
    if (!code) { const m = /\(([A-Z]\d{4})\)/.exec(name); if (m) code = m[1]; }
    disp = disp.replace(/\s+/g, ' ').trim();
    return { brand: nice(brand), name: disp, code, year, variants, chip, raw: specs };
  }

  /* Samsung: litera po numerze modelu mówi, na jaki rynek był telefon */
  const SAMSUNG_REGION = { B: 'EU', F: 'GLOBAL', U: 'US', U1: 'US', W: 'CA', N: 'KR', '0': 'CN', E: 'ASIA', J: 'JP', M: 'LATAM', K: 'KR', L: 'KR', S: 'KR', D: 'JP', R4: 'US', V: 'US', T: 'US', P: 'US', A: 'US', R7: 'US', I: 'IN', H: 'ASIA', DS: '' };
  function samsungRegion(code) {
    const m = /^SM-[A-Z]\d{3,4}([A-Z0-9]{1,2})?(?:\/DS)?/i.exec(code || '');
    if (!m || !m[1]) return null;
    const s = m[1].toUpperCase();
    const key = SAMSUNG_REGION[s] !== undefined ? s : SAMSUNG_REGION[s[0]] !== undefined ? s[0] : '';
    if (!key) return null;
    return { suffix: s, region: SAMSUNG_REGION[key], dual: /\/DS/i.test(code) };
  }

  /* Kraj siedziby producenta (najpopularniejsze marki) */
  const BRAND_COUNTRY = {
    apple: 'US', google: 'US', motorola: 'US', microsoft: 'US', dell: 'US', hp: 'US', 'hewlett packard': 'US', blu: 'US', kyocera: 'JP', sony: 'JP', sharp: 'JP', fujitsu: 'JP', panasonic: 'JP', toshiba: 'JP', dynabook: 'JP', nec: 'JP',
    samsung: 'KR', lg: 'KR', pantech: 'KR', xiaomi: 'CN', redmi: 'CN', poco: 'CN', huawei: 'CN', honor: 'CN', oppo: 'CN', vivo: 'CN', iqoo: 'CN', realme: 'CN', oneplus: 'CN', zte: 'CN', nubia: 'CN',
    lenovo: 'CN', meizu: 'CN', tcl: 'CN', alcatel: 'CN', tecno: 'CN', infinix: 'CN', itel: 'CN', doogee: 'CN', ulefone: 'CN', oukitel: 'CN', blackview: 'CN', umidigi: 'CN', cubot: 'CN', coolpad: 'CN', gionee: 'CN',
    nokia: 'FI', hmd: 'FI', 'hmd global': 'FI', asus: 'TW', acer: 'TW', htc: 'TW', msi: 'TW', gigabyte: 'TW', fairphone: 'NL', blackberry: 'CA', crosscall: 'FR', wiko: 'FR', archos: 'FR', gigaset: 'DE', emporia: 'AT',
    myphone: 'PL', kruger: 'PL', 'kruger&matz': 'PL', maxcom: 'PL', manta: 'PL', hammer: 'PL', siemens: 'DE', ericsson: 'SE', 'sony ericsson': 'SE', doro: 'SE', micromax: 'IN', lava: 'IN', karbonn: 'IN', nothing: 'GB', cat: 'GB', 'bullitt': 'GB',
  };
  function brandCountry(brand) {
    const b = String(brand || '').toLowerCase().trim();
    return BRAND_COUNTRY[b] || BRAND_COUNTRY[b.split(/\s+/)[0]] || '';
  }

  /* ====================== numery seryjne komputerów ====================== */
  const APPLE_YEAR = 'CDFGHJKLMNPQRSTVWXYZ';
  const APPLE_WEEK = '123456789CDFGHJKLMNPQRTVWXY';
  const APPLE_PLANT = {
    C0: 'CN', C1: 'CN', C2: 'CN', C3: 'CN', C7: 'CN', CK: 'IE', CY: 'KR', D2: 'CN', DL: 'CN', DM: 'CN', DN: 'CN', DQ: 'CN', DX: 'CN', F1: 'CN', F2: 'CN', F4: 'CN', F5: 'CN', F7: 'CN', F9: 'CN', FC: 'US', FK: 'CN', FR: 'CN', FV: 'CN', FY: 'CN',
    G0: 'CN', G6: 'CN', G8: 'US', GQ: 'CN', H0: 'CN', J0: 'CN', MB: 'MY', MQ: 'CN', PT: 'KR', QT: 'TW', RM: '', RN: 'MX', SG: 'SG', UV: 'TW', V7: 'CN', VM: 'CZ', W8: 'CN', WQ: 'CN', XA: 'US', XB: 'US', YM: 'CN', '1C': 'CN', '4H': 'CN', '7J': 'CN',
  };
  function nearestYear(digit, now) {
    now = now || new Date().getFullYear();
    let y = Math.floor(now / 10) * 10 + digit;
    if (y > now) y -= 10;
    return y;
  }
  /* Rok i tydzień -> przybliżona data (poniedziałek tygodnia ISO) */
  function weekDate(y, w) {
    const d = new Date(Date.UTC(y, 0, 4));
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + (w - 1) * 7);
    return d.toISOString().slice(0, 10);
  }

  function decodeApple(sn) {
    sn = sn.toUpperCase();
    if (sn.length === 12) {
      const yi = APPLE_YEAR.indexOf(sn[3]), wi = APPLE_WEEK.indexOf(sn[4]);
      if (yi < 0 || wi < 0) return null;
      const year = 2010 + Math.floor(yi / 2), week = wi + 1 + (yi % 2) * 26;
      return { format: 'apple12', plant: APPLE_PLANT[sn.slice(0, 2)] || '', plantCode: sn.slice(0, 3), year, week, date: weekDate(year, week), modelCode: sn.slice(8), approxDecade: true };
    }
    if (sn.length === 11 && /^[A-Z0-9]{2}\d\d\d/.test(sn)) {
      const y = 2000 + +sn[2], w = +sn.slice(3, 5);
      if (w < 1 || w > 53) return null;
      return { format: 'apple11', plant: APPLE_PLANT[sn.slice(0, 2)] || '', plantCode: sn.slice(0, 2), year: y, week: w, date: weekDate(y, w), modelCode: sn.slice(8), approxDecade: true };
    }
    if (sn.length === 10) return { format: 'apple10' };
    return null;
  }

  const HP_PLANT = { CN: 'CN', '5C': 'CN', '8C': 'CN', '3C': 'CN', '4C': 'CN', '1H': 'CN', MX: 'MX', '2M': 'MX', CZ: 'CZ', BR: 'BR', IN: 'IN', SG: 'SG', TW: 'TW', US: 'US', '2U': 'US', JP: 'JP', MY: 'MY', '7C': 'CN', '6C': 'CN', '9C': 'CN' };
  function decodeHp(sn, now) {
    sn = sn.toUpperCase();
    if (!/^[A-Z0-9]{3}\d\d\d[A-Z0-9]{4}$/.test(sn)) return null;
    const w = +sn.slice(4, 6);
    if (w < 1 || w > 53) return null;
    const y = nearestYear(+sn[3], now);
    return { format: 'hp', plant: HP_PLANT[sn.slice(0, 2)] || '', plantCode: sn.slice(0, 3), year: y, week: w, date: weekDate(y, w), approxDecade: true };
  }

  function decodeDell(tag) {
    tag = tag.toUpperCase();
    if (!/^[0-9A-Z]{5,7}$/.test(tag)) return null;
    const n = BigInt(0) + [...tag].reduce((a, c) => a * BigInt(36) + BigInt(parseInt(c, 36)), BigInt(0));
    const s = n.toString();
    return { format: 'dell', esc: s.replace(/\B(?=(\d{3})+(?!\d))/g, '-') };
  }

  const LENOVO_SN = /^(PF|PC|PG|PW|PB|PK|PH|PZ|R9|R8|R7|MP|MJ|MZ|S1|SL|YX|YD|YJ|YF|YR|LR|LR|NS|PE|PL)[0-9A-Z]{6}$/;
  /* Rozpoznanie producenta po formacie numeru. Zwraca listę od najbardziej prawdopodobnego. */
  function guessVendor(raw) {
    const s = String(raw || '').toUpperCase().replace(/[\s-]/g, '');
    const out = [];
    const add = (v, c) => { if (!out.some((x) => x.vendor === v)) out.push({ vendor: v, conf: c }); };
    if (!s) return out;
    if (isLenovoMtm(s)) add('lenovo-mtm', 2);
    if (LENOVO_SN.test(s)) add('lenovo', 3);
    if (/^(C0|C1|C2|C3|C7|CK|CY|D2|DL|DM|DN|DQ|DX|F1|F2|F4|F5|F7|F9|FC|FK|FR|FV|FY|G0|G6|G8|GQ|H0|J0|MB|MQ|PT|QT|RM|RN|SG|UV|V7|VM|W8|WQ|XA|XB|YM|1C|4H|7J)[0-9A-Z]{10}$/.test(s) && decodeApple(s)) add('apple', 3);
    if (/^(CN|5C|8C|3C|4C|1H|MX|2M|CZ|BR|IN|SG|TW|2U|JP|MY|6C|7C|9C)[0-9A-Z]\d{3}[0-9A-Z]{4}$/.test(s)) add('hp', 3);
    if (/^[0-9A-Z]{7}$/.test(s) && /\d/.test(s) && /[A-Z]/.test(s)) add('dell', 2);
    if (/^(NX|NH|UN|DQ|DT|LX|LU|US)[0-9A-Z]{20}$/.test(s) || /^\d{11,12}$/.test(s) && !/^\d{12}$/.test(s)) add('acer', 2);
    if (/^\d{12}$/.test(s)) { add('microsoft', 2); add('acer', 1); }
    if (/^[A-Z0-9]{2}N[0-9A-Z]{9,12}$/.test(s) || /^[A-Z]\d[A-Z][0-9A-Z]{9,12}$/.test(s)) add('asus', 1);
    if (/^K\d{4}[A-Z0-9]{7,10}$/.test(s)) add('msi', 1);
    if (/^[0-9A-Z]{10}$/.test(s) && !out.length) { add('apple', 1); add('hp', 1); }
    if (/^[0-9A-Z]{15}$/.test(s)) add('samsung', 1);
    return out;
  }
  function isLenovoMtm(s) { return /^[0-9A-Z]{4}[0-9A-Z]{6}$/.test(s) && /^\d{2}[0-9A-Z]{2}/.test(s) && /[A-Z]{2}$/.test(s); }

  function decodeSerial(vendor, raw, now) {
    const s = String(raw || '').toUpperCase().replace(/[\s-]/g, '');
    switch (vendor) {
      case 'apple': return decodeApple(s);
      case 'hp': return decodeHp(s, now);
      case 'dell': return decodeDell(s);
      case 'lenovo': case 'lenovo-mtm': return isLenovoMtm(s) ? { format: 'lenovo-mtm', mtm: s.slice(0, 4), model: s } : null;
      default: return null;
    }
  }

  /* Oficjalne strony producentów. Dell i Lenovo przyjmują numer w adresie, więc otwiera się od razu strona tego laptopa;
     przy pozostałych numer kopiujemy do schowka. */
  const LOC = { pl: 'pl-pl', de: 'de-de', fr: 'fr-fr', es: 'es-es', it: 'it-it', nl: 'nl-nl' };
  const dellUrl = (sn, page, lang) => 'https://www.dell.com/support/home/' + (LOC[lang] || 'en-us') + '/product-support/servicetag/' + encodeURIComponent(sn) + '/' + page;
  const lenovoUrl = (sn, lang) => 'https://pcsupport.lenovo.com/' + (LOC[lang] ? LOC[lang].split('-').reverse().join('/') : 'us/en') + '/products/' + encodeURIComponent(sn);
  function vendorLinks(vendor, sn, mtm, lang) {
    const e = encodeURIComponent;
    const L = [];
    switch (vendor) {
      case 'dell':
        L.push({ k: 'warranty', url: dellUrl(sn, 'overview', lang), copy: false });
        L.push({ k: 'config', url: dellUrl(sn, 'overview', lang), copy: false, same: true });
        break;
      case 'lenovo': case 'lenovo-mtm':
        L.push({ k: 'warranty', url: lenovoUrl(sn, lang), copy: false });
        L.push({ k: 'psref', url: mtm ? 'https://psref.lenovo.com/Search?kw=' + e(mtm) : 'https://psref.lenovo.com/', copy: false });
        break;
      case 'hp':
        L.push({ k: 'warranty', url: 'https://support.hp.com/check-warranty', copy: true });
        L.push({ k: 'partsurfer', url: 'https://partsurfer.hp.com/?searchtext=' + e(sn), copy: true });
        break;
      case 'apple':
        L.push({ k: 'warranty', url: 'https://checkcoverage.apple.com/', copy: true });
        L.push({ k: 'everymac', url: 'https://everymac.com/ultimate-mac-lookup/?search_keywords=' + e(sn), copy: false });
        break;
      case 'asus': L.push({ k: 'warranty', url: 'https://www.asus.com/support/warranty-status-inquiry/', copy: true }); break;
      case 'acer': L.push({ k: 'warranty', url: 'https://www.acer.com/us-en/support/warranty', copy: true }); break;
      case 'msi': L.push({ k: 'warranty', url: 'https://www.msi.com/support/warranty_check', copy: true }); break;
      case 'microsoft': L.push({ k: 'warranty', url: 'https://support.microsoft.com/devices', copy: true }); break;
      case 'samsung': L.push({ k: 'warranty', url: 'https://www.samsung.com/support/', copy: true }); break;
      case 'huawei': L.push({ k: 'warranty', url: 'https://consumer.huawei.com/en/support/warranty-query/', copy: true }); break;
      case 'toshiba': L.push({ k: 'warranty', url: 'https://support.dynabook.com/warranty', copy: true }); break;
      case 'gigabyte': L.push({ k: 'warranty', url: 'https://www.gigabyte.com/Support', copy: true }); break;
      default: break;
    }
    return L;
  }

  /* Sterowniki: oficjalne strony pobierania (program sam niczego nie pobiera) */
  function driverLinks(vendor, sn, mtm, lang) {
    const e = encodeURIComponent;
    const D = (label, url, copy) => ({ label, url, copy: !!copy });
    const dr = 'Sterowniki i BIOS';
    switch (vendor) {
      case 'dell': return [D('Sterowniki dla Twojego numeru (Dell)', dellUrl(sn, 'drivers', lang), false)];
      case 'lenovo': case 'lenovo-mtm': return [D(dr, lenovoUrl(sn, lang), false)];
      case 'hp': return [D(dr, 'https://support.hp.com/us-en/drivers/laptops', true)];
      case 'asus': return [D(dr, 'https://www.asus.com/support/download-center/', false)];
      case 'acer': return [D(dr, 'https://www.acer.com/support/drivers-and-manuals', true)];
      case 'msi': return [D(dr, 'https://www.msi.com/support/download', false)];
      case 'microsoft': return [D(dr, 'https://support.microsoft.com/surface', false)];
      case 'samsung': return [D(dr, 'https://www.samsung.com/support/', false)];
      case 'huawei': return [D(dr, 'https://consumer.huawei.com/en/support/', false)];
      case 'toshiba': return [D(dr, 'https://support.dynabook.com/drivers', false)];
      case 'gigabyte': return [D(dr, 'https://www.gigabyte.com/Support', false)];
      case 'apple': return [D(dr, 'https://support.apple.com/downloads', false)];
      default: return [];
    }
  }

  /* Co opisują inni właściciele: gotowe wyszukiwania na forach dla modelu i tematu (pierwszy zapis polski, drugi angielski) */
  const TOPICS = { all: ['problem', 'problem'], start: ['nie włącza się', 'not turning on'], battery: ['bateria nie ładuje', 'battery not charging'], heat: ['przegrzewa się', 'overheating'], screen: ['ekran miga', 'screen flickering'], sound: ['brak dźwięku', 'no sound'], wifi: ['wifi zasięg problem', 'wifi signal problem'], slow: ['zacina się', 'slow freezing'] };
  const FORUMS = { dell: ['Dell', 'dell.com/community'], lenovo: ['Lenovo', 'forums.lenovo.com'], hp: ['HP', 'h30434.www3.hp.com'], acer: ['Acer', 'community.acer.com'], asus: ['ASUS', 'zentalk.asus.com'], msi: ['MSI', 'forum-en.msi.com'], apple: ['Apple', 'discussions.apple.com'], samsung: ['Samsung', 'community.samsung.com'], google: ['Google', 'support.google.com/pixelphone'], motorola: ['Motorola', 'forums.lenovo.com'] };
  function forumLinks(model, maker, topic) {
    const e = encodeURIComponent, m = String(model || '').replace(/\s*\([^)]*\)/g, '').trim().slice(0, 80), t = Object.prototype.hasOwnProperty.call(TOPICS, topic) ? TOPICS[topic] : TOPICS.all; if (!m) return [];
    const g = (s) => 'https://www.google.com/search?q=' + e(s), f = FORUMS[String(maker || '').toLowerCase().replace(/-mtm$/, '')];
    return [['Elektroda', g('site:elektroda.pl ' + m + ' ' + t[0])], ['Reddit', 'https://www.reddit.com/search/?q=' + e(m + ' ' + t[1])]].concat(f ? [['Forum ' + f[0], g('site:' + f[1] + ' ' + m + ' ' + t[1])]] : [], [['YouTube', 'https://www.youtube.com/results?search_query=' + e(m + ' ' + t[1] + ' fix')], ['iFixit', 'https://www.ifixit.com/Search?query=' + e(m)], ['Google', g(m + ' ' + t[1] + ' forum')]]);
  }

  /* Telefony i tablety: sterowniki USB oraz program producenta na komputer */
  function phoneDriverLinks(brand) {
    const b = String(brand || '').toLowerCase();
    const L = [];
    const add = (url) => L.push({ label: 'Sterowniki USB i program na komputer', url });
    if (/samsung/.test(b)) add('https://developer.samsung.com/android-usb-driver');
    else if (/apple|iphone|ipad/.test(b)) add('https://support.apple.com/downloads');
    else if (/huawei|honor/.test(b)) add('https://consumer.huawei.com/en/support/hisuite/');
    else if (/xiaomi|redmi|poco/.test(b)) add('https://www.mi.com/global/support/');
    else if (/motorola/.test(b)) add('https://www.motorola.com/us/support');
    else if (/sony/.test(b)) add('https://www.sony.com/electronics/support/mobile-phones-tablets');
    else if (/oneplus/.test(b)) add('https://www.oneplus.com/support');
    else if (/google|pixel/.test(b)) add('https://developer.android.com/studio/run/oem-usb#Drivers');
    L.push({ label: 'Sterowniki USB dla Androida (producenci)', url: 'https://developer.android.com/studio/run/oem-usb' });
    return L;
  }

  const VENDORS = { dell: 'Dell', lenovo: 'Lenovo', 'lenovo-mtm': 'Lenovo', hp: 'HP', apple: 'Apple', asus: 'ASUS', acer: 'Acer', msi: 'MSI', microsoft: 'Microsoft Surface', samsung: 'Samsung', huawei: 'Huawei', toshiba: 'Toshiba / Dynabook', gigabyte: 'Gigabyte' };

  /* ====================== tekst ze zdjęcia ====================== */
  // Do not repair OCR characters or manufacture a check digit. The manual
  // IMEI entry parser still supports IMEISV and 14-digit input explicitly.
  function extractIds(text) {
    const res = { imeis: [], serials: [], models: [] };
    const seen = new Set();
    const addImei = (v, label) => {
      if (!luhnOk(v)) return;
      const old = res.imeis.find(x => x.value === v);
      if (old) { if (!old.label && label) old.label = label; return; }
      res.imeis.push({ value: v, label });
    };
    const addSer = (v, kind) => {
      v = v.replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, '');
      if (v.length < 5 || v.length > 24 || seen.has(kind + v)) return;
      if (/^(NUMBER|SERIAL|MODEL|TYPE|INPUT|MADE|CHINA|RATING)/.test(v) || /^\d{15,}$/.test(v)) return;
      seen.add(kind + v); res.serials.push({ value: v, kind });
    };
    // Split only at actual IMEI labels (never combine digits across labels).
    const lines = String(text || '').toUpperCase().replace(/\r/g, '').replace(/(^|[^A-Z0-9])IMEI(?=\s|[12:]|$)/g, '$1\nIMEI').split('\n');
    const digitsOnly = /^\d+(?:[ \t./-]+\d+)*$/;
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li].trim();
      const labeled = /^IMEI(?:\s*([12])(?=\s*[:#.]|\s+|$))?(?:\s*[:#.]\s*|\s+|$)/.exec(line);
      const label = labeled ? 'IMEI' + (labeled[1] ? ' ' + labeled[1] : '') : '';
      const body = (labeled ? line.slice(labeled[0].length) : line).trim();
      // Reject substrings of longer, invalid or alphanumeric tokens. Spaces
      // inside a printed number are allowed; no O→0 or I→1 substitutions.
      const runs = body.match(/(?:^|[^A-Z0-9])\d+(?:[ \t./-]+\d+)*(?![A-Z0-9])/g) || [];
      for (const r of runs) {
        const raw = r.replace(/^[^0-9]/, '').replace(/[ \t./-]/g, '');
        if (raw.length === 15) addImei(raw, label);
      }
      if (labeled && (!body || digitsOnly.test(body))) {
        let acc = body.replace(/\D/g, '');
        for (let j = li + 1; j < Math.min(lines.length, li + 5) && acc.length < 15; j++) {
          const next = lines[j].trim();
          if (!next) continue;
          if (!digitsOnly.test(next)) break;
          acc += next.replace(/\D/g, '');
        }
        if (acc.length === 15) addImei(acc, label);
      }
      // numery seryjne i modele
      const nextTok = () => ((lines[li + 1] || '').trim().split(/\s+/)[0] || '');
      let m;
      const reSN = /(?:^|[^A-Z])(?:S\s*\/\s*N|SN|SER(?:IAL)?\.?\s*(?:N(?:O|UMBER|R)?\.?)?|SERVICE\s*TAG|SVC\s*TAG|S\s*\/\s*T|ST)\s*[:#.]?\s*(\(S\))?\s*([A-Z0-9][A-Z0-9\-]{4,23})?/g;
      while ((m = reSN.exec(line))) addSer(m[2] || nextTok(), 'sn');
      const reMT = /(?:^|[^A-Z])(?:MTM|M\/T|MT|MACHINE\s*TYPE|TYPE)\s*[:#.]?\s*([0-9]{2}[0-9A-Z]{2}[\-\s]?[0-9A-Z]{3,6})/g;
      while ((m = reMT.exec(line))) addSer(m[1].replace(/[\s-]/g, ''), 'mtm');
      const rePN = /(?:^|[^A-Z])(?:P\s*\/\s*N|PN|PRODUCT\s*(?:NO|NUMBER|#)?|PART\s*(?:NO|NUMBER))\.?\s*[:#.]?\s*([A-Z0-9][A-Z0-9#\-]{4,19})/g;
      while ((m = rePN.exec(line))) addSer(m[1], 'pn');
      const reMo = /(?:^|[^A-Z])MODEL\s*(?:NO\.?|NAME|NUMBER)?\s*[:#.]?\s*([A-Z0-9][A-Z0-9 \-\/+]{2,30})/g;
      while ((m = reMo.exec(line))) { const v = m[1].trim(); if (v.length >= 3) res.models.push(v); }
    }
    return res;
  }
  // Strict scan result, unlike classifyCode which also supports IMEISV/manual paste.
  function scanCode(text) {
    const t = String(text || '').trim().toUpperCase();
    const ex = extractIds(t);
    if (ex.imeis.length || ex.serials.some(x => x.kind === 'sn')) return ex;
    if (/^[A-Z0-9][A-Z0-9-]{4,23}$/.test(t) && /[A-Z]/.test(t) && /\d/.test(t)) ex.serials.push({ value: t, kind: 'code' });
    // Unlabelled numeric product codes can be EAN/GTIN rather than serials.
    return ex;
  }
  /* Zawartość kodu kreskowego: czysty IMEI albo numer seryjny */
  function classifyCode(text) {
    const t = String(text || '').trim().toUpperCase();
    const d = t.replace(/\D/g, '');
    if (/^\d{15}$/.test(t) && luhnOk(t)) return { type: 'imei', value: t };
    if (/^\d{16}$/.test(t)) return { type: 'imei', value: t };
    if (/^\d{14}$/.test(t)) return { type: 'imei', value: t };
    const ex = extractIds(t);
    if (ex.imeis.length) return { type: 'imei', value: ex.imeis[0].value };
    const sn = t.replace(/^(S\/?N|SN|SERIAL)[:\s]*/i, '');
    if (/^[A-Z0-9\-]{5,24}$/.test(sn) && d.length !== sn.length) return { type: 'serial', value: sn };
    if (/^\d{5,14}$/.test(sn)) return { type: 'serial', value: sn };
    return null;
  }

  /* ====================== Wikipedia (wikitekst -> czysty tekst) ====================== */
  function splitTop(s, sep) { // dzielenie po separatorze poza [[ ]] i {{ }}
    const out = []; let depth = 0, cur = '';
    for (let i = 0; i < s.length; i++) {
      const two = s.substr(i, 2);
      if (two === '{{' || two === '[[') { depth++; cur += two; i++; continue; }
      if ((two === '}}' || two === ']]') && depth > 0) { depth--; cur += two; i++; continue; }
      if (s[i] === sep && depth === 0) { out.push(cur); cur = ''; continue; }
      cur += s[i];
    }
    out.push(cur);
    return out;
  }
  const ENT = { nbsp: ' ', ndash: '–', mdash: '—', times: '×', amp: '&', lt: '<', gt: '>', quot: '"', thinsp: ' ', minus: '−', plusmn: '±', deg: '°', micro: 'µ', prime: '′', Prime: '″' };
  function tplToText(inner) {
    const parts = splitTop(inner, '|').map((x) => x.trim());
    const name = (parts.shift() || '').toLowerCase().replace(/_/g, ' ').trim();
    const pos = parts.filter((p) => !/^[a-z_ ]+\s*=/i.test(p));
    const named = {};
    parts.forEach((p) => { const m = /^([a-z_ ]+)\s*=\s*([\s\S]*)$/i.exec(p); if (m) named[m[1].trim().toLowerCase()] = m[2]; });
    if (/^(convert|cvt)$/.test(name)) {
      const out = []; let unit = '';
      for (const p of pos) {
        if (/^-?[\d.,]+$/.test(p)) out.push(p);
        else if (/^(x|×|by|-|–|to|and|or|\+|\+\/-)$/i.test(p)) out.push(p === 'x' || p === 'by' ? '×' : p);
        else { unit = p; break; }
      }
      return out.join(' ') + (unit ? ' ' + unit : '');
    }
    if (/^(start date|start date and age|release date|dts|date|birth date|film date|start date text|release date and age)$/.test(name)) {
      const n = pos.filter((p) => /^\d{1,4}$/.test(p));
      if (n.length >= 3) return n[0] + '-' + n[1].padStart(2, '0') + '-' + n[2].padStart(2, '0');
      return pos.join(' ');
    }
    if (/^(ubl|ublist|unbulleted list|plainlist|plain list|flatlist|flat list|hlist|bulleted list|bulletedlist|ul|ol|unordered list|collapsible list|indented plainlist|startflatlist)$/.test(name)) {
      const items = pos.filter((p) => !/^title\s*=/.test(p));
      return items.length === 1 ? items[0] : items.join('\n');
    }
    if (/^(nowrap|nobr|small|big|smaller|larger|nobold|noitalic|lang|transl|abbr|abbrlink|tooltip|keypress|mono|code|sic|nbsp|·|•|-|em|strong|vanchor|anchor)$/.test(name)) {
      if (name === 'lang' || name === 'transl') return pos[1] || '';
      if (name === 'nbsp') return ' ';
      if (name === '·' || name === '•') return ' · ';
      return pos[0] || '';
    }
    if (/^(as of)$/.test(name)) return (named.alt || 'as of ' + pos.join('-'));
    if (/^(val)$/.test(name)) return (pos[0] || '') + (named.u ? ' ' + named.u : '') + (named.ul ? ' ' + named.ul : '');
    if (/^(frac)$/.test(name)) return pos.join('/');
    if (/^(mvar|math|var|ill|interlanguage link)$/.test(name)) return pos[0] || '';
    if (/^(flagicon|flag icon|refn|efn|efn-ua|efn-lr|r|rp|sfn|citation needed|cn|clarify|dubious|update|when|which|vague|failed verification|better source needed|dead link|webarchive|cite web|cite news|reflist|notelist|ref|by whom|according to whom|specify|update inline)$/.test(name)) return '';
    if (/^(flag|flagcountry|flagu)$/.test(name)) return pos[0] || '';
    if (/^(tick|yes|y|check|checkmark)$/.test(name)) return '✓';
    if (/^(no|n|cross|xmark)$/.test(name)) return '✗';
    if (/^(us\$|usd|us\$ dollar)$/.test(name)) return 'US$' + (pos[0] || '');
    if (/^(gbp|£)$/.test(name)) return '£' + (pos[0] || '');
    if (/^(euro|€)$/.test(name)) return '€' + (pos[0] || '');
    if (/^(inr|₹)$/.test(name)) return '₹' + (pos[0] || '');
    return '';
  }
  function cleanWiki(s) {
    if (!s) return '';
    let t = String(s);
    t = t.replace(/<!--[\s\S]*?-->/g, '');
    t = t.replace(/<ref[^>]*\/>/gi, '').replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '');
    t = t.replace(/<br\s*\/?>/gi, '\n').replace(/<\/?(li|p|div)[^>]*>/gi, '\n');
    t = t.replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '');
    // szablony od najbardziej wewnętrznych
    for (let guard = 0; guard < 60; guard++) {
      const m = /\{\{((?:(?!\{\{|\}\})[\s\S])*)\}\}/.exec(t);
      if (!m) break;
      t = t.slice(0, m.index) + tplToText(m[1]) + t.slice(m.index + m[0].length);
    }
    t = t.replace(/\[\[(?:File|Image|Plik|Category|Kategoria):[^\]]*\]\]/gi, '');
    t = t.replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2').replace(/\[\[([^\]]*)\]\]/g, '$1');
    t = t.replace(/\[https?:\/\/[^\s\]]+\s+([^\]]+)\]/g, '$1').replace(/\[https?:\/\/[^\]]+\]/g, '');
    t = t.replace(/'''?/g, '');
    t = t.replace(/<[^>]+>/g, '');
    t = t.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m0, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] != null ? ENT[e] : m0));
    t = t.replace(/^\s*[*#:;]+\s*/gm, '');
    t = t.split('\n').map((x) => x.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n');
    return t.trim();
  }
  function findInfobox(wikitext) {
    const s = String(wikitext || '');
    const i = s.search(/\{\{\s*Infobox/i);
    if (i < 0) return null;
    let depth = 0, j = i;
    for (; j < s.length; j++) {
      if (s.substr(j, 2) === '{{') { depth++; j++; } else if (s.substr(j, 2) === '}}') { depth--; j++; if (depth === 0) break; }
    }
    const body = s.slice(i + 2, j - 1);
    const parts = splitTop(body, '|');
    const type = parts.shift().replace(/^\s*Infobox\s*/i, '').trim().toLowerCase();
    const fields = {};
    for (const p of parts) {
      const k = p.indexOf('=');
      if (k < 0) continue;
      const key = p.slice(0, k).trim().toLowerCase().replace(/\s+/g, '_');
      const val = p.slice(k + 1).trim();
      if (val) fields[key] = val;
    }
    return { type, fields };
  }
  /* Pola infoboksu „mobile phone” / „information appliance” / „computer” -> stałe klucze */
  const SPEC_KEYS = [
    ['type', ['type', 'form', 'form_factor']],
    ['series', ['series']],
    ['released', ['released', 'first_release', 'releasedate', 'release_date', 'first_released', 'availability', 'release']],
    ['os', ['os', 'operating_system', 'operatingsystem']],
    ['soc', ['soc', 'system_on_chip', 'system-on-chip', 'chipset']],
    ['cpu', ['cpu', 'processor']],
    ['gpu', ['gpu', 'graphics']],
    ['memory', ['memory', 'ram']],
    ['storage', ['storage', 'internal_storage', 'hard_drive']],
    ['card', ['memory_card', 'removable_storage', 'removable_memory']],
    ['display', ['display', 'screen']],
    ['battery', ['battery', 'power']],
    ['rear_camera', ['rear_camera', 'camera', 'primary_camera', 'back_camera']],
    ['front_camera', ['front_camera', 'secondary_camera']],
    ['dimensions', ['dimensions', 'size']],
    ['weight', ['weight', 'mass']],
    ['networks', ['networks', 'network', 'cellular']],
    ['connectivity', ['connectivity', 'connection']],
    ['water', ['water_resist', 'water_resistance', 'water_and_dust_resistance', 'ip_rating']],
    ['colors', ['colors', 'colours', 'color', 'colour']],
    ['predecessor', ['predecessor']],
    ['successor', ['successor']],
  ];
  function infoboxSpecs(wikitext) {
    const ib = findInfobox(wikitext);
    if (!ib) return null;
    const out = [];
    for (const [key, alts] of SPEC_KEYS) {
      for (const a of alts) {
        if (ib.fields[a]) {
          let v = cleanWiki(ib.fields[a]);
          if (v.length > 420) v = v.slice(0, 400).replace(/\s+\S*$/, '') + ' …';
          if (v) out.push([key, v]);
          break;
        }
      }
    }
    const image = ib.fields.image ? cleanImageName(ib.fields.image) : '';
    return { type: ib.type, specs: out, image, manufacturer: cleanWiki(ib.fields.manufacturer || ib.fields.developer || ''), brand: cleanWiki(ib.fields.brand || '') };
  }
  function cleanImageName(v) {
    let s = String(v).replace(/\[\[(?:File|Image):([^|\]]+).*$/i, '$1').replace(/^(File|Image):/i, '');
    s = s.split('|')[0].replace(/\{\{[\s\S]*$/, '').trim();
    return /\.(jpe?g|png|webp|gif|tiff?)$/i.test(s) ? s : '';
  }
  /* czy tytuł artykułu pasuje do szukanego modelu */
  function titleMatches(query, title) {
    const tok = (x) => String(x).toLowerCase().replace(/[()]/g, ' ').replace(/\+/g, ' plus').split(/[\s\-_/]+/).filter((w) => w && !/^(the|smartphone|phone|mobile|telefon|series)$/.test(w));
    const q = tok(query), t = tok(title);
    if (!q.length || !t.length) return 0;
    const qs = new Set(q);
    const hit = t.filter((w) => qs.has(w)).length;
    const numQ = q.filter((w) => /\d/.test(w)), numT = t.filter((w) => /\d/.test(w));
    if (numQ.length && numT.length && !numT.some((w) => numQ.includes(w))) return 0; // inny numer modelu
    return hit / Math.max(t.length, 1);
  }

  /* Czy to zdjęcie pokazuje tył dokładnie tego modelu? 0 = nie; więcej = lepsze.
     Tył różni się między A32 i A32 5G czy Note 10 i Note 10 Pro, więc obce słowo z nazwy modelu wyklucza zdjęcie. */
  const LINE = /^(pro|plus|ultra|max|lite|mini|fe|se|neo|prime|edge|fold|flip|note|tab|active|xl|play|power|fusion|turbo|youth|gt|5g|4g|lte)$/;
  function backPhotoScore(query, title) {
    const words = (x) => String(x).toLowerCase().replace(/^file:|\.(jpe?g|png|webp)$/g, '').replace(/\(\d{1,2}\)/g, ' ').replace(/([a-z0-9])\+/g, '$1 plus').split(/[^a-z0-9ąćęłńóśźżäöüßéè]+/).filter(Boolean);
    const t = words(title.replace(/(back|rear)[ _-]\d(?=\.\w+$)/i, '$1'));
    if (!t.some((w) => /^(back|backs|backside|rear|rückseite|hinten|arrière|trasera|retro|tył|zadní)$/.test(w))) return 0;
    if (t.some((w) => /^(cover|case|box|battery|open|opened|lens|lenses|logo|teardown|broken|cracked|without|wrapper|label|sticker)$/.test(w))) return 0;
    const brand = /^(samsung|galaxy|apple|xiaomi|huawei|honor|motorola|google|oppo|realme|oneplus|vivo|sony|nokia|hmd|smartphone|phone|dual|sim|ds)$/;
    const flagship = /\b(s\d{1,2}|iphone|pixel|z)\b/i.test(query); // tu „5G” w nazwie nie oznacza innego telefonu
    const q = words(query).filter((w) => !brand.test(w) && !(flagship && /^[45]g$/.test(w)));
    if (!q.length || !q.every((w) => t.includes(w))) return 0;
    const extra = t.filter((w) => !q.includes(w) && !brand.test(w));
    if (extra.some((w) => LINE.test(w) && !(flagship && /^[45]g$/.test(w)))) return 0;
    if (extra.some((w) => /\d/.test(w) && !/^(\d{6,}[a-z]?|20[2-9]\d|\d{1,3}(gb|mp)|sm|[a-z]\d{3}[a-z]\w?)$/.test(w))) return 0;
    return q.length / t.length;
  }

  return {
    backPhotoScore, maskId, tacRecord, externalUrl, containsIdentifier,
    luhnDigit, luhnOk, parseImei, RBI, parseSpecs, nice, samsungRegion, brandCountry,
    guessVendor, decodeSerial, decodeApple, decodeHp, decodeDell, vendorLinks, driverLinks, forumLinks, phoneDriverLinks, VENDORS, isLenovoMtm, weekDate,
    extractIds, scanCode, classifyCode,
    cleanWiki, findInfobox, infoboxSpecs, splitTop, titleMatches, SPEC_KEYS,
  };
});
