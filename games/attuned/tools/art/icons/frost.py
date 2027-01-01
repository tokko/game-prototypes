"""Ice Lance, Rime Fan, Hail Crown, Glissade."""
import numpy as np

import canvas as cv
import forms
from canvas import FINE, Icon, Layer, rgb, spline

CORE, BODY, DEEP, SHADOW = '#F2FAFF', '#9AD4FF', '#4A86D8', '#233E78'
ICE = [(0.0, SHADOW), (0.30, '#3A6CBC'), (0.5, DEEP), (0.66, '#7DBEF5'), (0.82, '#B4E0FF'), (1.0, CORE)]
DUSK = [(0.0, '#1C2F60'), (0.4, '#2F569E'), (0.7, DEEP), (1.0, '#8CC6F6')]


def crystal(ic, tail, tip, width, belly=0.62, roll=0.35, glow=0.3, sides=6, rough=0.12, edge=0.6, stops=ICE, depth=1.0):
    la = Layer()
    forms.solid(la, forms.shard(tail, tip, width, sides, belly, roll, ic.rng, rough, depth), stops, ic.rng,
                edge=CORE, edge_w=edge, edge_a=0.9, back=0.4, alpha=0.96, jitter=0.12, inner=0.14)
    ic.add(la, FINE, rough=0.15, glow=glow, relief=0.5)


def ice_lance():
    ic = Icon(101)
    ic.halo((56, 46), 24, DEEP, 0.55, 0.55, -np.pi / 4)
    for x, y, s, w in [(8, 62, 14, 1.9), (26, 80, 15, 2.2), (42, 94, 12, 1.8), (62, 88, 9, 1.4)]:
        crystal(ic, (x, y), (x + s, y - s * 1.05), w, glow=0.5, sides=4, rough=0)
    crystal(ic, (22, 58), (62, 24), 5.6, 0.5, roll=0.2, glow=0.1, stops=DUSK)
    crystal(ic, (42, 80), (80, 44), 6.0, 0.5, roll=0.8, glow=0.1, stops=DUSK)
    crystal(ic, (9, 91), (92, 8), 11.8, 0.64, roll=0.30, glow=0.34, edge=0.9)
    ridge = Layer()
    ridge.taper(spline([(26, 74), (56, 44), (91, 9)]), forms.leaf(0.9, 0.7), CORE, 0.9)
    ic.add(ridge, None, glow=0.9)
    ic.specks([(76, 34), (86, 32), (62, 12), (48, 20), (74, 58), (34, 40)], CORE, (0.7, 1.4))
    ic.bloom(0.75)
    return ic


def rime_fan():
    ic = Icon(102)
    ic.halo((50, 62), 26, DEEP, 0.6, 0.8)
    root = np.array([50, 97.0])
    order = [0, 8, 1, 7, 2, 6, 3, 5, 4]
    for i in order:
        a = np.radians(-90 + (i - 4) * 18.5 + ic.rng.uniform(-1.5, 1.5))
        d = np.array([np.cos(a), np.sin(a)])
        mid = abs(i - 4)
        ln = (89, 78, 69, 56, 45)[mid] + ic.rng.uniform(-2, 2)
        crystal(ic, root + d * 14, root + d * ln, (5.6, 4.9, 4.7, 4.3, 3.9)[mid], 0.60, roll=0.5, glow=0.34,
                sides=5, rough=0.05, edge=0.6)
    mist = Layer()
    mist.radial((50, 98), 24, [(0, CORE, 0.95), (0.4, BODY, 0.6), (1, DEEP, 0)])
    ic.add(mist, cv.SOFT, rough=1, glow=0.7)
    ic.specks([(30, 14), (70, 14), (12, 38), (88, 38), (40, 20), (61, 22)], CORE, (0.6, 1.2))
    ic.bloom(0.75)
    return ic


def hail_crown():
    ic = Icon(103)
    ic.halo((50, 52), 26, DEEP, 0.55, 0.75)
    ring = [(np.radians(15 + 60 * i)) for i in range(6)]
    path = np.stack([50 + 37 * np.cos(np.linspace(0, 2 * np.pi, 200)), 60 + 17 * np.sin(np.linspace(0, 2 * np.pi, 200))], 1)
    for half in (0, 1):
        band = Layer()
        q = path[100:] if half == 0 else path[:101]
        band.taper(q, lambda t: 1.5 if half else 0.9, DEEP if half == 0 else BODY)
        band.taper(q, lambda t: 0.7 if half else 0.4, BODY if half == 0 else CORE)
        ic.add(band, FINE, glow=0.6)
        for a in sorted(ring, key=lambda v: np.sin(v)):
            if (np.sin(a) > 0.01) != bool(half):
                continue
            k = 0.78 + 0.24 * np.sin(a)
            c = np.array([50 + 37 * np.cos(a), 60 + 17 * np.sin(a)])
            lean = np.array([np.cos(a) * 9, 0])
            crystal(ic, c + np.array([0, 15]) * k - lean * 0.4, c - np.array([0, 40]) * k + lean, 6.4 * k, 0.34, roll=0.4 + a, glow=0.3,
                    sides=6, rough=0.06, edge=0.7, stops=ICE if half else ICE)
    ic.specks([(50, 40), (30, 90), (72, 92), (8, 40), (92, 36), (42, 60)], CORE, (0.6, 1.3))
    ic.bloom(0.7)
    return ic


def glissade():
    ic = Icon(104)
    ic.halo((56, 62), 26, DEEP, 0.55, 0.7)
    path = spline([(20, 14), (6, 34), (12, 62), (42, 82), (97, 75)], 260)
    width = lambda t: 0.8 + 11.5 * t ** 1.3 * min(1.0, (1.0 - t) * 4.5) ** 0.7
    s, u, a, ang = forms.along(path, width)
    e, cell = forms.hexes(forms.even(s, a, width), u + 0.2, 0.85)
    v = 0.30 + 0.42 * cell - 0.16 * u
    ic.put(cv.ramp(ICE, np.clip(v, 0, 1)), a, ang, FINE, rough=0.3, relief=0.5, glow=0.22)
    rim = np.clip((0.11 - e) * 14, 0, 1) + np.clip((np.abs(u) - 0.84) * 10, 0, 1)
    ic.put(np.ones((cv.S, cv.S, 3), np.float32) * rgb(CORE), a * np.clip(rim, 0, 1), ang, None, rough=0.5, glow=0.5)
    for x, y, h, lean in [(84, 80, 24, 12), (93, 78, 15, 8), (72, 96, 13, 7), (22, 80, 11, -8), (8, 50, 9, -6)]:
        crystal(ic, (x, y), (x + lean * 0.4, y - h), 2.6, 0.4, glow=0.4, sides=5, edge=0.5)
    col, al = cv.load('slide')
    fur = cv.tone(col, [(0, '#16203F'), (0.25, '#45639E'), (0.5, '#A9C2E4'), (0.75, '#EEF4FB'), (1, '#FFFFFF')], al, gamma=0.8)
    ic.put(*cv.place(fur, al, (55, 42), 70, 4), FINE, rough=0.1, relief=0.4, glow=0.14)
    streaks = Layer()
    for x, y, n in [(26, 24, 16), (18, 36, 13), (28, 48, 9)]:
        streaks.taper(spline([(x - n, y - 1), (x, y)]), forms.leaf(0.55, 0.7), BODY, 0.85)
    ic.add(streaks, None, glow=0.5)
    ic.specks([(92, 54), (86, 62), (96, 62), (76, 96), (34, 92)], CORE, (0.6, 1.3))
    ic.bloom(0.7)
    return ic
