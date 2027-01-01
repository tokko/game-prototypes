"""Paints the shared prop atlas. Flat values and oriented brush strokes, albedo only.

usage: python atlas.py <out.webp> [out.png]
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from layout import CELLS, SIZE, STONE_HALF_WIDTH, glyph_lines

rng = np.random.default_rng(7)


def rgb(code):
    return np.array([int(code[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


def pick(colours):
    return rgb(colours[rng.integers(len(colours))])


def flat(w, h, code):
    return np.tile(rgb(code), (h, w, 1))


def stroke(img, cx, cy, length, width, angle, colour, alpha, mask=None):
    """One tapered dab with bristle streaks along its axis."""
    h, w = img.shape[:2]
    r = max(length, width) / 2 + 2
    x0, x1 = max(0, int(cx - r)), min(w, int(cx + r) + 1)
    y0, y1 = max(0, int(cy - r)), min(h, int(cy + r) + 1)
    if x1 <= x0 or y1 <= y0:
        return
    ys, xs = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    dx, dy = xs - cx, ys - cy
    c, s = math.cos(angle), math.sin(angle)
    u = (dx * c + dy * s) / (length / 2)
    v = (-dx * s + dy * c) / (width / 2)
    body = np.clip((1 - (np.abs(u) ** 2.6 + np.abs(v) ** 2.0)) * 3.0, 0, 1)
    phase = rng.uniform(0, 6.28)
    bristle = 0.78 + 0.22 * np.sign(np.sin(v * rng.uniform(7, 11) + phase))
    a = body * bristle * alpha
    if mask is not None:
        a = a * mask[y0:y1, x0:x1]
    a = a[..., None]
    img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - a) + colour * a


def scatter(img, count, colours, length, width, angle=0.0, spread=math.pi, alpha=(0.5, 0.9), mask=None, region=None):
    h, w = img.shape[:2]
    x0, y0, x1, y1 = region or (0, 0, w, h)
    for _ in range(count):
        stroke(img, rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(*length), rng.uniform(*width),
               angle + rng.uniform(-spread, spread), pick(colours), rng.uniform(*alpha), mask)


def polygon_mask(w, h, pts, wrap=False):
    mask = Image.new('L', (w, h), 0)
    draw = ImageDraw.Draw(mask)
    for off in ((-w, 0, w) if wrap else (0,)):
        draw.polygon([(x + off, y) for x, y in pts], fill=255)
    return np.asarray(mask.filter(ImageFilter.GaussianBlur(0.7)), np.float32) / 255


def lichen(img, clusters, colours, size, alpha=0.85):
    h, w = img.shape[:2]
    for _ in range(clusters):
        cx, cy = rng.uniform(0, w), rng.uniform(0, h)
        colour = pick(colours)
        for _ in range(int(rng.integers(8, 22))):
            stroke(img, cx + rng.normal(0, size * 0.55), cy + rng.normal(0, size * 0.4),
                   rng.uniform(size * 0.25, size * 0.7), rng.uniform(size * 0.2, size * 0.45),
                   rng.uniform(0, 3.14), colour * rng.uniform(0.9, 1.08), alpha)


def cracks(img, count, length, colour='#3a3444'):
    h, w = img.shape[:2]
    for _ in range(count):
        x, y = rng.uniform(0, w), rng.uniform(0, h)
        a = rng.uniform(0.6, 2.5)
        for _ in range(int(rng.integers(3, 6))):
            a += rng.uniform(-0.7, 0.7)
            step = length * rng.uniform(0.6, 1.1)
            nx, ny = x + math.cos(a) * step, y + math.sin(a) * step
            stroke(img, (x + nx) / 2, (y + ny) / 2, step * 1.35, rng.uniform(2.0, 3.2), a, rgb(colour), 0.85)
            x, y = nx, ny


def masonry(w, h):
    img = flat(w, h, '#4a4352')
    scatter(img, 900, ['#3b3546', '#544b58', '#463f4c'], (8, 24), (3, 9))
    y = -4.0
    while y < h:
        course = rng.uniform(48, 74)
        x = rng.uniform(-60, 0)
        start = x
        while x < start + w - 1:
            width = rng.uniform(62, 158)
            if start + w - (x + width) < 62:
                width = start + w - x
            g = 2.6
            jit = lambda: rng.uniform(-3.2, 3.2)
            pts = [(x + g + jit(), y + g + jit()), (x + width * 0.5, y + g + jit() * 0.7),
                   (x + width - g + jit(), y + g + jit()), (x + width - g + jit(), y + course - g + jit()),
                   (x + width * 0.45, y + course - g + jit() * 0.7), (x + g + jit(), y + course - g + jit())]
            mask = polygon_mask(w, h, pts, wrap=True)
            base = pick(['#8a8490', '#7d7682', '#938a8c', '#736c7c', '#878088', '#7a7680'])
            img[:] = img * (1 - mask[..., None]) + base * mask[..., None]
            for off in (-w, 0, w):
                bx = x + off
                if bx > w or bx + width < 0:
                    continue
                region = (bx, y, bx + width, y + course)
                tones = [base * 1.12, base * 0.9, base * 1.02, base * np.array([1.08, 1.0, 0.92])]
                for _ in range(int(width * course / 420)):
                    stroke(img, rng.uniform(region[0], region[2]), rng.uniform(region[1], region[3]),
                           rng.uniform(16, 42), rng.uniform(5, 13), rng.uniform(-0.5, 0.25),
                           np.clip(tones[rng.integers(4)], 0, 255), rng.uniform(0.45, 0.85), mask)
                stroke(img, bx + width * 0.48, y + 6, width * 0.95, 8, rng.uniform(-0.03, 0.03),
                       np.clip(base * 1.3 + 8, 0, 255), 0.8, mask)
                stroke(img, bx + width * 0.52, y + course - 6, width * 0.95, 10, rng.uniform(-0.03, 0.03),
                       base * np.array([0.64, 0.6, 0.72]), 0.75, mask)
            x += width
        y += course
    lichen(img, 16, ['#a8a070', '#958f6a', '#b4a878'], 14, 0.7)
    lichen(img, 10, ['#5e6a3a', '#6c7240'], 17, 0.6)
    cracks(img, 9, 13)
    return img


def stone(w, h, base, tones, shadow, light):
    img = flat(w, h, base)
    scatter(img, 70, tones, (50, 110), (20, 48), -0.3, 0.7, (0.6, 0.95))
    scatter(img, 260, tones + [shadow], (16, 46), (6, 16), -0.3, 0.9, (0.35, 0.8))
    scatter(img, 90, [light], (10, 30), (2, 5), -0.35, 0.4, (0.5, 0.85))
    return img


def rock(w, h):
    img = flat(w, h, '#77717d')
    scatter(img, 60, ['#847e8a', '#6c6775', '#7f7a80', '#736d7a'], (60, 120), (28, 56), -0.3, 0.7, (0.6, 0.95))
    scatter(img, 120, ['#8a8590', '#676270', '#7c7682'], (20, 50), (8, 18), -0.3, 0.7, (0.3, 0.7))
    scatter(img, 40, ['#99929a'], (12, 30), (2, 5), -0.35, 0.4, (0.4, 0.7))
    lichen(img, 9, ['#a8a070', '#b0a468'], 12, 0.8)
    lichen(img, 7, ['#b9b4ae', '#a7a5a8'], 8, 0.7)
    cracks(img, 6, 14, '#46414f')
    return img


def moss(w, h):
    img = rock(w, h)
    lichen(img, 30, ['#5e6a3a', '#6e7442', '#4e5a36'], 22, 0.9)
    lichen(img, 14, ['#8a8448', '#a8a070'], 9, 0.8)
    return img


def wood(w, h):
    img = flat(w, h, '#6a5044')
    plank = w / 8
    for i in range(8):
        base = pick(['#6b4a3a', '#765848', '#5c4339', '#7a6253', '#66524a'])
        x0, x1 = i * plank, (i + 1) * plank
        mask = polygon_mask(w, h, [(x0 + 1, 0), (x1 - 1, 0), (x1 - 1, h), (x0 + 1, h)])
        img[:] = img * (1 - mask[..., None]) + base * mask[..., None]
        scatter(img, 26, ['#8a6a54', '#54403a', '#9a7e68'], (30, 90), (2, 6), math.pi / 2, 0.05, (0.4, 0.8), mask,
                (x0, 0, x1, h))
        stroke(img, x0 + 2.5, h / 2, h * 1.2, 4, math.pi / 2, rgb('#9a8072'), 0.6)
        stroke(img, x0 + 0.5, h / 2, h * 1.2, 4, math.pi / 2, rgb('#2e2430'), 0.95)
        for y in (h * 0.12, h * 0.86):
            stroke(img, x0 + plank / 2, y + rng.uniform(-6, 6), 6, 6, 0, rgb('#33292e'), 0.9)
    return img


def bark(w, h):
    img = flat(w, h, '#453638')
    scatter(img, 260, ['#3a2e2c', '#5a4644', '#2c2430', '#4a3a3a'], (40, 110), (6, 15), math.pi / 2, 0.18, (0.6, 0.95))
    scatter(img, 60, ['#6a5654', '#74605e'], (30, 70), (3, 6), math.pi / 2, 0.15, (0.5, 0.8))
    scatter(img, 50, ['#241c28'], (20, 50), (3, 6), math.pi / 2, 0.2, (0.8, 0.95))
    lichen(img, 6, ['#8a8460'], 8, 0.5)
    return img


def canvas(w, h):
    img = flat(w, h, '#b39a7c')
    scatter(img, 90, ['#c2aa88', '#a58c72', '#cfbc9a', '#9a8270'], (60, 140), (18, 44), math.pi / 2, 0.25, (0.5, 0.85))
    scatter(img, 260, ['#c8b292', '#8e7868', '#bca484'], (14, 50), (3, 9), math.pi / 2, 0.35, (0.35, 0.7))
    for x in (w * 0.17, w * 0.5, w * 0.83):
        stroke(img, x, h / 2, h * 1.25, 5, math.pi / 2, rgb('#6e5a52'), 0.8)
        for y in range(6, h, 15):
            stroke(img, x + 6, y, 9, 3, 0.35, rgb('#5a4646'), 0.75)
    scatter(img, 26, ['#7a6058', '#6a5652'], (14, 40), (8, 18), 1.4, 1.2, (0.25, 0.55))
    scatter(img, 60, ['#8a7260', '#7e685a'], (30, 90), (14, 28), 0, 0.2, (0.2, 0.4), region=(0, h * 0.84, w, h))
    return img


def cloth(w, h, base='#8e1f2b'):
    img = flat(w, h, base)
    scatter(img, int(w * h / 420), ['#a32a34', '#7a1826', '#8e1f2b', '#681422'], (26, 70), (6, 16), math.pi / 2, 0.2, (0.5, 0.9))
    scatter(img, int(w * h / 1400), ['#b8404a'], (10, 30), (2, 5), math.pi / 2, 0.2, (0.5, 0.8))
    return img


def banner(w, h):
    img = cloth(w, h)
    for x, tone in ((w * 0.22, '#4a0f1a'), (w * 0.63, '#4a0f1a'), (w * 0.84, '#b23a42'), (w * 0.40, '#a8303a')):
        stroke(img, x, h * 0.55, h * 1.05, w * 0.13, math.pi / 2 + rng.uniform(-0.03, 0.03), rgb(tone), 0.7)
    for x in (6, w - 7):
        stroke(img, x, h / 2, h * 1.15, 9, math.pi / 2, rgb('#2e0a14'), 0.95)
    stroke(img, w / 2, 16, w * 1.1, 9, 0, rgb('#cfc6b0'), 0.85)
    stroke(img, w / 2, 30, w * 1.1, 5, 0, rgb('#4a0f1a'), 0.9)
    # The Ashen emblem: a spoked wheel with eight spokes, drawn in metres because the axes differ.
    cx, cy, s = w / 2, h * 0.34, 4
    px_x, px_y = w / CELLS['banner'][4], h / CELLS['banner'][5]
    emblem = Image.new('L', (w * s, h * s), 0)
    draw = ImageDraw.Draw(emblem)

    def at(x, y):
        return ((cx + x * px_x) * s, (cy - y * px_y) * s)

    def circle(radius, width):
        pts = [at(radius * math.cos(i / 48 * 2 * math.pi), radius * math.sin(i / 48 * 2 * math.pi)) for i in range(50)]
        draw.line(pts, fill=255, width=int(width * s), joint='curve')

    circle(0.86, 6.5)
    circle(0.26, 5.0)
    for i in range(8):
        a = i / 8 * 2 * math.pi
        dx, dy = math.cos(a), math.sin(a)
        draw.polygon([at(0.26 * dx - 0.07 * dy, 0.26 * dy + 0.07 * dx), at(1.14 * dx, 1.14 * dy),
                      at(0.26 * dx + 0.07 * dy, 0.26 * dy - 0.07 * dx)], fill=255)
        draw.line([at(0.26 * dx, 0.26 * dy), at(0.9 * dx, 0.9 * dy)], fill=255, width=4 * s)
    mask = np.asarray(emblem.resize((w, h), Image.LANCZOS), np.float32) / 255
    paint = flat(w, h, '#d8ceb6')
    scatter(paint, 160, ['#cfc6b0', '#bfb299', '#e6dec6'], (10, 24), (3, 7), math.pi / 2, 0.3, (0.6, 0.9))
    img[:] = img * (1 - mask[..., None]) + paint * mask[..., None]
    scatter(img, 70, ['#4a0f1a', '#2e1a24'], (6, 16), (2, 5), math.pi / 2, 0.4, (0.35, 0.7), region=(0, h * 0.62, w, h))
    return img


def patch(w, h):
    img = canvas(w, h)
    mask = polygon_mask(w, h, [(8, 26), (w * 0.35, 8), (w * 0.62, 18), (w - 10, 10), (w - 16, h * 0.55),
                               (w - 8, h - 24), (w * 0.45, h - 8), (14, h - 26), (22, h * 0.5)])
    red = cloth(w, h, '#7a2a30')
    img[:] = img * (1 - mask[..., None]) + red * mask[..., None]
    for y in range(20, h - 20, 13):
        stroke(img, 16, y, 12, 3, 0.3, rgb('#d8ceb6'), 0.8)
        stroke(img, w - 14, y, 12, 3, -0.3, rgb('#d8ceb6'), 0.8)
    return img


def rope(w, h):
    img = flat(w, h, '#8a7058')
    for i in range(-8, 16):
        stroke(img, i * 16 + 8, h / 2, h * 1.6, 8, 1.05, pick(['#a88c6c', '#6a5444', '#bca282']), 0.9)
    return img


def metal(w, h, base, tones, rust, light, rust_count):
    img = flat(w, h, base)
    scatter(img, 110, tones, (20, 60), (5, 16), math.pi / 2, 0.25, (0.5, 0.9))
    lichen(img, rust_count, rust, 8, 0.75)
    scatter(img, 36, [light], (10, 32), (2, 3.5), math.pi / 2, 0.15, (0.6, 0.95))
    return img


def ash(w, h):
    img = flat(w, h, '#3a3440')
    scatter(img, 220, ['#4a4450', '#2a2630', '#5a5258', '#1f1b1e'], (10, 36), (4, 12), alpha=(0.5, 0.9))
    return img


def glow(w, h):
    img = flat(w, h, '#efe6cc')
    scatter(img, 90, ['#fff6dc', '#e6dcc4', '#f6ead0', '#ddd6cc'], (20, 60), (8, 20), math.pi / 2, 0.3, (0.5, 0.9))
    return img


def waystone(w, h):
    img = stone(w, h, '#746e7c', ['#868090', '#686272', '#7e7880', '#5e5a68'], '#48444f', '#a29aa0')
    scatter(img, 40, ['#8c8692', '#645e6e'], (60, 130), (8, 18), math.pi / 2, 0.15, (0.4, 0.8))
    lichen(img, 8, ['#a8a070', '#b0a468'], 11, 0.75)
    lichen(img, 12, ['#5e6a3a', '#6c7240'], 13, 0.8)
    scatter(img, 40, ['#4a4640', '#56603a'], (16, 40), (8, 18), 0, 0.5, (0.5, 0.85), region=(0, h * 0.82, w, h))
    px_x, px_z = w / (2 * STONE_HALF_WIDTH), h / CELLS['waystone'][5]
    for line in glyph_lines():
        pts = [(w / 2 + x * px_x, h - z * px_z) for x, z in line]
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            angle, length = math.atan2(by - ay, bx - ax), math.hypot(bx - ax, by - ay)
            mx, my = (ax + bx) / 2, (ay + by) / 2
            stroke(img, mx + 1.5, my + 3.5, length * 1.5 + 5, 9, angle, rgb('#aaa2a8'), 0.8)
            stroke(img, mx, my, length * 1.5 + 5, 11, angle, rgb('#2c2636'), 0.97)
    return img


def main():
    out = Path(sys.argv[1])
    painters = {
        'masonry': masonry,
        'stone': lambda w, h: stone(w, h, '#807984', ['#8a8590', '#726c7a', '#8c8488', '#68626e'], '#4e4858', '#aca4a6'),
        'rock': rock,
        'moss': moss,
        'capstone': lambda w, h: stone(w, h, '#625c6c', ['#6a6474', '#5a5466', '#676070', '#5e5a66'], '#4c4658', '#807884'),
        'waystone': waystone,
        'wood': wood,
        'bark': bark,
        'canvas': canvas,
        'banner': banner,
        'crimson': cloth,
        'rope': rope,
        'iron': lambda w, h: metal(w, h, '#453e48', ['#524a54', '#383240', '#4e444c'], ['#6b4a3a', '#7a5240'], '#706878', 9),
        'rust': lambda w, h: metal(w, h, '#5a4038', ['#6b4a3a', '#4a343a', '#76503c'], ['#8a5a3a', '#3e3038'], '#a88a78', 16),
        'bronze': lambda w, h: metal(w, h, '#5e4a36', ['#6e5638', '#4c3a2e', '#7a6040'], ['#4e6a5a', '#3e564c'], '#a88c5c', 12),
        'ash': ash,
        'glow': glow,
        'patch': patch,
    }
    atlas = Image.new('RGB', (SIZE, SIZE), (90, 84, 96))
    for name, (x, y, w, h, _, _) in CELLS.items():
        img = painters[name](w, h)
        atlas.paste(Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)), (x, y))
    atlas.save(out, 'WEBP', quality=86, method=6)
    if len(sys.argv) > 2:
        atlas.save(sys.argv[2])
    print('atlas', out, out.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
