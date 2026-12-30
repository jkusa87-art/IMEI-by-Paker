#!/bin/sh
# Buduje pliki generowane (teksty, grafika, baza TAC, biblioteki OCR) i kopiuje wspólny kod
# z shared/ do web/, desktop/app/ i do zasobów Androida.  TAC_REFRESH=1 ./sync.sh – świeża baza TAC.
set -e
cd "$(dirname "$0")"
PY=python3; command -v python3 >/dev/null 2>&1 || PY=python
$PY tools/build_i18n.py
if $PY -c "import PIL" 2>/dev/null; then $PY art/make_art.py; elif [ ! -f shared/icon.png ]; then echo "Brak Pillow (pip install pillow)"; exit 1; fi
if [ ! -f shared/tac/meta.json ] || [ ! -f shared/tac/models.json ] || [ "$TAC_REFRESH" = "1" ]; then node tools/build-tac.js; fi
if ! node tools/verify-ocr-assets.cjs shared >/dev/null 2>&1; then
  (cd tools && npm ci --no-audit --no-fund --silent) && node tools/fetch-libs.js
fi
node tools/verify-ocr-assets.cjs shared
cp THIRD-PARTY-NOTICES.txt shared/THIRD-PARTY-NOTICES.txt
for d in web desktop/app android/app/src/main/assets; do
  mkdir -p "$d"
  rm -rf "$d/tac" "$d/ocr"
  cp -r shared/. "$d/"
  node tools/verify-ocr-assets.cjs "$d"
done
echo "Zsynchronizowano."
