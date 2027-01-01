"""Reaver: round iron helm with a slit, fur collar, short crimson cloak, torn skirt, iron on the forearms."""
import math

import numpy as np

from lib.forge import (chain_weights, grid, hanging, hip_weights, lathe, ragged, ring, sleeve, smooth, stand, strap,
                       tube, tufts, weigh)
from lib.mesh import positions

HEAD = (0.0, 0.005)
CLOAK = [('Cloak_1', (0, 0.17, 1.47)), ('Cloak_2', (0, 0.225, 1.24)), ('Cloak_3', (0, 0.26, 1.00)), (None, (0, 0.28, 0.76))]
BONES = {'spine_03': CLOAK}


def helm():
    def face(co, angle):
        """The face plate comes to a blunt ridge in the middle."""
        front = np.clip(np.cos(angle), 0, 1) ** 6
        low = np.clip((1.80 - co[..., 2]) / 0.12, 0, 1)
        co[..., 1] -= 0.020 * front * low
        return co

    rows = [(0.112, 1.545), (0.120, 1.575), (0.128, 1.620), (0.133, 1.672), (0.135, 1.706), (0.134, 1.745), (0.124, 1.795),
            (0.103, 1.838), (0.070, 1.872), (0.032, 1.892), (0.001, 1.900)][::-1]
    count = 30
    slit = rows.index((0.135, 1.706))

    def keep(r, c):
        angle = (c + 0.5) / count * 2 * math.pi - math.pi
        return not (r == slit and 0.10 < abs(angle) < 0.95)

    shell = lathe('helm', rows, 'iron', HEAD, 1.08, count, keep=keep, shape=face)
    dark = lathe('dark', [(0.122, 1.76), (0.121, 1.67), (0.100, 1.62)], 'void', HEAD, 1.08, 20, shape=face)
    brow = lathe('brow', [(0.133, 1.758), (0.146, 1.752), (0.147, 1.724), (0.136, 1.714)], 'iron', HEAD, 1.08, count, shape=face)
    rim = lathe('rim', [(0.121, 1.572), (0.129, 1.568), (0.127, 1.538), (0.112, 1.536)], 'iron', HEAD, 1.08, count, shape=face)
    pieces = [shell, dark, brow, rim]
    ridge = [(0, HEAD[1] - 1.08 * r * math.cos(a) - 0.022 * w, z) for r, z, a, w in (
        (0.115, 1.55, 0, 1), (0.130, 1.62, 0, 1), (0.137, 1.70, 0, 0.8), (0.137, 1.745, 0, 0.45), (0.128, 1.795, 0, 0.1),
        (0.072, 1.876, 0, 0), (0.0, 1.908, 0, 0), (0.072, 1.876, math.pi, 0), (0.126, 1.795, math.pi, 0), (0.137, 1.73, math.pi, 0))]
    pieces.append(tube('ridge', ridge, [0.012, 0.014, 0.015, 0.016, 0.015, 0.015, 0.016, 0.015, 0.014, 0.010], 'iron', 5, up=(1, 0, 0)))
    for a in np.arange(-3, 4) * 0.42:
        at = ring(a, 0.147, 0.147 * 1.08, HEAD[1], 1.738)
        pieces.append(stand(lathe('stud', [(0.001, 0.012), (0.008, 0.007), (0.010, 0.0)], 'iron', count=5), at, a))
    neck = lathe('aventail', [(0.114, 1.565), (0.124, 1.53), (0.140, 1.49), (0.155, 1.45)], 'leather', (0, 0.02), 1.0, 22, thick=0.008)
    for p in pieces:
        weigh(p, 'Head')
    z = positions(neck)[:, 2]
    weigh(neck, {'Head': smooth(1.49, 1.56, z), 'spine_03': 1 - smooth(1.49, 1.56, z)})
    return pieces + [neck]


def collar(kit):
    roots, ways = [], []
    layers = ((0.125, 0.105, 1.535, -0.55, 18), (0.165, 0.125, 1.530, 0.10, 22), (0.205, 0.145, 1.515, 0.45, 26),
              (0.240, 0.160, 1.490, 0.80, 28))
    for n, (rx, ry, z, down, count) in enumerate(layers):
        for a in np.linspace(-math.pi, math.pi, count, endpoint=False) + n * 0.12:
            front = max(0.0, math.cos(a))
            p = ring(a, rx, ry, 0.045, z - 0.065 * front * (0.5 + 0.3 * n))
            roots.append(p)
            ways.append((math.sin(a) * 1.1, -math.cos(a), -down - 0.55 * front))
    fur = tufts('fur', 'fur', roots, ways, 0.125, 0.080, kit.rng, droop=0.4)
    bed = lathe('bed', [(0.105, 1.545), (0.17, 1.535), (0.225, 1.505), (0.255, 1.465)], 'fur', (0, 0.045), 0.68, 26,
                shape=lambda co, a: co - np.stack([0 * a, 0 * a, 0.07 * np.clip(np.cos(a), 0, 1)], -1))
    out = []
    for piece in (bed, fur):
        co = positions(piece)
        side = 0.55 * smooth(0.10, 0.26, np.abs(co[:, 0]))
        out.append(weigh(piece, {'spine_03': 1 - side, 'clavicle_l': np.where(co[:, 0] > 0, side, 0),
                                 'clavicle_r': np.where(co[:, 0] < 0, side, 0)}))
    return out


def cloak(kit):
    rows, cols = 13, 19
    t = np.linspace(0, 1, rows)[:, None]
    s = np.linspace(-1, 1, cols)[None]
    wide = 0.20 + 0.17 * t ** 0.8
    x = s * wide
    z = 1.50 - 0.74 * t - 0.035 * s ** 2 * (1 - t)
    back = np.interp(t, [0, 0.35, 1], [0.135, 0.205, 0.285]) - 0.085 * s ** 2 * (1 - 0.35 * t)
    folds = 0.022 * t ** 0.7 * np.sin(s * 9.5 + 0.6) + 0.012 * t * np.sin(s * 17 + 2)
    co = np.stack(np.broadcast_arrays(x + 0.01 * np.sin(6 * t + 4 * s), back + folds, z), -1)
    cloth = grid('cloak', ragged(co, 0.16, kit.rng), 'crimson', thick=-0.007)
    z = positions(cloth)[:, 2]
    return weigh(cloth, chain_weights(z, [n for n, _ in CLOAK if n], [p[2] for n, p in CLOAK if n]))


def build(kit):
    torso = kit.skin('Male_Peasant_Body')
    arms = kit.skin('Male_Peasant_Arms')
    pieces = [*helm(), *collar(kit), cloak(kit)]

    skirt = [
        hanging('skirt', 'soot', (0.15, 2 * math.pi - 0.15), (0.158, 0.122, 1.03), (0.265, 0.235, 0.56), kit.rng, 9, 30, 7, 0.018, 0.17),
        hanging('tabard', 'crimson', (-0.42, 0.42), (0.163, 0.130, 1.03), (0.235, 0.235, 0.47), kit.rng, 9, 9, 2, 0.014, 0.15),
        hanging('hip', 'leather', (0.75, 2.2), (0.170, 0.133, 1.04), (0.245, 0.205, 0.74), kit.rng, 6, 11, 3, 0.012, 0.10),
        hanging('hip', 'leather', (-2.2, -0.75), (0.170, 0.133, 1.04), (0.245, 0.205, 0.70), kit.rng, 6, 11, 3, 0.012, 0.10),
    ]
    for piece in skirt:
        weigh(piece, hip_weights(positions(piece), 1.0, 0.62))
    belt = strap('belt', torso, 'leather', lambda a: 1.03 + 0 * a, 0.062, 0.012, count=30, radius=(0.19, 0.15))
    buckle = lathe('buckle', [(0.001, 0.016), (0.034, 0.014), (0.042, 0.004), (0.042, -0.01)], 'iron', count=8)
    stand(buckle, (0, -0.128, 1.03), 0)
    band = strap('band', torso, 'leather', lambda a: 1.25 + 0.13 * np.sin(a), 0.055, 0.007, count=34, radius=(0.2, 0.15))
    for piece in (belt, band):
        torso.weigh(piece)
    weigh(buckle, 'pelvis')
    pieces += [*skirt, belt, band, buckle]

    for side, tag in ((1, 'l'), (-1, 'r')):
        guard = sleeve('vambrace', arms, 'iron', side, (0.455, 0.470, 0.545, 0.62, 0.660, 0.668), (0.004, 0.016, 0.014, 0.012, 0.018, 0.004))
        weigh(guard, f'lowerarm_{tag}')
        cuff = sleeve('cuff', arms, 'fur', side, (0.425, 0.44, 0.462, 0.474), (0.002, 0.018, 0.018, 0.002))
        weigh(cuff, f'lowerarm_{tag}')
        pieces += [guard, cuff]
    return pieces
