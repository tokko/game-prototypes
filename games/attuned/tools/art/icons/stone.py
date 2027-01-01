"""Boulder, Spine Ridge, Obelisk, Quakestep: matt rock, light only in the seams."""
import numpy as np

import canvas as cv
import forms
from canvas import BROAD, FINE, Icon, Layer, rgb, spline

SEAM, PALE, DUST, ROCK = '#E9C57C', '#FFE9B4', '#C2AE8C', '#8A8076'
STONE = [(0, '#1E191D'), (0.25, '#342D30'), (0.48, '#544B46'), (0.68, ROCK), (0.86, '#B9AB92'), (1, '#E3D5B4')]
TURF = [(0, '#2C2E1E'), (0.4, '#5E6238'), (0.75, '#968A48'), (1, '#CDB56C')]


def mass(ic, verts, glow=0.0, edge='#F0E2C0', jitter=0.12, rough=0.5, stops=STONE, edge_w=0.7):
    la = Layer()
    forms.solid(la, verts, stops, ic.rng, edge=edge, edge_w=edge_w, edge_a=0.75, jitter=jitter, inner=0.12)
    ic.add(la, BROAD, rough=rough, relief=0.6, glow=glow)


def seam(ic, paths, w=1.1):
    """Cracks that glow steadily from inside the rock."""
    la = Layer()
    for p in paths:
        forms.jagged(la, p, w * 1.7, 0.5, '#9A6A2C', 0.9)
    ic.add(la, FINE, rough=0.6, glow=0.4)
    la = Layer()
    for p in paths:
        forms.jagged(la, p, w, 0.25, SEAM)
        forms.jagged(la, p, w * 0.45, 0.1, PALE)
    ic.add(la, None, rough=0.4, glow=1.1)


def dust(ic, puffs, alpha=0.9):
    ic.put(*forms.cloud(puffs, ic.rng, [(0, '#3A3234'), (0.4, '#75685A'), (0.7, DUST), (1, '#EAD9B6')]), BROAD, rough=0.8, relief=0.4, alpha=alpha)


def turf(ic, edge, normal=(0, -1), length=6, n=90):
    """Grass along an upper edge."""
    rng = ic.rng
    path = spline(edge, 160)
    la = Layer(np.pi / 2)
    for i in np.sort(rng.integers(0, len(path), n)):
        p = path[i] + rng.uniform(-1, 1, 2)
        a = np.arctan2(normal[1], normal[0]) + rng.uniform(-0.75, 0.75)
        d = np.array([np.cos(a), np.sin(a)]) * length * rng.uniform(0.5, 1.15)
        c = cv.ramp(TURF, rng.uniform(0.15, 1))
        la.taper(spline([p - d * 0.55, p + d * 0.4, p + d + [rng.uniform(-1.5, 1.5), 0]], 14), lambda t: 0.95 * (1 - t) + 0.12, c)
    ic.add(la, FINE, rough=0.2, relief=0.4)


def chips(ic, places, size=(1.6, 3.4)):
    for x, y in places:
        r = ic.rng.uniform(*size)
        mass(ic, forms.rock(ic.rng, (r, r * 0.8, r), 12, 0.3) + [x, y, 0], rough=0.3, edge_w=0.4)


def boulder():
    ic = Icon(401)
    ic.halo((54, 52), 27, SEAM, 0.27)
    la = Layer()
    for (x, y), n, w in (((26, 30), 24, 1.5), ((20, 46), 19, 2.0), ((18, 60), 17, 1.6), ((26, 75), 20, 1.4), ((38, 86), 16, 1.0)):
        la.taper(spline([(x - n * 0.9, y - n * 0.32), (x - n * 0.35, y - n * 0.06), (x + 6, y + 2)]), forms.leaf(w, 0.7), DUST, 0.8)
    ic.add(la, FINE, rough=0.8, glow=0.1)
    mass(ic, forms.rock(ic.rng, (34, 27, 26), 40, 0.45) @ forms.turn(18, 24, 14).T + [56, 54, 0])
    seam(ic, [[(33, 58), (42, 55), (47, 62), (57, 58), (63, 66), (74, 62)], [(57, 58), (60, 48), (68, 45)], [(47, 62), (46, 72), (52, 77)]])
    turf(ic, [(27, 40), (36, 30), (52, 26), (70, 28), (82, 36)], (0.15, -1), 7.5, 150)
    chips(ic, [(22, 84), (90, 66), (84, 80), (92, 24), (12, 26), (62, 91)])
    ic.bloom(0.7)
    return ic


def spine_ridge():
    ic = Icon(402)
    ic.halo((50, 66), 27, SEAM, 0.30)
    feet = [((89, 36), 19, 5.4), ((76, 46), 29, 7.0), ((60, 58), 42, 9.0), ((41, 73), 58, 11.5), ((17, 91), 74, 14.5)]
    seam(ic, [[(8, 97), (28, 87), (43, 74), (59, 61), (71, 50), (85, 40), (97, 33)]], 2.6)
    for (x, y), h, w in feet:
        lean = h * 0.17
        mass(ic, forms.shard((x - lean * 0.2, y + h * 0.10), (x + lean, y - h), w * 0.62, 5, 0.20, 0.5 + x, ic.rng, 0.08), jitter=0.16, rough=0.4)
        if w > 8:
            mass(ic, forms.shard((x + w * 0.8, y + 2), (x + w * 1.45, y - h * 0.24), w * 0.32, 5, 0.25, 1.0, ic.rng, 0.1), rough=0.4)
        dust(ic, [(x - w * 0.8, y + h * 0.05, w * 0.42), (x, y + h * 0.10, w * 0.46), (x + w * 0.7, y + h * 0.06, w * 0.40)])
        seam(ic, [[(x - w * 0.35, y - h * 0.02), (x - w * 0.05, y - h * 0.16), (x + w * 0.10, y - h * 0.24), (x + w * 0.05, y - h * 0.42)]], 0.3 + w * 0.08)
    chips(ic, [(52, 22), (45, 12), (75, 26), (8, 34), (88, 60), (64, 82)], (1.2, 2.6))
    ic.bloom(0.8)
    return ic


def obelisk():
    ic = Icon(403)
    ic.halo((50, 46), 24, SEAM, 0.32, 1.5)
    dust(ic, [(24, 88, 8), (36, 91, 9), (50, 93, 9), (66, 91, 9), (78, 88, 7)])
    b, t = 14.0, 8.6
    v = [(sx * b, 42, sz * b) for sx in (-1, 1) for sz in (-1, 1)] + [(sx * t, -30, sz * t) for sx in (-1, 1) for sz in (-1, 1)] + [(0, -44, 0)]
    mass(ic, np.array(v, float) @ forms.turn(-9, 17, -3).T + [50, 48, 0], jitter=0.03, rough=0.5, edge_w=0.9)
    seam(ic, [[(40, 82), (45, 75), (43, 68), (47, 64)], [(63, 80), (60, 73), (63, 66)]], 0.7)
    rune = Layer()
    k = lambda x, y: (52.6 + x * 0.60 + y * 0.03, 47 + y * 0.80 + x * 0.05)
    pent = [k(12.5 * np.sin(2 * np.pi * i / 5), -13.5 * np.cos(2 * np.pi * i / 5)) for i in range(5)]
    for w, c in ((3.8, '#A8702C'), (2.4, SEAM), (1.0, '#FFF6DA')):
        rune.line(pent + [pent[0]], w, c)
        rune.line([k(-11.5, 1.5), k(11.5, 1.5)], w, c)
    ic.add(rune, FINE, rough=0.35, glow=0.9)
    for x, y, r in ((21, 89, 7), (34, 94, 5), (80, 88, 7.5), (67, 94, 5)):
        mass(ic, forms.rock(ic.rng, (r, r * 0.7, r), 14, 0.4) + [x, y, 0], rough=0.4, edge_w=0.5)
    chips(ic, [(24, 60), (80, 56), (76, 28), (20, 36)], (1.0, 2.2))
    ic.bloom(0.8)
    return ic


def quakestep():
    ic = Icon(404)
    ic.halo((58, 46), 27, SEAM, 0.30)
    dust(ic, [(8, 88, 6), (18, 92, 7), (31, 94, 7), (44, 95, 6)])
    slab = np.array([(x, y, z) for x in (-22, 23) for y in (-5, 6) for z in (-13, 13)], float)
    slab[[0, 1, 2, 3]] += [[0, 1, 0], [3, -1, 2], [3, 3, 0], [-2, 2, 0]]
    slab = np.vstack([slab, [(-3, 9, 3), (11, 8, -6), (-15, 7, 2)]])
    r, at = forms.turn(26, 12, 33), [27, 76, 0]
    seam(ic, [[(4, 82), (15, 90), (28, 92), (42, 97), (53, 97)]], 1.6)
    mass(ic, slab @ r.T + at, rough=0.6)
    top = np.array([(-22, -5, -13), (23, -5, -13), (23, -5, 13), (-22, -5, 13)], float) @ r.T + at
    la = Layer(np.radians(33))
    la.poly(top[:, :2], (top[0, :2], '#4C5230', top[2, :2], '#8C8446'))
    ic.add(la, BROAD, rough=0.8, relief=0.6)
    turf(ic, top[[0, 1], :2], (0.4, -1), 4.5, 60)
    turf(ic, top[[3, 2], :2], (0.4, -1), 3.6, 50)
    la = Layer()
    for pts, w in (([(20, 66), (15, 42), (25, 20), (46, 9)], 1.25), ([(28, 68), (26, 52), (30, 41), (36, 35)], 0.7), ([(36, 75), (36, 67), (38, 62)], 0.6)):
        path = spline(pts, 80)                                          # the throw: every streak ends behind his back
        la.taper(path, lambda t: 0.12 + w * np.sin(np.pi * t ** 1.3), SEAM, 0.95)
        la.taper(path, lambda t: 0.08 + 0.45 * w * np.sin(np.pi * t ** 1.3), PALE)
    ic.add(la, FINE, rough=0.8, glow=0.7)
    col, al = cv.load('toss')
    coat = cv.tone(col, [(0, '#2A2322'), (0.2, '#4C4139'), (0.42, '#83725D'), (0.66, '#B9A582'), (0.88, '#E6D3AC'), (1, '#FFF2D2')], al, gamma=0.85)
    h, w = al.shape
    y, x = np.mgrid[0:h, 0:w]
    head = np.clip(1.6 - np.hypot((x - 400) / 130, (y - 80) / 100), 0, 1)[..., None]
    coat = np.clip(coat * (0.80 + 0.34 * head) + 0.03 * head, 0, 1)
    c, a, ang = cv.place(coat, al, (59.5, 41.5), 77, 0)
    ic.put(np.ones_like(c) * rgb('#1A1518'), np.clip(cv.blur(a, 0.8) * 3, 0, 0.95), ang, None, rough=0.3)
    ic.put(c, a, ang, FINE, rough=0.1, relief=0.4, glow=0.10)
    face = Layer()
    face.poly([(88.0, 14.0), (92.6, 15.0), (91.6, 16.0), (88.6, 15.6)], '#2A1D18')
    face.poly([(95.0, 18.2), (96.8, 18.0), (97.2, 20.0), (95.6, 20.6)], '#3A2A24')
    ic.add(face, None, rough=0.1)
    chips(ic, [(9, 58), (24, 58), (6, 44), (33, 47), (62, 86), (55, 92), (70, 93), (9, 26), (90, 72)], (1.2, 3.0))
    ic.bloom(0.65)
    return ic
