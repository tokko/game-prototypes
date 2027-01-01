"""The four party portraits: heads from the character sheets, relit, regraded and painted over as one set.

Composed for the round frame of the HUD: everything that matters stays inside the inscribed circle.
"""
import cv2
import numpy as np

import brush
from canvas import load, ramp, rgb

P = 1024                      # working size; stored at 512
VIOLET, INK = '#2A2140', '#120D1E'
KEY = np.array([-0.62, -0.78])            # light from the upper left
PASSES = [dict(w=11, len=90, limit=0.4, blur=0.3, streak=0.2, vary=0.06), dict(w=5.5, len=60, thresh=0.07, limit=0.3, blur=0.3, vary=0.06),
          dict(w=2.8, len=40, thresh=0.08, limit=0.22, dry=0.2, vary=0.05), dict(w=1.5, len=26, thresh=0.09, limit=0.2, dry=0.1, vary=0.03)]


def soft(a, r):
    return cv2.GaussianBlur(a, (0, 0), r)


def grey(col):
    return col @ np.array([.3, .59, .11], np.float32)


def put(col, a, x, y, height, turn=0.0):
    """Place a cutout: its centre and height as shares of the picture."""
    h, w = a.shape
    k = height * P / h
    m = cv2.getRotationMatrix2D((w / 2, h / 2), -turn, k)
    m[:, 2] += np.array([x * P - w / 2, y * P - h / 2])
    pre = np.dstack([col * a[..., None], a]).astype(np.float32)
    out = np.clip(cv2.warpAffine(pre, m, (P, P), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC), 0, 1)
    al = out[..., 3]
    return np.clip(out[..., :3] / np.maximum(al, 1e-3)[..., None], 0, 1) * (al > 0.004)[..., None], al


def over(base, layer):
    (c0, a0), (c1, a1) = base, layer
    a = a1 + a0 * (1 - a1)
    return (c1 * a1[..., None] + c0 * (a0 * (1 - a1))[..., None]) / np.maximum(a, 1e-3)[..., None], a


def fill_out(col, a):
    """Spread the edge colour outwards so that blurs and strokes have no fringe."""
    out = (a < 0.7).astype(np.uint8)
    _, lab = cv2.distanceTransformWithLabels(out, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    table = np.zeros((lab.max() + 1, 3), np.float32)
    table[lab[out == 0]] = col[out == 0]
    return table[lab]


def relight(col, a, warm='#FFE6C4', shade='#5B4A86', low=0.42, high=1.32, form=90, detail=0.5):
    """Give every head the same light: warm key from the upper left, violet shadow at the lower right."""
    d = cv2.distanceTransform((a > 0.5).astype(np.uint8), cv2.DIST_L2, 5)
    h = soft(np.sqrt(np.clip(d / form, 0, 1)) * form, 14)
    gy, gx = np.gradient(h)
    g = soft(grey(col), 3) * 46 * detail
    dy, dx = np.gradient(g)
    n = np.stack([-(gx + dx), -(gy + dy)], -1)
    n /= np.sqrt((n ** 2).sum(-1) + 1.0)[..., None]
    y, x = np.mgrid[0:P, 0:P] / P
    k = 0.52 + 0.55 * (n @ KEY) + 0.22 * (0.62 - y) + 0.12 * (0.5 - x)
    k = np.clip(soft(k.astype(np.float32), 2.0), 0, 1)
    light = ramp([(0, rgb(shade) * low * 1.9), (0.45, np.array([0.82, 0.78, 0.86])), (1, rgb(warm) * high)], k)
    return np.clip(col * light, 0, 1)


def rim(a, direction, width):
    """Thin light on the edges that face `direction`."""
    s = soft(a, width)
    gy, gx = np.gradient(s)
    d = np.asarray(direction, float) / np.linalg.norm(direction)
    e = np.clip(-(gx * d[0] + gy * d[1]) * width * 2.6, 0, 1)
    return e * a


def backdrop(rng, light=(0.42, 0.40), tint='#40325C'):
    y, x = np.mgrid[0:P, 0:P] / P
    r = np.hypot(x - light[0], y - light[1])
    v = np.clip(1.1 - r * 1.55, 0, 1) + (brush.noise((P, P), 150, rng) - 0.5) * 0.25
    col = ramp([(0, INK), (0.45, VIOLET), (1, tint)], np.clip(v, 0, 1))
    angle = 0.8 + (brush.noise((P, P), 260, rng) - 0.5) * 2.0
    big = [dict(w=34, len=260, limit=9, vary=0.30, streak=0.5, dry=0.6), dict(w=17, len=180, limit=9, vary=0.30, streak=0.5, dry=0.7, density=0.7)]
    return brush.paint(col, np.ones((P, P), np.float32), angle, rng, big, relief=0.25)


def finish(rng, col, a, keep, ground, relief=0.32):
    """Paint the head stroke by stroke; `keep` (0..1) saves the drawing of eyes, nose and mouth."""
    col = fill_out(col, a)
    clip = np.clip(soft(a, 2) * 3, 0, 1)
    painted = brush.paint(col, clip, brush.flow(col, 5.0), rng, [dict(p, wobble=0.35) for p in PASSES], relief=relief)
    k = (0.75 * keep)[..., None]
    painted = painted * (1 - k) + col * k
    shadow = soft(np.roll(a, (14, 14), (0, 1)), 26)[..., None] * 0.45
    out = ground * (1 - shadow) + rgb(INK) * shadow
    out = out * (1 - a[..., None]) + painted * a[..., None]
    y, x = np.mgrid[0:P, 0:P] / P
    v = np.clip((np.hypot(x - 0.5, y - 0.46) - 0.40) / 0.34, 0, 1)[..., None] * 0.62
    return out * (1 - v) + rgb(INK) * v


def spots(points):
    """Mask of soft discs (x, y, r) in shares of the picture."""
    y, x = np.mgrid[0:P, 0:P] / P
    m = np.zeros((P, P))
    for px, py, r in points:
        m = np.maximum(m, np.clip(1.6 - 1.6 * np.hypot(x - px, y - py) / r, 0, 1))
    return np.clip(m, 0, 1)


def where(size, x, y, height, turn=0.0):
    """Map a pixel of a cutout to its place in the picture, matching put()."""
    w, h = size
    k = height / h
    c, s = np.cos(np.radians(turn)), np.sin(np.radians(turn))
    def f(px, py):
        dx, dy = (px - w / 2) * k, (py - h / 2) * k
        return x + dx * c - dy * s, y + dx * s + dy * c
    return f


def sharpen(img, size=512):
    small = cv2.resize(np.clip(img, 0, 1).astype(np.float32), (size, size), interpolation=cv2.INTER_AREA)
    return np.clip(small + 0.35 * (small - cv2.GaussianBlur(small, (0, 0), 1.0)), 0, 1)


VARN = (0.485, 0.56, 1.01)
VARN_EYES = [(717, 394, 38, 26), (893, 397, 20, 24)]


def varn_marks(col, a):
    """Masks of the veins and the irises in the cut-out. Both are the only reddish things on the sheet beside the nose."""
    h, w = a.shape
    y, x = np.mgrid[0:h, 0:w]
    red = (col[..., 0] - col[..., 1]) * (a > 0.95)
    iris, free = np.zeros((h, w), np.float32), (x > 0.40 * w) & (y > 0.17 * h) & (y < 0.60 * h) & (np.hypot((x - 955) / 80, (y - 565) / 85) > 1)
    for ex, ey, rx, ry in VARN_EYES:
        d = np.hypot((x - ex) / rx, (y - ey) / ry)
        iris = np.maximum(iris, np.clip((1 - d) * 5, 0, 1) * np.clip((red - 0.06) * 12, 0, 1))
        free &= d > 1.5
    line = np.clip((soft(red, 2.0) - soft(red, 14)) / 0.028 - 0.35, 0, 1) * free
    joined = cv2.dilate((line > 0.3).astype(np.uint8), np.ones((5, 5), np.uint8))
    n, lab, stat, _ = cv2.connectedComponentsWithStats(joined)
    long = np.isin(lab, 1 + np.flatnonzero(stat[1:, 4] > 1100))
    return soft((line ** 1.5 * long).astype(np.float32), 0.8), soft(iris.astype(np.float32), 1.0)


def varn():
    rng = np.random.default_rng(11)
    col, a = load('varn')
    h, w = a.shape
    y, x = np.mgrid[0:h, 0:w]
    veins, iris = varn_marks(col, a)
    v = grey(col)
    v = v + (soft(v, 9) + 0.02 - v) * np.clip(soft(veins, 2) * 1.5, 0, 1)     # plain fur below the veins; they are drawn at the end
    v = np.where(np.hypot((x - 955) / 70, (y - 565) / 75) < 1, v * 0.72, v)
    lo, hi = np.percentile(v[a > 0.5], [1, 98])
    v = np.clip((v - lo) / (hi - lo), 0, 1) ** 1.05
    fur = ramp([(0, '#3E3A4E'), (0.35, '#8E8996'), (0.7, '#CBC7CB'), (1, '#F4F1EC')], v)
    fur = fur + (ramp([(0, '#5C6474'), (0.5, '#C9D2DE'), (1, '#FFFFFF')], np.clip(v * 1.15, 0, 1)) - fur) * iris[..., None]
    head = put(fur, a, *VARN)
    lower = np.clip((np.arange(h) / h - 0.66) * 14, 0, 1)[:, None]
    ruff = put(fur * 0.7, a * lower, 0.49, 0.42, 1.38)
    col, al = over(ruff, head)
    col = relight(col, al, high=1.18, low=0.5)
    at = where((w, h), *VARN)
    keep = spots([(*at(717, 394), 0.065), (*at(893, 397), 0.04), (*at(955, 565), 0.09), (*at(860, 660), 0.10)])
    edge = rim(al, (1, 0.25), 5)[..., None]
    col = col + (rgb('#B9B4E0') - col) * edge * 0.55
    out = finish(rng, col, al, keep, backdrop(rng))
    line = put(np.ones((h, w, 3), np.float32), veins, *VARN)[1][..., None] * 0.8
    return out * (1 - line) + soft(out, 8) * np.array([0.64, 0.70, 0.83]) * line      # cool pale grey, for the HUD's tint


def varn_tint():
    """Alpha of what takes the attunement's colour in the HUD: irises and veins, in register with the portrait."""
    col, a = load('varn')
    veins, iris = varn_marks(col, a)
    both = np.maximum(veins, iris)
    return put(np.ones(col.shape, np.float32), both, *VARN)[1]


def borran():
    rng = np.random.default_rng(12)
    col, a = load('borran')
    h, w = a.shape
    y, x = np.mgrid[0:h, 0:w]
    v = grey(col)
    lift = np.clip((0.34 - v) / 0.34, 0, 1)[..., None]                    # open the near-black hide a little
    col = col * (1 + 0.25 * lift) + np.array([0.026, 0.014, 0.026]) * lift
    lip = np.clip((col[..., 0] - col[..., 2] - 0.06) * 8, 0, 1) * (y > 640) * (x > 700)
    col = col * (1 - 0.45 * lip[..., None])
    spot = (0.455, 0.632, 0.825)
    head = put(col, a, *spot)
    lower = np.clip((y / h - 0.60) * 9, 0, 1) * np.clip((0.58 - x / w) * 14, 0, 1)
    ruff = over(put(col[:, ::-1] * 0.6, (a * lower)[:, ::-1], 0.52, 0.68, 1.0), put(col * 0.72, a * lower, 0.52, 0.66, 1.1))
    col, al = over(ruff, head)
    col = relight(col, al, low=0.62, high=1.48, detail=0.6)
    at = where((w, h), *spot)
    ember = rim(head[1], (1, 0.12), 5)[..., None]
    col = col + (rgb('#FF8A3C') - col) * np.clip(ember, 0, 1) * 0.75
    ex, ey = at(630, 446)
    keep = spots([(ex, ey, 0.05), (*at(815, 610), 0.09), (*at(700, 540), 0.05)])
    out = finish(rng, col, al, keep, backdrop(rng))
    yy, xx = np.mgrid[0:P, 0:P] / P
    glow = np.exp(-((xx - ex) ** 2 + (yy - ey) ** 2) / (2 * 0.022 ** 2))[..., None]
    return 1 - (1 - out) * (1 - glow * 0.55 * rgb('#FF7A1E'))


# opening of the collar in the figure, in px: from the near tip along the edges of the near flap down, and up the far one
THROAT = [(82, 127), (139, 141), (179, 154), (210, 171), (229, 185), (242, 187), (248, 196), (239, 217), (231, 255), (236, 284), (254, 325),
          (290, 471), (433, 471), (433, 291), (423, 265), (404, 238), (381, 207), (369, 190), (375, 175), (389, 151), (425, 127)]


def collar():
    """Her dress collar and shoulders from the model, in the violet of the sheet: the whole of it, and the part in front of the neck."""
    col, a = load('collar')
    h, w = a.shape
    a[:95] = 0                                                # the model's earrings
    v = np.clip((grey(col) - 0.06) / 0.34, 0, 1)
    metal = soft(np.clip((col[..., 0] - col[..., 2] - 0.05) * 9, 0, 1), 0.7)[..., None]
    skin = np.clip(soft(np.clip((col[..., 1] - col[..., 0] - 0.01) * 30, 0, 1), 3) * 2.4 - 0.5, 0, 1)[..., None] * (1 - metal)
    cloth = ramp([(0, '#171026'), (0.3, '#43346A'), (0.65, '#6A5798'), (1, '#9A88C2')], v)
    gold = ramp([(0, '#3A2618'), (0.35, '#8C6636'), (0.7, '#C59A62'), (1, '#F6DCA4')], v)
    dress = cloth + (gold - cloth) * metal
    inside = np.zeros((h, w), np.uint8)
    cv2.fillPoly(inside, [np.array(THROAT, np.int32)], 255, cv2.LINE_AA)
    inside = soft(inside.astype(np.float32) / 255, 0.7)[..., None]
    lining = np.clip(skin + (a < 0.5)[..., None] * (np.mgrid[0:h, 0:w][0] > 162)[..., None], 0, 1) * inside
    col = dress + (np.clip(col * 1.15, 0, 1) - dress) * skin * (1 - inside)
    col = col * (1 - 0.35 * inside) * (1 - lining) + rgb('#1B1330') * lining
    return (col, np.maximum(a, lining[..., 0])), (col, a * (1 - inside[..., 0]))


def ysra():
    rng = np.random.default_rng(13)
    col, a = load('ysra')
    h, w = a.shape
    v = grey(col)[..., None]
    col = np.clip(v + (col - v) * 1.12, 0, 1)
    spot = (0.487, 0.566, 1.03)
    c1, a1 = put(col, a, *spot)
    end, scale = 1004, 77                                     # the sheet cuts the neck off here: repeat its last belly scale to the edge
    below, neck = np.s_[end:, 420:], np.s_[end - scale:P - scale, 420:]
    c1[below], a1[below] = c1[neck], a1[neck]
    behind, front = (put(*part, 0.612, 0.982, 0.917) for part in collar())
    col, al = over(over(behind, (c1, a1)), front)
    col = relight(col, al, low=0.5, high=1.34)
    at = where((w, h), *spot)
    edge = rim(al, (1, 0.2), 5)[..., None]
    col = col + (rgb('#A9DCCB') - col) * edge * 0.5
    ex, ey = at(823, 298)
    keep = spots([(ex, ey, 0.065), (*at(985, 400), 0.08), (*at(590, 660), 0.07)])
    out = finish(rng, col, al, keep, backdrop(rng))
    y, x = np.mgrid[0:P, 0:P] / P
    bend = y + 0.05 * (brush.noise((P, P), 170, rng) - 0.5) + 0.014 * np.sin(x * 9 + 1)
    wisps = [np.exp(-((bend - at_y) / thick) ** 2) * np.clip(brush.noise((P, P), (110, 230), rng) * 2.2 - 0.55, 0, 1)
             for at_y, thick in ((0.875, 0.020), (0.925, 0.026), (0.985, 0.036))]
    mist = np.clip(np.sum(wisps, 0), 0, 1) * np.clip((y - 0.80) / 0.12, 0, 1) * (0.72 + 0.5 * brush.noise((P, P), (14, 90), rng))
    mist = 0.36 * soft(mist.astype(np.float32), 5)[..., None]
    return out * (1 - mist) + rgb('#B9CFC6') * mist


def hernshaw():
    from canvas import outline, spline
    rng = np.random.default_rng(14)
    col, a = load('hernshaw')
    h, w = a.shape
    col = np.clip(col + 0.6 * (col - soft(col, 7)), 0, 1)
    spot = (0.43, 0.57, 1.0)
    at = where((w, h), *spot)
    col, al = put(col, a, *spot)
    al = np.clip((al - 0.25) / 0.6, 0, 1)
    v = np.clip(grey(col) * 1.25, 0, 1)                       # black plumes, not the brown of the sheet's soft edge
    cool = np.clip((at(352, 0)[0] - np.mgrid[0:P, 0:P][1] / P) / 0.05, 0, 1) * (np.mgrid[0:P, 0:P][0] / P < 0.62)
    col = col + (ramp([(0, '#0F0C14'), (0.45, '#2C2834'), (0.75, '#8B8798'), (1, '#D8D3DC')], v) - col) * cool[..., None]
    crest = np.zeros((P, P, 3), np.float32) + rgb('#17131D')
    shape = np.zeros((P, P), np.float32)
    for pts, width in (([(430, 62), (300, 78), (170, 130), (80, 220), (22, 360)], 11), ([(420, 80), (290, 130), (190, 230), (140, 340), (120, 450)], 12),
                       ([(410, 100), (320, 170), (260, 270), (225, 380), (165, 500)], 11), ([(440, 48), (330, 48), (210, 66), (110, 118), (50, 200)], 10)):
        path = np.array([at(*q) for q in spline(pts, 90)]) * P       # the sheet is small here: the long plumes are drawn again
        for poly, tone in ((outline(path, lambda t: width * np.sin(np.pi * min(1, 0.12 + t) ** 0.55) ** 0.8 + 0.3), '#17131D'),
                           (outline(path - [2.0, 4.0], lambda t: 1.5 * np.sin(np.pi * t ** 0.7)), '#7D7894')):
            m = np.zeros((P, P), np.uint8)
            cv2.fillPoly(m, [np.round(poly * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
            m = m.astype(np.float32) / 255
            crest += (rgb(tone) - crest) * m[..., None]
            shape = np.maximum(shape, m)
    col, al = over((crest, shape), (col, al))
    for pts, tones in (([(625, 147), (690, 163), (780, 194), (912, 228), (800, 211), (700, 190), (632, 172)], ('#7A5026', '#A8743A')),
                       ([(640, 113), (668, 108), (712, 122), (800, 166), (912, 226), (780, 193), (690, 163), (625, 147)], ('#C08E48', '#F0CE8C'))):
        q = np.array([at(*p) for p in pts]) * P
        m = np.zeros((P, P), np.uint8)
        cv2.fillPoly(m, [np.round(q * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
        m = soft(m.astype(np.float32) / 255, 1.0)[..., None] * 0.8
        t = np.clip((q[:, 1].max() - np.mgrid[0:P, 0:P][0]) / np.ptp(q[:, 1]) * 0.7 + 0.2 * brush.noise((P, P), (6, 60), rng), 0, 1)
        col = col * (1 - m) + ramp([(0, tones[0]), (1, tones[1])], t) * m
        al = np.maximum(al, m[..., 0] / 0.8)
    col = relight(col, al, low=0.5, high=1.24)
    ex, ey = at(560, 101)
    y, x = np.mgrid[0:P, 0:P] / P
    d = np.hypot(x - ex, y - ey)
    disc = lambda r: np.clip((r - d) * P * 0.7 + 0.5, 0, 1)[..., None]
    amber = ramp([(0, '#A8641A'), (0.55, '#F0B43A'), (1, '#FFE28A')], np.clip(0.5 + (y - ey) / 0.03, 0, 1))
    for r, tone in ((0.0225, rgb('#17131C')), (0.0185, amber), (0.0095, rgb('#0E0B12'))):
        k = disc(r)
        col = col * (1 - k) + tone * k
    k = np.clip((0.0042 - np.hypot(x - ex + 0.006, y - ey + 0.006)) * P * 0.7 + 0.5, 0, 1)[..., None]
    col = col * (1 - k) + k
    lamp = np.exp(-((x - 0.86) ** 2 + (y - 1.02) ** 2) / (2 * 0.22 ** 2))
    gold = np.clip(rim(al, (0.75, 0.65), 7) * 1.4, 0, 1) * np.clip(lamp * 1.6, 0, 1)
    col = col + (rgb('#FFD080') - col) * np.clip(gold, 0, 1)[..., None] * 0.9
    col = np.clip(col * (1 + 0.5 * lamp[..., None] * rgb('#F2C76A')), 0, 1)
    ground = backdrop(rng)
    ground = 1 - (1 - ground) * (1 - 0.42 * lamp[..., None] * rgb('#E08A34'))
    return finish(rng, col, al, spots([(ex, ey, 0.05)]), ground)


if __name__ == '__main__':
    import sys
    from PIL import Image
    out, *names = sys.argv[1:]
    for name in names:
        Image.fromarray((sharpen(globals()[name]()) * 255 + 0.5).astype(np.uint8)).save(f'{out}/portrait-{name}.png')
