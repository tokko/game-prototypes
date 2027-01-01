"""Cinder Trio, Flame Lash, Comet, Phoenix Rush."""
import numpy as np

import canvas as cv
import forms
from canvas import BROAD, FINE, Icon, Layer, mix, rgb, spline

CORE, GOLD, BODY, DEEP, SHADOW, SMOKE = '#FFF3C4', '#FFC94A', '#FF9A2E', '#E2451B', '#7A1A12', '#2B2024'
HEAT = [(0.0, '#8E1C10'), (0.10, '#B82A14'), (0.2, DEEP), (0.36, '#F56A1E'), (0.5, BODY), (0.66, GOLD), (0.8, CORE), (1, '#FFFBE6')]


def sparks(ic, points, size=(0.6, 1.5)):
    for col, k in ((DEEP, 0.4), (GOLD, 0.6)):
        ic.specks([p for p in points if ic.rng.random() < k + 0.2], col, size, glow=0.9, stretch=None)


def cinder_trio():
    ic = Icon(201)
    ic.halo((64, 50), 24, DEEP, 0.35)
    for pts, w in [([(80, 27), (60, 16), (36, 19), (9, 40)], 8.4), ([(80, 75), (60, 86), (36, 84), (9, 64)], 8.4),
                   ([(86, 51), (64, 50), (38, 54), (8, 52)], 9.8)]:
        ic.put(*forms.fire(spline(pts, 140), lambda t: w * (1 - 0.72 * t), ic.rng, HEAT, ragged=1.5, cool=0.5), FINE, rough=0.3, glow=0.42)
    sparks(ic, [(90, 34), (91, 69), (46, 36), (40, 70), (20, 30), (22, 76), (60, 36), (58, 67)])
    ic.bloom(0.7)
    return ic


def flame_lash():
    ic = Icon(202)
    ic.halo((52, 48), 26, DEEP, 0.32)
    path = spline([(82, 24), (87, 54), (66, 81), (37, 81), (15, 58), (18, 30), (38, 10)], 220)
    width = lambda t: 2.0 + 10.5 * np.sin(np.pi * min(1, 0.05 + 0.92 * t)) ** 1.1 - 1.6 * t
    ic.put(*forms.fire(path, width, ic.rng, HEAT, ragged=1.0, cool=0.35, calm=0.25, fibre=0.2, length=20), FINE, rough=0.3, glow=0.42)
    snap = Layer()
    tip = np.array([82, 24.0])
    for a, r, w in [(-100, 20, 2.2), (-62, 15, 1.8), (-20, 13, 1.6), (-140, 15, 1.8), (24, 10, 1.3), (168, 12, 1.4)]:
        d = np.array([np.cos(np.radians(a)), np.sin(np.radians(a))])
        n = np.array([-d[1], d[0]]) * w
        snap.poly([tip + d * r, tip + n, tip - d * 2, tip - n], (tip, CORE, tip + d * r, GOLD))
    snap.radial(tip, 7, [(0, CORE, 1), (0.6, CORE, 1), (1, GOLD, 0)])
    ic.add(snap, FINE, rough=0.2, glow=1.0)
    sparks(ic, [(68, 10), (96, 40), (74, 36), (58, 58), (44, 40), (34, 52), (92, 76), (54, 96)])
    ic.bloom(0.7)
    return ic


def comet():
    ic = Icon(203)
    ic.halo((64, 64), 24, DEEP, 0.4)
    ic.put(*forms.cloud([(6, 26, 9), (18, 40, 10), (30, 54, 9), (28, 6, 9), (43, 16, 10), (56, 28, 9), (8, 8, 9)], ic.rng,
                        [(0, '#1E171C'), (0.4, SMOKE), (0.65, '#4A3C44'), (1, '#8A7880')], warm=('#C2481C', (0.5, 0.6))),
           BROAD, rough=1.0, relief=0.5)
    ic.put(*forms.fire(spline([(65, 65), (44, 44), (24, 25), (6, 8)], 160), lambda t: 24 * (1 - t) ** 0.62 + 1, ic.rng, HEAT,
                       ragged=1.5, cool=0.35, fibre=0.11, length=22), FINE, rough=0.3, glow=0.36)
    rock = Layer()
    forms.solid(rock, forms.rock(ic.rng, (14, 14, 14), 90, 0.25) + [68, 68, 0],
                [(0, '#240E0C'), (0.4, '#4E1A10'), (0.65, '#8E2C12'), (0.85, DEEP), (1, BODY)], ic.rng,
                light=np.array([-0.62, -0.6, 0.35]), edge=GOLD, edge_w=0.7, edge_a=0.9, inner=0.08, jitter=0.16)
    ic.add(rock, FINE, rough=0.4, glow=0.35)
    sparks(ic, [(94, 62), (60, 94), (84, 44), (42, 82), (94, 80), (78, 94), (66, 32), (30, 66)], (0.8, 1.8))
    ic.bloom(0.7)
    return ic


def plume(layer, base, tip, w, cols, bend=0.1, peak=0.5):
    """Flame feather: pale at the root, red at the tip, with a darker rim that keeps it apart from the next one."""
    a, b = np.asarray(base, float), np.asarray(tip, float)
    d = b - a
    path = spline([a, a + d * 0.5 + np.array([-d[1], d[0]]) * bend, b], 30)
    layer.poly(cv.outline(path, forms.leaf(w, peak)), (a, cols[0], b, cols[2], cols[1]), edge=mix(cols[2], SHADOW, 0.45),
               edge_w=0.45, edge_a=0.8)
    layer.follow(path, w * 2)


def wing(layer, arm, spread, reach, rng, side):
    """Swept wing: flight feathers rooted along the bone `arm` (shoulder, wrist, tip), the longest at the tip.

    `spread` holds the feather directions in degrees at the tip and at the shoulder, `reach` their lengths there.
    """
    bone = spline(arm, 80)
    for tones, k, w, n in (((BODY, DEEP, '#B3200F'), 1.0, 5.0, 11), ((GOLD, BODY, DEEP), 0.66, 4.4, 10), ((CORE, GOLD, BODY), 0.36, 3.4, 10)):
        for t in np.linspace(0, 1, n):                                   # 0 at the shoulder, 1 at the tip
            root, _ = forms.sample(bone, t)
            a = np.radians(spread[1] + (spread[0] - spread[1]) * t ** 0.8 + rng.uniform(-2, 2))
            r = k * (reach[1] + (reach[0] - reach[1]) * t ** 0.9) * rng.uniform(0.95, 1.05)
            plume(layer, root, root + np.array([np.cos(a), -np.sin(a)]) * r, w * (0.8 + 0.25 * t), tones, 0.10 * side)
    layer.taper(bone, lambda t: 2.0 * (1 - t) ** 0.6 + 0.4, GOLD)
    layer.taper(bone, lambda t: 1.0 * (1 - t) ** 0.6 + 0.2, CORE)


def tail(layer, root, rng):
    """Five long flame feathers and the shorter ones over them, spreading backwards from one root."""
    rows = (((BODY, DEEP, '#B3200F'), 3.7, ((-30, 45), (30, 41), (-15, 41), (15, 46), (0, 47))),
            ((GOLD, BODY, DEEP), 3.0, ((-22, 34), (22, 32), (-8, 35), (8, 37))),
            ((CORE, GOLD, BODY), 2.3, ((-30, 31), (30, 28), (-15, 29), (15, 31), (0, 33))))
    for tones, w, feathers in rows:
        for turn, r in feathers:
            a = np.radians(180 - turn + rng.uniform(-1.5, 1.5))
            d = np.array([np.cos(a), -np.sin(a)])
            plume(layer, root, root + d * r, w, tones, 0.005 * turn, 0.55)
            if w > 3.5:                                                  # the shaft of a long feather
                n = np.array([-d[1], d[0]]) * 0.005 * turn
                layer.taper(spline([root, root + (d * 0.5 + n) * r, root + d * r * 0.93]), lambda t: 0.75 * (1 - 0.8 * t), GOLD)


def phoenix_rush():
    ic = Icon(204)
    ic.halo((54, 50), 26, DEEP, 0.32)
    rng = ic.rng
    la = Layer()
    tail(la, np.array([47, 55]), rng)                                    # the root is behind the wolf's mane
    wing(la, [(76, 42), (71, 25), (60, 13), (47, 9)], (173, 200), (45, 30), rng, 1)
    wing(la, [(74, 58), (69, 76), (58, 88), (46, 92)], (187, 160), (43, 30), rng, -1)
    ic.add(la, FINE, rough=0.2, glow=0.3)
    body = Layer()
    body.poly(cv.outline(spline([(84, 47), (66, 49), (44, 52), (28, 54)], 60), lambda t: 11.5 * np.sin(np.pi * (0.22 + 0.74 * t))),
              ((84, 47), CORE, (30, 54), BODY, GOLD), angle=0.0)
    for y0, y1, x1, c in ((36, 28, 50, BODY), (38, 33, 44, GOLD), (55, 62, 58, BODY)):          # crest
        plume(body, (82, y0 + 4), (x1, y1), 2.6, (CORE, c, DEEP), 0.08)
    body.poly([(97, 53.5), (96.5, 48.5), (92, 44), (85, 40.5), (76, 40), (70, 44), (70, 54), (78, 56), (87, 54), (92, 51.5), (95, 51)],
              ((72, 48), GOLD, (95, 46), CORE), angle=0.2)
    body.poly([(97, 53.5), (96.5, 48.5), (92, 44.5), (88, 47), (89, 51), (94, 50.5)], BODY, angle=0.8)
    for y0, y1, x1 in ((42.5, 38.5, 66), (46, 44, 62), (49.5, 50, 64), (52.5, 56, 66)):
        plume(body, (86, y0), (x1, y1), 1.9, (CORE, GOLD, BODY), 0.05)
    ic.add(body, FINE, rough=0.15, glow=0.4)
    col, al = cv.load('varn_side')
    coat = cv.tone(col, [(0, '#3A120A'), (0.25, '#7E2A10'), (0.5, '#C84E16'), (0.78, '#F5822E'), (1, '#FFD890')], al, gamma=1.0)
    col, al, turned = cv.place(coat, al, (48.5, 54.5), 41, 4)
    x = cv.grid()[0]
    al = al * np.clip((x - 20 + 9 * cv.brush.noise(x.shape, (6, 40), rng)) / 10, 0, 1)
    ic.put(np.ones_like(col) * rgb('#5E1409'), np.clip(cv.blur(al, 0.8) * 3.5, 0, 0.9), turned, None, rough=0.4)
    ic.put(col, al, turned, FINE, rough=0.1, relief=0.4, glow=0.1)
    eye = Layer()
    eye.poly([(60.8, 49.0), (64.3, 50.2), (61.7, 51.0)], '#FFE9A0')
    eye.poly([(80, 44.5), (87, 46.6), (81, 47.8)], SHADOW)
    ic.add(eye, None, glow=0.3)
    sparks(ic, [(10, 40), (8, 66), (20, 84), (80, 26), (74, 76), (90, 66), (62, 10), (54, 92)])
    ic.bloom(0.6)
    return ic
