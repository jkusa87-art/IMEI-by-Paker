"""Real Chromium, packaged local OCR, synthetic parts, controlled Wikimedia image results.
 No external calls, real camera or genuine private identifiers."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from io import BytesIO
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright, expect
import os, json, re
from urllib.parse import urlparse, parse_qs

ROOT = Path(__file__).resolve().parents[1]
CODE = 'GH96-12345A'
def sample(other=False):
    im=Image.new('RGB',(960,520),'white')
    d=ImageDraw.Draw(im)
    d.rounded_rectangle((70,70,890,450),radius=30,fill=(32,95,61))
    d.rectangle((95,110,220,210),fill='silver')
    d.rectangle((720,120 if not other else 285,855,190 if not other else 365),fill='silver')
    d.rectangle((420 if not other else 300,290,555 if not other else 350,390),fill='black')
    font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',64)
    d.text((235,205),CODE,fill='white',font=font)
    b=BytesIO();im.save(b,format='PNG');return b.getvalue()
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**k):super().__init__(*a,directory=str(ROOT/'shared'),**k)
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
imgroot='https://upload.wikimedia.org/wikipedia/commons/'
def row(name,path):
    return {'title':'File:'+name+'.png','imageinfo':[{'mime':'image/png','thumburl':imgroot+path,'extmetadata':{'LicenseShortName':{'value':'CC BY-SA 4.0'},'Artist':{'value':'<b>Test author</b>'}}}]}
try:
    with sync_playwright() as pw:
        exe=os.environ.get('CHROMIUM')
        browser=pw.chromium.launch(executable_path=exe,args=['--no-sandbox'] if exe else [])
        ctx=browser.new_context(locale='pl-PL',service_workers='block',viewport={'width':390,'height':844},has_touch=True)
        sent=[]
        def route(r):
            u=r.request.url
            if u.startswith(base+'/') and r.request.method=='GET':return r.continue_()
            if u.startswith('https://commons.wikimedia.org/w/api.php?'):
                sent.append(u);assert r.request.method=='GET'
                return r.fulfill(json={'query':{'pages':[row('Synthetic other','other.png'),row('Synthetic exact','exact.png')]}},headers={'Access-Control-Allow-Origin':'*'})
            if u in [imgroot+'exact.png',imgroot+'other.png']:
                return r.fulfill(body=sample(u.endswith('other.png')),content_type='image/png',headers={'Access-Control-Allow-Origin':'*'})
            r.abort()
        ctx.route('**/*',route)
        page=ctx.new_page()
        page.add_init_script('window.open=(u)=>{(window.testOpened ||= []).push(u);return null};Object.defineProperty(window,"BarcodeDetector",{value:undefined});')
        page.goto(base)
        expect(page.locator('#numberMain')).to_be_visible()
        page.locator('#tabParts').click()
        expect(page.locator('#partsMain')).to_be_visible()
        expect(page.locator('#numberMain')).to_be_hidden()
        page.locator('#partType').select_option('charging')
        page.locator('#partFile').set_input_files({'name':'test-board.png','mimeType':'image/png','buffer':sample()})
        expect(page.locator('#partPhoto')).to_be_enabled(timeout=120000)
        expect(page.locator('#partMarkings button',has_text=CODE)).to_be_visible(timeout=120000)
        expect(page.locator('#partPhotos img')).to_have_count(1)
        assert not sent,'local OCR cannot transmit search requests'
        page.locator('#partMarkings button',has_text=CODE).click()
        expect(page.locator('#partQuery')).to_have_value(CODE)
        expect(page.locator('#partShops [data-part-shop]')).to_have_count(3)
        for i,host in enumerate(['gsmok.pl','parts-store.pl','gsm-club.pl']):
            page.locator(f'[data-part-shop="{i}"]').click()
            u=page.evaluate('testOpened.at(-1)')
            assert 'site:'+host in parse_qs(urlparse(u).query)['q'][0]
        page.locator('#partSearch').click()
        expect(page.locator('#partResults .partResult')).to_have_count(2,timeout=60000)
        expect(page.locator('#partResults .partResult').first).to_contain_text('Synthetic exact')
        # Canvas/image decoding and thumbnail resampling can change a few pixels.
        # Check both high similarity and discrimination; exact mathematical identity
        # remains tested separately in parts.test.cjs.
        def score(result):
            value=result.locator('.partScore').inner_text()
            match=re.search(r'(\d+)/100',value)
            assert match, value
            return int(match.group(1))
        results=page.locator('#partResults .partResult')
        exact, other=score(results.nth(0)),score(results.nth(1))
        assert 95 <= exact <= 100 and exact > other, (exact,other)
        expect(results.first).to_contain_text('Test author')
        assert len(sent)==2 and all(CODE in u and 'data:image' not in u for u in sent)
        # Second photo plus a user-supplied reference, independently of Wikimedia.
        page.locator('#partFile').set_input_files({'name':'test-back.png','mimeType':'image/png','buffer':sample(True)})
        expect(page.locator('#partPhoto')).to_be_enabled(timeout=120000)
        expect(page.locator('#partPhotos img')).to_have_count(2)
        page.locator('#partRefName').fill('Synthetic reference')
        page.locator('#partRefFile').set_input_files({'name':'ref.png','mimeType':'image/png','buffer':sample()})
        expect(page.locator('#partResults .partResult').first).to_contain_text('Synthetic reference')
        assert 95 <= score(page.locator('#partResults .partResult').first) <= 100
        page.locator('#partQuery').fill('IMEI 001234567890128')
        expect(page.locator('#partShops [data-part-shop]')).to_have_count(0)
        page.locator('#partSearch').click()
        expect(page.locator('#partStatus')).to_contain_text('Usuń prywatne identyfikatory')
        assert len(sent)==2
        page.locator('#tabPhone').click()
        expect(page.locator('#numberMain')).to_be_visible()
        expect(page.locator('#partsMain')).to_be_hidden()
        page.locator('#tabParts').click()
        page.locator('#partClear').click()
        expect(page.locator('#partPhotos img')).to_have_count(0)
        expect(page.locator('#partQuery')).to_have_value('')
        assert page.evaluate('localStorage.getItem("paker-imei-hist")') is None
        print('PASS: photo OCR, second photo, real pixel comparison, external store URLs, local reference, private query rejection, tabs and clearing')
        browser.close()
finally:
    server.shutdown();server.server_close()
