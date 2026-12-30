"""Real Chromium and packaged local OCR on synthetic part photos: rotated battery label, leaving the app, laptop panel.
 No external calls, real camera or genuine private identifiers."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from io import BytesIO
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright, expect
import os, re, json
from urllib.parse import urlparse, parse_qs

ROOT = Path(__file__).resolve().parents[1]
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def photo(lines, angle, fg, bg):
    im = Image.new('RGB', (1700, 1000), bg); d = ImageDraw.Draw(im); y = 90
    for size, text in lines:
        d.text((90, y), text, fill=fg, font=ImageFont.truetype(FONT, size)); y += int(size * 1.9)
    r = im.convert('RGBA').rotate(angle, expand=True, resample=Image.BICUBIC)
    out = Image.new('RGB', (2400, 2400), (112, 110, 104)); out.paste(r, ((2400 - r.width) // 2, (2400 - r.height) // 2), r)
    b = BytesIO(); out.save(b, format='JPEG', quality=90); return b.getvalue()
BATTERY = photo([(44, 'Rechargeable Li-ion Polymer Battery'), (96, 'BN59'), (40, 'Rated Capacity: 4900mAh  Nominal Voltage: 3.87V'), (40, 'CAUTION: Do not open, crush or heat battery.'), (40, 'Made in China')], -97, (205, 205, 208), (38, 39, 43))
PANEL = photo([(100, 'BOE'), (84, 'NV156FHM-N48'), (50, 'MADE IN CHINA'), (50, 'Product of display')], 9, (20, 20, 20), (236, 236, 232))
BLANK = photo([], 0, (0, 0, 0), (70, 90, 80))

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT / 'shared'), **k)
    def log_message(self, *_): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as pw:
        exe = os.environ.get('CHROMIUM')
        browser = pw.chromium.launch(executable_path=exe, args=['--no-sandbox'] if exe else [])
        ctx = browser.new_context(locale='pl-PL', service_workers='block', viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        sent = []; cloud = {'on': False, 'status': 200, 'req': [], 'body': {}}
        def route(r):
            u = r.request.url
            if u.startswith(base + '/') and r.request.method == 'GET': return r.continue_()
            if 'workers.dev' in u and cloud['on']:
                cloud['req'].append((r.request.headers, json.loads(r.request.post_data)))
                return r.fulfill(status=cloud['status'], headers={'Access-Control-Allow-Origin': '*'}, json=cloud['body'])
            if 'wiki' in u or 'google' in u or 'workers.dev' in u: sent.append(u)
            r.abort()
        ctx.route('**/*', route)
        page = ctx.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script('''window.open=(u)=>{(window.testOpened ||= []).push(u);return null};Object.defineProperty(window,"BarcodeDetector",{value:undefined});
          window.PakerAndroid={openUrl:u=>{(window.testOpened ||= []).push(u)},openLens:d=>{window.testLens=d;return true},hasCamera:()=>true};''')
        page.goto(base)
        # Wszystkie zakładki mieszczą się w jednym rzędzie, nic nie wystaje w bok.
        tops = page.evaluate("[...document.querySelectorAll('.mtab')].map(b=>b.getBoundingClientRect().top)")
        assert len(tops) == 4 and max(tops) - min(tops) < 1, tops
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.locator('#tabParts').click()
        expect(page.locator('#partsMain')).to_be_visible(); expect(page.locator('#numberMain')).to_be_hidden()
        expect(page.locator('#partResultCard')).to_be_hidden()
        def add(data):
            page.locator('#partFile').set_input_files({'name': 'part.jpg', 'mimeType': 'image/jpeg', 'buffer': data})
            expect(page.locator('#partWork')).to_be_visible()
        # Po zdjęciu od razu są Lens i sklepy; model przychodzi ze sprawdzonego telefonu.
        page.locator('#tabPhone').click(); page.locator('#num').fill('SM-A326B'); page.locator('#form button[type=submit]').click()
        expect(page.locator('#mName')).to_have_text('Samsung Galaxy A32 5G'); page.locator('[data-findpart]').click()
        add(BLANK)
        expect(page.locator('#partLens')).to_be_visible(); expect(page.locator('#partQuery')).to_have_value('SM-A326B')
        page.locator('#partType').select_option('charging'); page.locator('[data-part-shop="2"]').click()
        assert parse_qs(urlparse(page.evaluate('testOpened.at(-1)')).query)['search_query'][0] == 'A326 ładowania'
        expect(page.locator('#partWork')).to_be_hidden(timeout=120000); expect(page.locator('#partQuery')).to_have_value('SM-A326B')
        page.locator('#partClear').click()
        sent.clear()  # opis telefonu z Wikipedii; dalej, przy części, nic nie może wyjść
        # Napis obrócony o 97°, a w trakcie odczytu użytkownik wychodzi z programu.
        add(BATTERY)
        page.evaluate('window.pakerPause()')
        expect(page.locator('#partWork')).to_be_hidden(timeout=120000)
        result = page.locator('#partResults')
        expect(result).to_contain_text('BN59'); expect(result).to_contain_text('Redmi Note 10S'); expect(result).to_contain_text('Bateria')
        expect(page.locator('#partResults .alert')).to_have_count(0)
        expect(page.locator('#partStatus')).to_have_text('')
        expect(page.locator('#partQuery')).to_have_value('BN59')
        expect(page.locator('#partShops [data-part-shop]')).to_have_count(3)
        for i, host in enumerate(['gsmok.pl', 'parts-store.pl', 'gsm-club.pl']):
            page.locator(f'[data-part-shop="{i}"]').click()
            u = urlparse(page.evaluate('testOpened.at(-1)'))
            assert u.hostname == host and ['BN59'] in parse_qs(u.query).values(), u
        page.locator('#partLens').click()
        assert page.evaluate('testLens').startswith('data:image/jpeg;base64,')
        # Prywatny numer nie trafi do wyszukiwarki.
        page.locator('#partQuery').fill('IMEI 001234567890128')
        expect(page.locator('#partShops [data-part-shop]')).to_have_count(0)
        expect(page.locator('#partShops')).to_contain_text('Usuń prywatne identyfikatory')
        # Własny wzorzec
        page.locator('#partResultCard details.partFind summary').click()
        page.locator('#partRefName').fill('Synthetic reference')
        page.locator('#partRefFile').set_input_files({'name': 'ref.jpg', 'mimeType': 'image/jpeg', 'buffer': BATTERY})
        expect(page.locator('#partRefs')).to_contain_text('Synthetic reference')
        assert int(re.search(r'(\d+)/100', page.locator('#partRefs').inner_text()).group(1)) >= 95
        page.locator('#partClear').click()
        expect(page.locator('#partPhotos img')).to_have_count(0); expect(page.locator('#partQuery')).to_have_value('SM-A326B'); expect(page.locator('#partIntro')).to_be_visible()
        add(PANEL)
        expect(page.locator('#partWork')).to_be_hidden(timeout=120000)
        expect(result).to_contain_text('NV156FHM-N48'); expect(result).to_contain_text('15.6″')
        page.locator('#partClear').click()
        add(BLANK)
        expect(page.locator('#partWork')).to_be_hidden(timeout=120000)
        expect(page.locator('#partStatus')).to_contain_text('Bez czytelnego napisu'); expect(page.locator('#partLens')).to_be_visible()
        page.locator('#partClear').click()
        # „Przerwij” od razu zatrzymuje pracę
        add(BATTERY); page.locator('#partStop').click()
        expect(page.locator('#partWork')).to_be_hidden(); expect(page.locator('#partStatus')).to_contain_text('Analiza przerwana')
        page.locator('#partClear').click()
        # Serwer rozpoznający: do tej pory nic tam nie poszło; po wpisaniu kodu wynik ustawia rodzaj części i sklepy.
        assert not sent, sent
        cloud.update(on=True, body={'part': {'type': 'charging', 'confidence': 88, 'alternative': {'type': 'main_flex'}, 'features': 'złącze USB-C <b>x</b>', 'code': ''}})
        page.locator('.partCloud summary').click(); page.locator('#partKey').fill('synthetic-code'); page.locator('#partKeySave').click()
        expect(page.locator('#partKeyOn')).to_have_text('✓'); expect(page.locator('#partKey')).to_have_value('')
        add(BLANK)
        look = page.locator('#partLook')
        expect(look).to_contain_text('Płytka ładowania / USB'); expect(look).to_contain_text('88%'); expect(look).to_contain_text('Taśma połączeniowa'); assert look.locator('b').count() == 0
        headers, body = cloud['req'][0]
        assert headers['x-paker-code'] == 'synthetic-code' and list(body) == ['image'] and body['image'].startswith('/9j/') and len(body['image']) < 1400000
        expect(page.locator('#partType')).to_have_value('charging')
        look.locator('[data-rate="0"]').click(); page.locator('#partType').select_option('sim'); expect(look).to_contain_text('Wybierz niżej')
        page.locator('[data-part-shop="0"]').click(); assert parse_qs(urlparse(page.evaluate('testOpened.at(-1)')).query)['search_phrase'] == ['A326 sim']
        expect(page.locator('#partWork')).to_be_hidden(timeout=120000); expect(page.locator('#partStatus')).to_have_text('')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.locator('#partClear').click(); expect(look).to_be_empty()
        for status, text in [(401, 'Zły kod dostępu'), (429, 'Limit rozpoznań'), (503, 'nie ma jeszcze'), (500, 'nie odpowiedział')]:
            cloud.update(status=status, body={'error': 'x'})
            add(BLANK); expect(look).to_contain_text(text); expect(page.locator('#partLens')).to_be_visible()
            page.locator('#partClear').click()
        page.locator('#partKeyDel').click(); expect(page.locator('#partKeyOn')).to_have_text(''); n = len(cloud['req'])
        add(BLANK); expect(page.locator('#partWork')).to_be_hidden(timeout=120000); assert len(cloud['req']) == n; expect(look).to_be_empty()
        page.locator('#tabPhone').click(); expect(page.locator('#numberMain')).to_be_visible()
        assert not sent, sent
        assert not errors, errors
        assert page.evaluate('localStorage.getItem("paker-imei-hist")') is None
        print('PASS: rotated battery label, leaving the app, panel, blank photo, shops, Lens hand-off, private query, stop')
        browser.close()
finally:
    server.shutdown(); server.server_close()
