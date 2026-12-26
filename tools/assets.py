#!/usr/bin/env python3
"""Pack the generated transparent object & character sheets into the offline atlas.
Python/Pillow only. Source sheets are never replaced with procedural artwork.
"""
import json, os, random
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC = os.path.join(ROOT, 'assets', 'src')
OUT = os.path.join(ROOT, 'assets')


def load(name):
    return Image.open(os.path.join(SRC, name)).convert('RGBA')


def trim(im, cut=28):
    a = im.getchannel('A').point(lambda v: 0 if v < cut else v)
    im.putalpha(a)
    box = a.getbbox()
    if not box:
        raise ValueError('Empty sprite')
    return im.crop(box)


def fit(im, m):
    s = min(1, m / max(im.size))
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)


def square(im, size=192, pad=8, bottom=False):
    im = fit(im, size - 2 * pad)
    out = Image.new('RGBA', (size, size))
    out.alpha_composite(im, ((size-im.width)//2, size-pad-im.height if bottom else (size-im.height)//2))
    return out


OBJECTS = ['anchor','helm','shell','ring','star','fish','keg','can',
           'crate1','crate2','weed1','weed2','chain','wave','burst','sparkle']
CHARACTERS = ['hero','happy','wink','sad','pop','celebrate']


def split_sheet(name, ids, xs, ys):
    im = load(name)
    assert im.getchannel('A').histogram()[0] > im.width * im.height * 0.06, name + ': no real transparent background'
    result = {}
    w, h = im.size
    for i, key in enumerate(ids):
        r, c = divmod(i, len(xs)-1)
        cell = im.crop((round(xs[c]*w),round(ys[r]*h),round(xs[c+1]*w),round(ys[r+1]*h)))
        result[key] = trim(cell)
    return result


@lru_cache(maxsize=1)
def objects():
    # Boundaries follow the actual transparent gutters between generated assets.
    sprites = split_sheet('generated-objects.png', OBJECTS,
        [0,315/1254,632/1254,937/1254,1], [0,328/1254,632/1254,925/1254,1])
    return {k: square(im, pad=5 if k in ('chain','weed1','weed2','crate1','crate2','wave') else 8,
                      bottom=k in ('weed1','weed2')) for k, im in sprites.items()}


@lru_cache(maxsize=1)
def characters():
    sprites = split_sheet('generated-characters.png', CHARACTERS, [0,1/3,2/3,1], [0,1/2,1])
    sizes = {'hero':420,'celebrate':300,'happy':270,'wink':270,'sad':270,'pop':160}
    return {k: fit(im, sizes[k]) for k, im in sprites.items()}


def tile(i, k=0, size=160):
    return objects()[OBJECTS[i]].resize((size,size),Image.LANCZOS)


def logo_image():
    return load('logo.png')


# Generated UI/power/map/effect sheets use measured transparent gutters, not guessed crops.
EXTRA_SHEETS = {
    'power': (['powerPunch','powerRow','powerCol','powerBomb','powerColor','powerShuffle','powerMoves','powerGift','powerAd'], [0,423,833,1254], [0,407,825,1254]),
    'ui': (['uiPause','uiSpeaker','uiMuted','uiFullscreen','uiBack','uiClose','uiLock','uiStar','uiStarEmpty'], [0,428,820,1254], [0,420,812,1254]),
    'map': (['mapIsland','mapRock','mapBuoy','mapBoat','mapGull','mapWave','mapChest','mapMarker','mapCurrent'], [0,514,1000,1536], [0,334,650,1024]),
    'panels': (['panelModal','panelRibbon','panelInfo','panelDrawer','panelMoves','panelGoal','panelTrack','panelFill','buttonRow'], [0,419,835,1254], [0,413,860,1254]),
    'effects': (['fxBeam','fxRing','fxLightning','fxWood','fxChain','fxLeaf','fxConfetti','fxBubble','fxSplash'], [0,417,830,1254], [0,427,827,1254]),
}

def extra_sprites():
    out = {}
    for name, (ids, xs, ys) in EXTRA_SHEETS.items():
        im = load('generated-' + name + '.png')
        assert im.getchannel('A').histogram()[0] > im.width*im.height*0.35, name + ': transparency missing'
        cells = split_sheet('generated-' + name + '.png', ids,
                            [x/im.width for x in xs], [y/im.height for y in ys])
        for k, cell in cells.items():
            if k == 'buttonRow':
                # The last cell intentionally has four adjacent matching button skins.
                for i, color in enumerate(('green','gold','blue','red')):
                    button = trim(cell.crop((round(i*cell.width/4),0,round((i+1)*cell.width/4),cell.height)))
                    out['btn_'+color] = fit(button, 140)
            else:
                limit = 420 if k in ('panelModal','panelDrawer','panelInfo') else 320 if name == 'panels' else 240 if name == 'effects' else 192
                out[k] = fit(cell, limit)
    return out

def outfits():
    ids = [f'outfit_{name}_{pose}' for name in ('captain','fisher','spinach') for pose in ('happy','sad','celebrate')]
    cells = split_sheet('generated-outfits.png', ids, [0,428/1254,815/1254,1], [0,413/1254,831/1254,1])
    return {k:fit(im,350) for k,im in cells.items()}

def atlas():
    sprites = {**objects(), **characters(), **extra_sprites(), **outfits(), 'logo':fit(trim(logo_image()),440)}
    W, pad, x, y, rowh, pos = 2048, 4, 4, 4, 0, {}
    for k in sorted(sprites, key=lambda k: -sprites[k].height):
        t = sprites[k]
        if x+t.width+pad > W:
            x,y,rowh=pad,y+rowh+pad,0
        pos[k] = [x,y,t.width,t.height]
        x += t.width+pad
        rowh=max(rowh,t.height)
    sheet = Image.new('RGBA',(W,y+rowh+pad))
    for k,(x,y,w,h) in pos.items():
        sheet.alpha_composite(sprites[k],(x,y))
    sheet.save(os.path.join(OUT,'atlas.webp'),'WEBP',quality=94,method=6)
    with open(os.path.join(OUT,'atlas.json'),'w') as f:
        json.dump(pos,f,separators=(',',':'))
    print('atlas',sheet.size,len(pos))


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
    can = fit(trim(objects()['can']), 150)
    im.alpha_composite(can, (560, 1030))
    flex = trim(split_sheet('generated-characters.png', CHARACTERS, [0,1/3,2/3,1], [0,1/2,1])['hero'])
    flex = flex.resize((620, round(flex.height * 620 / flex.width)), Image.LANCZOS)
    im.alpha_composite(flex, ((W - flex.width) // 2 - 20, H - flex.height - 10))
    lg = logo_image()
    im.alpha_composite(lg, ((W - lg.width) // 2, 120))
    im.convert('RGB').save(os.path.join(OUT, 'cover.webp'), 'WEBP', quality=86, method=6)
    print('cover ok')


def icon():
    c = Image.new('RGBA', (512, 512), (0, 0, 0, 0))
    hero = fit(trim(split_sheet('generated-characters.png', CHARACTERS, [0,1/3,2/3,1], [0,1/2,1])['hero']), 470)
    for x, y, i in ((360, 20, 0), (395, 120, 4)):
        c.alpha_composite(tile(i, 0, 118), (x, y))
    c.alpha_composite(hero, ((512 - hero.width) // 2 - 10, 512 - hero.height - 6))
    c.save(os.path.join(OUT, 'icon.png'))
    print('icon ok')


if __name__ == '__main__':
    atlas()
    cover()
    icon()
