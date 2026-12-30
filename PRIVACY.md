# Prywatność – IMEI by Paker

- Program nie wymaga konta; nie zawiera analityki. Analiza IMEI, S/N, zdjęć i obrazu kamery odbywa się lokalnie. Baza TAC w wersji web pobiera pliki dla czterech pierwszych cyfr TAC (serwer widzi ten prefiks i zwykłe metadane połączenia); aplikacje instalowane mają bazę w pakiecie.
- Wikipedia/Wikimedia otrzymują nazwę modelu w zapytaniu, nie numer identyfikacyjny; nie wpisuj numeru seryjnego w pole modelu. Żądania zewnętrzne mogą ujawnić adres IP i standardowe dane połączenia.
- Odnośniki do imei.info, Dell, EveryMac lub HP PartSurfer mogą zawierać pełny numer. Przed otwarciem program pyta o potwierdzenie. Strona docelowa podlega własnym zasadom prywatności. Inne przyciski mogą kopiować numer do systemowego schowka na żądanie.
- Historia nowych sprawdzeń domyślnie nie jest zapisywana. Zaznacz opcję tylko jeśli tego chcesz. Pozycje w historii są zamaskowane wizualnie (ostatnie cztery znaki), ale dane zapisane w pamięci urządzenia nie są szyfrowane. Poprzednie wpisy pozostają dostępne do ręcznego wyczyszczenia w każdej zakładce. Własne przypisania TAC do modelu można zapomnieć przy wyniku.
- Wpisany numer i wynik bieżącego sprawdzenia są wyświetlane użytkownikowi. Uważaj na zrzuty ekranu. Nie umieszczaj pełnego IMEI/S/N w udostępnianym URL; jeśli otworzysz taki adres, pierwszy serwer HTTP może go odebrać zanim aplikacja usunie parametry z paska adresu.
- Zdjęcia i OCR są przetwarzane lokalnie. Baner Paker pobiera listę ze strony autora.

# Privacy – IMEI by Paker

Numbers and photos are processed locally. The web app downloads a TAC shard using the first four TAC digits. Wikipedia/Wikimedia receive model queries. External links carrying the full identifier require confirmation; the destination has its own privacy policy. History is opt-in and visually masked, not encrypted. Avoid sharing screenshots showing full identifiers or URLs containing numbers.


## Identyfikacja ze zdjęcia / Photo identification

- Zdjęcia części i odczytany tekst pozostają na urządzeniu; nie są zachowywane w historii. Tabela kodów jest w programie. Do sklepu GSMOK, Parts-Store lub GSM-CLUB trafia kod lub model z pola, dopiero po naciśnięciu przycisku. Nie podawaj numerów seryjnych, IMEI ani innych danych prywatnych. Paker nie sprawdza cen ani stanów magazynowych sklepów.
- „Szukaj zdjęciem w Google Lens” przekazuje ostatnie zdjęcie do Google, tylko po naciśnięciu. Na Androidzie powstaje do tego prywatny plik JPEG w pamięci podręcznej; tam też aparat zapisuje zrobione zdjęcie. Na komputerze zdjęcie trafia do schowka i wklejasz je samodzielnie. Pliki są usuwane przy następnym zdjęciu po 24 godzinach lub po przekroczeniu 10 sztuk; pamięć podręczną można usunąć w ustawieniach Androida.
- Wyjątek, domyślnie wyłączony: „Automatyczne rozpoznawanie (test)”. Dopiero gdy wpiszesz i zapiszesz kod dostępu, każde nowe zdjęcie części jest zmniejszane do 1024 pikseli i wysyłane na serwer Paker w Cloudflare, gdzie ogląda je model AI (Cloudflare Workers AI). Serwer dostaje zdjęcie, kod i zwykłe dane połączenia (adres IP). Nie zapisuje zdjęć. Kod leży w pamięci programu na urządzeniu; „Usuń kod” go kasuje i wyłącza wysyłanie. Nie fotografuj przy tym IMEI ani danych klienta.
- Exception, off by default: “Automatic recognition (test)”. Only after you save an access code, each new part photo is reduced to 1024 pixels and sent to the Paker server at Cloudflare, where an AI model looks at it. The server receives the photo, the code and ordinary connection data (IP address) and does not store photos. “Remove code” deletes the code and stops sending. Keep IMEI numbers and customer data out of the picture.
- Otherwise, part photos and the text read from them stay on the device. The code or model from the field goes to the chosen shop only when you press its button. “Search with this photo in Google Lens” sends the last photo to Google only when pressed; on Android it uses a private temporary JPEG. Check price and availability at the retailer.
