#!/usr/bin/env python3
"""Tworzy shared/i18n.js z tools/strings.py (14 języków, kluczem jest tekst polski)."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from strings import S, APP_NAMES
ROOT = os.path.join(os.path.dirname(__file__), '..')
CODES = ["en", "de", "fr", "es", "it", "pt", "nl", "cs", "sk", "uk", "ru", "tr", "zh"]
app = open(os.path.join(ROOT, 'shared', 'app.js'), encoding='utf-8').read()
used = set(re.findall(r"T\('((?:[^'\\]|\\.)*)'", app))
used |= {u for u in re.findall(r"'([^']+)'", app.split('const SPEC_LABEL = {')[1].split('};')[0]) if not re.fullmatch(r'[a-z_]+', u)}
used |= {b for a, b in re.findall(r"\['(\w+)', '([^']+)'\]", app.split('const TOPIC = [')[1].split('];')[0])}
used |= set(re.findall(r"T\('((?:[^'\\]|\\.)*)'", open(os.path.join(ROOT, 'shared', 'parts-ui.js'), encoding='utf-8').read()))
missing = sorted(u for u in used if u not in S)
bad = [k for k, v in S.items() if len(v) != 13]
if missing or bad:
    print('Missing translations:', missing, 'Bad lengths:', bad); sys.exit(1)
names = {"pl": "Polski", "en": "English", "de": "Deutsch", "fr": "Français", "es": "Español", "it": "Italiano", "pt": "Português", "nl": "Nederlands", "cs": "Čeština", "sk": "Slovenčina", "uk": "Українська", "ru": "Русский", "tr": "Türkçe", "zh": "中文"}
d = ',\n'.join('    ' + json.dumps(k, ensure_ascii=False) + ': ' + json.dumps(v, ensure_ascii=False) for k, v in S.items() if k in used)
js = f'''/* Tłumaczenia interfejsu (plik generowany: tools/build_i18n.py). Kluczem jest tekst polski; kolejność jak w CODES (bez „pl”).
   Język: wybrany ręcznie, inaczej systemowy, a gdy go nie ma na liście – angielski. */
(function (root, factory) {{
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PakerI18n = factory();
}})(typeof self !== 'undefined' ? self : this, function () {{
  const NAMES = {json.dumps(names, ensure_ascii=False)};
  const APP_NAMES = {json.dumps(APP_NAMES, ensure_ascii=False)};
  const CODES = {json.dumps(CODES)};
  const D = {{
{d}
  }};
  function pick(saved, system) {{
    if (NAMES[saved]) return saved;
    for (const tag of [].concat(system || [])) {{
      const c = String(tag).toLowerCase().split(/[-_]/)[0];
      if (NAMES[c]) return c;
    }}
    return 'en';
  }}
  function translator(lang) {{
    const i = CODES.indexOf(lang);
    return function (key, vars) {{
      let s = lang === 'pl' ? key : D[key] ? D[key][i] : key;
      if (vars) s = s.replace(/\\{{(\\w+)\\}}/g, (m, k) => (k in vars ? vars[k] : m));
      return s;
    }};
  }}
  return {{ NAMES, CODES, D, APP_NAMES, pick, translator }};
}});
'''
open(os.path.join(ROOT, 'shared', 'i18n.js'), 'w', encoding='utf-8').write(js)
print('i18n.js:', len([k for k in S if k in used]), 'texts,', len(js), 'B; unused:', [k for k in S if k not in used])

