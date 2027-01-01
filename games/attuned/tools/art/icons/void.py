"""Null Dart, Gravity Well, Eclipse, Riftwalk: black bodies with one thin bright edge."""
import numpy as np

import brush
import canvas as cv
import forms
from canvas import FINE, Icon, Layer, ramp, rgb, spline

BLACK, DEEP, RIM, PALE, RING, STAR = '#0E0816', '#3B1E5C', '#D14BE6', '#E9B4F2', '#FFFFFF', '#E9DCFF'
NIGHT = [(0, '#07040C'), (0.5, BLACK), (0.75, '#1E1030'), (0.92, '#43235E'), (1, '#8A4CAE')]


def ellipse(c, rx, ry, turn=0.0, a0=0, a1=360, n=140):
    t = np.radians(np.linspace(a0, a1, n))
    p = np.stack([rx * np.cos(t), ry * np.sin(t)], 1)
    k = np.radians(turn)
    return np.asarray(c) + p @ np.array([[np.cos(k), np.sin(k)], [-np.sin(k), np.cos(k)]])


def rings(ic, path, w, glow=0.9):
    """Bright ring: magenta spill, white line."""
    la = Layer()
    la.taper(path, lambda t: w * 1.9, '#7E2C9A', 0.85)
    la.taper(path, lambda t: w * 1.15, RIM)
    ic.add(la, FINE, rough=0.5, glow=glow)
    la = Layer()
    la.taper(path, lambda t: w * 0.5, RING)
    ic.add(la, None, rough=0.2, glow=glow)


def stars(ic, inside, n, size=(0.35, 0.9)):
    """Stars where the mask is set."""
    la = Layer()
    y, x = np.nonzero(inside > 0.9)
    for i in ic.rng.choice(len(x), n, replace=False):
        r = ic.rng.uniform(*size)
        p = np.array([x[i], y[i]]) / cv.U
        la.poly([p + [0, -r * 2.2], p + [r * 0.45, 0], p + [0, r * 2.2], p + [-r * 0.45, 0]], STAR)
        la.poly([p + [-r * 2.2, 0], p + [0, r * 0.45], p + [r * 2.2, 0], p + [0, -r * 0.45]], RING)
    ic.add(la, None, glow=0.9)


def null_dart():
    ic = Icon(501)
    ic.halo((54, 46), 25, '#7E2C9A', 0.5, 0.6, -np.pi / 4)
    la = Layer()
    for i, (a, b, c) in enumerate([((44, 60), (26, 66), (5, 86)), ((40, 56), (22, 58), (4, 70)), ((46, 64), (34, 78), (16, 96)),
                                   ((42, 58), (28, 74), (8, 92)), ((36, 60), (18, 70), (3, 80)), ((44, 66), (40, 80), (30, 96))]):
        la.taper(spline([a, b, c]), lambda t: 1.5 * (1 - t) + 0.25, PALE if i % 2 else '#A45CC8', 0.9)
    ic.add(la, FINE, rough=0.6, glow=0.45)
    ring = ((57, 43), 10.5, 25, 45)
    rings(ic, ellipse(ring[0], ring[1], ring[2], ring[3], 90, 270), 1.5)
    edge = Layer()
    edge.taper(spline([(18, 82), (54, 46), (94, 6)]), forms.leaf(9.2, 0.5), RIM)
    edge.taper(spline([(18, 82), (54, 46), (94, 6)]), forms.leaf(8.0, 0.5), RING)
    ic.add(edge, FINE, rough=0.25, glow=0.75)
    ic.bloom(0.8)
    la = Layer()
    forms.solid(la, forms.shard((20, 80), (92, 8), 7.0, 6, 0.55, 0.3, ic.rng, 0.06), NIGHT, ic.rng, edge='#B070D8', edge_w=0.6, edge_a=0.8, jitter=0.04, inner=0.05)
    ic.add(la, FINE, rough=0.15, relief=0.5)
    rings(ic, ellipse(ring[0], ring[1], ring[2], ring[3], -90, 90), 1.8)
    ic.specks([(76, 44), (82, 34), (62, 18), (40, 32), (72, 62), (30, 44)], STAR, (0.6, 1.2))
    ic.bloom(0.4)
    return ic


def gravity_well():
    ic = Icon(502)
    x, y = cv.grid()
    dx, dy = x - 50, y - 50
    k = np.radians(-20)
    u, v = dx * np.cos(k) + dy * np.sin(k), (-dx * np.sin(k) + dy * np.cos(k)) / 0.62
    r, th = np.hypot(u, v), np.arctan2(v, u)
    h, n = 360, 720
    tex = 0.6 * brush.noise((h, n), (9, 120), ic.rng) + 0.4 * brush.noise((h, n), (22, 160), ic.rng)
    tex = np.minimum(tex, np.roll(tex, n // 2, 1)[:, ::-1]) * 0.5 + tex * 0.5
    swirl = (th / (2 * np.pi) + 0.42 * np.log(np.maximum(r, 1) / 20)) % 1
    arms = 0.5 + 0.5 * np.cos(2 * np.pi * swirl * 3)
    s = tex[np.clip(r * 6, 0, h - 1).astype(int), (swirl * (n - 1)).astype(int)]
    fall = np.clip((48 - r) / 27, 0, 1) ** 0.8
    heat = np.clip(fall * (0.30 + 0.75 * arms) * (0.45 + 1.0 * s), 0, 1)
    col = ramp([(0, '#1B1030'), (0.2, DEEP), (0.42, '#8A34AC'), (0.62, RIM), (0.82, PALE), (1, RING)], heat)
    a = np.clip(heat * 3.4 - 0.35, 0, 1) * np.clip((r - 19) / 2, 0, 1)
    ang = np.arctan2(dy, dx) + np.pi / 2 + 0.35
    ic.halo((50, 50), 24, '#7E2C9A', 0.45)
    ic.put(col, a, ang.astype(np.float32), FINE, rough=0.5, glow=0.35)
    disc = Layer()
    disc.poly(ellipse((50, 50), 19, 19), '#05030A')
    ic.add(disc, None, rough=0.2)
    rings(ic, ellipse((50, 50), 19.5, 19.5), 1.7, 1.0)
    for a0, rr, size in ((25, 37, 3.4), (110, 41, 2.8), (190, 36, 3.6), (285, 42, 3.0), (330, 33, 2.0), (150, 30, 1.8)):
        p = ellipse((50, 50), rr, rr * 0.75, -20, a0, a0, 1)[0]
        la = Layer()
        forms.solid(la, forms.rock(ic.rng, (size, size * 0.8, size), 12, 0.35) + [*p, 0], [(0, '#1B1626'), (0.5, '#5A4E68'), (1, '#E0D0EA')],
                    ic.rng, edge=PALE, edge_w=0.4)
        ic.add(la, FINE, rough=0.3)
    ic.bloom(0.8)
    return ic


def eclipse():
    ic = Icon(503)
    ic.halo((40, 50), 24, '#7E2C9A', 0.5)
    c = np.array([34, 50.0])
    beam = Layer(0.0)
    for w, col in ((16, '#5A2078'), (12.5, RIM), (9.6, RING), (7.4, '#07040C')):
        beam.poly([(c[0], 50 - w * 0.75), (72, 50 - w * 0.92), (101, 50 - w * 1.05), (101, 50 + w * 1.05), (72, 50 + w * 0.92), (c[0], 50 + w * 0.75)], col)
    ic.add(beam, FINE, rough=0.9, glow=0.5)
    la = Layer(0.0)
    for y, x0, x1, w in ((45, 48, 86, 0.7), (54, 56, 97, 0.8), (49.5, 62, 92, 0.5)):
        la.taper(spline([(x0, y), (x1, y + 0.4)]), forms.leaf(w, 0.5), '#9A4CC0', 0.9)
    for x, y, d in ((62, 34, -1), (78, 31, -1), (90, 33, -1), (68, 66, 1), (84, 69, 1)):
        la.taper(spline([(x, y), (x + 9, y + d * 3), (x + 15, y + d * 8)]), lambda t: 1.3 * (1 - t) + 0.1, RIM)
    ic.add(la, FINE, rough=0.4, glow=0.5)
    ic.bloom(0.8)
    disc = Layer()
    disc.poly(ellipse(c, 17, 17), '#05030A')
    ic.add(disc, None, rough=0.2)
    rings(ic, ellipse(c, 17.5, 17.5), 1.9, 1.0)
    col, al = cv.load('hand_cup')
    fur = cv.tone(col, [(0, '#120A1E'), (0.3, '#34204E'), (0.55, '#6E3E92'), (0.8, '#C28BD8'), (1, '#FFF0FF')], al, gamma=0.9)
    for flip, y, turn in ((False, 83, 104), (True, 17, 76)):
        hc, ha, ang = cv.place(fur, al, (23, y), 38, turn, flip)
        ic.put(np.ones_like(hc) * rgb('#0B0612'), np.clip(cv.blur(ha, 0.8) * 3, 0, 1), ang, None, rough=0.3)
        ic.put(hc, ha, ang, FINE, rough=0.15, relief=0.4, glow=0.08)
    ic.bloom(0.6)
    return ic


def riftwalk():
    ic = Icon(504)
    ic.halo((50, 50), 20, '#7E2C9A', 0.7, 1.7)
    axis = spline([(56, 3), (50, 30), (50, 68), (44, 97)], 160)
    lens = lambda w: (lambda t: w * np.sin(np.pi * t) ** 0.95)
    for w, col, g in ((22, '#4A1F66', 0.2), (18.5, RIM, 0.7), (15.8, RING, 0.9)):
        la = Layer()
        la.poly(cv.outline(axis, lens(w)), col)
        la.angle[:] = np.pi / 2
        ic.add(la, FINE, rough=1.0, glow=g)
    ic.bloom(0.85)
    s, u, a, ang = forms.along(axis, lens(13.9))
    x, y = cv.grid()
    neb = brush.noise(x.shape, (90, 45), ic.rng) * 0.65 + brush.noise(x.shape, (34, 20), ic.rng) * 0.35
    v = np.clip((neb - 0.45) * 2.0, 0, 1) * (1 - np.abs(u) ** 2 * 0.4)
    ic.put(ramp([(0, '#05030A'), (0.35, '#160B28'), (0.7, '#4B2472'), (1, '#9A52B8')], v), a, ang, FINE, rough=0.4, relief=0.3)
    stars(ic, np.clip(a * 1.1, 0, 1) * (np.abs(u) < 0.8), 22, (0.45, 1.3))
    cracks = Layer()
    for x0, y0, x1, y1 in ((63, 34, 84, 22), (64, 58, 88, 66), (36, 40, 14, 30), (35, 62, 14, 74), (56, 82, 72, 92), (47, 16, 32, 8)):
        cracks.taper(spline([(x0, y0), (x1, y1)]), lambda t: 0.9 * (1 - t) + 0.08, PALE)
    ic.add(cracks, FINE, rough=0.2, glow=0.8)
    ic.specks([(80, 44), (20, 52), (76, 76), (24, 20), (84, 56), (18, 86), (72, 10)], STAR, (0.7, 1.5), stretch=np.pi / 2)
    ic.bloom(0.45)
    return ic
