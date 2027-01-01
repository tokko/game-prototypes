"""Arc, Thunderclap, Ball Lightning, Boltstep."""
import numpy as np

import canvas as cv
import forms
from canvas import FINE, Icon, Layer

CORE, PALE, BODY, GHOST, SHADOW = '#FFFFFF', '#FFF7B0', '#FFE94A', '#6A5CFF', '#2A2466'
LIGHT = [(0, '#171238'), (0.22, SHADOW), (0.42, '#5A4CD8'), (0.56, '#C9A63C'), (0.72, BODY), (0.88, PALE), (1, CORE)]


def strike(ic, bolts, ghost=True, sheath=1.0):
    """Lightning: indigo sheath, yellow body, white core. Bolts are (points, start width, end width)."""
    rough = [(crackle(p, ic.rng), a, b) for p, a, b in bolts]
    if ghost:
        la = Layer()
        for p, a, b in rough:
            forms.jagged(la, p, a * 1.55 + 0.9 * sheath, b + 0.6 * sheath, GHOST)
        ic.add(la, FINE, rough=1.6, alpha=0.8, glow=0.7)
    la = Layer()
    for p, a, b in rough:
        forms.jagged(la, p, a, b, BODY)
    ic.add(la, FINE, rough=0.5, glow=0.55)
    la = Layer()
    for p, a, b in rough:
        forms.jagged(la, p[:int(len(p) * 0.85) + 1], a * 0.42, b * 0.2, CORE)
    ic.add(la, None, rough=0.3, glow=0.6)


def crackle(p, rng):
    """Small secondary kinks between the large ones."""
    p = np.asarray(p, float)
    out = [p[0]]
    for a, b in zip(p[:-1], p[1:]):
        d = b - a
        ln = np.linalg.norm(d)
        if ln > 9:
            n = np.array([-d[1], d[0]]) / ln
            for t in ((0.36, 0.62) if ln > 16 else (0.5,)):
                out.append(a + d * (t + rng.uniform(-0.05, 0.05)) + n * rng.choice([-1, 1]) * rng.uniform(0.5, 1.0) * min(1.6, ln * 0.06))
        out.append(b)
    return np.array(out)


def branch(p, i, end, rng, kinks=4, spread=0.16):
    return forms.bolt(p[i], end, rng, kinks, spread)


def arc():
    ic = Icon(301)
    ic.halo((50, 50), 27, GHOST, 0.32)
    rng = ic.rng
    trunk = np.array([(66, 6), (50, 21), (58, 27), (44, 41), (52, 47)], float)
    fork = trunk[-1]
    left = np.array([fork, (38, 54), (40, 62), (22, 70), (24, 78), (9, 89)], float)
    mid = np.array([fork, (45, 62), (55, 70), (46, 81), (51, 95)], float)
    right = np.array([fork, (64, 54), (62, 63), (78, 68), (77, 77), (92, 86)], float)
    twigs = [branch(trunk, 1, (30, 26), rng, 3), branch(trunk, 2, (77, 34), rng, 3), branch(left, 3, (8, 66), rng, 3),
             branch(right, 3, (92, 60), rng, 3), branch(mid, 2, (68, 84), rng, 3), branch(left, 2, (34, 78), rng, 3)]
    strike(ic, [(t, 1.5, 0.1) for t in twigs] + [(left, 3.0, 0.2), (right, 3.0, 0.2), (mid, 2.9, 0.2), (trunk, 3.4, 3.8)])
    ic.specks([(20, 40), (74, 16), (86, 44), (32, 90), (68, 94), (30, 12), (14, 56)], BODY, (0.6, 1.3))
    ic.bloom(0.75)
    return ic


def shock_ring(ic, c, rx, ry, front, spikes, w=2.6):
    """Half of a shock ring lying on the ground, with a crown of sparks."""
    t = np.linspace(0, np.pi, 120) if front else np.linspace(np.pi, 2 * np.pi, 120)
    e = lambda k: np.stack([c[0] + rx * k * np.cos(t), c[1] + ry * k * np.sin(t)], 1)
    k = 1.0 if front else 0.62
    la = Layer()
    la.taper(e(1.09), lambda v: w * 0.55 * k, GHOST)
    la.taper(e(1.0), lambda v: w * k, BODY)
    la.taper(e(1.0), lambda v: w * 0.45 * k, CORE)
    for i in range(spikes):
        a = np.pi * (i + 0.5) / spikes + (0 if front else np.pi)
        p = np.array([c[0] + rx * np.cos(a), c[1] + ry * np.sin(a)])
        h = ic.rng.uniform(7, 13) * k * (1.35 if i % 2 else 0.8)
        lean = np.cos(a) * h * 0.55
        s = 1.4 * k
        la.poly([p + [-s, 0], p + [lean, -h], p + [s, 0]], (p, CORE, p + [lean, -h], BODY), angle=np.pi / 2)
    ic.add(la, FINE, rough=0.35, glow=0.6)


def thunderclap():
    ic = Icon(302)
    ic.halo((50, 42), 25, GHOST, 0.42)
    ring = ((50, 70), 44, 16)
    shock_ring(ic, *ring, front=False, spikes=9)
    c = np.array([50, 33.0])
    la = Layer()
    for i in range(14):
        a = 2 * np.pi * i / 14 - np.pi / 2
        r = (30, 17)[i % 2]
        d = np.array([np.cos(a), np.sin(a)]); n = np.array([-d[1], d[0]]) * 3.4
        la.poly([c + d * r, c + n, c - d, c - n], (c, CORE, c + d * r, BODY), angle=a)
    ic.add(la, FINE, rough=0.3, glow=0.55)
    col, al = cv.load('hand_back')
    col = cv.brush.cv2.bilateralFilter(col, 9, 0.12, 7)
    fur = cv.tone(col, [(0, '#17113A'), (0.2, '#382E8C'), (0.38, '#8A6A3A'), (0.58, '#E0BC34'), (0.78, BODY), (1, CORE)], al, gamma=0.9)
    x, y = cv.grid()
    near = np.clip(1.25 - np.hypot(x - c[0], y - c[1]) / 46, 0, 1)[..., None]
    for flip in (False, True):
        s = -1 if flip else 1
        fc, fa, ang = cv.place(fur, al, (50 + s * 27, 48), 38, s * 38, flip)
        ic.put(np.ones_like(fc) * cv.rgb('#130D30'), np.clip(cv.blur(fa, 0.7) * 3, 0, 1), ang, None, rough=0.3)
        ic.put(np.clip(fc * (0.55 + 0.75 * near), 0, 1), fa, ang, FINE, rough=0.15, relief=0.4, glow=0.12)
    shock_ring(ic, *ring, front=True, spikes=9)
    ic.bloom(0.65)
    return ic


def ball_lightning():
    ic = Icon(303)
    ic.halo((50, 50), 22, GHOST, 0.6)
    rng = ic.rng
    c = np.array([50.0, 50.0])
    around = lambda a, r: c + np.array([np.cos(np.radians(a)), np.sin(np.radians(a))]) * r
    ball = Layer()
    ball.radial(c, 24, [(0, CORE, 1), (0.40, CORE, 1), (0.60, PALE, 1), (0.78, BODY, 1), (0.87, '#D9A030', 1), (0.93, '#7A5CE8', 1),
                        (1, GHOST, 0)])
    x, y = cv.grid()
    ball.angle[:] = np.arctan2(y - 50, x - 50) + np.pi / 2
    ic.add(ball, FINE, rough=0.4, glow=0.55)
    bolts = []
    for k in range(3):
        a0 = -70 + 120 * k
        ring = [around(a0 + 13 * i, 31 + 1.1 * i + (1.8 if i % 2 else -1.4) + rng.uniform(-0.6, 0.6)) for i in range(9)]
        bolts.append((ring, 2.9, 0.3))
        for i, r in ((2, 47), (5, 49)):
            bolts.append((forms.bolt(ring[i], around(a0 + 13 * i + 17, r), rng, 3, 0.2), 1.4, 0.1))
        bolts.append((forms.bolt(around(a0 - 10, 22), ring[0], rng, 3, 0.15), 1.6, 2.4))
    strike(ic, bolts)
    ic.bloom(0.8)
    return ic


def boltstep():
    ic = Icon(304)
    ic.halo((56, 48), 26, GHOST, 0.38)
    rng = ic.rng
    path = np.array([(4, 90), (18, 66), (11, 60), (27, 38), (21, 31), (43, 7), (47, 22), (68, 36)], float)
    strike(ic, [(branch(path, 1, (30, 76), rng, 3), 1.5, 0.1), (branch(path, 3, (8, 24), rng, 3), 1.5, 0.1),
                (branch(path, 5, (72, 9), rng, 3), 1.5, 0.1), (path, 0.5, 3.6)])
    for foot in ((38, 88.5), (75, 88)):                                  # the bolt runs out into the ground from under his feet
        ic.halo(foot, 8, BODY, 0.9, squash=0.4)
        ic.halo(foot, 4, CORE, 0.9, squash=0.5)
    ground = [[(38, 85), (30, 91), (24, 89.5), (17, 95), (7, 96)], [(40, 85), (47, 93), (52, 91.5), (60, 97)],
              [(74, 85), (83, 91), (87, 88.5), (97, 93)], [(72, 85), (74, 93), (80, 94), (84, 98)]]
    strike(ic, [(p, 2.1, 0.1) for p in ground])
    col, al = cv.load('land')
    fur = cv.tone(col, LIGHT, al, gamma=0.6)
    ic.put(*cv.place(fur, al, (62, 57), 72, 6), FINE, rough=0.2, relief=0.4, glow=0.2)
    ic.specks([(36, 46), (92, 30), (88, 62), (34, 66), (80, 14), (94, 78)], BODY, (0.6, 1.3))
    ic.bloom(0.65)
    return ic
