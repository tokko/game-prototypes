"""Hexer: long coat with a high collar, wide cuffs, a blank iron mask with one glowing slit under the hood."""
import math

import numpy as np

from gear.bowman import coat_tails, mantle, peak
from lib.forge import grid, hanging, lathe, mark, sleeve, smooth, stand, strap, weigh
from lib.mesh import positions

TAILS = [('Cloak_1', (0, 0.15, 1.02)), ('Cloak_2', (0, 0.21, 0.74)), ('Cloak_3', (0, 0.26, 0.44)), (None, (0, 0.29, 0.14))]
BONES = {'pelvis': TAILS}
EYES = 1.665


def shape_parts(parts):
    peak(parts['Female_Ranger_Head_Hood'], 0.06, 0.05, 0.012)


def mark_part(obj):
    """The hands take the element's light, stronger towards the fingers."""
    if not obj.name.endswith('_Arms'):
        return
    x = np.abs(positions(obj)[:, 0])
    mark(obj, glow=smooth(0.64, 0.80, x))


def mask(eyes=EYES, centre=(0, -0.022)):
    plate = lathe('mask', [(0.001, eyes + 0.118), (0.045, eyes + 0.106), (0.074, eyes + 0.066), (0.083, eyes + 0.01),
                           (0.080, eyes - 0.05), (0.064, eyes - 0.105), (0.036, eyes - 0.142), (0.001, eyes - 0.155)],
                  'iron', centre, 1.12, 24,
                  shape=lambda co, a: co - np.stack([0 * a, 0.012 * np.clip(np.cos(a), 0, 1) ** 10, 0 * a], -1))
    rows = []
    for z in np.linspace(eyes + 0.088, eyes - 0.112, 10):
        r = np.interp(-z, [-eyes - 0.106, -eyes - 0.066, -eyes - 0.01, -eyes + 0.05, -eyes + 0.105], [0.045, 0.074, 0.083, 0.080, 0.064])
        half = 0.0085 * math.sin(math.pi * np.clip((eyes + 0.098 - z) / 0.22, 0.05, 0.95)) ** 0.5
        y = centre[1] - 1.12 * r - 0.0145
        rows.append([(half, y + 0.004, z), (0, y, z), (-half, y + 0.004, z)])
    slit = mark(grid('slit', np.array(rows), 'pale'), glow=1.0)
    studs = [stand(lathe('stud', [(0.001, 0.010), (0.006, 0.006), (0.008, 0.0)], 'iron', count=5),
                   (0.083 * math.sin(a), centre[1] - 1.12 * 0.081 * math.cos(a), eyes + dz), a)
             for a in (-0.75, 0.75) for dz in (0.045, -0.055)]
    return [weigh(p, 'Head') for p in (plate, slit, *studs)]


def collar():
    """Stands up beside the chin and behind the neck, open in front."""
    def lean(co, angle):
        t = (co[..., 2] - 1.42) / 0.22
        side = np.clip(np.minimum(angle, 2 * math.pi - angle) / 1.2, 0, 1)
        co[..., 2] -= 0.05 * t * (1 - side)
        co[..., 1] += 0.012 * t
        return co

    flap = lathe('collar', [(0.196, 1.640), (0.176, 1.590), (0.150, 1.530), (0.140, 1.480), (0.150, 1.430)], 'soot', (0, 0.035), 0.86, 28,
                 thick=0.010, arc=(0.55, 2 * math.pi - 0.55), shape=lean)
    z = positions(flap)[:, 2]
    high = 0.35 * smooth(1.52, 1.64, z)
    return weigh(flap, {'spine_03': 1 - high, 'neck_01': high})


def coat(kit):
    hang = coat_tails(0.98, 0.52, TAILS)
    waist, hem = (0.150, 0.118, 1.05), 0.17
    pieces = [
        hanging('skirt', 'soot', (0.30, 1.95), waist, (0.300, 0.265, hem), kit.rng, 12, 13, 3, 0.022, 0.16, cy=0.035),
        hanging('skirt', 'soot', (-1.95, -0.30), waist, (0.300, 0.265, hem), kit.rng, 12, 13, 3, 0.022, 0.16, cy=0.035),
        hanging('back', 'soot', (1.75, 2 * math.pi - 1.75), waist, (0.290, 0.330, hem - 0.03), kit.rng, 12, 17, 4, 0.024, 0.14, cy=0.035),
        hanging('panel', 'ash', (-0.34, 0.34), (0.154, 0.128, 1.05), (0.250, 0.240, 0.36), kit.rng, 10, 9, 2, 0.012, 0.16, cy=0.035),
        hanging('lining', 'crimson', (0.52, 0.86), (0.156, 0.126, 1.03), (0.312, 0.285, 0.30), kit.rng, 11, 5, 1, 0.014, 0.14, cy=0.035),
    ]
    return [hang(piece) for piece in pieces]


def build(kit):
    torso = kit.skin('Female_Ranger_Body')
    arms = kit.skin('Female_Ranger_Arms')
    pieces = [*mask(), collar(), mantle(kit, 1.505, 0.205, rag=0.035), *coat(kit)]
    sash = strap('sash', torso, 'pale', lambda a: 1.20 + 0.14 * np.sin(a), 0.080, 0.010, count=36, radius=(0.19, 0.15))
    belt = strap('belt', torso, 'pale', lambda a: 1.035 + 0.006 * np.sin(2 * a), 0.070, 0.014, count=30, radius=(0.19, 0.15))
    ends = hanging('sash end', 'pale', (-1.05, -0.68), (0.165, 0.138, 1.05), (0.300, 0.275, 0.46), kit.rng, 9, 5, 1, 0.014, 0.12, cy=0.035)
    hang = coat_tails(0.98, 0.52, TAILS)
    pieces += [mark(p, sash=1.0) for p in (torso.weigh(sash), torso.weigh(belt), hang(ends))]
    for side, tag in ((1, 'l'), (-1, 'r')):
        cuff = sleeve('cuff', arms, 'soot', side, (0.36, 0.44, 0.53, 0.605, 0.612), (0.010, 0.018, 0.036, 0.062, 0.050), axis=(0.057, 1.418))
        band = sleeve('band', arms, 'iron', side, (0.585, 0.600, 0.628, 0.640), (0.002, 0.010, 0.010, 0.002), axis=(0.057, 1.418))
        pieces += [weigh(cuff, f'lowerarm_{tag}'), weigh(band, f'lowerarm_{tag}')]
    return pieces
