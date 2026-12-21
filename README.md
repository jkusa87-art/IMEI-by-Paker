# Sprawdź IMEI i numer seryjny by Paker / IMEI and Serial Number Check by Paker — telefon i tablet po IMEI, laptop po numerze seryjnym, sterowniki

Program z rodziny Paker w trzech wersjach ze wspólnym kodem (`shared/`): **strona** (`web/`, działa w przeglądarce i offline po pierwszym wejściu), **komputer** (`desktop/`, Windows i Linux, Electron) i **Android** (`android/`, WebView).

Strona: https://jkusa87-art.github.io/IMEI-by-Paker/

## Telefon – po numerze IMEI
- sprawdza cyfrę kontrolną (Luhn), dopisuje ją do 14 cyfr, rozpoznaje IMEISV (16 cyfr, wersja oprogramowania SVN)
- rozkłada numer: TAC, numer seryjny, cyfra kontrolna, organ, który nadał TAC (BABT, PTCRB, TAF…)
- **model i producent** z bazy ponad 270 000 kodów TAC (z przypiętej, wersjonowanej bazy społecznościowej), oznaczenie (np. SM-S926B, A3108), rok premiery, układ, rynek (np. litera wersji Samsunga), kraj producenta
- **zdjęcie, opis i parametry** z Wikipedii w języku użytkownika: premiera, system fabryczny i najnowszy, układ, RAM, pamięć, ekran, bateria, aparaty, wymiary, waga, sieci
- gdy TAC-u nie ma w bazie: wpisujesz nazwę telefonu, a program zapamięta ją dla tego TAC na urządzeniu
- odnośniki: imei.info (blokada/kradzież), GSMArena (pełna specyfikacja), gwarancja Apple

## Komputer – po numerze seryjnym
- rozpoznaje producenta po formacie numeru: Dell (Service Tag + Express Service Code), Lenovo (S/N i MTM), HP, Apple, Acer, ASUS, MSI, Microsoft Surface, Samsung
- z numeru odczytuje fabrykę / kraj i tydzień produkcji (Apple – stary format, HP)
- przyciski do oficjalnych stron gwarancji i konfiguracji (Dell, Lenovo PSREF, HP PartSurfer, EveryMac); numer jest kopiowany lub przekazywany po potwierdzeniu
- po wpisaniu modelu: zdjęcie, opis i parametry z Wikipedii

## Sterowniki
Po sprawdzeniu telefonu, tabletu lub komputera program pokazuje przyciski do oficjalnych stron producenta ze sterownikami i oprogramowaniem (dla Della od razu dla Twojego Service Tagu). Program niczego sam nie pobiera ani nie instaluje.

## Ze zdjęcia
Zdjęcie naklejki, pudełka albo ekranu `*#06#` (aparat, plik, przeciągnięcie, Ctrl+V) – program szuka **kodów kreskowych** (ZXing / BarcodeDetector) i **czyta tekst** (Tesseract.js, działa lokalnie). Znajduje IMEI 1 i 2 (sprawdza sumę kontrolną), S/N, MTM, P/N i model. Kamera na żywo sama łapie kod kreskowy.

## Prywatność
Analiza jest lokalna; odnośniki, które przekazują pełny numer, wymagają potwierdzenia. Do Wikipedii trafia nazwa modelu. Historia jest opcjonalna i maskowana na ekranie. Szczegóły: `PRIVACY.md`.

**Języki (14):** polski, angielski, niemiecki, francuski, hiszpański, włoski, portugalski, niderlandzki, czeski, słowacki, ukraiński, rosyjski, turecki, chiński (teksty: `tools/strings.py`).

## Budowanie
`./sync.sh` tworzy pliki generowane (teksty `i18n.js`, grafika z `art/make_art.py`, baza TAC z `tools/build-tac.js`, biblioteki OCR z `tools/fetch-libs.js`) i kopiuje `shared/` do `web/`, `desktop/app/` i zasobów Androida. Potrzebne: Node 22, Python 3 z Pillow.
- Strona: `./sync.sh`, potem otwórz `web/` przez serwer https lub `localhost`
- Komputer: `./sync.sh && cd desktop && npm install && npm start`
- Android: `./sync.sh && cd android && gradle assembleDebug`
- Testy: `node tests/test.js` oraz `node --test tests/scanner.test.cjs`; rzeczywisty OCR pliku i klatek syntetycznych: `python tests/scanner-browser.py` (Playwright Chromium, Pillow). Testy natywne Androida: `gradle connectedDebugAndroidTest` z katalogu `android/`. Szczegóły [PS-008](PS-008.md).

## Wydanie
Gałąź `wydaj-vX.Y.Z` albo tag `vX.Y.Z` – workflow `Release` buduje `IMEI-Windows.exe`, `IMEI-Android.apk` i `IMEI-Linux.AppImage`. Workflow `Strona` publikuje `web/` ze sprawdzonej wersji bazy. CI testuje trzy platformy, sprawdza monotoniczną wersję i podpis APK oraz publikuje wszystkie instalatory z SHA256SUMS razem.

Baza TAC: źródło [MoazEb/tac-database](https://github.com/MoazEb/tac-database) deklaruje MIT, lecz jest złożone z danych społecznościowych i zewnętrznych. Nie jest oficjalną bazą GSMA i nie potwierdza oryginalności, legalności, kradzieży ani blokady operatora. Data i skrót rewizji widoczne w wyniku. Nie przeprowadzono niezależnej weryfikacji praw do poszczególnych danych źródłowych. Aktualizacja: po przeglądzie źródeł zmień commit, datę i Git blob w `tools/build-tac.js`, zwiększ wersję cache w `web/sw.js` i wykonaj `TAC_REFRESH=1 ./sync.sh`. Konflikty TAC są wyświetlane jako wiele rekordów, bez automatycznego wyboru.

Autor: pakersoft.com · Licencja: GPL v3 (`LICENSE.txt`) · Biblioteki i dane: `THIRD-PARTY-NOTICES.txt`
