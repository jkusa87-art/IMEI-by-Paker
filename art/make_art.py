#!/usr/bin/env python3
"""Grafika programu z jednego źródła: ikona, animacja, ikony Windows/Androida i obrazy instalatora.
Wymaga tylko Pillow (działa na Linuksie i Windows). Użycie: python art/make_art.py"""
import math, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SS = 4  # nadpróbkowanie (wygładzone krawędzie)
ORANGE, ORANGE2, GLOW = (240, 138, 44), (255, 178, 92), (255, 150, 60)


def rr(d, box, r, **kw):
    d.rounded_rectangle([v * SS for v in box], radius=r * SS, **kw)


def vgrad(w, h, top, bot):
    g = Image.new('RGBA', (w, h))
    px = g.load()
    for y in range(h):
        t = y / max(1, h - 1)
        c = tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,)
        for x in range(w):
            px[x, y] = c
    return g


def glow_layer(size, draw_fn, radius):
    lay = Image.new('RGBA', size, (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(lay))
    return lay.filter(ImageFilter.GaussianBlur(radius))


def icon(scan=0.5, pulse=1.0):
    """Ikona 512×512: telefon z kodem kreskowym IMEI, za nim laptop, z przodu lupa. scan: 0..1 pozycja linii skanu."""
    W = 512 * SS
    im = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    # laptop w tle
    d = ImageDraw.Draw(im)
    lap = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    ld = ImageDraw.Draw(lap)
    rr(ld, (196, 96, 474, 280), 18, fill=(52, 57, 68, 255))
    rr(ld, (208, 108, 462, 268), 10, fill=(30, 34, 42, 255))
    ld.polygon([(170 * SS, 284 * SS), (500 * SS, 284 * SS), (486 * SS, 306 * SS), (184 * SS, 306 * SS)], fill=(64, 70, 82, 255))
    rr(ld, (300, 286, 370, 294), 3, fill=(40, 44, 52, 255))
    for i, y in enumerate(range(128, 250, 26)):  # linie „tekstu” na ekranie laptopa
        rr(ld, (226, y, 226 + (170 if i % 2 == 0 else 120), y + 9), 4, fill=(70, 78, 94, 255))
    rr(ld, (380, 124, 446, 190), 10, outline=(*ORANGE, 160), width=4 * SS)
    im.alpha_composite(lap)
    # cień telefonu
    sh = glow_layer((W, W), lambda g: rr(g, (60, 70, 290, 470), 40, fill=(0, 0, 0, 150)), 14 * SS)
    im.alpha_composite(sh, (6 * SS, 10 * SS))
    # telefon
    body = vgrad(W, W, (64, 69, 80), (28, 31, 38))
    mask = Image.new('L', (W, W), 0)
    rr(ImageDraw.Draw(mask), (52, 56, 282, 462), 40, fill=255)
    im.paste(body, (0, 0), mask)
    d = ImageDraw.Draw(im)
    rr(d, (52, 56, 282, 462), 40, outline=(*ORANGE, 255), width=6 * SS)
    rr(d, (70, 76, 264, 442), 26, fill=(18, 21, 27, 255))
    rr(d, (138, 86, 196, 94), 4, fill=(60, 66, 78, 255))  # głośnik
    # napis IMEI (proste litery z prostokątów, niezależne od czcionek)
    x0, y0, hgt = 96, 120, 34
    def bar(x, y, w, h):
        rr(d, (x, y, x + w, y + h), 2, fill=(*ORANGE2, 255))
    bar(x0, y0, 8, hgt)  # I
    mx = x0 + 18  # M
    bar(mx, y0, 8, hgt); bar(mx + 26, y0, 8, hgt)
    d.polygon([((mx + 4) * SS, y0 * SS), ((mx + 12) * SS, y0 * SS), ((mx + 21) * SS, (y0 + 20) * SS), ((mx + 17) * SS, (y0 + 26) * SS)], fill=(*ORANGE2, 255))
    d.polygon([((mx + 30) * SS, y0 * SS), ((mx + 22) * SS, y0 * SS), ((mx + 13) * SS, (y0 + 20) * SS), ((mx + 17) * SS, (y0 + 26) * SS)], fill=(*ORANGE2, 255))
    ex = mx + 46  # E
    bar(ex, y0, 8, hgt); bar(ex, y0, 24, 7); bar(ex, y0 + 14, 20, 7); bar(ex, y0 + hgt - 7, 24, 7)
    bar(ex + 34, y0, 8, hgt)  # I
    # cyfry jako kreseczki
    for i in range(15):
        x = 92 + i * 11
        rr(d, (x, 172, x + 7, 184), 2, fill=(150, 160, 180, 255))
    # kod kreskowy
    import random
    rnd = random.Random(7)
    x = 92
    bx0, bx1, by0, by1 = 92, 244, 206, 330
    while x < bx1 - 4:
        w = rnd.choice([3, 3, 5, 7])
        d.rectangle([x * SS, by0 * SS, (x + w) * SS, by1 * SS], fill=(*ORANGE, 255))
        x += w + rnd.choice([3, 4, 6])
    # druga linia: S/N
    for i in range(10):
        x = 92 + i * 15
        rr(d, (x, 350, x + 10, 362), 2, fill=(120, 130, 150, 255))
    rr(d, (92, 380, 240, 392), 5, fill=(60, 66, 78, 255))
    rr(d, (92, 404, 200, 416), 5, fill=(60, 66, 78, 255))
    # linia skanu ze świeceniem
    sy = by0 - 8 + (by1 - by0 + 16) * scan
    gl = glow_layer((W, W), lambda g: rr(g, (78, sy - 6, 258, sy + 6), 6, fill=(*GLOW, int(230 * pulse))), 8 * SS)
    im.alpha_composite(gl)
    d = ImageDraw.Draw(im)
    rr(d, (80, sy - 2, 256, sy + 2), 2, fill=(255, 230, 190, 255))
    # lupa
    cx, cy, r = 340, 330, 92
    sh2 = glow_layer((W, W), lambda g: g.ellipse([(cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS], fill=(0, 0, 0, 120)), 12 * SS)
    im.alpha_composite(sh2, (4 * SS, 8 * SS))
    lens = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    lg = ImageDraw.Draw(lens)
    lg.ellipse([(cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS], fill=(200, 225, 255, 70))
    im.alpha_composite(lens)
    ring_glow = glow_layer((W, W), lambda g: g.ellipse([(cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS], outline=(*GLOW, int(200 * pulse)), width=16 * SS), 10 * SS)
    im.alpha_composite(ring_glow)
    d = ImageDraw.Draw(im)
    # rączka
    a = math.radians(45)
    hx0, hy0 = cx + (r + 6) * math.cos(a), cy + (r + 6) * math.sin(a)
    hx1, hy1 = cx + (r + 92) * math.cos(a), cy + (r + 92) * math.sin(a)
    d.line([(hx0 * SS, hy0 * SS), (hx1 * SS, hy1 * SS)], fill=(46, 50, 60, 255), width=34 * SS)
    d.line([(hx0 * SS, hy0 * SS), (hx1 * SS, hy1 * SS)], fill=(70, 76, 90, 255), width=22 * SS)
    d.ellipse([(hx1 - 17) * SS, (hy1 - 17) * SS, (hx1 + 17) * SS, (hy1 + 17) * SS], fill=(46, 50, 60, 255))
    d.ellipse([(cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS], outline=(*ORANGE, 255), width=14 * SS)
    d.ellipse([(cx - r + 7) * SS, (cy - r + 7) * SS, (cx + r - 7) * SS, (cy + r - 7) * SS], outline=(255, 205, 150, 255), width=3 * SS)
    # znaczek ✓ w lupie
    d.line([((cx - 38) * SS, (cy + 2) * SS), ((cx - 10) * SS, (cy + 30) * SS), ((cx + 42) * SS, (cy - 30) * SS)], fill=(255, 255, 255, 255), width=17 * SS, joint='curve')
    # odblask
    d.arc([(cx - r + 22) * SS, (cy - r + 22) * SS, (cx + r - 22) * SS, (cy + r - 22) * SS], 200, 250, fill=(255, 255, 255, 170), width=8 * SS)
    return im.resize((512, 512), Image.LANCZOS)


def frames(n):
    out = []
    for i in range(n):
        t = i / (n - 1)
        out.append(icon(scan=t, pulse=0.75 + 0.25 * math.sin(math.pi * t)))
    return out


def font(size, bold=False):
    names = (['DejaVuSans-Bold.ttf', 'segoeuib.ttf', 'arialbd.ttf', 'LiberationSans-Bold.ttf'] if bold else ['DejaVuSans.ttf', 'segoeui.ttf', 'arial.ttf', 'LiberationSans-Regular.ttf'])
    dirs = ['/usr/share/fonts/truetype/dejavu', '/usr/share/fonts/truetype/liberation', 'C:\\Windows\\Fonts', '/System/Library/Fonts/Supplemental', '']
    for n in names:
        for dd in dirs:
            p = os.path.join(dd, n)
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                continue
    return ImageFont.load_default()


def welcome(ic):
    w, h = 328, 628
    im = vgrad(w, h, (26, 111, 224), (10, 52, 140)).convert('RGB')
    im.paste(ic.resize((250, 250), Image.LANCZOS), (39, 50), ic.resize((250, 250), Image.LANCZOS))
    d = ImageDraw.Draw(im)
    def ctext(y, txt, f, fill=(255, 255, 255)):
        tw = d.textlength(txt, font=f)
        d.text(((w - tw) / 2, y), txt, font=f, fill=fill)
    ctext(372, 'IMEI i numer', font(28, True))
    ctext(406, 'seryjny', font(28, True))
    ctext(446, 'by Paker', font(21))
    d.line([(124, 486), (204, 486)], fill=(255, 255, 255), width=1)
    ctext(518, 'telefon i tablet po IMEI,', font(17))
    ctext(546, 'laptop po numerze', font(17))
    ctext(574, 'seryjnym, sterowniki', font(17))
    return im


def main():
    ic = icon()
    sh = os.path.join(ROOT, 'shared')
    os.makedirs(sh, exist_ok=True)
    ic.save(os.path.join(sh, 'icon.png'))
    fr = frames(6)
    small = [f.resize((256, 256), Image.LANCZOS) for f in fr]
    seq = small + small[-2:0:-1]  # tam i z powrotem
    seq[0].save(os.path.join(sh, 'icon-anim.webp'), save_all=True, append_images=seq[1:], duration=160, loop=0, lossless=False, quality=88, method=4)
    # Android
    res = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res', 'drawable')
    if os.path.isdir(os.path.join(ROOT, 'android')):
        os.makedirs(res, exist_ok=True)
        ic.resize((192, 192), Image.LANCZOS).save(os.path.join(res, 'ic_launcher.png'))
    # Windows / instalator
    inst = os.path.join(ROOT, 'desktop', 'installer')
    if os.path.isdir(os.path.join(ROOT, 'desktop')):
        os.makedirs(inst, exist_ok=True)
        os.makedirs(os.path.join(ROOT, 'desktop', 'build'), exist_ok=True)
        ic.save(os.path.join(ROOT, 'desktop', 'icon.png'))
        ic.save(os.path.join(ROOT, 'desktop', 'build', 'icon.png'))
        ic.save(os.path.join(inst, 'icon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
        ic.save(os.path.join(ROOT, 'desktop', 'build', 'icon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
        welcome(ic).save(os.path.join(inst, 'welcome.bmp'))
        for i, f in enumerate([fr[0], fr[2], fr[3], fr[5]], 1):
            welcome(f).save(os.path.join(inst, 'welcome-%d.bmp' % i))
        hd = Image.new('RGB', (300, 114), (255, 255, 255))
        s = ic.resize((96, 96), Image.LANCZOS)
        hd.paste(s, (198, 9), s)
        hd.save(os.path.join(inst, 'header.bmp'))
    print('Art done.')


if __name__ == '__main__':
    main()
