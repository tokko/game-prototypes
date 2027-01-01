"""Pinions, Reedbed, Stillpoint, Moult, Crossing, and the coin."""
import numpy as np

import brush
import canvas as cv
import forms
from canvas import FINE, Icon, Layer, mix, ramp, rgb, spline

BONE, REED, GOLD, GLOW, ASH = '#EDE3CC', '#B8A070', '#F2C76A', '#FFF6DC', '#7A746C'
SHINE = [(0, '#3A2410'), (0.25, '#8A5A22'), (0.5, '#D99A3A'), (0.72, GOLD), (0.9, GLOW), (1, '#FFFFFF')]


def plume(ic, base, tip, width, light, gold=None, bend=0.1, notch=3, glow=0.0):
    """One flight feather; `light` 0 is black, 1 is bone."""
    la = Layer()
    dark = mix('#0E0C10', '#B9A888', light)
    pale = mix('#4A4650', '#FFF6E2', light)
    forms.feather(la, base, tip, width, dark, pale, mix('#8A8490', '#C89A4A', light), ic.rng, bend, gold, notch)
    a = la.arrays()[1]
    ic.put(np.ones((cv.S, cv.S, 3), np.float32) * rgb('#0A080A'), np.clip(cv.blur(a, 0.5) * 2.2, 0, 0.75), la.angle, None, rough=0.2)
    ic.add(la, FINE, rough=0.2, relief=0.4, glow=glow)


def pinions():
    ic = Icon(801)
    ic.halo((56, 48), 29, GOLD, 0.34)
    base = np.array([50, 93.0])
    for i in (0, 8, 1, 7, 2, 6, 3, 5, 4):
        k = i / 8
        a = np.radians(-74 + 148 * k)
        d = np.array([np.sin(a), -np.cos(a)])
        ln = 36 + 49 * np.cos(a)
        light = np.clip((k - 0.28) / 0.44, 0, 1)
        plume(ic, base + d * 6, base + d * ln, 7.4, light, mix('#6E6878', GOLD, np.clip((k - 0.35) * 4, 0, 1)), (0.5 - k) * -0.22, 2, 0.16 * light)
    tie = Layer()
    tie.poly([(45.2, 88), (50, 86), (54.8, 88), (54, 95), (46, 95)], ((45, 86), GOLD, (56, 96), '#6E4A1C'))
    tie.line([(45.8, 91), (54.2, 91)], 1.0, '#6E4A1C')
    ic.add(tie, FINE, rough=0.4, glow=0.2)
    ic.bloom(0.6)
    return ic


def reed(ic, base, top, lean, alive, size=1.0, broken=None):
    """One stalk with leaves and a feathery head."""
    rng = ic.rng
    base, top = np.asarray(base, float), np.asarray(top, float)
    mid = (base + top) / 2 + [-lean * 0.35, 0]
    path = spline([base, mid, top] if broken is None else [base, base + (broken - base) * 0.6 + [0.6, 0], broken, broken + (top - broken) * 0.45 + [1.5, -1.5], top], 90)
    stem, lit, head = (REED, GLOW, (GOLD, BONE, GLOW)) if alive else ('#57534F', '#8A857E', ('#5C5753', ASH, '#9C968C'))
    g = 0.5 if alive else 0.0
    la = Layer()
    for t, s, ln in ((0.25, 1, 26), (0.38, -1, 22), (0.5, 1, 17)):
        q, a = forms.sample(path, t)
        way = np.array([s * 0.55, -0.9 if alive else -0.35])
        la.taper(spline([q, q + way * ln * 0.55, q + way * ln * (0.85 if alive else 0.8) + [s * 3, 3 if alive else 9]]), forms.leaf(1.15 * size, 0.35), stem, 0.95)
    la.taper(path, lambda t: 0.95 * size * (1.15 - 0.6 * t), stem)
    la.taper(path + [-0.35, 0], lambda t: 0.35 * size, lit)
    ic.add(la, FINE, rough=0.3, glow=g * 0.5)
    la = Layer()
    n = 80
    for i in range(n):
        t = 1 - 0.34 * (i / n)
        q, a = forms.sample(path, t)
        s = 1 if i % 2 else -1
        spread_ = (0.30 + 0.5 * (1 - t) / 0.34) * rng.uniform(0.6, 1.25)
        b = a + s * spread_
        ln = size * rng.uniform(5, 9) * (0.65 + 0.8 * np.sin(np.pi * min(1, (1 - t) / 0.34 * 0.8 + 0.15)))
        d = np.array([np.cos(b), np.sin(b)])
        la.taper(spline([q, q + d * ln * 0.55, q + d * ln + [lean * 0.10, 1.2 if alive else 2.6]], 14), forms.leaf(0.75 * size, 0.55),
                 mix(head[0], head[2], rng.uniform(0, 1)) if rng.uniform() < 0.7 else head[1])
    ic.add(la, FINE, rough=0.2, relief=0.4, glow=g)


def reedbed():
    ic = Icon(802)
    ic.halo((30, 42), 25, GOLD, 0.55)
    ground = Layer(0.0)
    ground.taper(spline([(3, 93), (30, 90), (52, 91), (76, 93), (98, 95)]), forms.leaf(5, 0.5), '#2C241C')
    ic.add(ground, FINE, rough=1.0)
    reed(ic, (58, 92), (72, 38), 5, False, 1.0, np.array([64, 34.0]))
    reed(ic, (90, 93), (97, 62), 4, False, 0.95, np.array([90, 52.0]))
    reed(ic, (74, 93), (91, 49), 6, False, 1.1, np.array([79, 41.0]))
    reed(ic, (13, 92), (9, 22), -4, True, 1.0)
    reed(ic, (46, 91), (52, 20), 4, True, 1.05)
    reed(ic, (24, 93), (22, 8), -3, True, 1.2)
    reed(ic, (36, 92), (38, 12), 2, True, 1.25)
    ic.specks([(6, 50), (18, 14), (30, 5), (46, 8), (56, 14), (4, 70), (30, 60), (44, 62), (15, 62)], GLOW, (0.7, 1.5), glow=1)
    ic.bloom(0.7)
    return ic


def ring(ic, c, r, w, glow=0.9):
    t = np.linspace(0, 2 * np.pi, 90)
    p = np.asarray(c) + np.stack([np.cos(t), np.sin(t)], 1) * r
    for k, col in ((1.9, '#A86A20'), (1.2, GOLD), (0.5, '#FFFFFF')):
        la = Layer()
        la.taper(p, lambda v, k=k: w * k, col)
        ic.add(la, FINE if k > 1 else None, rough=0.3, glow=glow)


def stillpoint():
    ic = Icon(803)
    ic.halo((78, 42), 24, GOLD, 0.45)
    col, al = cv.load('heron_side')
    c, a, ang = cv.place(np.clip(col * 1.25 + 0.02, 0, 1), al, (36, 58), 78, -11)
    x, y = cv.grid()
    a = a * np.clip((96 - y) / 14, 0, 1)
    ic.put(np.ones_like(c) * rgb('#0C0A0E'), np.clip(cv.blur(a, 0.6) * 2.5, 0, 0.8), ang, None, rough=0.2)
    ic.put(c, a, ang, FINE, rough=0.1, relief=0.4)
    tip, goal = np.array([75.0, 32.0]), np.array([90, 32.6])
    line = Layer(0.0)
    line.taper(spline([tip - [32, 2.6], tip - [14, 0.8], goal]), forms.leaf(0.9, 0.7), GOLD)
    line.taper(spline([tip - [22, 1.4], tip - [8, 0.4], goal]), forms.leaf(0.45, 0.7), '#FFFFFF')
    ic.add(line, None, rough=0.2, glow=1.0)
    ring(ic, goal, 7.2, 1.25)
    ic.specks([(90, 17), (90, 48), (80, 20), (81, 45), (97, 24)], GLOW, (0.5, 1.1), glow=1)
    ic.bloom(0.6)
    return ic


def moult():
    ic = Icon(804)
    ic.halo((50, 46), 25, GOLD, 0.75, 1.3)
    rays = Layer()
    for i in range(18):
        t = 2 * np.pi * i / 18 + 0.1
        d = np.array([np.cos(t), np.sin(t)])
        rays.taper(spline([np.array([50, 45]) + d * 14, np.array([50, 45]) + d * (44 if i % 2 else 34)]), forms.leaf(1.6, 0.3), '#8A5A22', 0.7)
    ic.add(rays, FINE, rough=0.4, glow=0.2)
    col, al = cv.load('heron_front')
    lit = cv.tone(col, SHINE, al, gamma=0.62)
    c, a, ang = cv.place(lit, al, (50, 50), 94)
    ic.put(np.ones_like(c) * rgb('#6A3E12'), np.clip(cv.blur(a, 0.6) * 2.5, 0, 0.9), ang, None, rough=0.2)
    ic.put(c, a, ang, FINE, rough=0.1, relief=0.35, glow=0.4)
    ic.bloom(0.6)
    for (x0, y0), (x1, y1), w in (((39, 27), (10, 50), 5.2), ((37, 35), (6, 66), 5.6), ((36, 44), (11, 82), 5.6), ((38, 53), (21, 92), 5.2),
                                  ((61, 27), (90, 50), 5.2), ((63, 35), (94, 66), 5.6), ((64, 44), (89, 82), 5.6), ((62, 53), (79, 92), 5.2)):
        plume(ic, (x0, y0), (x1, y1), w, 0.0, '#8A6A3A', 0.16 if x1 < 50 else -0.16, 2)
    for p0, p1, w in (((16, 22), (4, 36), 2.6), ((84, 20), (96, 32), 2.6), ((25, 8), (13, 16), 2.2), ((78, 6), (90, 10), 2.0)):
        plume(ic, p0, p1, w, 0.0, '#8A6A3A', 0.15, 2)
    return ic


def wing(ic, arm, a0, a1, reach, n, light, side):
    """Flight feathers along the arm (shoulder, wrist, tip), then coverts over their roots."""
    arm = spline(arm, 60)
    for row in (0, 1):
        for i in range(n):
            t = i / (n - 1)
            q, _ = forms.sample(arm, 0.08 + 0.90 * t)
            a = np.radians(a0 + (a1 - a0) * t ** 1.2)
            d = np.array([np.cos(a), np.sin(a)])
            if row == 0:
                ln = reach * (0.72 + 0.40 * np.sin(np.pi * (0.15 + 0.6 * t)))
                plume(ic, q - d * 2, q + d * ln, 4.0, light * (0.9 - 0.6 * t ** 3), GOLD, side * 0.06, 1, 0.12)
            else:
                plume(ic, q - d * 3, q + d * reach * 0.42, 3.4, light, '#D9A850', side * 0.05, 0, 0.2)
    la = Layer()
    la.taper(arm, lambda t: 2.8 * (1 - 0.7 * t), GLOW)
    ic.add(la, FINE, rough=0.3, glow=0.25)


def crossing():
    ic = Icon(805)
    ic.halo((48, 42), 29, GOLD, 0.42)
    wing(ic, [(52, 56), (48, 37), (54, 24)], 185, 285, 21, 11, 0.85, 1)      # raised behind her: the beak needs dark ground
    legs = Layer()
    for dy in (0, 2.6):
        legs.taper(spline([(36, 60 + dy), (20, 68 + dy), (6, 73 + dy)]), lambda t: 0.95 - 0.3 * t, '#B08A58')
        legs.taper(spline([(7, 73 + dy), (2, 75.5 + dy)]), lambda t: 1.4 * (1 - t) + 0.1, '#B08A58')
    ic.add(legs, FINE, rough=0.2)
    col, al = cv.load('heron_side')
    h, w = al.shape
    y, x = np.mgrid[0:h, 0:w]
    al = al * np.clip((h * 0.60 - y) / 60, 0, 1)
    c, a, ang = cv.place(np.clip(col * 1.3 + 0.03, 0, 1), al, (69.5, 46), 48, -4)
    ic.put(np.ones_like(c) * rgb('#0C0A0E'), np.clip(cv.blur(a, 0.5) * 2, 0, 0.7), ang, None, rough=0.2)
    ic.put(c, a, ang, FINE, rough=0.1, relief=0.4)
    body = Layer()
    hull = lambda w: (lambda t: w * np.sin(np.pi * min(1, t * 0.80 + 0.12)) ** 0.8)
    body.taper(spline([(22, 63), (40, 58), (56, 51), (71, 45)]), hull(7.4), '#A8946E')
    body.taper(spline([(25, 61), (41, 56), (56, 49), (69, 43.5)]), hull(4.6), GLOW)
    ic.add(body, FINE, rough=0.5, relief=0.6, glow=0.15)
    for i in range(9):
        t = i / 8
        q = np.array([66 - 30 * t, 48 + 12 * t])
        plume(ic, q, q + [-11, 6.5 - 2 * t], 2.6, 0.95 - 0.2 * t, None, 0.06, 0, 0.1)
    for q, d in (((78, 47), (-10, 7)), ((77, 44.5), (-13, 7)), ((74, 45), (-14, 5))):              # the breast closes over the foot of the neck
        plume(ic, q, np.array(q) + d, 3.0, 0.95, None, 0.10, 0, 0.1)
    wing(ic, [(46, 54), (34, 41), (23, 38)], 104, 200, 20.5, 10, 1.0, -1)
    low = Layer(0.0)
    for x0, x1, yy, ww in ((10, 60, 88, 1.3), (36, 90, 92, 1.6), (56, 84, 85, 0.9), (6, 34, 94, 1.0)):
        low.taper(spline([(x0, yy), ((x0 + x1) / 2, yy - 0.8), (x1, yy)]), forms.leaf(ww, 0.5), '#A8906A', 0.8)
    ic.add(low, FINE, rough=0.6, glow=0.15)
    ic.bloom(0.55)
    return ic


def coin():
    ic = Icon(806)
    ic.halo((50, 50), 30, GOLD, 0.32)
    x, y = cv.grid()
    dx, dy, R = x - 50, y - 50, 43.0
    r, th = np.hypot(dx, dy), np.arctan2(dy, dx)
    inner = 35.5
    top = np.hypot(dx, dy + inner / 2) - inner / 2
    low = np.hypot(dx, dy - inner / 2) - inner / 2
    split = np.where(dy < 0, np.where(dx > 0, top, -np.abs(dx) - 1), np.where(dx < 0, -low, np.abs(dx) + 1))
    split = np.where(r < inner, split, np.where(dx < 0, -9, 9))
    pale = np.clip(0.5 - split * cv.U * 0.25, 0, 1)
    dent = brush.noise(x.shape, 34, ic.rng) * 1.3 + brush.noise(x.shape, 10, ic.rng) * 0.45
    h = 3.0 * np.clip((R - r) / 1.6, 0, 1) + 1.9 * np.exp(-((r - 39.5) / 2.0) ** 2) - 1.3 * np.exp(-(split / 0.9) ** 2) * (r < inner)
    h = h - 0.8 * np.clip(np.cos(th * 48) * 3, 0, 1) * np.exp(-((r - 40) / 1.6) ** 2)
    v, ang = forms.relief(cv.blur((h + dent).astype(np.float32), 0.4), depth=0.85)
    gold = ramp([(0, '#5A3A16'), (0.3, '#A87A34'), (0.55, '#E3BC6A'), (0.78, '#F8E4AC'), (1, '#FFFFF4')], np.clip(v + 0.08, 0, 1))
    black = ramp([(0, '#060508'), (0.4, '#16131A'), (0.7, '#3A343E'), (0.9, '#8A7E84'), (1, '#E0D0C0')], np.clip(v - 0.04, 0, 1))
    col = black + (gold - black) * pale[..., None]
    a = np.clip((R - r) * cv.U * 0.7, 0, 1).astype(np.float32)
    ic.put(col, a, (th + np.pi / 2).astype(np.float32), FINE, rough=0.3, relief=0.35, glow=0.0)
    ic.put(gold, a * pale.astype(np.float32), (th + np.pi / 2).astype(np.float32), None, rough=0, alpha=0.15, glow=0.8)
    q = np.linspace(-np.pi / 2, np.pi / 2, 50)
    bow = np.stack([np.cos(q), np.sin(q)], 1) * inner / 2
    curve = np.concatenate([bow - [0, inner / 2], bow * [-1, 1] + [0, inner / 2]])
    la = Layer()
    la.taper(curve + 50, lambda t: 0.75, GOLD)
    ic.add(la, FINE, rough=0.3, glow=0.6)
    ic.bloom(0.5)
    return ic
