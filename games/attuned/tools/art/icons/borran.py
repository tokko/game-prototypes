"""Magma Maul, Kiln Roar, Slag Barrage, Horn Charge, Bulwark, and the sun medallion."""
import numpy as np

import canvas as cv
import forms
from canvas import BROAD, FINE, Icon, Layer, ramp, rgb, spline

CORE, GOLD, BODY, DEEP, SHADOW, CRUST = '#FFF3C4', '#FFC94A', '#FF9A2E', '#E2451B', '#7A1A12', '#2B2024'
MOLTEN = [(0, SHADOW), (0.2, '#A82A12'), (0.4, DEEP), (0.62, '#F9761F'), (0.8, BODY), (0.92, GOLD), (1, CORE)]
SLAG = [(0, '#120C10'), (0.3, CRUST), (0.55, '#4A343A'), (0.8, '#7C5A58'), (1, '#C79A7A')]
BRONZE = [(0, '#1F1410'), (0.25, '#4E3520'), (0.5, '#8C6636'), (0.72, '#C49A56'), (0.9, '#F2D08A'), (1, '#FFF2CC')]


def cracks(ic, paths, w=1.4):
    """Molten seams in a dark crust."""
    for k, col, g in ((2.0, DEEP, 0.5), (1.15, BODY, 0.7), (0.5, CORE, 1.0)):
        la = Layer()
        for p in paths:
            forms.jagged(la, p, w * k, w * k * 0.35, col)
        ic.add(la, FINE if k > 1.5 else None, rough=0.5, glow=g)


def drops(ic, items):
    """Falling molten drops: (x, y, size, direction in degrees)."""
    la = Layer()
    for x, y, r, a in items:
        d = np.array([np.cos(np.radians(a)), np.sin(np.radians(a))])
        path = spline([np.array([x, y]) - d * r * 0.3, np.array([x, y]) + d * r * 3.2], 24)
        for k, col in ((1, DEEP), (0.7, BODY), (0.4, CORE)):
            la.taper(path, forms.drop(0.25, r * k), col)
    ic.add(la, FINE, rough=0.3, glow=0.7)


def magma_maul():
    ic = Icon(601)
    ic.halo((60, 40), 26, DEEP, 0.42)
    swing = spline([(66, 22), (46, 14), (26, 22), (12, 42), (8, 64)], 160)
    ic.put(*forms.fire(swing, lambda t: 15 * (1 - t) ** 0.7 + 1, ic.rng, MOLTEN, ragged=1.5, cool=0.55, fibre=0.14, length=20),
           FINE, rough=0.3, glow=0.35)
    haft = Layer()
    path = spline([(28, 96), (46, 66), (62, 38)], 60)
    haft.taper(path, lambda t: 4.2 - 0.6 * t, '#0F0A0D')
    haft.taper(path + [-0.7, -0.4], lambda t: 2.9 - 0.4 * t, '#4A343A')
    haft.taper(path + [-1.4, -0.8], lambda t: 1.0, '#A07868')
    for t in (0.08, 0.2, 0.32):
        q, a = forms.sample(path, t)
        n = np.array([-np.sin(a), np.cos(a)])
        haft.line([q - n * 3.7, q + n * 3.7], 2.4, '#5E4426')
        haft.line([q - n * 3.4 - [0.3, 0.3], q + n * 1.0 - [0.3, 0.3]], 1.0, '#C49A56')
    ic.add(haft, FINE, rough=0.4)
    box = np.array([(x, y, z) for x in (-25, 25) for y in (-14.5, 14.5) for z in (-13, 13)], float)
    box = np.vstack([box, [(-29, 0, 0), (30, 1, 2), (0, -17, 4), (4, 16, 6), (-14, -15, 15), (16, 10, 16)]]) + ic.rng.uniform(-1.6, 1.6, (14, 3))
    la = Layer()
    forms.solid(la, box @ forms.turn(-16, 22, 31).T + [67, 34, 0], SLAG, ic.rng, edge='#D98A5A', edge_w=0.8, edge_a=0.7, jitter=0.1)
    ic.add(la, BROAD, rough=0.6, relief=0.6)
    cracks(ic, [[(46, 26), (54, 24), (58, 32), (67, 31), (73, 40), (84, 42)], [(58, 32), (56, 40), (62, 46)], [(67, 31), (71, 22), (68, 18)],
                [(73, 40), (70, 48), (76, 54)], [(84, 42), (88, 36)]], 1.5)
    drops(ic, [(82, 66, 2.6, -80), (68, 62, 2.0, -85), (92, 58, 1.6, -80), (50, 52, 1.4, -110), (86, 82, 1.7, -85), (16, 78, 1.8, -70), (30, 40, 1.5, -40)])
    ic.bloom(0.7)
    return ic


def kiln_roar():
    ic = Icon(602)
    ic.halo((56, 52), 27, DEEP, 0.5)
    t = np.linspace(0.93 * np.pi, 2.91 * np.pi, 260)          # the ends meet behind the mane
    ring = np.stack([51 + 40 * np.cos(t), 51.5 + 40 * np.sin(t)], 1)
    ic.put(*forms.fire(ring, lambda v: 6.0 - 2.4 * v, ic.rng, MOLTEN, ragged=0.9, cool=0.25, fibre=0.2), FINE, rough=0.4, glow=0.35)
    col, al = cv.load('roar')
    h, w = al.shape
    size, mid = 80, np.array([49.0, 46.5])
    at = lambda px, py: mid + (np.array([px, py]) - [w / 2, h / 2]) * size / h
    for end, r in (((95, 59), 2.4), ((94, 90), 2.8), ((97, 74), 4.6)):                        # the breath, from behind the far lip
        breath = spline([at(405, 365), (np.array(end) + at(405, 365)) / 2 + [0, (74 - end[1]) * -0.10], end], 80)
        ic.put(*forms.fire(breath, lambda v: r * (0.5 + 0.9 * v) * (1 - v) ** 0.6 + 0.2, ic.rng, MOLTEN, ragged=2.2, cool=0.45, length=7), FINE, rough=0.8,
               alpha=0.85, glow=0.4)
    head = Layer()                                                                            # the outline leaves the shoulders out
    head.poly([at(*q) for q in ((0, 0), (520, 0), (520, 264), (474, 264), (468, 330), (440, 372), (436, 436), (402, 452), (368, 440), (344, 412),
                                (300, 420), (200, 428), (110, 420), (40, 396), (0, 372))], '#FFFFFF')
    c, a, ang = cv.place(col, al, mid, size)
    x, y = cv.grid()
    a = a * np.clip(cv.blur(head.arrays()[1], 1.2) * 4 - 1.5 + 2.4 * (cv.brush.noise(x.shape, (30, 7), ic.rng) - 0.5) * (x < at(330, 0)[0]), 0, 1)
    neck = np.clip((y - 0.10 * np.abs(x - 40) - 58) / 10, 0, 1) * (x < at(345, 0)[0])
    c = np.clip(c * np.array([1.36, 1.20, 1.12]) + 0.012, 0, 1) * (1 - 0.72 * cv.blur(neck.astype(np.float32), 1.5)[..., None])
    ic.put(np.ones_like(c) * rgb('#0E080A'), np.clip(cv.blur(a, 0.8) * 3, 0, 0.95), ang, None, rough=0.3)
    ic.put(c, a, ang, FINE, rough=0.1, relief=0.4)
    lit, la, turned = cv.place(*cv.load('roar_fire'), mid, size)                              # the same head, lit only from inside the mouth
    mouth = np.clip((lit.max(-1) - 0.16) * 5, 0, 1) * la * (np.hypot((x - at(405, 370)[0]) / 11, (y - at(405, 370)[1]) / 14) < 1)
    far = np.hypot((x - at(382, 362)[0]) / 14, (y - at(382, 362)[1]) / 13)                   # brightest at the back of the throat
    ic.put(ramp(MOLTEN, np.clip(1.0 - 0.62 * far + 0.30 * (lit.mean(-1) - 0.6), 0, 1)), mouth, turned, FINE, rough=0.1, glow=0.6)
    teeth = Layer()
    for px, py, half, up in ((365, 408, 6, 24), (380, 420, 5, 15), (397, 428, 5, 15), (411, 429, 6, 22), (423, 418, 5, 18),
                             (384, 316, 5, -17), (398, 311, 5, -14), (441, 311, 6, -22)):
        teeth.poly([at(px - half, py), at(px + half, py), at(px, py - up)], '#2A0E0C')
    ic.add(teeth, None, rough=0.2)
    eye = Layer()
    eye.radial(at(324, 218), 2.6, [(0, CORE, 1), (0.35, BODY, 0.9), (1, DEEP, 0)])
    ic.add(eye, None, glow=0.8)
    ic.bloom(0.65)
    return ic


def slag_barrage():
    ic = Icon(603)
    ic.halo((54, 50), 28, DEEP, 0.38)
    # one volley at five moments of the same throw: (head, two points behind it, radius), the far ones first
    shots = [((47, 15), [(31, 19), (13, 38)], 7.2), ((80, 29), [(70, 14), (54, 5)], 7.8), ((15, 64), [(7, 77), (2, 95)], 7.8),
             ((44, 47), [(32, 60), (24, 88)], 9.4), ((78, 74), [(69, 51), (56, 36)], 12.0)]
    veins = [[[(-0.74, 0.1), (-0.2, -0.2), (0.25, 0.22), (0.76, 0.05)], [(-0.2, -0.2), (0.08, -0.74)], [(0.25, 0.22), (0.02, 0.74)]],
             [[(-0.7, -0.3), (-0.25, 0.05), (0.1, -0.15), (0.45, 0.25), (0.72, 0.2)], [(-0.25, 0.05), (-0.3, 0.7)], [(0.1, -0.15), (0.35, -0.7)]],
             [[(-0.2, -0.76), (-0.05, -0.3), (0.2, 0.0), (0.1, 0.4), (0.25, 0.74)], [(-0.05, -0.3), (-0.7, 0.05)], [(0.2, 0.0), (0.74, -0.2)]]]
    smoke = [(0, '#1B1318'), (0.35, CRUST), (0.7, '#4A3A40'), (1, '#6E5A60')]
    crust = [(0, '#120C10'), (0.4, CRUST), (0.75, '#553C40'), (1, '#96685A')]
    for (head, tail, r), roll, lines in zip(shots, (20, 60, -20, 100, 10), (0, 1, 2, 1, 0)):
        path = spline([head, *tail], 200)
        ic.put(*forms.fire(path, lambda t: r * (0.60 - 0.34 * t), ic.rng, smoke, ragged=1.0, calm=0.5, cool=0.3, fibre=0.4, length=5),
               FINE, rough=1.0, relief=0.4, alpha=0.9)
        ic.put(*forms.fire(path, lambda t: r * (1.22 * max(0, 1 - 1.7 * t) ** 1.1 + 0.13 * (1 - t)) + 0.1, ic.rng, MOLTEN, ragged=1.0, cool=0.5, length=9),
               FINE, rough=0.3, glow=0.35)
        h = np.array(head, float)
        body = forms.rock(ic.rng, (r, r * 0.94, r), 30, 0.3)
        la = Layer()
        forms.solid(la, body * 1.10 + [*h, 0], [(0, '#160A0B'), (1, '#160A0B')], ic.rng)          # dark rim against the fire
        forms.solid(la, body * 0.94 + [*h, 0], crust, ic.rng, edge='#8A4A34', edge_w=0.5, edge_a=0.6)
        ic.add(la, FINE, rough=0.5)
        m = forms.turn(0, 0, roll)[:2, :2]
        cracks(ic, [[h + m @ np.array(v) * r for v in line] for line in veins[lines]], 0.13 * r)
    ic.specks([(27, 6), (62, 24), (92, 14), (97, 52), (95, 92), (52, 90), (56, 62), (26, 36), (62, 44)], BODY, (0.7, 1.6), glow=1)
    ic.bloom(0.65)
    return ic


def horn_charge():
    ic = Icon(604)
    ic.halo((50, 58), 27, DEEP, 0.45)
    col, al = cv.load('borran_front')
    h, w = al.shape
    k, mid = 66 / h, np.array([48.5, 46.0])
    at = lambda px, py: mid + (np.array([px, py]) - [w / 2, h / 2]) * k
    c, a, ang = cv.place(col, al, mid, 66)
    x, y = cv.grid()
    c = np.clip(c * 1.55 + 0.015, 0, 1)
    low = np.exp(-((x - 50) ** 2 / (2 * 22 ** 2) + (y - 78) ** 2 / (2 * 16 ** 2)))[..., None]
    c = np.clip(c * (1 + 1.7 * low * rgb('#FF8A3C')), 0, 1)
    tips = [at(148, 3), at(649, 139)]
    hot = np.max([np.clip(1.15 - np.hypot(x - q[0], y - q[1]) / 21, 0, 1) for q in tips], 0) * np.clip((c.max(-1) - 0.3) * 6, 0, 1)
    c = c + (ramp([(0, DEEP), (0.35, BODY), (0.6, GOLD), (0.8, '#FFFCEC')], hot) - c) * np.clip(hot * 1.8, 0, 1)[..., None]
    for q, bend in zip(tips, ((10, -6), (4, -13))):
        tail = spline([q, q + np.array(bend) * 0.6, q + [bend[0] * 0.6, bend[1] * 1.6 - 2]], 60)
        ic.put(*forms.fire(tail, lambda t: 3.4 * (1 - t) ** 0.8 + 0.2, ic.rng, MOLTEN, ragged=1.6, cool=0.6, length=6), FINE, rough=0.3, glow=0.4)
    ic.put(c, a, ang, FINE, rough=0.1, relief=0.4)
    ic.put(c, a * np.clip(hot * 2 - 0.6, 0, 1), ang, None, rough=0, glow=1.0)
    eyes = Layer()
    for q in (at(253, 240), at(356, 240)):
        eyes.radial(q, 2.6, [(0, CORE, 1), (0.3, BODY, 0.9), (1, DEEP, 0)])
    ic.add(eyes, None, glow=0.8)
    for side in (-1, 1):
        wave = spline([(50, 93), (50 + side * 15, 86), (50 + side * 33, 68), (50 + side * 45, 44)], 160)
        ic.put(*forms.fire(wave, lambda t: 7.8 * min(1, 0.3 + 6 * t) * (1 - t) ** 0.8 + 0.3, ic.rng, MOLTEN, ragged=1.7, cool=0.5, length=9), FINE, rough=0.3, glow=0.4)
    ic.specks([(10, 62), (17, 80), (28, 91), (40, 97), (62, 96), (75, 90), (85, 78), (93, 60), (5, 48), (97, 44), (22, 66), (80, 64)], GOLD, (0.7, 1.6), glow=1)
    ic.bloom(0.65)
    return ic


def sun(c, r, rays=12, wave=0.16):
    """Outline of a sun with curling rays."""
    out = []
    for i in range(rays * 16):
        t = i / (rays * 16) * 2 * np.pi
        f = (i % 16) / 16
        k = max(0.0, 1 - abs(f - 0.5) * 2.7) ** 1.1
        q = t + wave * k * np.sin(k * 3)
        out.append((c[0] + np.cos(q) * r * (0.60 + 0.40 * k), c[1] + np.sin(q) * r * (0.60 + 0.40 * k)))
    return out


def bulwark():
    ic = Icon(605)
    ic.halo((50, 46), 27, BODY, 0.34)
    radius, step, face = 2.9, np.radians(16), np.radians(9)              # the wall is seen a little from the side
    crown = (1.95, 2.32, 2.68, 3.05)
    amber = [(0, '#3A120C'), (0.2, '#8A2E10'), (0.4, '#DA6A1C'), (0.6, BODY), (0.8, '#FFC466'), (1, CORE)]
    x, y = cv.grid()

    def shoot(i, across, up):
        """Point of plate i (metres from its middle line, metres above the ground) on the icon."""
        phi = (i - 3) * step + face
        mx, mz = radius * np.sin(phi) + across * np.cos(phi), radius * (np.cos(phi) - 1) - across * np.sin(phi)
        far = 3.9 - mz
        return np.array([46.5 + 96 * mx / far, 47 - 111 * (up - 1.62) / far])

    foot = np.array([shoot(i, q, 0.0) for i in range(7) for q in (-0.4, 0.4)])
    spill = np.min([np.hypot(x - q[0], (y - q[1] - 2) * 2.6) for q in spline(foot, 60)], 0)
    ic.screen((np.exp(-(spill / 9) ** 2) * 0.55 * (0.7 + 0.6 * cv.brush.noise(x.shape, (12, 60), ic.rng)))[..., None] * rgb(BODY))
    hub = shoot(3, 0, 1.75)
    glow = np.exp(-((x - hub[0]) ** 2 + (0.8 * (y - hub[1])) ** 2) / (2 * 20 ** 2))
    veil = cv.brush.noise(x.shape, (40, 30), ic.rng) - 0.5
    for i in (6, 0, 5, 1, 4, 2, 3):
        top, half = crown[3 - abs(i - 3)], 0.40
        rim = [shoot(i, *q) for q in ((-half, 0), (-half, top - 0.17), (-half + 0.17, top), (half - 0.17, top), (half, top - 0.17), (half, 0))]
        la = Layer(np.radians(-58))
        la.poly(rim, BODY)
        a = la.arrays()[1]
        deep = np.clip(cv.blur(a, 3.0) * 2 - 1, 0, 1)                    # 0 at the edge of the pane, 1 in its middle
        v = np.clip(0.24 + 0.66 * glow + 0.34 * (1 - deep) + 0.22 * veil - 0.05 * abs(i - 3), 0, 1)
        clear = np.clip(0.42 + 0.50 * glow + 0.45 * (1 - deep), 0, 0.94)
        ic.put(ramp(amber, v), a * clear, la.angle, cv.SOFT, rough=0.15, relief=0.15, glow=0.25)
        glint = Layer(np.radians(-58))
        for low, wide in ((0.30, 0.16), (0.56, 0.07)):
            glint.poly([shoot(i, p * half, (low + 0.30 + p * 0.13 + e) * top) for p, e in ((-0.9, 0), (0.9, 0), (0.9, wide), (-0.9, wide))], '#FFDF9A', 0.30)
        shine, k = glint.arrays()
        ic.put(shine, k * a, glint.angle, None, rough=0, glow=0.15)
        near = np.linalg.norm(rim[1] - rim[0]) / 62
        edge = Layer()
        for w, c in ((2.9, '#5E2A14'), (1.9, '#E0862E'), (0.8, CORE if abs(i - 3) < 3 else GOLD)):
            edge.line(rim + [rim[0]], w * near, c, turn=w > 2)
        ic.add(edge, FINE, rough=0.3, glow=0.5)
    disc = Layer()
    on_plate = lambda pts: [shoot(3, (px - 50) / 50 * 0.54, 1.75 - (py - 50) / 50 * 0.51) for px, py in pts]
    t = np.linspace(0, 2 * np.pi, 40)
    ring = lambda r: np.stack([50 + r * np.cos(t), 50 + r * np.sin(t)], 1)
    disc.poly(on_plate(sun((50, 50), 56)), '#7A2A10')
    disc.poly(on_plate(sun((50, 50), 50)), CORE)
    disc.poly(on_plate(ring(26)), '#A8420F')
    disc.poly(on_plate(ring(21)), '#FFF8DC')
    ic.add(disc, FINE, rough=0.2, glow=0.7)
    ic.specks([(6, 88), (18, 93), (34, 96), (58, 97), (74, 93), (88, 88), (96, 80)], GOLD, (0.6, 1.3), glow=1)
    ic.bloom(0.5)
    return ic


def medal_height(r, th, rays=12):
    """Relief of the sun disc on the minotaur's belt."""
    h = np.where(r < 43, 3.0, 0) - 3.0 * np.clip((r - 41) / 2, 0, 1)
    ring = lambda a, w, up: up * np.exp(-((r - a) / w) ** 2)
    h = h + ring(39.5, 2.0, 2.6) + ring(33.5, 0.9, 1.2)
    f = np.abs((th / (2 * np.pi) * rays) % 1 - 0.5) * 2
    long = np.floor(th / (2 * np.pi) * rays) % 2
    tip = 30.5 - 5.5 * long
    ray = np.clip(1 - f / np.clip((tip - r) / (tip - 12), 1e-3, 1), 0, 1) * (r > 12) * (r < tip)
    h = h + 3.4 * ray ** 0.8
    return h + np.where(r < 12, 2.4 * np.sqrt(np.clip(1 - (r / 12) ** 2, 0, 1)) + 1.0, 0)


def medallion():
    ic = Icon(606)
    ic.halo((50, 50), 30, DEEP, 0.4)
    x, y = cv.grid()
    r, th = np.hypot(x - 50, y - 50), np.arctan2(y - 50, x - 50)
    dent = cv.brush.noise(r.shape, 40, ic.rng) * 1.2 + cv.brush.noise(r.shape, 12, ic.rng) * 0.35
    v, ang = forms.relief(cv.blur((medal_height(r, th) + dent).astype(np.float32), 0.35), depth=0.9)
    ic.put(ramp(BRONZE, v), np.clip((43 - r) * cv.U * 0.7, 0, 1), (th + np.pi / 2).astype(np.float32), FINE, rough=0.3, relief=0.4)
    fire = np.clip((12.5 - r) / 1.5, 0, 1)
    ic.put(ramp(MOLTEN, np.clip(1.1 - r / 26 + 0.2 * (v - 0.5), 0, 1)), fire * 0.85, (th + np.pi / 2).astype(np.float32), FINE, rough=0.3, glow=0.7)
    groove = Layer()
    t = np.linspace(0, 2 * np.pi, 120)
    groove.line(np.stack([50 + 36.4 * np.cos(t), 50 + 36.4 * np.sin(t)], 1), 1.1, BODY, 0.9)
    ic.add(groove, FINE, rough=0.4, glow=0.8)
    ic.bloom(0.6)
    return ic
