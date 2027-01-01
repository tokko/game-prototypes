"""Tidehook, Riptide, Constrict, Mirrorpool, Pour, and the censer medallion."""
import numpy as np

import brush
import canvas as cv
import forms
from canvas import BROAD, FINE, Icon, Layer, ramp, rgb, spline
from borran import BRONZE

RIVER, JADE, FOAM, SHADOW, MIST = '#0F4A3E', '#2F8F74', '#E4F2E6', '#0A2A2C', '#B9CFC6'
WATER = [(0, '#061718'), (0.2, SHADOW), (0.4, RIVER), (0.62, JADE), (0.8, '#7CC4A6'), (1, FOAM)]
SURF = [(0, '#2B6A5C'), (0.3, '#7FB8A2'), (0.55, '#C4DDCB'), (0.8, FOAM), (1, '#FFFFFF')]
SCALES = [(0, '#04120F'), (0.25, '#0C332B'), (0.5, '#1F6E58'), (0.72, '#46A587'), (0.9, '#A6DCC0'), (1, '#F0FFF2')]
VEIL = [(0, '#54686E'), (0.4, '#8FA9A6'), (0.75, MIST), (1, '#F2FAF4')]


def foam(ic, puffs):
    ic.put(*forms.cloud(puffs, ic.rng, SURF, rough=1.5, lumps=0.9), FINE, rough=0.9, relief=0.5, glow=0.12)


def mist(ic, wisps, alpha=0.8, start=1.0, end=0.35):
    """Streaming wisps: (points, half width); the width runs from `start` to `end` times that."""
    for pts, w in wisps:
        ic.put(*forms.fire(spline(pts, 140), lambda t, w=w: w * (start + (end - start) * t), ic.rng, VEIL, ragged=1.5, calm=0.4, cool=0.25, fibre=0.3, length=12),
               FINE, rough=0.5, relief=0.4, alpha=alpha, glow=0.08)


def drops(ic, items):
    """Drops of foam: (x, y, radius)."""
    la = Layer()
    for x, y, r in items:
        t = np.linspace(0, 2 * np.pi, 20)
        o = np.stack([np.cos(t), np.sin(t)], 1)
        la.poly([x, y] + o * r, JADE)
        la.poly([x - r * 0.15, y - r * 0.2] + o * r * 0.72, FOAM)
    ic.add(la, None, rough=0.4, glow=0.35)


def tidehook():
    ic = Icon(701)
    ic.halo((56, 44), 27, JADE, 0.42)
    path = spline([(3, 95), (20, 82), (33, 66), (38, 46), (46, 24), (66, 14), (84, 24), (88, 44), (77, 58), (63, 55)], 260)
    width = lambda t: 9.5 - 2.0 * t if t < 0.7 else max(0.6, 8.1 * (1 - ((t - 0.7) / 0.3) ** 1.6))
    turns = lambda s, u: 0.16 * np.sin(s * 0.42 + np.arcsin(np.clip(u, -1, 1)) * 2.2) ** 3
    ic.put(*forms.tube(path, width, ic.rng, WATER, streak=0.3, fibre=0.1, height=turns), FINE, rough=0.4, relief=0.5, glow=0.18)
    la = Layer()
    for k in range(5):
        o = np.array([width(t) for t in np.linspace(0, 1, len(path))]) * (-0.72 + 0.36 * k)
        d = np.gradient(path, axis=0)
        d /= np.linalg.norm(d, axis=1)[:, None]
        q = path + np.stack([-d[:, 1], d[:, 0]], 1) * (o * (0.9 + 0.3 * np.sin(np.linspace(0, 9, len(path)) + k * 2)))[:, None]
        la.taper(q[10 + 14 * k:230 - 9 * k], forms.leaf(0.55, 0.5), '#A9DCC0', 0.8)
    ic.add(la, None, rough=0.5, glow=0.3)
    crest = [(*forms.sample(path, t)[0], r) for t, r in ((0.60, 3.0), (0.66, 4.2), (0.72, 5.2), (0.78, 6.0), (0.84, 6.2), (0.9, 5.6), (0.955, 4.6), (1, 3.4))]
    out = [(x + (x - 66) * 0.13, y + (y - 38) * 0.13, r) for x, y, r in crest]
    foam(ic, out + [(93, 52, 2.6), (90, 60, 2.8), (82, 66, 3.0), (96, 38, 2.2), (72, 63, 2.2), (57, 60, 2.0)])
    drops(ic, [(96, 62, 1.4), (90, 71, 1.7), (78, 74, 1.4), (66, 68, 1.2), (52, 66, 1.3), (97, 24, 1.3), (90, 10, 1.5), (76, 5, 1.2), (24, 62, 1.2), (48, 76, 1.2)])
    ic.bloom(0.7)
    return ic


def riptide():
    ic = Icon(702)
    ic.halo((58, 46), 27, JADE, 0.42)
    back = spline([(-2, 92), (9, 66), (24, 38), (46, 18), (70, 13), (87, 24), (91, 42)], 120)
    front = spline([(66, 95), (50, 80), (44, 62), (49, 46), (62, 37), (75, 38), (82, 48)], 120)
    la = Layer()
    n = 54
    for i in range(n):
        v = i / (n - 1)
        q = back * (1 - v) + front * v
        shade = 0.24 + 0.42 * v ** 1.2 + 0.30 * (brush.noise((4, n), (2, 4), np.random.default_rng(5))[1, i] - 0.5)
        if v > 0.9:
            shade += 0.22
        gap = np.linalg.norm(front - back, axis=1).mean() / n
        la.taper(q, lambda t, g=gap: g * 1.3, ramp(WATER, np.clip(shade, 0, 1)))
    ic.add(la, FINE, rough=0.6, relief=0.6, glow=0.15)
    la = Layer()
    for v, a, b, w in ((0.12, 0.05, 0.8, 0.7), (0.24, 0.15, 0.95, 0.9), (0.38, 0.0, 0.7, 0.7), (0.5, 0.2, 1, 1.0), (0.63, 0.05, 0.85, 0.8), (0.76, 0.1, 1, 0.9), (0.88, 0.0, 0.9, 0.7)):
        q = (back * (1 - v) + front * v)[int(a * 119):int(b * 119)]
        la.taper(q, forms.leaf(w, 0.65), '#B8E3CB', 0.85)
    ic.add(la, None, rough=0.6, glow=0.3)
    lip = [(*forms.sample(back, t)[0], r) for t, r in ((0.42, 2.6), (0.5, 3.6), (0.58, 4.6), (0.66, 5.4), (0.74, 6.2), (0.82, 6.8), (0.9, 6.6), (0.97, 5.6))]
    foam(ic, lip + [(93, 52, 4.2), (88, 60, 3.2), (82, 52, 4.2), (76, 46, 3.2), (96, 34, 3.0), (95, 62, 2.2), (84, 67, 2.2)])
    foam(ic, [(56, 94, 5), (64, 90, 6), (73, 93, 6), (81, 89, 6.5), (90, 92, 6), (98, 90, 5), (70, 84, 3.5), (86, 82, 3.4), (46, 96, 4)])
    drops(ic, [(97, 72, 1.6), (80, 75, 1.4), (92, 77, 1.2), (70, 74, 1.2), (98, 18, 1.4), (88, 9, 1.6), (62, 5, 1.3), (34, 16, 1.2), (66, 60, 1.1)])
    ic.bloom(0.65)
    return ic


def coil(ic, path, width, front=1.0, ends=1.0):
    """Scaled serpent body with a pale belly along its lower edge; brightness goes from `ends` to `front` in the middle."""
    s, u, a, ang = forms.along(path, width, True)
    q = forms.even(s, a, width) * 3.6
    edge, cell = forms.hexes(q, np.arcsin(np.clip(u, -1, 1)) * 3.6, 1.0)
    plate = np.clip(edge * 3, 0, 1)
    v = lambda s_, u_: (plate - 0.75) * 0.34 + (cell - 0.5) * 0.12
    col, a, ang = forms.tube(path, width, ic.rng, SCALES, streak=0.05, low=0.14, gloss=0.35, height=v, caps=True)
    belly = np.clip((u * np.cos(ang) - 0.42) * 7, 0, 1)[..., None]
    bands = 0.5 + 0.5 * np.sin(q * 5)
    col = col * (1 - belly) + ramp([(0, '#5F6E60'), (0.6, '#B9BFA2'), (1, '#E9E8CC')], np.clip(0.75 * bands + 0.3 - 0.5 * np.clip(np.abs(u) - 0.7, 0, 1), 0, 1)) * belly
    ic.put(np.ones_like(col) * rgb('#030B0A'), np.clip(cv.blur(a, 0.7) * 2.5, 0, 0.9), ang, None, rough=0.2)
    t = np.clip(s / s[a > 0.5].max(), 0, 1)
    light = ends + (front - ends) * np.clip(np.minimum(t, 1 - t) / 0.2, 0, 1)[..., None]
    ic.put(col * light, a, ang, FINE, rough=0.15, relief=0.45, glow=0.12)


def constrict():
    ic = Icon(703)
    ic.halo((50, 46), 27, JADE, 0.55, 1.2)
    turn_ = lambda t: np.array([50 + (33 - 3.5 * t) * np.cos(2 * np.pi * t), 78 - 24 * t + (12.5 - 1.2 * t) * np.sin(2 * np.pi * t)])
    body = lambda t: 8.6 - 1.4 * t
    arc = lambda a, b: (np.array([turn_(t) for t in np.linspace(a, b, 90)]), lambda v: body(a + (b - a) * v))
    for a, b in ((0.5, 1.0), (1.5, 2.0)):
        coil(ic, *arc(a, b), 0.55, 0.6)
    man = Layer(np.pi / 2)
    dark, rim = '#15111C', '#8A7CC0'
    t = np.linspace(0, 2 * np.pi, 40)
    half = [(3.6, 17), (4.2, 21), (10, 23.5), (14, 27), (15.5, 34), (15, 46), (13.5, 56), (12, 66), (11, 80), (10, 94), (2, 94), (1.2, 72)]
    shape = [(50 + x, y) for x, y in half] + [(50 - x, y) for x, y in half[::-1]]
    head = np.stack([50.5 + 6.2 * np.cos(t), 11.5 + 7.6 * np.sin(t)], 1)
    for s, c in ((1.0, rim), (0.0, dark)):
        man.poly(spline(shape + shape[:1], 200) + [-s * 0.9, -s * 0.7], c)
        man.poly(head + [-s * 0.9, -s * 0.7], c)
    man.taper(spline([(42, 28), (41, 40), (43, 52)]), forms.leaf(1.6, 0.5), '#2E2740')
    man.taper(spline([(50, 26), (50.5, 40), (50, 54)]), forms.leaf(0.8, 0.5), '#2E2740')
    ic.add(man, FINE, rough=0.3)
    for a, b in ((0.0, 0.5), (1.0, 1.5)):
        coil(ic, *arc(a, b), 1.0, 0.6)
    end = turn_(2.0)
    tip = spline([end, end + [4, -8], (85, 17), (76, 9), (67, 13), (68, 20)], 120)
    coil(ic, tip, lambda v: 5.8 * (1 - v) ** 0.75 + 0.2, 1.0, 0.75)
    ic.bloom(0.6)
    return ic


def mirrorpool():
    ic = Icon(704)
    ic.halo((50, 50), 28, JADE, 0.4, 0.7)
    x, y = cv.grid()
    c, rx, ry = (50, 63), 43.0, 22.0
    r = np.hypot((x - c[0]) / rx, (y - c[1]) / ry)
    bank = Layer(0.0)
    t = np.linspace(0, 2 * np.pi, 140)
    wob = 1 + 0.02 * np.sin(5 * t + 1) + 0.015 * np.sin(9 * t)
    ring = lambda k, dy=0.0: np.stack([c[0] + rx * k * wob * np.cos(t), c[1] + dy + ry * k * wob * np.sin(t)], 1)
    bank.poly(ring(1.06, 2.4), '#0B2422')
    bank.poly(ring(1.03, 0.6), '#3F6E60')
    bank.poly(ring(1.0), '#A9D6C0')
    bank.follow(ring(1.02), 9)
    ic.add(bank, FINE, rough=0.8, relief=0.6, glow=0.15)
    down = np.clip((y - (c[1] - ry)) / (2 * ry), 0, 1)
    ripple = brush.noise(x.shape, (7, 120), ic.rng) - 0.5
    v = 0.50 - 0.55 * down ** 0.7 + 0.16 * ripple
    v = v + 0.5 * np.exp(-((x - 50) / (9 + 5 * ripple)) ** 2) * np.exp(-((down - 0.42) / 0.34) ** 2) * (0.7 + 1.1 * ripple)
    deep = [(0, '#030B0D'), (0.3, SHADOW), (0.5, RIVER), (0.72, JADE), (0.88, '#A8D8C2'), (1, FOAM)]
    still = np.clip((0.965 - r) * 60, 0, 1)
    ic.put(ramp(deep, np.clip(v, 0, 1)), still.astype(np.float32), np.zeros_like(x), BROAD, rough=0.5, relief=0.3, glow=0.12)
    la = Layer(0.0)
    for k, a0, a1, w in ((0.80, 200, 330, 0.7), (0.60, 20, 150, 0.6), (0.82, 30, 110, 0.55), (0.4, 190, 300, 0.45)):
        q = np.radians(np.linspace(a0, a1, 60))
        la.taper(np.stack([c[0] + rx * k * np.cos(q), c[1] + ry * k * np.sin(q)], 1), forms.leaf(w, 0.5), '#8CC7B0', 0.8)
    ic.add(la, None, rough=0.6, glow=0.25)
    mist(ic, [([(12, 47), (28, 38), (48, 37), (66, 31), (84, 34)], 6.5), ([(90, 45), (72, 39), (54, 28), (36, 26), (22, 30)], 5.6),
              ([(30, 24), (44, 18), (60, 20), (72, 15)], 3.2), ([(14, 80), (30, 86), (48, 84), (66, 89)], 4.2), ([(92, 74), (80, 82), (66, 81), (54, 85)], 3.6)], 0.72)
    ic.bloom(0.6)
    return ic


def pour():
    ic = Icon(705)
    ic.halo((50, 38), 26, JADE, 0.5)
    arc = spline([(25, 80), (25, 52), (36, 26), (52, 15), (69, 25), (76, 52), (75, 80)], 260)
    width = lambda t: 6.0 + 3.6 * np.sin(np.pi * t) ** 0.8
    ic.put(*forms.tube(arc, width, ic.rng, WATER, streak=0.34, fibre=0.1), FINE, rough=0.7, relief=0.5, glow=0.15)
    d = np.gradient(arc, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    n = np.stack([-d[:, 1], d[:, 0]], 1)
    ph = np.linspace(0, 6.2 * np.pi, len(arc))
    for k, col, g in ((2.3, '#4E9FD0', 0.6), (1.35, '#CDE6FF', 0.9), (0.6, '#FFFFFF', 1.0)):
        la = Layer()
        for shift in (0, np.pi):
            la.taper(arc + n * (3.3 * np.sin(ph + shift))[:, None], lambda t, k=k: k * (0.55 + 0.45 * np.sin(np.pi * t)), col)
        ic.add(la, None if k < 1 else FINE, rough=0.4, glow=g)
    col, al = cv.load('give')
    skin = cv.tone(col, SCALES, al, keep=0.45, gamma=0.72)
    metal = np.clip((col[..., 0] - col[..., 2] - 0.06) * 9, 0, 1)[..., None]
    skin = skin * (1 - metal) + np.clip(col * 1.5, 0, 1) * metal
    for flip in (False, True):
        s = -1 if flip else 1
        c, a, ang = cv.place(skin, al, (50 - s * 33, 83), 30, 0, flip)
        ic.put(np.ones_like(c) * rgb('#051212'), np.clip(cv.blur(a, 0.7) * 3, 0, 0.9), ang, None, rough=0.2)
        ic.put(c, a, ang, FINE, rough=0.1, relief=0.4, glow=0.05)
    drops(ic, [(50, 44, 1.6), (44, 54, 1.4), (58, 52, 1.7), (52, 64, 1.3), (12, 36, 1.4), (90, 30, 1.5), (30, 10, 1.3), (70, 9, 1.4), (62, 40, 1.1), (14, 66, 1.5), (88, 64, 1.5), (36, 72, 1.3), (64, 73, 1.2)])
    ic.bloom(0.7)
    return ic


def medallion():
    ic = Icon(706)
    ic.halo((50, 58), 28, JADE, 0.42)
    mist(ic, [([(40, 76), (24, 78), (12, 88), (4, 86)], 7.0), ([(60, 76), (76, 80), (88, 90), (97, 88)], 7.0), ([(30, 90), (50, 92), (70, 88), (86, 94)], 6.0)], 0.8)
    chain = Layer(np.pi / 2)
    for i, y in enumerate(np.arange(1, 27, 6.4)):
        t = np.linspace(0, 2 * np.pi, 40)
        for w, col in ((2.6, '#2E1F14'), (1.7, '#8C6636'), (0.6, '#F2D08A')):
            if i % 2 == 0:
                chain.line(np.stack([50 + 3.0 * np.cos(t), y + 4.6 * np.sin(t)], 1), w, col)
            else:
                chain.line([(50, y - 4.2), (50, y + 4.2)], w, col)
    ic.add(chain, None, rough=0.3)
    x, y = cv.grid()
    c, R = (50, 55), 24.0
    r = np.hypot(x - c[0], y - c[1])
    px, py = (x - c[0]) / R, (y - c[1]) / R
    pz = np.sqrt(np.clip(1 - px ** 2 - py ** 2, 0, 1))
    lat, lon = np.arcsin(np.clip(py, -1, 1)), np.arctan2(px, pz)
    h = pz * R * 0.9
    h = h + 1.6 * np.clip((0.15 - np.abs(lat)) / 0.03, 0, 1) - 0.9 * np.clip((0.06 - np.abs(lat)) / 0.02, 0, 1)
    h = h + 1.0 * np.clip((0.07 - np.abs(np.abs(lat) - 1.02)) / 0.03, 0, 1)
    hole = np.zeros_like(x)
    for row, size in ((-0.55, 0.16), (0.55, 0.16)):
        for k in range(-3, 4):
            q = np.hypot((lon - k * 0.62) * np.cos(row), (lat - row) * 0.72)
            hole = np.maximum(hole, np.clip((size - q) / 0.03, 0, 1))
    h = h - 2.2 * cv.blur(hole.astype(np.float32), 0.35) + 0.25 * brush.noise(x.shape, 8, ic.rng)
    v, ang = forms.relief(cv.blur(h.astype(np.float32), 0.25), depth=0.8)
    shade = np.clip(1.15 - 0.55 * np.clip(px * 0.55 + py * 0.75 + 0.2, 0, 1), 0, 1)
    ic.put(ramp(BRONZE, np.clip(v * shade, 0, 1)), np.clip((R - r) * cv.U * 0.8, 0, 1), ang, FINE, rough=0.25, relief=0.35)
    glowing = ramp([(0, '#123A36'), (0.6, '#6FB49A'), (1, FOAM)], np.clip(1.0 - r / R * 0.7, 0, 1))
    ic.put(glowing, (hole * (r < R)).astype(np.float32), ang, None, rough=0.15, glow=0.9)
    trim = Layer()
    trim.poly([(43, 33.5), (45, 29), (55, 29), (57, 33.5)], ((43, 30), '#F2D08A', (57, 34), '#4E3520'))
    trim.poly([(46.5, 78), (53.5, 78), (51.5, 82), (50, 86), (48.5, 82)], ((46, 78), '#F2D08A', (54, 84), '#4E3520'))
    ic.add(trim, FINE, rough=0.2)
    mist(ic, [([(35, 65), (27, 70), (19, 80), (6, 84)], 4.6), ([(41, 68), (36, 78), (27, 88), (12, 95)], 4.6), ([(50, 69), (51, 80), (46, 90), (34, 98)], 4.6),
              ([(59, 68), (64, 78), (73, 88), (88, 95)], 4.6), ([(65, 65), (73, 70), (81, 80), (94, 84)], 4.6)], 0.6, 0.35, 1.0)
    ic.bloom(0.6)
    return ic
