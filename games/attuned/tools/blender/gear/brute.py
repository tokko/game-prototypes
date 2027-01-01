"""Brute: an inverted triangle. One huge pauldron, a small peaked helm sunk between the shoulders, chains and rags."""
import math

import numpy as np

from lib.forge import (chain, grid, hanging, hip_weights, lathe, ring, sleeve, smooth, stand, strap, tube, tufts, weigh)
from lib.mesh import positions

TAILS = [('Cloak_1', (0, 0.17, 0.90)), ('Cloak_2', (0, 0.21, 0.68)), ('Cloak_3', (0, 0.24, 0.46)), (None, (0, 0.26, 0.24))]
BONES = {'pelvis': TAILS}
HEAD = (0.0, 0.010)
EYES = 1.525


def helm():
    def face(co, angle):
        """A keel down the middle: the plates run to a point over the breast."""
        front = np.clip(np.cos(angle), 0, 1) ** 5
        low = np.clip((EYES + 0.05 - co[..., 2]) / 0.16, 0, 1)
        co[..., 1] -= 0.024 * front * (0.4 + low)
        co[..., 2] -= 0.035 * front * low
        return co

    rows = [(0.001, EYES + 0.188), (0.022, EYES + 0.168), (0.058, EYES + 0.130), (0.090, EYES + 0.088), (0.108, EYES + 0.050), (0.113, EYES + 0.018),
            (0.114, EYES - 0.018), (0.112, EYES - 0.060), (0.104, EYES - 0.105), (0.096, EYES - 0.140)]
    count = 26
    slit = rows.index((0.113, EYES + 0.018))

    def keep(r, c):
        angle = abs((c + 0.5) / count * 2 * math.pi - math.pi)
        return not ((r == slit and 0.10 < angle < 0.95) or (r > slit and angle < 0.13))

    shell = lathe('helm', rows, 'iron', HEAD, 1.10, count, keep=keep, shape=face)
    dark = lathe('dark', [(0.100, EYES + 0.05), (0.101, EYES - 0.03), (0.088, EYES - 0.14)], 'void', HEAD, 1.10, 16, shape=face)
    brow = lathe('brow', [(0.110, EYES + 0.052), (0.122, EYES + 0.046), (0.123, EYES + 0.022), (0.112, EYES + 0.014)], 'iron', HEAD, 1.10, count, shape=face)
    ridge = [(0, HEAD[1] - 1.10 * r * math.cos(a) - 0.012 * w, z) for r, z, a, w in (
        (0.118, EYES + 0.03, 0, 1.6), (0.108, EYES + 0.055, 0, 0.8), (0.058, EYES + 0.134, 0, 0), (0.0, EYES + 0.205, 0, 0), (0.058, EYES + 0.134, math.pi, 0),
        (0.112, EYES + 0.045, math.pi, 0), (0.112, EYES - 0.06, math.pi, 0))]
    crest = tube('ridge', ridge, [0.008, 0.013, 0.013, 0.012, 0.013, 0.013, 0.008], 'iron', 5, up=(1, 0, 0))
    studs = [stand(lathe('stud', [(0.001, 0.011), (0.007, 0.007), (0.009, 0.0)], 'iron', count=5), ring(a, 0.122, 0.122 * 1.1, HEAD[1], EYES + 0.034), a)
             for a in np.arange(-2, 3) * 0.55]
    pieces = [weigh(p, 'Head') for p in (shell, dark, brow, crest, *studs)]
    cowl = lathe('cowl', [(0.108, EYES - 0.08), (0.122, EYES - 0.13), (0.165, EYES - 0.175), (0.21, EYES - 0.215)], 'leather', (0, 0.03), 0.9, 22, thick=0.010)
    high = smooth(EYES - 0.17, EYES - 0.09, positions(cowl)[:, 2])
    return pieces + [weigh(cowl, {'Head': high, 'spine_03': 1 - high})]


class Dome:
    """A flattened half ball over one shoulder, leaning outwards; plates and paint are laid on it.

    It also leans back at rest, because he never stands straight: his stance bows it upright.
    """

    def __init__(self, centre, size, lean, inner=0.72, back=30):
        self.centre, self.size, self.lean, self.inner = np.array(centre), size, math.radians(lean), inner
        self.back = math.radians(back)
        self.side = 1 if centre[0] > 0 else -1

    def at(self, round_, up, lift=1.0):
        """round_: 0 is the front, positive outwards; up: 90 degrees at the top; lift: 1 on the dome."""
        a, e, lift = np.broadcast_arrays(np.radians(round_), np.radians(up), lift)
        x, y, z = np.sin(a) * np.cos(e) * self.size[0], -np.cos(a) * np.cos(e) * self.size[1], np.sin(e) * self.size[2]
        x = np.where(x < 0, x * self.inner, x)
        x, y, z = x * lift, y * lift, z * lift
        x, z = x * math.cos(self.lean) + z * math.sin(self.lean), z * math.cos(self.lean) - x * math.sin(self.lean)
        y, z = y * math.cos(self.back) + z * math.sin(self.back), z * math.cos(self.back) - y * math.sin(self.back)
        return np.stack([x * self.side, y, z], -1) + self.centre

    def sheet(self, name, round_, up, lift, cls, closed=False, thick=0.0):
        co = self.at(np.asarray(round_, float)[None], np.asarray(up, float)[:, None], np.asarray(lift, float)[:, None])
        return grid(name, co if self.side > 0 else co[:, ::-1], cls, closed, thick)

    def lame(self, up, lift, count=24, cls='iron'):
        """One plate from `up[0]` down to `up[1]` with a turned rim."""
        rows = [*np.linspace(up[0], up[1] + 3, 4), up[1] + 1.5, up[1]]
        return self.sheet('lame', np.linspace(180, -180, count, endpoint=False), rows, [lift] * 4 + [lift + 0.045, lift + 0.03], cls, True, 0.010)

    def stud(self, round_, up, lift):
        a, b = self.at(round_, up, lift), self.at(round_, up, lift + 0.07)
        return tube('stud', [a, (a + b) / 2, b], [0.013, 0.011, 0.002], 'iron', 5)


def wheel(dome, round_, up, radius, lift):
    """The eight-spoked wheel in paint; radius in degrees."""
    def place(r, turn):
        return dome.at(round_ + r * np.sin(turn) / math.cos(math.radians(up)), up + r * np.cos(turn), lift)

    turn = np.linspace(math.pi, -math.pi, 25)
    out = [grid('emblem', np.stack([place(radius * k, turn) for k in (1.0, 0.84)]), 'crimson', thick=0.004)]
    for k in range(8):
        a, wide = k * math.pi / 4, 1.3 / radius
        reach = np.linspace(0.12, 0.90, 5)
        out.append(grid('emblem', np.stack([place(radius * np.hypot(reach, s * wide), a + np.arctan2(s * wide, reach)) for s in (-1, 1)]), 'crimson', thick=0.004))
    return out


def great_pauldron():
    dome = Dome((0.315, 0.062, 1.375), (0.235, 0.218, 0.235), 14)
    pieces = [dome.lame((88, 46), 1.0), dome.lame((54, 30), 1.055), dome.lame((38, -14), 1.11, 28)]
    pieces += [dome.stud(a, 50, 1.0) for a in (20, 65, 110, 155)] + [dome.stud(a, -7, 1.11) for a in (-60, -25, 95, 130)]
    pieces += wheel(dome, 38, 12, 19, 1.14)
    guard = dome.sheet('guard', np.linspace(-20, -200, 13), (44, 58, 70, 78), (1.02, 1.18, 1.42, 1.62), 'iron', thick=0.012)
    pieces.append(guard)
    for piece in pieces:
        weigh(piece, {'clavicle_l': 0.82, 'upperarm_l': 0.18})
    return pieces


def small_pauldron():
    dome = Dome((-0.300, 0.062, 1.375), (0.170, 0.160, 0.135), 16, 0.6)
    pieces = [dome.lame((88, 34), 1.0, 18), dome.lame((42, -8), 1.10, 18, 'leather'), *[dome.stud(a, 38, 1.0) for a in (30, 90, 150)]]
    return [weigh(p, {'clavicle_r': 0.75, 'upperarm_r': 0.25}) for p in pieces]


def ruff(kit):
    """Fur over the back and the right shoulder; the pauldron covers the left."""
    roots, ways = [], []
    for n, (rx, ry, z, down, count) in enumerate(((0.150, 0.135, 1.500, -0.55, 14), (0.205, 0.170, 1.480, 0.15, 18), (0.262, 0.200, 1.445, 0.65, 22))):
        for a in np.linspace(-2.75, 1.0 + 1.6, count) + n * 0.09:
            front = max(0.0, math.cos(a))
            if front > 0.75:
                continue
            roots.append(ring(a, rx, ry, 0.05, z - 0.06 * front))
            ways.append((math.sin(a) * 1.1, -math.cos(a), -down - 0.5 * front))
    fur = tufts('fur', 'fur', roots, ways, 0.150, 0.095, kit.rng, droop=0.45)
    x = positions(fur)[:, 0]
    side = 0.55 * smooth(0.12, 0.30, np.abs(x))
    return weigh(fur, {'spine_03': 1 - side, 'clavicle_l': np.where(x > 0, side, 0), 'clavicle_r': np.where(x < 0, side, 0)})


def rags(kit):
    follow = ([n for n, _ in TAILS[:-1]], [p[2] for _, p in TAILS[:-1]], 0.8)
    waist = (0.176, 0.146, 0.915)
    cloth = [
        hanging('skirt', 'soot', (0.10, 2 * math.pi - 0.10), waist, (0.285, 0.255, 0.36), kit.rng, 9, 28, 7, 0.022, 0.20),
        hanging('hip', 'leather', (0.55, 2.3), (0.184, 0.154, 0.925), (0.285, 0.240, 0.60), kit.rng, 6, 12, 3, 0.014, 0.13),
        hanging('hip', 'ash', (-2.4, -0.45), (0.184, 0.154, 0.925), (0.290, 0.245, 0.54), kit.rng, 7, 14, 3, 0.016, 0.16),
        hanging('back', 'ash', (2.2, 2 * math.pi - 2.2), (0.184, 0.156, 0.925), (0.290, 0.290, 0.46), kit.rng, 8, 14, 3, 0.018, 0.18),
        hanging('sash end', 'crimson', (-0.10, 0.36), (0.206, 0.180, 0.94), (0.260, 0.275, 0.30), kit.rng, 10, 7, 2, 0.012, 0.16),
        hanging('sash end', 'crimson', (0.30, 0.62), (0.208, 0.178, 0.94), (0.270, 0.265, 0.48), kit.rng, 8, 5, 1, 0.012, 0.14),
    ]
    return [weigh(c, hip_weights(positions(c), 0.90, 0.50, tail=follow)) for c in cloth]


def build(kit):
    torso, arms = kit.skin('Male_Peasant_Body'), kit.skin('Male_Peasant_Arms')
    pieces = [*helm(), *great_pauldron(), *small_pauldron(), ruff(kit), *rags(kit)]
    sash = strap('sash', torso, 'crimson', lambda a: 0.950 + 0.02 * np.sin(a), 0.110, 0.036, count=32, radius=(0.24, 0.2))
    belt = strap('belt', torso, 'leather', lambda a: 1.045 - 0.012 * np.cos(a), 0.070, 0.016, count=32, radius=(0.24, 0.2))
    straps = [strap('baldric', torso, 'leather', lambda a: 1.185 + 0.15 * np.sin(a), 0.070, 0.010, (-1.05, 0.85), count=18, radius=(0.24, 0.2)),
              strap('baldric', torso, 'leather', lambda a: 1.185 - 0.15 * np.sin(a), 0.055, 0.017, (-0.85, 1.05), count=18, radius=(0.24, 0.2)),
              strap('baldric', torso, 'leather', lambda a: 1.185 + 0.15 * np.sin(a), 0.070, 0.010, (math.pi - 0.95, math.pi + 0.95), count=16, radius=(0.24, 0.2)),
              strap('baldric', torso, 'leather', lambda a: 1.185 - 0.15 * np.sin(a), 0.055, 0.017, (math.pi - 0.95, math.pi + 0.95), count=16, radius=(0.24, 0.2))]
    pieces += [torso.weigh(p) for p in (sash, belt, *straps)]
    front, back = min(positions(straps[1])[:, 1]), max(positions(straps[3])[:, 1])
    for y, angle in ((front - 0.004, 0), (back + 0.004, math.pi)):
        boss = lathe('boss', [(0.001, 0.022), (0.030, 0.020), (0.044, 0.008), (0.050, -0.012)], 'iron', count=10)
        pieces.append(weigh(stand(boss, (0, y, 1.185), angle), 'spine_02'))
    loop = chain('chain', [(-0.17, -0.135, 0.985), (-0.12, -0.185, 0.90), (-0.05, -0.205, 0.865), (0.03, -0.205, 0.885), (0.10, -0.190, 0.985)],
                 link=0.062, width=0.036, wire=0.0065)
    pieces.append(weigh(loop, 'pelvis'))

    axis = (0.076, 1.366)
    for side, tag in ((1, 'l'), (-1, 'r')):
        along = (0.590, 0.600, 0.665, 0.668, 0.735, 0.738, 0.815, 0.838, 0.846)
        guard = sleeve('vambrace', arms, 'iron', side, along, (0.004, 0.026, 0.012, 0.024, 0.010, 0.022, 0.012, 0.026, 0.004), axis=axis, limit=0.16)
        band = sleeve('armlet', arms, 'leather', side, (0.440, 0.452, 0.500, 0.512), (0.003, 0.016, 0.016, 0.003), axis=axis, limit=0.16)
        pieces += [weigh(guard, f'lowerarm_{tag}'), weigh(band, f'upperarm_{tag}')]
        shin = lathe('greave', [(0.072, 0.50), (0.100, 0.475), (0.100, 0.43), (0.088, 0.40), (0.094, 0.37), (0.094, 0.25), (0.086, 0.13), (0.092, 0.10)], 'iron',
                     (side * 0.092, 0.058), 1.05, 14, thick=0.008, arc=(-1.5, 1.5),
                     shape=lambda co, a: co - np.stack([0 * a, 0.016 * np.clip(np.cos(a), 0, 1) ** 6, 0 * a], -1))
        pieces.append(weigh(shin, f'calf_{tag}'))
    return pieces
