"""Icon canvas: vector layers in 0..100 units, painted over by the brush engine, lit from within."""
import os

import cairo
import cv2
import numpy as np
from PIL import Image

import brush

S = 512                      # working size in px; icons are stored at 128
U = S / 100.0
GROUND = '#14101C'


def rgb(c):
    """'#rrggbb' or a triple to a float array."""
    if isinstance(c, str):
        return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
    return np.asarray(c, np.float32)


def mix(a, b, t):
    return rgb(a) + (rgb(b) - rgb(a)) * t


def ramp(stops, v):
    """Colour ramp: stops are [(value, colour), ...]; v is a scalar or an array."""
    v = np.asarray(v, np.float32)
    at = [s[0] for s in stops]
    cols = np.stack([rgb(s[1]) for s in stops])
    return np.stack([np.interp(v, at, cols[:, i]) for i in range(3)], -1).astype(np.float32)


def grid():
    """x, y of every pixel in icon units."""
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    return (x + 0.5) / U, (y + 0.5) / U


def blur(a, r):
    return cv2.GaussianBlur(a, (0, 0), r * U)


def spline(points, n=80):
    """Smooth curve through points (Catmull-Rom, centripetal enough for our shapes)."""
    p = np.asarray(points, float)
    if len(p) == 2:
        return p[0] + (p[1] - p[0]) * np.linspace(0, 1, n)[:, None]
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    k = len(p) - 3
    for i in range(k):
        t = np.linspace(0, 1, n // k + 2)[:, None]
        a, b, c, d = p[i:i + 4]
        q = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)
        out.append(q[:-1] if i < k - 1 else q)
    return np.vstack(out)


def outline(path, width):
    """Closed polygon around a curve; `width` is a half width per point or a function of 0..1."""
    p = np.asarray(path, float)
    t = np.linspace(0, 1, len(p))
    w = np.asarray([width(v) for v in t]) if callable(width) else np.broadcast_to(width, len(p))
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9
    n = np.stack([-d[:, 1], d[:, 0]], 1) * w[:, None]
    return np.vstack([p + n, (p - n)[::-1]])


class Layer:
    """One object of a picture. Colours come from cairo, brush directions from the shapes drawn."""

    def __init__(self, angle=0.0):
        self.surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S)
        self.c = cairo.Context(self.surface)
        self.c.scale(U, U)
        self.c.set_line_join(cairo.LINE_JOIN_ROUND)
        self.c.set_line_cap(cairo.LINE_CAP_ROUND)
        self.angle = np.full((S, S), angle, np.float32)

    def _path(self, pts, closed=True):
        self.c.new_path()
        for x, y in pts:
            self.c.line_to(x, y)
        if closed:
            self.c.close_path()

    def poly(self, pts, fill, alpha=1.0, angle=None, edge=None, edge_w=0.6, edge_a=1.0):
        """Fill a polygon. `fill` is a colour or (point a, colour a, point b, colour b[, colour mid])."""
        self._path(pts)
        if isinstance(fill, tuple) and len(fill) >= 4 and not np.isscalar(fill[0]):
            a, ca, b, cb = fill[:4]
            g = cairo.LinearGradient(*a, *b)
            g.add_color_stop_rgba(0, *map(float, rgb(ca)), alpha)
            if len(fill) > 4:
                g.add_color_stop_rgba(0.5, *map(float, rgb(fill[4])), alpha)
            g.add_color_stop_rgba(1, *map(float, rgb(cb)), alpha)
            self.c.set_source(g)
        else:
            self.c.set_source_rgba(*map(float, rgb(fill)), alpha)
        if edge is None:
            self.c.fill()
        else:
            self.c.fill_preserve()
            self.c.set_source_rgba(*map(float, rgb(edge)), edge_a)
            self.c.set_line_width(edge_w)
            self.c.stroke()
        if angle is not None:
            q = np.round(np.asarray(pts) * U).astype(np.int32)
            cv2.fillPoly(self.angle, [q], float(angle))
        return self

    def line(self, pts, width, colour, alpha=1.0, turn=False):
        """Line of constant width; with `turn` the brush follows it."""
        self._path(pts, closed=False)
        self.c.set_source_rgba(*map(float, rgb(colour)), alpha)
        self.c.set_line_width(width)
        self.c.stroke()
        if turn:
            self.follow(pts, width)
        return self

    def taper(self, path, width, colour, alpha=1.0, turn=True):
        """Curve with a changing half width."""
        self.poly(outline(path, width), colour, alpha)
        if turn:
            t = np.linspace(0, 1, len(path))
            w = max(width(v) for v in t) if callable(width) else np.max(width)
            self.follow(path, 2 * w)
        return self

    def follow(self, path, width):
        p = np.asarray(path)
        d = np.gradient(p, axis=0)
        a = np.arctan2(d[:, 1], d[:, 0])
        q = np.round(p * U).astype(int)
        for i in range(len(q) - 1):
            cv2.line(self.angle, tuple(map(int, q[i])), tuple(map(int, q[i + 1])), float(a[i]), max(1, int(width * U)))

    def radial(self, centre, r, stops, alpha=1.0, clip=None):
        """Radial gradient disc; stops are (offset, colour, alpha)."""
        g = cairo.RadialGradient(*centre, 0, *centre, r)
        for o, col, a in stops:
            g.add_color_stop_rgba(o, *map(float, rgb(col)), a * alpha)
        self.c.save()
        if clip is not None:
            self._path(clip)
            self.c.clip()
        self.c.set_source(g)
        self.c.arc(*centre, r, 0, 2 * np.pi)
        self.c.fill()
        self.c.restore()
        return self

    def arrays(self):
        """Straight colour, spread beyond the edge, and alpha."""
        self.surface.flush()
        b = np.ndarray((S, S, 4), np.uint8, self.surface.get_data()).astype(np.float32) / 255
        a = b[..., 3].copy()
        col = b[..., 2::-1] / np.maximum(a, 1e-3)[..., None]
        return spread(col, a), a


def spread(col, a, solid=0.6):
    """Fill the colour outside the shape with the nearest inside colour, so strokes have no dark fringe."""
    out = (a < solid).astype(np.uint8)
    if out.all():
        return col
    _, lab = cv2.distanceTransformWithLabels(out, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    inside = np.zeros((lab.max() + 1, 3), np.float32)
    inside[lab[out == 0]] = col[out == 0]
    return inside[lab]


FIGURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'figures')


def load(name):
    """Straight colour and alpha of a file in figures/, 0..1."""
    im = np.asarray(Image.open(os.path.join(FIGURES, name + '.webp')).convert('RGBA'), np.float32) / 255
    return im[..., :3], im[..., 3]


def tone(col, stops, a, keep=0.0, lo=3, hi=97, gamma=1.0):
    """Regrade by value: the picture's own light and dark, in the colours of `stops`."""
    v = col @ np.array([.3, .59, .11], np.float32)
    p, q = np.percentile(v[a > 0.5], [lo, hi])
    v = np.clip((v - p) / (q - p), 0, 1) ** gamma
    return ramp(stops, v) * (1 - keep) + col * keep


def place(col, a, centre, height, turn=0.0, flip=False):
    """Put a sprite on the icon: centre and height in icon units, turn in degrees clockwise."""
    if flip:
        col, a = col[:, ::-1], a[:, ::-1]
    h, w = a.shape
    k = height * U / h
    m = cv2.getRotationMatrix2D((w / 2, h / 2), -turn, k)
    m[:, 2] += np.array([centre[0] * U - w / 2, centre[1] * U - h / 2])
    pre = np.dstack([col * a[..., None], a]).astype(np.float32)
    if k < 0.8:
        pre = cv2.GaussianBlur(pre, (0, 0), 0.45 / k)
    out = cv2.warpAffine(pre, m, (S, S), flags=cv2.INTER_LINEAR if k < 1 else cv2.INTER_CUBIC)
    alpha = np.clip(out[..., 3], 0, 1)
    rgbs = np.clip(out[..., :3] / np.maximum(alpha, 1e-3)[..., None], 0, 1)
    rgbs = spread(rgbs, alpha)
    return rgbs, alpha, brush.flow(rgbs, 4.0)


# brush sets, sizes in px at 512
FINE = [dict(w=7, len=60, limit=0.5, blur=0.25), dict(w=3.2, len=34, thresh=0.10, limit=0.3, dry=0.25, vary=0.08),
        dict(w=1.6, len=20, thresh=0.13, limit=0.25, dry=0.1, vary=0.04, density=0.9)]
BROAD = [dict(w=12, len=100, limit=0.6, blur=0.25), dict(w=6, len=60, thresh=0.10, limit=0.4, vary=0.1),
         dict(w=2.6, len=30, thresh=0.14, limit=0.3, dry=0.1, vary=0.05)]
SOFT = [dict(w=14, len=80, limit=0.8, dry=0.7, opacity=0.6), dict(w=8, len=60, limit=0.8, dry=0.7, opacity=0.5)]


class Icon:
    def __init__(self, seed):
        self.rng = np.random.default_rng(seed)
        self.img = np.ones((S, S, 3), np.float32) * rgb(GROUND)
        self.glow = np.zeros((S, S, 3), np.float32)

    def halo(self, centre, r, colour, k=0.5, squash=1.0, turn=0.0):
        """Coloured light in the air behind the subject."""
        x, y = grid()
        dx, dy = x - centre[0], y - centre[1]
        c, s = np.cos(turn), np.sin(turn)
        u, v = dx * c + dy * s, (-dx * s + dy * c) / squash
        f = np.exp(-(u * u + v * v) / (2 * r * r)) * k
        f = f * (0.92 + 0.16 * brush.noise((S, S), 60, self.rng))
        self.screen(f[..., None] * rgb(colour))

    def screen(self, light):
        self.img = 1 - (1 - self.img) * (1 - np.clip(light, 0, 1))

    def add(self, layer, passes=FINE, rough=0.35, relief=0.3, alpha=1.0, glow=0.0, colour=None, wobble=None):
        """Paint a layer onto the picture. `glow` feeds the bloom with the layer's own light."""
        col, a = layer.arrays() if isinstance(layer, Layer) else layer[:2]
        ang = layer.angle if isinstance(layer, Layer) else layer[2]
        self.put(col, a, ang, passes, rough, relief, alpha, glow, colour, wobble)

    def put(self, col, a, ang, passes=FINE, rough=0.35, relief=0.3, alpha=1.0, glow=0.0, colour=None, wobble=None):
        if rough:
            a = self.ragged(a, rough)
        if passes:
            if wobble is not None:
                passes = [dict(p, wobble=wobble) for p in passes]
            grown = np.clip(cv2.GaussianBlur(a, (0, 0), 2) * 6, 0, 1)
            col = brush.paint(col, grown, ang, self.rng, passes, relief=relief)
        a = np.clip(a * alpha, 0, 1)[..., None]
        self.img += a * (col - self.img)
        if glow:
            self.glow *= 1 - a
            self.glow += a * (col if colour is None else rgb(colour)) * glow

    def ragged(self, a, k):
        """Displace the silhouette by a few pixels, as a dry brush does."""
        n = 2.2 * k
        m = [(brush.noise((S, S), 9, self.rng) - 0.5) * 2 * n + (brush.noise((S, S), 30, self.rng) - 0.5) * 2 * n
             for _ in range(2)]
        y, x = np.mgrid[0:S, 0:S].astype(np.float32)
        return cv2.remap(a, x + m[0], y + m[1], cv2.INTER_LINEAR)

    def bloom(self, k=0.8, sizes=(1.0, 3.0, 8.0), weights=(0.35, 0.4, 0.35)):
        """Spill the collected light over its surroundings. Whatever is painted afterwards stays dark."""
        total = sum(w * blur(self.glow, s) for s, w in zip(sizes, weights))
        self.screen(total * k)
        self.glow[:] = 0

    def specks(self, points, colour, size=(0.4, 1.1), glow=0.8, stretch=None):
        """Loose fragments: small diamonds or dabs, optionally stretched along a direction."""
        la = Layer()
        for x, y in points:
            r = self.rng.uniform(*size)
            a = self.rng.uniform(0, np.pi) if stretch is None else stretch
            e = 1.0 if stretch is None else 2.6
            d = np.array([np.cos(a), np.sin(a)]); n = np.array([-d[1], d[0]])
            p = np.array([x, y])
            la.poly([p + d * r * e, p + n * r * 0.6, p - d * r * e, p - n * r * 0.6], colour)
        self.add(la, passes=None, glow=glow)

    def finish(self, size=128, vignette=0.25):
        """Settle the corners, reduce and sharpen."""
        x, y = grid()
        r = np.hypot(x - 50, y - 50) / 70
        k = np.clip((r - 0.6) / 0.4, 0, 1)[..., None] * vignette
        img = self.img * (1 - k) + rgb(GROUND) * 0.8 * k
        small = cv2.resize(np.clip(img, 0, 1), (size, size), interpolation=cv2.INTER_AREA)
        small = small + 0.45 * (small - cv2.GaussianBlur(small, (0, 0), 1.0))
        return (np.clip(small, 0, 1) * 255 + 0.5).astype(np.uint8)
