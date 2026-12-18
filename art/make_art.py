#!/usr/bin/env python3
"""Grafika programu z jednego źródła (klatki w art/klatki): ikona, animacja, ikony Windows/Androida i obrazy instalatora.
Wymaga tylko Pillow (działa na Linuksie i Windows). Użycie: python art/make_art.py"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def vgrad(w, h, top, bot):
    g = Image.new('RGBA', (w, h))
    px = g.load()
    for y in range(h):
        t = y / max(1, h - 1)
        c = tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,)
        for x in range(w):
            px[x, y] = c
    return g


def keyframes():
    """Klatki animacji poklatkowej z art/klatki (klatka-1.png … klatka-5.png, 512×512, przezroczyste tło)."""
    d = os.path.join(ROOT, 'art', 'klatki')
    names = sorted(n for n in os.listdir(d) if n.startswith('klatka-') and n.endswith('.png'))
    return [Image.open(os.path.join(d, n)).convert('RGBA').resize((512, 512), Image.LANCZOS) for n in names]


def anim_sequence(keys, size=256, hold=320, hold_last=1100, steps=3, step_ms=55):
    """Klatki kluczowe z płynnymi przejściami; na ostatniej (gotowe) dłuższe zatrzymanie, potem od nowa."""
    ks = [k.resize((size, size), Image.LANCZOS) for k in keys]
    seq, dur = [], []
    for i, a in enumerate(ks):
        seq.append(a)
        dur.append(hold_last if i == len(ks) - 1 else hold)
        b = ks[(i + 1) % len(ks)]
        for s in range(1, steps + 1):
            seq.append(Image.blend(a, b, s / (steps + 1)))
            dur.append(step_ms)
    return seq, dur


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
    keys = keyframes()
    ic = keys[0]
    sh = os.path.join(ROOT, 'shared')
    os.makedirs(sh, exist_ok=True)
    ic.save(os.path.join(sh, 'icon.png'))
    seq, dur = anim_sequence(keys)
    seq[0].save(os.path.join(sh, 'icon-anim.webp'), save_all=True, append_images=seq[1:], duration=dur, loop=0, lossless=False, quality=86, method=6)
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
        for i, f in enumerate([keys[0], keys[2], keys[3], keys[-1]], 1):
            welcome(f).save(os.path.join(inst, 'welcome-%d.bmp' % i))
        hd = Image.new('RGB', (300, 114), (255, 255, 255))
        s = ic.resize((96, 96), Image.LANCZOS)
        hd.paste(s, (198, 9), s)
        hd.save(os.path.join(inst, 'header.bmp'))
    print('Art done.')


if __name__ == '__main__':
    main()
