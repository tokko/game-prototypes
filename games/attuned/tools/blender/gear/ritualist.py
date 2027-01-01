"""Ritualist: robes to the ground with hanging sleeves, a pointed hood over a mask, and an iron ring behind the head."""
import math

import numpy as np

from gear.bowman import coat_tails, mantle, peak
from gear.hexer import mask
from lib.forge import grid, hanging, lathe, mark, smooth, strap, tube, weigh
from lib.mesh import positions

TAILS = [('Cloak_1', (0, 0.15, 1.02)), ('Cloak_2', (0, 0.22, 0.70)), ('Cloak_3', (0, 0.28, 0.38)), (None, (0, 0.31, 0.06))]
BONES = {'pelvis': TAILS}
EYES = 1.705
RING = 0.45 / 1.05            # 0.9 m across on the finished body
CENTRE = (0, 0.225, 1.800)    # of the ring; it leans back so that it stands upright when he bows over his staff
LEAN = math.radians(9)


def shape_parts(parts):
    peak(parts['Male_Ranger_Head_Hood'], 0.12, 0.06, 0.035)


def mark_part(obj):
    """The hands take the element's light."""
    if obj.name.endswith('_Arms'):
        mark(obj, glow=smooth(0.70, 0.86, np.abs(positions(obj)[:, 0])))


def on_ring(radius, angle, back=0.0):
    x, up = radius * math.sin(angle), radius * math.cos(angle)
    return (x, CENTRE[1] + back * math.cos(LEAN) + up * math.sin(LEAN), CENTRE[2] + up * math.cos(LEAN) - back * math.sin(LEAN))


def halo():
    """Two hoops with short rays outside and a stay between them for each of the five seats."""
    def hoop(radius, size, count, sides):
        return tube('ring', [on_ring(radius, a) for a in np.linspace(0, 2 * math.pi, count + 1)], size, 'iron', sides, up=(0, 1, 0), caps=False)

    pieces = [hoop(RING - 0.016, 0.016, 28, 5), hoop(RING - 0.080, 0.008, 20, 3)]
    for k in range(20):
        a = 2 * math.pi * k / 20
        long = 0.085 if k % 4 == 0 else 0.045
        pieces.append(tube('spike', [on_ring(RING - 0.01, a), on_ring(RING + long, a)], [0.012, 0.001], 'iron', 3,
                           up=(0, 1, 0)))
        if k % 4 == 0:
            pieces.append(tube('stay', [on_ring(RING - 0.085, a), on_ring(RING - 0.02, a)], 0.008, 'iron', 4, up=(0, 1, 0)))
    for s in (-1, 1):
        foot = on_ring(RING - 0.016, s * 2.62, 0.004)
        pieces.append(tube('arm', [(s * 0.085, 0.120, 1.30), (s * 0.115, 0.185, 1.36), foot], [0.018, 0.015, 0.013], 'iron', 5, up=(1, 0, 0)))
    pieces.append(lathe('plate', [(0.001, 1.405), (0.10, 1.395), (0.12, 1.33), (0.10, 1.25), (0.001, 1.235)], 'iron', (0, 0.055), 0.8, 9, thick=0.01,
                        arc=(math.pi - 1.0, math.pi + 1.0)))
    return [weigh(p, 'spine_03') for p in pieces]


def hanging_sleeve(arms, side, along, lift, drop, axis, count=18):
    """Points of a sleeve that hangs from the forearm towards palm and little finger, whichever is lower with a staff in
    the fist or an open hand."""
    a = np.linspace(0, 2 * math.pi, count, endpoint=False)
    down = np.clip(np.cos(a - math.radians(140)), 0, 1) ** 1.6
    rows = []
    for x, gap, hang in zip(along, lift, drop):
        row = []
        for angle, share in zip(a, down):
            out = np.array([0, math.sin(angle), math.cos(angle)])
            middle = np.array([side * x, *axis])
            hit = arms.shrink(middle + out * 0.12, middle, middle + out * 0.05)
            row.append(middle + out * (min(np.linalg.norm(hit - middle), 0.075) + gap + hang * share))
        rows.append(row)
    return np.array(rows)[:, ::-side]


def wide_sleeve(arms, side):
    co = hanging_sleeve(arms, side, (0.35, 0.42, 0.49, 0.56, 0.625, 0.665, 0.672), (0.008, 0.020, 0.034, 0.046, 0.056, 0.062, 0.050),
                        (0.0, 0.02, 0.06, 0.12, 0.19, 0.25, 0.235), (0.069, 1.456))
    piece = grid('sleeve', co[:-2], 'soot', True, 0.006)
    hem = grid('hem', co[-3:], 'crimson', True, 0.010)
    tag = 'l' if side > 0 else 'r'
    out = []
    for p in (piece, hem):
        low = smooth(0.38, 0.50, np.abs(positions(p)[:, 0]))
        out.append(weigh(p, {f'lowerarm_{tag}': low, f'upperarm_{tag}': 1 - low}))
    return out


def stole(torso, side):
    """A band from the neck to the belt, in the element's colour."""
    rows = []
    for t in np.linspace(0, 1, 9):
        z, middle = 1.500 - 0.44 * t, side * (0.095 - 0.040 * t)
        row = [torso.shrink((x, -0.3, z), (x * 0.9, 0.03, z), (x, -0.10, z)) - (0, 0.012, 0) for x in middle + np.array([0.030, 0.010, -0.010, -0.030])]
        rows.append(row)
    co = np.array(rows)
    co[..., 1] = np.minimum(co[..., 1], co[..., 1].min(1, keepdims=True) + 0.012)
    return mark(torso.weigh(grid('stole', co, 'pale', thick=0.006)), sash=1.0)


def robe(kit):
    hang = coat_tails(0.98, 0.50, TAILS)
    waist, hem = (0.168, 0.132, 1.05), 0.075
    pieces = [
        hanging('robe', 'soot', (0.22, 1.95), waist, (0.335, 0.300, hem), kit.rng, 13, 17, 4, 0.024, 0.09, cy=0.035),
        hanging('robe', 'soot', (-1.95, -0.22), waist, (0.335, 0.300, hem), kit.rng, 13, 17, 4, 0.024, 0.09, cy=0.035),
        hanging('train', 'soot', (1.75, 2 * math.pi - 1.75), waist, (0.330, 0.385, hem - 0.035), kit.rng, 13, 21, 5, 0.026, 0.08, cy=0.035),
        hanging('over', 'ash', (0.50, 1.45), (0.180, 0.144, 1.05), (0.330, 0.300, 0.42), kit.rng, 10, 10, 2, 0.020, 0.16, cy=0.035),
        hanging('over', 'ash', (-1.45, -0.50), (0.180, 0.144, 1.05), (0.330, 0.300, 0.36), kit.rng, 10, 10, 2, 0.020, 0.16, cy=0.035),
        hanging('panel', 'crimson', (-0.27, 0.27), (0.172, 0.142, 1.05), (0.270, 0.300, 0.20), kit.rng, 12, 8, 1, 0.012, 0.12, cy=0.035),
    ]
    ends = [hanging('sash end', 'pale', arc, (0.186, 0.154, 1.05), (0.300, 0.310, low), kit.rng, 10, 5, 1, 0.012, 0.10, cy=0.035)
            for arc, low in (((0.26, 0.52), 0.34), ((-0.52, -0.26), 0.44))]
    return [hang(p) for p in pieces] + [mark(hang(p), sash=1.0) for p in ends]


def build(kit):
    torso, arms = kit.skin('Male_Ranger_Body'), kit.skin('Male_Ranger_Arms')
    pieces = [*mask(EYES, (0, -0.018)), *halo(), mantle(kit, 1.540, 0.262, rag=0.07), mantle(kit, 1.562, 0.200, 'ash', 0.05), *robe(kit)]
    for s in (-1, 1):
        band = strap('cross', torso, 'leather', lambda a: 1.24 + s * 0.17 * np.sin(a), 0.050, 0.016 + 0.004 * s, count=36, radius=(0.2, 0.15))
        pieces += [torso.weigh(band), stole(torso, s), *wide_sleeve(arms, s)]
    belt = strap('belt', torso, 'pale', lambda a: 1.050 + 0.006 * np.sin(2 * a), 0.080, 0.020, count=30, radius=(0.2, 0.15))
    return pieces + [mark(torso.weigh(belt), sash=1.0)]
