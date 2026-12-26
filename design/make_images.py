"""Generates the hotel's coastal imagery (no stock photos). Run: python3 design/make_images.py"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
rng = np.random.default_rng(5)

def grain(im, amt=5):
    a = np.asarray(im).astype(np.int16); a += rng.integers(-amt, amt + 1, a.shape[:2])[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def vgrad(w, h, stops):
    ys = np.linspace(0, 1, h); out = np.zeros((h, 3))
    for i in range(3): out[:, i] = np.interp(ys, [s[0] for s in stops], [s[1][i] for s in stops])
    return Image.fromarray(np.repeat(out[:, None, :], w, axis=1).astype(np.uint8))

def landscape(W, H, sky, sea, sand, house=True, path='x.jpg', sun=(0.72, 0.30)):
    im = vgrad(W, H, [(0, sky[0]), (.55, sky[1]), (.56, sea[0]), (.7, sea[1]), (1, sand)])
    d = ImageDraw.Draw(im, 'RGBA')
    sx, sy = W * sun[0], H * sun[1]
    for r, a in [(220, 30), (130, 60), (60, 255)]:
        d.ellipse([sx - r, sy - r, sx + r, sy + r], fill=(255, 244, 222, a))
    for i in range(12):  # light on water
        y = H * .58 + i * 9; w = 160 - i * 10
        d.line([(sx - w, y), (sx + w, y)], fill=(255, 240, 210, 90), width=3)
    # dunes
    pts = [(0, H)] + [(x, H * .74 - 60 * np.sin(x / W * 3.2) - 30 * np.sin(x / W * 9)) for x in range(0, W + 20, 20)] + [(W, H)]
    d.polygon(pts, fill=sand + (255,))
    pts2 = [(0, H)] + [(x, H * .86 - 40 * np.sin(x / W * 4 + 1)) for x in range(0, W + 20, 20)] + [(W, H)]
    d.polygon(pts2, fill=tuple(max(0, c - 22) for c in sand) + (255,))
    for _ in range(900):  # marram grass
        x = rng.uniform(0, W); base = H * .74 - 60 * np.sin(x / W * 3.2) - 30 * np.sin(x / W * 9) + rng.uniform(0, 40)
        h = rng.uniform(18, 60); lean = rng.uniform(-14, 14)
        d.line([(x, base), (x + lean, base - h)], fill=(110, 120, 80, 160), width=2)
    if house:
        hx, hy = W * .56, H * .64
        d.rectangle([hx, hy - 70, hx + 190, hy + 10], fill=(246, 243, 236, 255))
        d.polygon([(hx - 12, hy - 70), (hx + 95, hy - 140), (hx + 202, hy - 70)], fill=(52, 66, 78, 255))
        d.rectangle([hx + 150, hy - 150, hx + 168, hy - 110], fill=(52, 66, 78, 255))
        for wx in (hx + 24, hx + 82, hx + 140):
            d.rectangle([wx, hy - 50, wx + 26, hy - 18], fill=(255, 214, 150, 255))
    im = grain(im.filter(ImageFilter.GaussianBlur(0.8)))
    im.save(path, quality=86)

landscape(1800, 1100, [(150, 186, 204), (236, 214, 190)], [(120, 160, 170), (92, 128, 136)], (222, 206, 178), True, 'public/img/hero.jpg')
landscape(1200, 900, [(64, 74, 110), (232, 160, 120)], [(70, 84, 110), (50, 62, 84)], (180, 156, 128), False, 'public/img/dusk.jpg', (0.4, 0.5))

def room(path, wall, floor, bed, accent, seaview=True, extra=None):
    W, H = 1200, 900
    im = vgrad(W, H, [(0, wall), (.68, tuple(max(0, c - 14) for c in wall)), (.69, floor), (1, tuple(max(0, c - 30) for c in floor))])
    d = ImageDraw.Draw(im, 'RGBA')
    # window with view
    wx0, wy0, wx1, wy1 = 640, 120, 1040, 500
    view = vgrad(wx1 - wx0, wy1 - wy0, [(0, (170, 200, 214)), (.55, (230, 220, 200)), (.56, (110, 150, 160) if seaview else (130, 150, 110)), (1, (90, 130, 138) if seaview else (110, 130, 92))])
    im.paste(view, (wx0, wy0)); d = ImageDraw.Draw(im, 'RGBA')
    d.rectangle([wx0, wy0, wx1, wy1], outline=(250, 248, 242), width=14)
    d.line([(wx0 + 200, wy0), (wx0 + 200, wy1)], fill=(250, 248, 242), width=8)
    d.polygon([(wx0 - 70, wy0 - 20), (wx0 + 10, wy0 - 20), (wx0 - 10, wy1 + 120), (wx0 - 90, wy1 + 120)], fill=accent + (200,))  # curtain
    # bed
    d.rectangle([90, 470, 620, 520], fill=tuple(max(0, c - 40) for c in bed))
    d.rounded_rectangle([60, 420, 640, 700], 24, fill=bed)
    d.rounded_rectangle([60, 520, 640, 700], 24, fill=tuple(max(0, c - 18) for c in bed))
    d.rounded_rectangle([110, 440, 300, 500], 20, fill=(252, 250, 246)); d.rounded_rectangle([340, 440, 530, 500], 20, fill=(252, 250, 246))
    d.rectangle([60, 600, 640, 640], fill=accent + (255,))
    d.rectangle([40, 360, 660, 430], fill=tuple(max(0, c - 50) for c in wall))  # headboard
    # side table + lamp
    d.rectangle([680, 600, 780, 700], fill=(150, 116, 86))
    d.polygon([(700, 520), (760, 520), (775, 570), (685, 570)], fill=(250, 238, 214)); d.line([(730, 570), (730, 600)], fill=(80, 70, 60), width=4)
    if extra == 'bath':
        d.rounded_rectangle([820, 600, 1140, 720], 60, fill=(250, 250, 248)); d.ellipse([1080, 560, 1110, 590], fill=(180, 180, 175))
    if extra == 'fire':
        d.rectangle([860, 520, 1100, 720], fill=(120, 110, 100)); d.rectangle([900, 580, 1060, 720], fill=(30, 26, 22))
        d.polygon([(950, 720), (980, 640), (1000, 690), (1020, 620), (1040, 720)], fill=(240, 150, 60))
    im = grain(im.filter(ImageFilter.GaussianBlur(1.0)))
    im.save(path, quality=86)

room('public/img/room-dune.jpg', (232, 224, 210), (196, 170, 140), (240, 236, 228), (122, 150, 140))
room('public/img/room-harbour.jpg', (206, 218, 222), (180, 150, 120), (246, 244, 238), (40, 64, 86))
room('public/img/room-marsh.jpg', (214, 220, 200), (170, 140, 110), (238, 232, 220), (130, 140, 90), False)
room('public/img/room-loft.jpg', (238, 230, 218), (160, 128, 98), (232, 226, 214), (180, 110, 80), True, 'bath')
room('public/img/room-lighthouse.jpg', (40, 56, 72), (150, 120, 92), (238, 234, 226), (200, 160, 90), True, 'fire')
room('public/img/room-garden.jpg', (226, 214, 196), (176, 146, 112), (244, 240, 230), (150, 120, 160), False, 'bath')
print('ok')
