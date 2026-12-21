# IMEI and Serial Number Check by Paker — phone by IMEI, laptop by serial number

A Paker family program in three versions sharing one code base (`shared/`): **web** (`web/`, works offline after the first visit), **desktop** (`desktop/`, Windows and Linux, Electron) and **Android** (`android/`, WebView).

Web: https://jkusa87-art.github.io/IMEI-by-Paker/

- **Phone by IMEI:** check digit (Luhn), IMEISV, number structure and TAC issuer; model, maker, model number, year, chipset and market from a database of 270,000+ TACs (pinned community dataset); picture, description and specs from Wikipedia in your language (release, original and latest OS, chipset, RAM, storage, display, battery, cameras, size, weight); links to imei.info, GSMArena and Apple coverage.
- **Computer by serial number:** maker detected from the number format (Dell, Lenovo, HP, Apple, Acer, ASUS, MSI, Surface, Samsung); factory/country and production week where the number encodes them (Apple legacy format, HP); Dell Express Service Code; buttons to official warranty and configuration pages (the number is copied for you).
- **From a photo:** barcodes (ZXing / BarcodeDetector) and text recognition (Tesseract.js, on-device) find IMEI 1 and 2, S/N, MTM, P/N and model. The live camera catches a barcode by itself.
- **Privacy:** Numbers are analysed locally; external links containing identifiers require confirmation. History is opt-in and visually masked. Only model queries are sent to Wikipedia. See `PRIVACY.md`.

14 languages. Build: `./sync.sh` (Node 22, Python 3 + Pillow). Tests: `node tests/test.js`. Release: branch `wydaj-vX.Y.Z` or tag `vX.Y.Z`. All three packages must pass verification and the Android certificate must match the previous release. The TAC source revision is reviewed and pinned; it is not an authoritative GSMA register.

Author: pakersoft.com · License: GPL v3 · Third-party: `THIRD-PARTY-NOTICES.txt`
