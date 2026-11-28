"""Horde beast comparison piece (reference 11), prowling stride at the game camera.

Local axes: +X is its left, +Y up, +Z forward. Nose tip near z +1.35, rump -0.9,
withers 1.07 high, head carried low, as in the visual spec.
"""
import numpy as np
from cel import rot_x, rot_y, rot_z, unit, smooth

YAW = -30.0
VIEW = (-1.75, 1.95, -0.75, 1.35)
LIFT_NIGHT = 0.12


def _w(x, z):
    a = np.radians(YAW)
    return (x * np.cos(a) + z * np.sin(a), -x * np.sin(a) + z * np.cos(a))


# neutral sheet: flat contact shapes under the body and each paw (world x, z, rx, rz)
CONTACT = [(*_w(0.0, -0.05), 0.62, 0.42), (*_w(0.27, 0.56), 0.2, 0.16), (*_w(-0.26, 0.14), 0.18, 0.15),
           (*_w(0.22, -0.66), 0.2, 0.16), (*_w(-0.22, -0.36), 0.18, 0.15)]

MATERIALS = [
    {'name': 'ground', 'hex': '#cbc2be', 'kind': 'ground'},
    {'name': 'hide', 'hex': '#c2473f'},
    {'name': 'hide_dark', 'hex': '#8c2e33', 'noink': True},
    {'name': 'belly', 'hex': '#a8736c', 'noink': True},
    {'name': 'plate', 'hex': '#4a4654', 'kind': 'metal'},
    {'name': 'plate_edge', 'hex': '#8a8790', 'kind': 'metal', 'noink': True},
    {'name': 'plate_crack', 'hex': '#2f2b37', 'noink': True},
    {'name': 'plate_light', 'hex': '#625e6e', 'kind': 'metal', 'noink': True},
    {'name': 'plate_dark', 'hex': '#3b3845', 'noink': True},
    {'name': 'horn', 'hex': '#c8a187'},
    {'name': 'horn_dark', 'hex': '#6a4a3c', 'noink': True},
    {'name': 'spine', 'hex': '#33191f'},
    {'name': 'mouth', 'hex': '#2a0d12'},
    {'name': 'fang', 'hex': '#eadaca'},
    {'name': 'claw', 'hex': '#ba957c'},
    {'name': 'claw_tip', 'hex': '#3d2a23', 'noink': True},
    {'name': 'eye', 'hex': '#ffb020', 'kind': 'emit'},
    {'name': 'fissure', 'hex': '#f59610', 'kind': 'emit'},
    {'name': 'fissure_edge', 'hex': '#bd4511', 'kind': 'emit', 'noink': True},
]


def _inside(poly, a, b):
    """Convex polygon test in a 2D plane; returns (inside, distance to the nearest edge)."""
    poly = np.asarray(poly, dtype=float)
    area = 0.0
    for i in range(len(poly)):
        p, q = poly[i], poly[(i + 1) % len(poly)]
        area += p[0] * q[1] - q[0] * p[1]
    sgn = 1.0 if area > 0 else -1.0
    dist = np.full(a.shape, 1e9)
    for i in range(len(poly)):
        p, q = poly[i], poly[(i + 1) % len(poly)]
        e = q - p
        n = np.array([-e[1], e[0]]) / (np.linalg.norm(e) + 1e-12) * sgn
        dist = np.minimum(dist, (a - p[0]) * n[0] + (b - p[1]) * n[1])
    return dist > 0, dist


def build(c):
    m = c.m
    HI, HD, BE = m('hide'), m('hide_dark'), m('belly')
    PL, PE, PC = m('plate'), m('plate_edge'), m('plate_crack')
    PLL, PLD = m('plate_light'), m('plate_dark')
    HO, HOD, SP, MO, FA = m('horn'), m('horn_dark'), m('spine'), m('mouth'), m('fang')
    CL, CT, EY, FI, FE = m('claw'), m('claw_tip'), m('eye'), m('fissure'), m('fissure_edge')
    A = np.array

    # --- torso: deep chest, tucked waist, back line falling from withers to hips ------
    prof = [(-0.92, 0.07, 0.06, 0.93), (-0.78, 0.19, 0.17, 0.97), (-0.58, 0.225, 0.20, 0.99), (-0.32, 0.165, 0.155, 0.99),
            (-0.05, 0.26, 0.215, 1.02), (0.20, 0.345, 0.27, 1.06), (0.42, 0.30, 0.25, 1.07), (0.58, 0.20, 0.17, 1.02)]
    back_z = [p[0] for p in prof]
    back_y = [p[3] for p in prof]
    slits = (-0.14, -0.22, -0.30, -0.38)

    def torso_mat(pl, u):
        x, y, z = pl.T
        out = np.full(len(pl), HI)
        out[(np.sin(x * 31 + z * 17) * np.sin(y * 23 - z * 29) > 0.5) & (z < -0.22)] = HD
        out[(np.abs(x) < 0.05) & (y > np.interp(z, back_z, back_y) - 0.07)] = HD
        out[y < 0.50 + 0.2 * np.clip((0.1 - z) / 0.6, 0, 1)] = BE
        s = z + 0.45 * (y - 0.75)
        band = (y > 0.60) & (y < 0.90) & (np.abs(x) > 0.1) & (z > -0.50) & (z < -0.04)
        for sk in slits:
            out[band & (np.abs(s - sk) < 0.024)] = FE
            out[band & (np.abs(s - sk) < 0.012)] = FI
        return out

    c.loft([(0, b - ry, z) for z, ry, rx, b in prof], [(rx, ry) for z, ry, rx, b in prof], HI, c.g('torso'), matfn=torso_mat, axial=0.6)
    c.loft([(0, 0.86, 0.5), (0, 0.83, 0.66), (0, 0.79, 0.82)], [(0.19, 0.21), (0.17, 0.18), (0.15, 0.15)], HI, c.g('torso'))

    # --- legs in a prowling stride ----------------------------------------------------------
    def paw(at, fwd, g):
        at = A(at, dtype=float)
        f = unit(fwd)
        lat = unit(np.cross([0, 1.0, 0], f))
        c.ellipsoid(at, (0.1, 0.056, 0.13), HI, g, rot=np.stack([lat, A([0, 1.0, 0]), f], axis=1))
        for k in (-1, 0, 1):
            base = at + f * 0.08 + lat * (0.05 * k) + A([0, 0.0, 0])
            tip = base + f * 0.085 + lat * (0.018 * k) + A([0, -0.035, 0])
            c.loft([base, (base + tip) / 2 + A([0, 0.014, 0]), tip], [0.027, 0.02, 0.005], CL, c.g('claws'),
                   matfn=lambda pl, u: np.full(len(pl), CT if u > 0.62 else CL))

    def front_leg(side, S, E, Wr, P, name):
        g = c.g(name)
        c.ellipsoid(A(S) + A([-side * 0.01, 0.02, 0]), (0.105, 0.16, 0.135), HI, g)
        c.loft([S, E], [0.13, 0.098], HI, g)
        c.loft([E, Wr, P], [0.095, 0.075, 0.07], HI, g)
        paw(A(P) + A([0, -0.01, 0.03]), (side * 0.1, 0, 1), g)

    def hind_leg(side, H, K, Hk, P, name):
        g = c.g(name)
        c.ellipsoid(A(H) + A([-side * 0.02, 0.0, 0.02]), (0.115, 0.18, 0.2), HI, g, matfn=lambda pl, q: np.where(
            np.sin(pl[:, 2] * 27 + pl[:, 1] * 9) * np.sin(pl[:, 1] * 31) > 0.45, HD, HI))
        c.loft([H, K], [0.15, 0.105], HI, g)
        c.loft([K, Hk], [0.098, 0.068], HI, g)
        c.loft([Hk, P], [0.068, 0.062], HI, g)
        paw(A(P) + A([0, -0.01, 0.03]), (side * 0.1, 0, 1), g)

    front_leg(-1, (-0.25, 0.72, 0.32), (-0.26, 0.44, 0.16), (-0.26, 0.15, 0.08), (-0.26, 0.06, 0.11), 'legFR')
    hind_leg(-1, (-0.2, 0.76, -0.6), (-0.22, 0.46, -0.3), (-0.22, 0.25, -0.52), (-0.22, 0.06, -0.39), 'legHR')
    front_leg(1, (0.25, 0.72, 0.32), (0.27, 0.43, 0.31), (0.27, 0.14, 0.50), (0.27, 0.06, 0.53), 'legFL')
    hind_leg(1, (0.2, 0.76, -0.6), (0.22, 0.5, -0.42), (0.22, 0.27, -0.76), (0.22, 0.06, -0.69), 'legHL')

    # --- shoulder plates: angular shells with a bright bevel and chipped edge -------------
    def plate(side, center, radii, poly, name, cracks=()):
        def clip(pl, q):
            inside, _ = _inside(poly, pl[:, 2], pl[:, 1])
            return inside & (side * (pl[:, 0] - center[0]) > 0.02)

        def mat(pl, q):
            _, dist = _inside(poly, pl[:, 2], pl[:, 1])
            zc, yc = np.mean([p[0] for p in poly]), np.mean([p[1] for p in poly])
            dz, dy = pl[:, 2] - zc, pl[:, 1] - yc
            out = np.full(len(pl), PL)
            out[dy > 0.12 - 0.35 * dz] = PLL                     # upper facet catches the light
            out[dz < -0.10 + 0.45 * dy] = PLD                    # trailing facet falls away
            out[dist < 0.032] = PE
            for (z0, y0, z1, y1) in cracks:
                e = A([z1 - z0, y1 - y0])
                t = np.clip(((pl[:, 2] - z0) * e[0] + (pl[:, 1] - y0) * e[1]) / (e @ e), 0, 1)
                dd = np.hypot(pl[:, 2] - (z0 + t * e[0]), pl[:, 1] - (y0 + t * e[1]))
                out[dd < 0.008] = PC
            return out

        c.ellipsoid(center, radii, PL, c.g(name), matfn=mat, clip=clip)

    for side in (-1, 1):
        top = 0.07 if side > 0 else 0.0          # the far plate stays under the back line so it never peeks over
        plate(side, (side * 0.17, 0.80, 0.24), (0.185, 0.36, 0.40),
              [(0.60, 0.82), (0.50, 0.99 + top), (0.22, 1.035 + top), (-0.10, 0.97 + top), (-0.21, 0.82), (0.0, 0.62), (0.22, 0.53), (0.46, 0.62)],
              f'plate{side}', cracks=((0.5, 0.88, 0.3, 0.82), (0.3, 0.82, 0.2, 0.64), (0.08, 0.98, 0.04, 0.84)))
        plate(side, (side * 0.15, 0.86, -0.02), (0.16, 0.2, 0.22),
              [(0.16, 0.84), (0.10, 0.975), (-0.06, 0.965), (-0.25, 0.90), (-0.08, 0.78), (0.10, 0.74)], f'lam{side}a')

    # --- mane and dorsal spines: flat raked blades ----------------------------------------
    def blade(x, z, h, rake=0.12, base=0.105, thick=0.03):
        y = float(np.interp(z, back_z, back_y)) - 0.03 - abs(x) * 0.25
        a, b = A([x, y, z + base]), A([x, y, z - base])
        l, r = A([x + thick, y, z]), A([x - thick, y, z])
        t = A([x * 1.25, y + h, z - rake])
        c.tris(A([[a, l, t], [l, b, t], [b, r, t], [r, a, t]]), SP, c.g('mane'))

    for z, h in ((0.52, 0.2), (0.38, 0.3), (0.24, 0.34), (0.1, 0.3), (-0.04, 0.24), (-0.18, 0.2), (-0.32, 0.17), (-0.46, 0.15), (-0.6, 0.13), (-0.74, 0.1)):
        blade(0.0, z, h)
    for z, h in ((0.45, 0.2), (0.31, 0.26), (0.17, 0.24), (0.03, 0.18)):
        blade(0.1, z, h, base=0.085)
        blade(-0.1, z, h, base=0.085)

    # --- tail --------------------------------------------------------------------------------
    c.loft([(0, 0.9, -0.9), (0, 0.84, -1.1), (0.03, 0.70, -1.3), (0.08, 0.62, -1.5), (0.12, 0.66, -1.66), (0.13, 0.80, -1.75)],
           [0.075, 0.06, 0.045, 0.032, 0.02, 0.005], HI, c.g('tail'),
           matfn=lambda pl, u: np.full(len(pl), SP if u > 0.8 else (HD if u > 0.7 else HI)))

    # --- head: wedge skull, brow ridge, long muzzle, open jaw, forward horns ----------------
    c.push(rot_y(24) @ rot_x(12) * 1.28, pivot=(0, 0.80, 0.76))
    gh = c.g('head')
    c.ellipsoid((0, 0.80, 0.90), (0.128, 0.118, 0.165), HI, gh)
    c.ellipsoid((0, 0.856, 1.0), (0.104, 0.038, 0.075), HI, gh, matfn=lambda pl, q: np.where(np.abs(pl[:, 0]) < 0.03, HD, HI))
    for s in (1, -1):
        c.ellipsoid((s * 0.085, 0.755, 0.93), (0.075, 0.085, 0.11), HI, gh)
    c.loft([(0, 0.79, 1.0), (0, 0.768, 1.14), (0, 0.752, 1.27)], [(0.098, 0.086), (0.078, 0.066), (0.056, 0.046)], HI, gh,
           matfn=lambda pl, u: np.where((u > 0.9) | ((np.abs(pl[:, 0]) < 0.02) & (pl[:, 1] > 0.78)), HD, HI))
    for s in (1, -1):
        # glowing eye under the brow, with a dark socket
        c.ellipsoid((s * 0.09, 0.812, 1.04), (0.03, 0.024, 0.048), MO, c.g('socket'), rot=rot_y(s * 20) @ rot_x(-12))
        c.ellipsoid((s * 0.106, 0.812, 1.05), (0.024, 0.016, 0.04), EY, c.g('eye'), rot=rot_y(s * 20) @ rot_x(-12))
        # ear
        c.loft([(s * 0.105, 0.87, 0.84), (s * 0.15, 0.91, 0.76), (s * 0.185, 0.95, 0.66)], [0.035, 0.022, 0.004], HI, gh)
        # horn: up and out, then curling forward
        c.loft([(s * 0.08, 0.90, 0.88), (s * 0.165, 1.03, 0.80), (s * 0.215, 1.17, 0.74), (s * 0.215, 1.29, 0.79), (s * 0.18, 1.37, 0.93)],
               [0.058, 0.047, 0.034, 0.02, 0.005], HO, c.g(f'horn{s}'),
               matfn=lambda pl, u: np.full(len(pl), HOD if (u < 0.16 or (u * 8) % 1 < 0.14) else HO))
        # upper canine and cheek teeth
        c.loft([(s * 0.046, 0.735, 1.225), (s * 0.048, 0.65, 1.235)], [0.018, 0.003], FA, c.g('fangs'))
        for k, zt in enumerate((1.16, 1.11, 1.06)):
            c.loft([(s * (0.058 + 0.006 * k), 0.735, zt), (s * (0.06 + 0.006 * k), 0.69, zt)], [0.012, 0.003], FA, c.g('fangs'))
        # glowing mouth corner
        c.loft([(s * 0.07, 0.745, 0.98), (s * 0.066, 0.725, 1.04), (s * 0.058, 0.74, 1.10)], 0.008, FI, c.g('eye'))
    c.ellipsoid((0, 0.715, 1.1), (0.062, 0.034, 0.15), MO, c.g('mouth'))
    # lower jaw, dropped open
    c.push(rot_x(20), pivot=(0, 0.74, 0.96))
    c.loft([(0, 0.715, 0.97), (0, 0.70, 1.11), (0, 0.695, 1.24)], [(0.085, 0.048), (0.066, 0.038), (0.046, 0.03)], HI, c.g('jaw'))
    for s in (1, -1):
        c.loft([(s * 0.038, 0.71, 1.2), (s * 0.04, 0.78, 1.21)], [0.015, 0.003], FA, c.g('fangs'))
        for zt in (1.13, 1.07):
            c.loft([(s * 0.052, 0.715, zt), (s * 0.054, 0.752, zt)], [0.01, 0.003], FA, c.g('fangs'))
    c.pop()
    c.pop()
