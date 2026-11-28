"""Arcane knight comparison piece (reference 09), front three-quarter at the game camera.

Local axes: +X is her left, +Y up, +Z forward. Heights follow the visual spec
landmarks: ankle 0.23, knee 0.78, crotch 1.29, belt 1.50, waist 1.66, bust 1.87,
shoulder 1.96, chin 2.12, crown 2.40.
"""
import numpy as np
from cel import catmull, rot_x, rot_y, rot_z, unit, smooth, V

YAW = 25.0
VIEW = (-1.50, 0.95, -0.45, 1.95)     # screen rectangle in units: x0, x1, y0, y1
LIFT_NIGHT = 0.25
CONTACT = (0.0, 0.13, 0.40, 0.30)       # neutral sheet: contact shape under the feet (world x, z, rx, rz)

MATERIALS = [
    {'name': 'ground', 'hex': '#cbc2be', 'kind': 'ground'},
    {'name': 'skin', 'hex': '#e0a07a'},
    {'name': 'hair', 'hex': '#5a2646', 'kind': 'hair'},
    {'name': 'hair_dark', 'hex': '#34152b', 'noink': True},
    {'name': 'streak', 'hex': '#8a3a72', 'kind': 'hair', 'noink': True},
    {'name': 'armor', 'hex': '#544c5a', 'kind': 'gloss'},
    {'name': 'armor_light', 'hex': '#716b72', 'kind': 'metal'},
    {'name': 'leggings', 'hex': '#463e4c'},
    {'name': 'gold', 'hex': '#c9965e', 'kind': 'metal'},
    {'name': 'robe', 'hex': '#8f2a40'},
    {'name': 'robe_dark', 'hex': '#6c1d32', 'noink': True},
    {'name': 'lining', 'hex': '#14585c'},
    {'name': 'leather', 'hex': '#6b4034'},
    {'name': 'grip', 'hex': '#7a2636'},
    {'name': 'cyan', 'hex': '#37d6e6', 'kind': 'emit'},
    {'name': 'blade', 'hex': '#7f93ad', 'kind': 'metal'},
    {'name': 'edge', 'hex': '#cfe6f5', 'kind': 'metal'},
    {'name': 'eye', 'hex': '#2a1418', 'noink': True},
    {'name': 'lip', 'hex': '#a84a4e', 'noink': True},
    {'name': 'sclera', 'hex': '#f2e4d8', 'noink': True},
    {'name': 'iris', 'hex': '#c07a26', 'noink': True},
    {'name': 'skin_shade', 'hex': '#c58560', 'noink': True},
]


def build(c):
    m = c.m
    SK, HR, HD, ST = m('skin'), m('hair'), m('hair_dark'), m('streak')
    AR, AL, LG, GD = m('armor'), m('armor_light'), m('leggings'), m('gold')
    RB, LN, LE, GR, CY = m('robe'), m('lining'), m('leather'), m('grip'), m('cyan')
    BL, ED, EY, LP, RD = m('blade'), m('edge'), m('eye'), m('lip'), m('robe_dark')
    SC, IR, SS = m('sclera'), m('iris'), m('skin_shade')
    A = np.array

    # --- torso -----------------------------------------------------------------
    def neckline(x, z):
        return np.where(z > 0, 1.765 + 0.95 * np.abs(x), 1.905)

    def torso_mat(pl, u):
        x, y, z = pl.T
        out = np.full(len(pl), AR)
        out[y < 1.475] = LG
        yv = neckline(x, z)
        front = z > 0
        out[front & (np.abs(y - (1.585 + 0.75 * np.abs(x))) < 0.0055) & (y < yv - 0.012) & (y > 1.5)] = GD
        out[front & (np.abs(x) < 0.006) & (y > 1.5) & (y < 1.765)] = GD
        out[(y > 1.475) & (y < 1.492)] = GD
        out[y > yv] = SK
        out[np.abs(y - yv) < 0.008] = GD
        return out

    torso_pts = [(0.016, 1.22, 0), (0.018, 1.32, 0), (0.018, 1.40, 0), (0.014, 1.50, 0), (0.008, 1.58, 0.004), (0.004, 1.66, 0.006),
                 (0.0, 1.74, 0.006), (0, 1.82, 0.004), (0, 1.90, 0), (0, 1.96, -0.004), (0, 2.01, -0.006), (0, 2.045, -0.006)]
    torso_rad = [(0.11, 0.09), (0.165, 0.115), (0.178, 0.125), (0.165, 0.115), (0.135, 0.10), (0.108, 0.085),
                 (0.125, 0.095), (0.15, 0.105), (0.16, 0.105), (0.152, 0.092), (0.085, 0.068), (0.052, 0.052)]
    c.loft(torso_pts, torso_rad, AR, c.g('torso'), matfn=torso_mat, axial=0.5)

    def bust_mat(pl, q):
        x, y, z = pl.T
        yv = 1.852 + 0.5 * (np.abs(x) - 0.03)
        out = np.where(y < yv, AR, SK)
        out[np.abs(y - yv) < 0.007] = GD
        return out

    for s in (1, -1):
        c.ellipsoid((s * 0.072, 1.855, 0.078), (0.082, 0.08, 0.072), AR, c.g('torso'), matfn=bust_mat)

    c.loft([(0, 2.02, -0.005), (0, 2.14, 0.0)], 0.05, SK, c.g('torso'),
           matfn=lambda pl, u: np.where(pl[:, 1] > 2.065, SS, SK))

    def collar_fn(uu, vv):
        th = np.radians(38 + uu * (322 - 38))
        r = 0.066 + 0.016 * vv
        y = 2.03 + (0.07 + 0.012 * (1 - np.cos(th)) * 0.5) * vv
        return np.stack([r * np.sin(th), y, r * np.cos(th) - 0.005], axis=-1)

    c.surf(collar_fn, 30, 5, AR, c.g('collar'), matfn=lambda uv, back: np.where(uv[:, 1] > 0.8, GD, AR))

    # --- belt and hip gear --------------------------------------------------------
    c.ring((0.014, 1.50, 0.0), 0.176, 0.126, (0.024, 0.012), LE, c.g('belt'))
    c.ring((0.014, 1.455, 0.0), 0.184, 0.132, (0.02, 0.011), LE, c.g('belt'), tilt=rot_z(6) @ rot_x(5))
    c.ellipsoid((0.014, 1.495, 0.134), (0.032, 0.044, 0.014), GD, c.g('buckle'))
    c.ellipsoid((0.014, 1.495, 0.146), (0.012, 0.017, 0.008), CY, c.g('buckle'))
    c.ellipsoid((-0.188, 1.40, 0.035), (0.046, 0.06, 0.042), LE, c.g('pouch'),
                matfn=lambda pl, q: np.where((np.abs(q[:, 1] - 0.25) < 0.09) | ((q[:, 1] < 0.1) & (np.abs(q[:, 2]) < 0.14)), GD, LE))
    c.ellipsoid((0.185, 1.368, 0.088), 0.04, CY, c.g('flask'))
    c.loft([(0.185, 1.40, 0.088), (0.185, 1.44, 0.088)], [0.018, 0.014], GD, c.g('flask'))

    # --- robe panels -----------------------------------------------------------------
    up = A([0.0, 1.0, 0.0])

    def panel(alpha, length, flare, phase, sway, name):
        a = np.radians(alpha)
        o = A([np.sin(a), 0, np.cos(a)])
        l = A([np.cos(a), 0, -np.sin(a)])
        top = A([0.014, 1.49, 0.0]) + A([0.176 * np.sin(a), 0, 0.126 * np.cos(a)])
        sw = A(sway)

        def fn(uu, vv):
            u = uu * 2 - 1
            f = vv
            w = 0.20 + 0.27 * f
            lat = u * w / 2
            k = 2.4 * (1 - smooth(0, 0.55, f)) + 0.45
            off = -k * lat * lat + f * length * np.tan(np.radians(flare))
            off = off + 0.03 * np.sin(u * 4.4 + phase) * smooth(0.12, 1, f) + 0.012 * np.sin(u * 9 + phase * 2) * f
            point = 1 + 0.20 * (1 - np.abs(u)) * smooth(0.5, 1, f)
            y = -length * f * point
            return top + l * lat[..., None] + o * off[..., None] + up * y[..., None] + sw * (f ** 1.6)[..., None]

        def mat(uv, back):
            u = uv[:, 0] * 2 - 1
            f = uv[:, 1]
            out = np.full(len(uv), RB)
            out[(np.sin(u * 4.4 + phase) < -0.8) & (f > 0.18)] = RD
            out[(np.sin(u * 9 + phase * 2) < -0.93) & (f > 0.45)] = RD
            dd = np.abs(u) / 0.2 + np.abs(f - 0.8) / 0.075
            out[(dd < 1) & (dd > 0.58)] = GD
            out[(np.abs(u) > 0.87) | (f > 0.955)] = GD
            out[back] = LN
            return out

        c.surf(fn, 15, 20, RB, c.g(name), matfn=mat, flip=True)

    panel(52, 1.04, 15, 0.4, (-0.01, 0, 0.02), 'panelFL')
    panel(-52, 1.04, 16, 2.1, (-0.05, 0, 0.03), 'panelFR')
    panel(132, 1.17, 19, 3.3, (-0.05, 0, -0.03), 'panelBL')
    panel(-132, 1.17, 20, 5.0, (-0.10, 0, -0.04), 'panelBR')

    # --- legs ----------------------------------------------------------------------
    def leg(side, hip, knee, ank, toe_dir, name):
        g = c.g(name)
        hip, knee, ank = A(hip), A(knee), A(ank)

        def thigh_mat(pl, u):
            x, y, z = pl.T
            band = np.abs((y - 1.03) - 0.55 * side * (x - hip[0])) < 0.012
            return np.where(band, GD, LG)

        c.loft([hip, (hip + knee) / 2 + A([side * 0.008, 0, 0.012]), knee], [0.105, 0.092, 0.07], LG, g, matfn=thigh_mat)

        def shin_mat(pl, u):
            out = np.full(len(pl), AR)
            if 0.035 < u < 0.075 or 0.9 < u < 0.955:
                out[:] = GD
            return out

        calf = knee + (ank - knee) * 0.28 + A([0, 0, -0.012])
        c.loft([knee, calf, ank], [0.07, 0.079, 0.05], AR, g, matfn=shin_mat)
        # kneeguard: a low four-sided pyramid with a gold edge
        fwd = unit(A(toe_dir) * 0.6 + A([0, 0, 0.8]))
        lat = unit(np.cross(up, fwd))
        kc = knee + fwd * 0.072
        apex = kc + fwd * 0.032
        corners = [kc + up * 0.12 - fwd * 0.012, kc + lat * 0.07 - fwd * 0.02, kc - up * 0.105 - fwd * 0.008, kc - lat * 0.07 - fwd * 0.02]
        tri, uv = [], []
        for k in range(4):
            tri.append([apex, corners[k], corners[(k + 1) % 4]])
            uv.append([[0, 0], [1, 0], [1, 1]])
        c.tris(A(tri), AL, c.g(name + 'knee'), uvs=A(uv, dtype=float), matfn=lambda q, back: np.where(q[:, 0] > 0.74, GD, AL))
        # boot foot and heel
        t = unit(toe_dir)
        c.ellipsoid(ank, 0.052, AR, g)
        c.loft([ank + A([0, -0.105, 0]) + t * 0.02, ank + A([0, -0.15, 0]) + t * 0.13, ank + A([0, -0.18, 0]) + t * 0.265],
               [(0.05, 0.058), (0.048, 0.042), (0.03, 0.024)], AR, g, side=np.cross(up, t),
               matfn=lambda pl, u: np.full(len(pl), GD if 0.3 < u < 0.4 else AR))
        c.loft([ank + A([0, -0.06, 0]) - t * 0.03, ank + A([0, -0.20, 0]) - t * 0.055], [0.034, 0.02], AR, g)

    leg(1, (0.095, 1.33, 0.0), (0.108, 0.80, 0.03), (0.115, 0.21, -0.015), (0.15, 0, 1.0), 'legL')
    leg(-1, (-0.085, 1.33, 0.0), (-0.15, 0.81, 0.13), (-0.215, 0.21, 0.13), (-0.5, 0, 0.87), 'legR')

    # --- arms ----------------------------------------------------------------------
    def arm(side, S, E, W, name, armband):
        g = c.g(name)
        S, E, W = A(S), A(E), A(W)
        c.ellipsoid(S + A([side * 0.012, -0.012, 0]), (0.06, 0.072, 0.058), SK, g)

        def upper_mat(pl, u):
            out = np.full(len(pl), SK)
            if armband:
                if 0.40 < u < 0.56:
                    out[:] = AR
                if 0.375 < u <= 0.40 or 0.56 <= u < 0.585:
                    out[:] = GD
            return out

        c.loft([S, (S + E) / 2 + A([side * 0.008, 0, -0.006]), E], [0.054, 0.05, 0.043], SK, g, matfn=upper_mat)
        outward = unit(A([side * 1.0, 0.1, 0.25]))

        def fore_mat(pl, u):
            out = np.full(len(pl), AR)
            if u < 0.05:
                out[:] = SK
            elif u < 0.115 or 0.895 < u < 0.965:
                out[:] = GD
            elif 0.34 < u < 0.72:
                axis = E + (W - E) * u
                rr = np.linalg.norm(pl - axis, axis=1) + 1e-9
                out[((pl - axis) @ outward) / rr > 0.93] = CY
            return out

        c.loft([E, E + (W - E) * 0.2, E + (W - E) * 0.6, W], [0.044, 0.061, 0.054, 0.043], AR, g, matfn=fore_mat)
        c.loft([E + A([0, 0.012, -0.012]), E + A([side * 0.03, 0.03, -0.105])], [0.04, 0.005], AL, c.g(name + 'cop'))
        return S, E, W

    arm(1, (0.188, 1.952, 0.0), (0.30, 1.635, -0.04), (0.318, 1.395, 0.045), 'armL', True)
    # left hand resting by the hip
    c.ellipsoid((0.322, 1.332, 0.062), (0.036, 0.058, 0.026), AR, c.g('handL'), rot=rot_z(4) @ rot_x(-14))
    c.loft([(0.302, 1.35, 0.082), (0.288, 1.305, 0.098)], [0.015, 0.011], AR, c.g('handL'))
    _, _, Wr = arm(-1, (-0.188, 1.952, 0.0), (-0.305, 1.64, -0.01), (-0.372, 1.418, 0.16), 'armR', False)

    # --- sword in the right hand ------------------------------------------------------
    d = unit(A([-0.26, -0.80, 0.54]))
    Hc = A([-0.388, 1.362, 0.193])
    c.ellipsoid(Hc, (0.045, 0.05, 0.045), AR, c.g('handR'))
    c.ellipsoid(Hc + A([0.02, -0.01, 0.03]), (0.022, 0.03, 0.022), AR, c.g('handR'))
    vl = V @ c.M                                      # camera direction in local space
    nf = unit(vl - d * (vl @ d))
    w = unit(np.cross(d, nf))
    tilt = np.radians(22)
    nf, w = np.cos(tilt) * nf + np.sin(tilt) * w, np.cos(tilt) * w - np.sin(tilt) * nf
    pommel = Hc - d * 0.128
    guard = Hc + d * 0.105
    L = 1.17
    sec = []
    for s in np.r_[np.linspace(0, 0.84, 9), 0.93, 1.0]:
        hw = 0.056 - 0.012 * min(s / 0.84, 1.0)
        if s > 0.84:
            hw *= 1 - (s - 0.84) / 0.16
        ht = 0.013 * hw / 0.056
        C = guard + d * (L * s)
        sec.append((C - w * hw, C + nf * ht, C + w * hw, C - nf * ht))
    tri = []
    for i in range(len(sec) - 1):
        a, b = sec[i], sec[i + 1]
        for k in range(4):
            k2 = (k + 1) % 4
            tri += [[a[k], a[k2], b[k2]], [a[k], b[k2], b[k]]]
    c.tris(A(tri), BL, c.g('blade'))
    # bright cutting edges
    etri = []
    for i in range(len(sec) - 1):
        a, b = sec[i], sec[i + 1]
        for k, sgn in ((0, 1), (2, -1)):
            ia = a[k] + w * sgn * 0.014 + nf * 0.006
            ib = b[k] + w * sgn * 0.014 * (0 if i == len(sec) - 2 else 1) + nf * 0.006
            etri += [[a[k] + nf * 0.003, ia, ib], [a[k] + nf * 0.003, ib, b[k] + nf * 0.003]]
    c.tris(A(etri), ED, c.g('blade'))
    # glowing fuller with rune dashes
    f0, f1 = guard + d * (L * 0.05), guard + d * (L * 0.74)
    quad = [f0 - w * 0.011 + nf * 0.016, f0 + w * 0.011 + nf * 0.016, f1 + w * 0.009 + nf * 0.014, f1 - w * 0.009 + nf * 0.014]
    c.tris(A([[quad[0], quad[1], quad[2]], [quad[0], quad[2], quad[3]]]), CY, c.g('blade'),
           uvs=A([[[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 1], [0, 1]]], dtype=float),
           matfn=lambda uv, back: np.where((uv[:, 1] * 9) % 1.0 < 0.74, CY, BL))
    for sgn in (1, -1):
        c.loft([guard, guard + w * sgn * 0.09 + d * 0.004, guard + w * sgn * 0.178 + d * 0.058], [0.027, 0.021, 0.009], GD, c.g('guard'))
    c.ellipsoid(guard, (0.04, 0.052, 0.024), GD, c.g('guard'), rot=np.stack([w, d, nf], axis=1))
    c.ellipsoid(guard + nf * 0.022, 0.015, CY, c.g('guard'))
    c.loft([guard - d * 0.03, pommel + d * 0.02], 0.019, GR, c.g('grip'),
           matfn=lambda pl, u: np.full(len(pl), GR if (u * 7) % 1 > 0.25 else HD))
    c.ellipsoid(pommel, (0.03, 0.038, 0.022), GD, c.g('pommel'), rot=np.stack([w, d, nf], axis=1))
    c.ellipsoid(pommel + nf * 0.018, 0.011, CY, c.g('pommel'))

    # --- pauldron on the left shoulder ----------------------------------------------------
    def plate_top(pl, q):
        out = np.full(len(q), GD)
        panel_ = (q[:, 1] > 0.42) & (q[:, 1] < 0.9) & (np.abs(q[:, 2]) > 0.24) & (np.abs(q[:, 2]) < 0.8)
        out[panel_] = AL
        rune = panel_ & (q[:, 2] > 0) & (np.abs(q[:, 0] - 0.25 + 0.6 * (q[:, 2] - 0.45)) < 0.07)
        out[rune] = CY
        return out

    c.ellipsoid((0.24, 1.995, 0.0), (0.137, 0.084, 0.127), GD, c.g('pauldron'), rot=rot_z(-26), matfn=plate_top, clip=lambda pl, q: q[:, 1] > -0.1)
    c.ellipsoid((0.287, 1.905, 0.0), (0.106, 0.07, 0.11), AL, c.g('pauldron2'), rot=rot_z(-40),
                matfn=lambda pl, q: np.where(q[:, 1] < 0.3, GD, AL), clip=lambda pl, q: q[:, 1] > -0.05)
    c.loft([(0.30, 2.03, -0.01), (0.368, 2.10, -0.015), (0.412, 2.18, -0.02)], [0.04, 0.022, 0.004], GD, c.g('pauldron'))

    # --- head ---------------------------------------------------------------------------
    c.push(rot_y(8) @ rot_x(-17), pivot=(0, 2.08, 0))

    def face(pl, q):
        x, y, z = pl.T
        out = np.full(len(pl), SK)
        front = z > 0.03
        ax = np.abs(x)
        ex, ey = (ax - 0.042) / 0.024, (y - 2.26) / 0.0105
        eye = front & (ex ** 2 + ey ** 2 < 1)
        out[eye] = SC
        out[eye & ((ax - 0.040) ** 2 + (y - 2.2605) ** 2 < 0.0082 ** 2)] = IR
        out[eye & ((ax - 0.040) ** 2 + (y - 2.2605) ** 2 < 0.0038 ** 2)] = EY
        out[eye & (ey > 0.38)] = EY                                   # upper lash line
        out[front & (np.abs(x) < 0.0045) & (y > 2.212) & (y < 2.222)] = SS   # nose shadow
        out[front & (y < 2.16) & (np.abs(x) < 0.05)] = SS            # under the lip and chin
        out[front & (((ax - 0.046) / 0.028) ** 2 + ((y - (2.29 + 0.16 * (ax - 0.046))) / 0.0038) ** 2 < 1)] = HD
        out[front & ((x / 0.018) ** 2 + ((y - 2.19) / 0.006) ** 2 < 1)] = LP
        return out

    gh = c.g('head')
    c.ellipsoid((0, 2.275, 0.0), (0.108, 0.128, 0.118), SK, gh, matfn=face)
    c.ellipsoid((0, 2.214, 0.022), (0.082, 0.086, 0.09), SK, gh, matfn=face)
    c.ellipsoid((0, 2.228, 0.118), (0.011, 0.022, 0.016), SK, gh)

    def hair_mat(pl, q):
        x, y, z = pl.T
        out = np.full(len(pl), HR)
        out[(x > 0.012) & (x < 0.05)] = ST
        out[np.sin(x * 84 + z * 9) > 0.955] = HD
        return out

    ghair = c.g('hair')
    c.ellipsoid((0, 2.30, -0.022), (0.123, 0.123, 0.14), HR, ghair, matfn=hair_mat,
                clip=lambda pl, q: pl[:, 2] < 0.03 + 0.62 * np.maximum(0, pl[:, 1] - 2.275) + 0.12 * pl[:, 0])
    c.ellipsoid((0.064, 2.358, 0.066), (0.062, 0.022, 0.04), HR, ghair, rot=rot_z(-28) @ rot_x(26), matfn=hair_mat)
    c.ellipsoid((-0.06, 2.372, 0.06), (0.046, 0.02, 0.034), HR, ghair, rot=rot_z(26) @ rot_x(26), matfn=hair_mat)
    for s in (1, -1):
        c.loft([(s * 0.108, 2.31, 0.045), (s * 0.122, 2.24, 0.058), (s * 0.113, 2.17, 0.072), (s * 0.098, 2.125, 0.07)],
               [0.025, 0.022, 0.016, 0.006], ST if s > 0 else HR, ghair)
    c.ellipsoid((0, 2.385, -0.118), (0.047, 0.05, 0.056), HR, ghair, rot=rot_x(-30), matfn=hair_mat)
    c.ring((0, 2.375, -0.1), 0.047, 0.047, (0.013, 0.01), GD, c.g('hairring'), tilt=rot_x(-35))
    c.pop()

    # --- braid: bumpy rope with dark creases, gold cuff and tuft --------------------------
    braid_pts = [(0, 2.385, -0.15), (-0.03, 2.27, -0.205), (-0.12, 2.10, -0.215), (-0.27, 1.95, -0.19),
                 (-0.39, 1.76, -0.16), (-0.46, 1.55, -0.13), (-0.495, 1.37, -0.11), (-0.505, 1.24, -0.10)]
    curve, u = catmull(braid_pts, 220)
    gb = c.g('braid')
    lobes = 8
    for k in range(len(curve)):
        t = float(u[k])
        if t < 0.865:
            r = (0.07 - 0.03 * t) * (1 + 0.13 * np.sin(t / 0.865 * lobes * 2 * np.pi - np.pi / 2))
            ph = (t / 0.865 * lobes) % 1.0
            idx = int(t / 0.865 * lobes)
            mat = HD if (ph < 0.07 or ph > 0.93) else (ST if idx in (2, 5) else HR)
        elif t < 0.915:
            r, mat = 0.042, GD
        else:
            r, mat = 0.04 * (1 - (t - 0.915) / 0.085) ** 0.7 + 0.004, HR
        c.ellipsoid(curve[k], r, mat, gb)
