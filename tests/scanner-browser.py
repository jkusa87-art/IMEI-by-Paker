"""Actual packaged OCR/ZXing + file-input and live synthetic stream with isolated networking.
Run: python tools/build_i18n.py; node tools/fetch-libs.js; python tests/scanner-browser.py
Requires playwright (install chromium) and Pillow. No device/camera is used.
"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from io import BytesIO
import os
import time
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
A, B = '001234567890128', '009876543210987'  # synthetic test-range TAC
SN = 'TESTA12345'
class Handler(SimpleHTTPRequestHandler):
    model_error = False
    paths = []
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT / 'shared'), **k)
    def do_GET(self):
        self.paths.append(self.path)
        if self.model_error and self.path.endswith('/ocr/eng.traineddata'):
            self.send_error(404); return
        return super().do_GET()
    def log_message(self, *_): pass

def picture(lines, dark=False):
    im = Image.new('RGB', (1250, 340), (43, 45, 50) if dark else 'white')
    draw = ImageDraw.Draw(im)
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf', 54)
    for i, line in enumerate(lines): draw.text((40, 35 + 85*i), line, font=font, fill=(230,230,230) if dark else 'black')
    out = BytesIO(); im.save(out, format='PNG'); return out.getvalue()

def submit(page, png):
    page.locator('#file').set_input_files({'name':'synthetic.png', 'mimeType':'image/png', 'buffer':png})

def wait_value(page, expected, timeout=60000):
    expect(page.locator('#num')).to_have_value(expected, timeout=timeout)
    expect(page.locator('#ocrMsg')).to_contain_text('Odczytano', timeout=timeout)
    expect(page.locator('#res .empty')).to_have_count(0)  # wynik pojawia się bez naciskania „Sprawdź”

server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as pw:
        exe = os.environ.get('CHROMIUM')
        browser = pw.chromium.launch(executable_path=exe, args=['--no-sandbox'] if exe else [])
        ctx = browser.new_context(locale='pl-PL', service_workers='block', viewport={'width':1000,'height':900})
        requested = []
        def route(r):
            requested.append(r.request.url)
            if r.request.url.startswith(base+'/') and r.request.method=='GET': r.continue_()
            else: r.abort()
        ctx.route('**/*', route)
        page = ctx.new_page()
        page.add_init_script('Object.defineProperty(window, "BarcodeDetector", {value:undefined});')
        page.goto(base)
        # Actual pixel OCR from a file, no barcode, result opens by itself.
        submit(page, picture(['IMEI 1: 00 123456 789012 8']))
        wait_value(page,A)
        expect(page.locator('#res')).to_contain_text('numer testowy')
        assert page.evaluate('localStorage.getItem("paker-imei-hist")') is None
        # Two different phones: the user chooses, one tap checks.
        page.locator('#num').fill('')
        submit(page, picture(['IMEI1: '+A,'IMEI2: '+B]))
        expect(page.locator('#cands .cand')).to_have_count(2,timeout=60000)
        expect(page.locator('#num')).to_have_value('')
        page.locator('#cands .cand',has_text=B).click()
        expect(page.locator('#num')).to_have_value(B)
        expect(page.locator('#res')).to_contain_text('00 987654')
        # Light characters on a dark surface; label and serial are distinct.
        page.locator('#tabPc').click(); submit(page,picture(['S/N: '+SN],dark=True)); wait_value(page,SN)
        # Force missing model: 5.1.1 upstream hangs at model reject; our owned worker recovers.
        page.locator('#tabPhone').click(); Handler.model_error=True
        submit(page,picture(['IMEI: '+A])); expect(page.locator('#ocrMsg')).to_contain_text('Nie udało się odczytać zdjęcia.',timeout=60000)
        Handler.model_error=False; submit(page,picture(['IMEI: '+A])); wait_value(page,A)
        # Real ZXing decoder on a generated QR; no native BarcodeDetector.
        qr = page.evaluate('''async () => {
          const Z=window.ZXing; const m=new Z.QRCodeWriter().encode(%s,Z.BarcodeFormat.QR_CODE,500,500,new Map());
          const c=document.createElement('canvas'); c.width=c.height=500;
          const g=c.getContext('2d'); g.fillStyle='white'; g.fillRect(0,0,500,500); g.fillStyle='black';
          for(let y=0;y<500;y++) for(let x=0;x<500;x++) if(m.get(x,y)) g.fillRect(x,y,1,1);
          return c.toDataURL('image/png').split(',')[1];
        }''' % repr(B))
        import base64
        page.locator('#num').fill(''); submit(page,base64.b64decode(qr)); wait_value(page,B)
        # Symbol telefonu zamiast IMEI, na zdjęciu obróconym o 90°.
        from PIL import Image as I
        sym=I.open(BytesIO(picture(['SAMSUNG','Model: SM-A326B/DS','Made in Vietnam']))).rotate(90,expand=True); o=BytesIO(); sym.save(o,format='PNG')
        page.locator('#num').fill(''); submit(page,o.getvalue()); wait_value(page,'SM-A326B',120000)
        expect(page.locator('#mName')).to_have_text('Samsung Galaxy A32 5G')
        # Bez zdjęcia tyłu w Wikimedia jest odnośnik; ze zdjęciem pokazuje się właśnie tył.
        expect(page.locator('.backlink')).to_contain_text('Zobacz tył telefonu',timeout=20000)
        root='https://upload.wikimedia.org/wikipedia/commons/'
        def commons(r):
            page_=lambda t,f:{'title':'File:'+t,'imageinfo':[{'url':root+f,'thumburl':root+f,'descriptionurl':'https://commons.wikimedia.org/wiki/File:'+f}]}
            r.fulfill(json={'query':{'pages':[page_('Samsung Galaxy A32 5G front.jpg','front.jpg'),page_('Back of the Samsung Galaxy A32.jpg','a32-4g.jpg'),page_('Samsung Galaxy A32 5G back.jpg','back.jpg')]}},headers={'Access-Control-Allow-Origin':'*'})
        page.route('https://commons.wikimedia.org/**',commons)
        page.locator('#num').fill('SM-A326B'); page.locator('#form button[type=submit]').click()
        expect(page.locator('#photo img')).to_have_attribute('src',root+'back.jpg',timeout=20000)
        expect(page.locator('.backlink')).to_have_count(0)
        page.unroute('https://commons.wikimedia.org/**')
        # A corrupt file must show an error and permit another try.
        submit(page,b'not an image'); expect(page.locator('#ocrMsg')).to_contain_text('To nie jest obraz.',timeout=10000)
        print('PASS: photo OCR, dual identifiers, label, missing model retry, barcode and corrupted file',flush=True)
        # Supply synthetic text pixels to the actual live video pipeline (not a physical camera).
        page.locator('#num').fill('')
        page.evaluate('''() => {
          const c = document.createElement('canvas'); c.width=1280; c.height=720;
          const g=c.getContext('2d'); g.fillStyle='white'; g.fillRect(0,0,c.width,c.height);
          g.fillStyle='black'; g.font='bold 54px monospace'; g.fillText('IMEI: '+%s,245,380);
          window.testStream=c.captureStream(10); window.testCanvas=c;
          navigator.mediaDevices.getUserMedia=async()=>window.testStream;
        }''' % repr(A))
        page.locator('#btnCam').click(); wait_value(page,A,90000)
        expect(page.locator('#vwrap')).to_be_hidden()
        assert page.evaluate('testStream.getTracks().every(t=>t.readyState==="ended")')
        # Capture button still runs photo OCR while a live job might be running.
        page.locator('#num').fill('')
        page.evaluate('testStream=testCanvas.captureStream(10); testCanvas.getContext("2d").fillText("IMEI: '+A+'",245,380)')
        page.locator('#btnCam').click()
        deadline=time.monotonic()+15
        while time.monotonic()<deadline and not page.evaluate("document.getElementById('vid').readyState >= 2"):
            time.sleep(.1)
        assert page.evaluate("document.getElementById('vid').readyState >= 2")
        page.locator('#btnShot').click(); wait_value(page,A,90000)
        assert page.evaluate('testStream.getTracks().every(t=>t.readyState==="ended")')
        # Closing/reopening while a frame may be processing must not leak tracks.
        page.locator('#num').fill(''); page.evaluate('testStream=testCanvas.captureStream(10); testCanvas.getContext("2d").fillText("IMEI: '+A+'",245,380)')
        page.locator('#btnCam').click(); expect(page.locator('#vwrap')).to_be_visible()
        page.set_viewport_size({'width':700,'height':1000})
        page.locator('#btnCamOff').click(); expect(page.locator('#vwrap')).to_be_hidden()
        assert page.evaluate('testStream.getTracks().every(t=>t.readyState==="ended")')
        expect(page.locator('#num')).to_have_value('')
        # No URL contains a scanned identifier; results stay local.
        assert all(A not in x and B not in x and SN not in x for x in requested)
        assert page.evaluate('localStorage.getItem("paker-imei-hist")') is None
        page.evaluate('() => { navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException("denied","NotAllowedError")}; return true; }')
        page.locator('#btnCam').click(); expect(page.locator('#ocrMsg')).to_contain_text('Brak uprawnień do kamery.')
        page.locator('#num').fill(A); expect(page.locator('#num')).to_have_value(A)
        assert any('/ocr/eng.traineddata' in x for x in Handler.paths)
        print('PASS: real OCR, dual IMEI, serial, missing model retry, invalid image, stable live scan, privacy')
        browser.close()
finally:
    server.shutdown(); server.server_close()
