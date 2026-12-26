#!/usr/bin/env python3
"""Popeye Match görsel üretici.
assets/src/*.png kaynaklarından: atlas.webp + atlas.json (Popeye pozları, ıspanak kutusu, logo),
cover.webp (720x1280 kapak / yükleme), icon.png (512, saydam). Taş sayfası assets/src/tiles.png
`node tools/render-tiles.mjs` ile js/tiles.js çiziminden üretilir (önce onu çalıştır).
Logo yazısı yerel Lilita One fontuyla dizilir. Gerekenler: pip install fonttools brotli pillow
"""
import json, os, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont

ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC = os.path.join(ROOT, 'assets', 'src')
OUT = os.path.join(ROOT, 'assets')
TITLE = ('POPEYE', 'MATCH')


def font(size):
    p = '/tmp/_lilita.ttf'
    if not os.path.exists(p):
        f = TTFont(os.path.join(OUT, 'lilita-one-latin-400-normal.woff2'))
        f.flavor = None
        f.save(p)
    return ImageFont.truetype(p, size)


def load(name):
    return Image.open(os.path.join(SRC, name)).convert('RGBA')


def trim(im, cut=40):
    a = im.split()[3].point(lambda v: 0 if v < cut else v)
    im.putalpha(a)
    return im.crop(a.getbbox())


def fit(im, m):
    s = min(1, m / max(im.size))
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)


def tile(i, k=0, size=160):
    sheet = load('tiles.png')
    return sheet.crop((i * 160, k * 160, i * 160 + 160, k * 160 + 160)).resize((size, size), Image.LANCZOS)


def logo_image(scale=1.0):
    f1, f2 = font(int(150 * scale)), font(int(196 * scale))
    W, H = int(640 * scale), int(350 * scale)
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for word, f, y in ((TITLE[0], f1, 140 * scale), (TITLE[1], f2, 318 * scale)):
        d = ImageDraw.Draw(im)
        for col, sw, dy in (((40, 14, 6, 255), int(28 * scale), 11 * scale), ((255, 236, 149, 255), int(22 * scale), 0), ((60, 20, 8, 255), int(15 * scale), 0)):
            d.text((W / 2, y + dy), word, font=f, anchor='ms', fill=col, stroke_width=sw, stroke_fill=col)
        mask = Image.new('L', (W, H), 0)
        ImageDraw.Draw(mask).text((W / 2, y), word, font=f, anchor='ms', fill=255)
        top = y - f.size * 0.72
        grad = Image.new('RGBA', (W, H))
        gd = ImageDraw.Draw(grad)
        for j in range(H):
            t = min(1, max(0, (j - top) / (y - top)))
            if word == TITLE[1]:
                c = [int(a + (b - a) * t) for a, b in zip((214, 248, 255), (24, 134, 214))]
            else:
                c = [int(a + (b - a) * t) for a, b in zip((255, 253, 214), (255, 147, 33))] if t > 0.42 else [int(a + (b - a) * t / 0.42) for a, b in zip((255, 253, 214), (255, 223, 73))]
            gd.line((0, j, W, j), fill=tuple(c) + (255,))
        im.paste(grad, (0, 0), mask)
    return im


def poses():
    p = load('poses.png')
    return {
        'happy': trim(p.crop((20, 15, 290, 295))),
        'wink': trim(p.crop((600, 30, 905, 290))),
        'sad': trim(p.crop((1250, 15, 1495, 295))),
    }


def atlas():
    tiles = {}
    flex = load('flex.png')
    head = flex.crop((112, 22, 396, 262))
    hp = head.load()
    for y in range(head.height):
        for x in range(head.width):
            X, Y = x + 112, y + 22
            if (X > 377 and Y < 140) or (X > 393) or (Y > 221 and X > 378) or (Y > 238 and X > 330):
                hp[x, y] = (0, 0, 0, 0)
    tiles['pop'] = fit(trim(head), 150)
    for k, im in poses().items():
        tiles[k] = fit(im, 230)
    tiles['hero'] = fit(trim(flex), 420)
    tiles['can'] = fit(trim(load('spinach.png')), 150)
    tiles['logo'] = fit(trim(logo_image(0.7)), 440)
    W, x, y, rowh, pos = 1024, 2, 2, 0, {}
    for k in sorted(tiles, key=lambda k: -tiles[k].height):
        t = tiles[k]
        if x + t.width + 2 > W:
            x, y, rowh = 2, y + rowh + 2, 0
        pos[k] = [x, y, t.width, t.height]
        x += t.width + 2
        rowh = max(rowh, t.height)
    sheet = Image.new('RGBA', (W, y + rowh + 2), (0, 0, 0, 0))
    for k, (x, y, w, h) in pos.items():
        sheet.paste(tiles[k], (x, y))
    sheet.save(os.path.join(OUT, 'atlas.webp'), 'WEBP', quality=90, method=6)
    json.dump(pos, open(os.path.join(OUT, 'atlas.json'), 'w'), separators=(',', ':'))
    print('atlas', sheet.size, len(pos))


def grad(d, box, c0, c1):
    x0, y0, x1, y1 = box
    for j in range(y0, y1):
        t = (j - y0) / max(1, y1 - y0 - 1)
        d.line((x0, j, x1, j), fill=tuple(int(a + (b - a) * t) for a, b in zip(c0, c1)) + (255,))


def cover():
    W, H = 720, 1280
    R = random.Random(9)
    im = Image.new('RGBA', (W, H))
    d = ImageDraw.Draw(im)
    grad(d, (0, 0, W, 560), (96, 178, 240), (214, 240, 255))
    sun = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sun).ellipse((520, 60, 660, 200), fill=(255, 246, 200, 230))
    im.alpha_composite(sun.filter(ImageFilter.GaussianBlur(10)))
    grad(d, (0, 540, W, H), (44, 140, 206), (10, 58, 110))
    coast = load('coast.png')
    cs = W * 1.5 / coast.width
    coast = coast.resize((int(coast.width * cs), int(coast.height * cs)), Image.LANCZOS)
    im.alpha_composite(coast, (-int(W * 0.25), 548 - coast.height))
    for k in range(70):
        y = R.randint(560, H)
        x = R.randint(0, W)
        ImageDraw.Draw(im).line((x, y, x + R.randint(12, 50), y), fill=(255, 255, 255, 70), width=2)
    # yüzen taşlar
    spots = [(90, 640, 0), (620, 610, 3), (360, 700, 4), (70, 880, 2), (650, 860, 5), (90, 1140, 1)]
    for x, y, i in spots:
        t = tile(i, 0, R.randint(130, 160)).rotate(R.randint(-20, 20), resample=Image.BICUBIC, expand=True)
        sh = Image.new('RGBA', t.size, (0, 0, 0, 0))
        sh.putalpha(t.split()[3].point(lambda v: v // 3))
        im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(6)), (x - t.width // 2 + 6, y - t.height // 2 + 10))
        im.alpha_composite(t, (x - t.width // 2, y - t.height // 2))
    can = fit(trim(load('spinach.png')), 150)
    im.alpha_composite(can, (560, 1030))
    flex = fit(trim(load('flex.png')), 640)
    im.alpha_composite(flex, ((W - flex.width) // 2 - 20, H - flex.height - 10))
    lg = logo_image(1.0)
    im.alpha_composite(lg, ((W - lg.width) // 2, 120))
    im.convert('RGB').save(os.path.join(OUT, 'cover.webp'), 'WEBP', quality=86, method=6)
    lg.save(os.path.join(SRC, 'logo.png'))
    print('cover ok')


def icon():
    c = Image.new('RGBA', (512, 512), (0, 0, 0, 0))
    hero = fit(trim(load('flex.png')), 470)
    for x, y, i in ((360, 20, 0), (395, 120, 4)):
        c.alpha_composite(tile(i, 0, 118), (x, y))
    c.alpha_composite(hero, ((512 - hero.width) // 2 - 10, 512 - hero.height - 6))
    c.save(os.path.join(OUT, 'icon.png'))
    print('icon ok')


if __name__ == '__main__':
    atlas()
    cover()
    icon()
