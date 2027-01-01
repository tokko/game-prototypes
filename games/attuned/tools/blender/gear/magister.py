"""Magister Sorn: layered robes of ash white over black, lined in crimson, a tall collar, and iron horns on the brow.

What carries `sash` changes colour with his element (coat shader); the orbs are nodes of their own.
"""
import math

import numpy as np

from gear.bowman import coat_tails, mantle
from gear.ritualist import hanging_sleeve
from lib.forge import drape, flat, grid, hanging, join, lathe, lined, mark, new, smooth, stand, tube, weigh
from lib.mesh import positions

TAILS = [('Cloak_1', (0, 0.15, 1.00)), ('Cloak_2', (0, 0.23, 0.70)), ('Cloak_3', (0, 0.30, 0.38)), (None, (0, 0.34, 0.06))]
BONES = {'pelvis': TAILS}
EYES = 1.668
FACE = (0, -0.012)
ARM = (0.066, 1.435)
OPEN = 0.40                   # half the opening of the coat, in radians
CLOTH, LINING = 1.0, 0.7      # the lining keeps a breath of its crimson
ORBS = 0.40 / 1.27            # 0.4 m on the finished body


def shape_parts(parts):
    """A flat chest."""
    for v in parts['Superhero_Female'].data.vertices:
        if v.co.z > 1.0 and abs(v.co.x) < 0.19:
            front = -0.088 + 0.045 * smooth(1.33, 1.46, v.co.z)
            if v.co.z < 1.50 and v.co.y < front:
                v.co.y = front + 0.12 * (v.co.y - front)


def on_face(angle, z, lift=0.0):
    r = np.interp(-z, [-EYES - 0.115, -EYES - 0.07, -EYES - 0.01, -EYES + 0.05, -EYES + 0.11, -EYES + 0.17], [0.056, 0.080, 0.087, 0.081, 0.058, 0.026]) + lift
    nose = 0.014 * np.clip(np.cos(angle), 0, 1) ** 24 * smooth(EYES - 0.10, EYES - 0.045, z)
    return (r * math.sin(angle), FACE[1] - 1.2 * r * math.cos(angle) - nose, z)


def face():
    """A long ash-white mask with two slanted slits in dark sockets, over a coif that hides the rest of the head."""
    heights = EYES + np.array([0.110, 0.075, 0.040, 0.010, -0.020, -0.050, -0.085, -0.120, -0.150, -0.172])
    turn = np.linspace(1.20, -1.20, 23)
    plate = grid('mask', np.array([[on_face(a, z) for a in turn] for z in heights]), 'pale', thick=0.008)
    pieces = [plate]
    for s in (-1, 1):
        def slit(start, end, height, lift):
            t = np.linspace(start, end, 7)[::-s]
            up = height * np.sin(math.pi * np.clip(0.12 + 0.80 * (t - start) / (end - start), 0, 1))
            return np.array([[on_face(s * (0.20 + 0.52 * a), EYES + 0.032 * a + d * b, lift) for a, b in zip(t, up)] for d in (1, -1)])

        pieces += [grid('socket', slit(-0.12, 1.10, 0.0165, 0.002), 'void'), mark(grid('eye', slit(0.04, 0.94, 0.0062, 0.0045), 'pale'), glow=1.0)]
        for k in range(2):
            a = s * (0.075 + 0.15 * k)
            slot = [[on_face(a + w, EYES - z, 0.002) for w in (0.030, -0.030)] for z in (0.088, 0.140 - 0.010 * k)]
            pieces.append(grid('slot', np.array(slot), 'void'))
    coif = lathe('coif', [(0.001, 1.796), (0.045, 1.788), (0.074, 1.758), (0.088, 1.705), (0.088, 1.645), (0.078, 1.590), (0.070, 1.545), (0.080, 1.505), (0.095, 1.485)],
                 'soot', (0, 0.022), 1.16, 22)
    z = positions(coif)[:, 2]
    high = smooth(1.50, 1.58, z)
    return [weigh(p, 'Head') for p in pieces] + [weigh(coif, {'Head': high, 'neck_01': 1 - high})]


def circlet():
    def dip(co, angle):
        co[..., 2] -= 0.012 * np.cos(angle)
        return co

    band = lathe('circlet', [(0.089, 1.742), (0.099, 1.740), (0.101, 1.727), (0.099, 1.714), (0.092, 1.712)], 'iron', (0, 0.012), 1.20, 24, shape=dip)
    pieces = [band]
    for s in (-1, 1):
        horn = [(s * x, y, z) for x, y, z in ((0.050, -0.092, 1.712), (0.062, -0.106, 1.745), (0.080, -0.108, 1.800), (0.082, -0.098, 1.865), (0.070, -0.086, 1.930), (0.064, -0.080, 1.990))]
        pieces.append(tube('horn', horn, [0.010, 0.014, 0.013, 0.011, 0.008, 0.001], 'iron', 6, up=(0, 1, 0)))
        pieces.append(tube('thorn', [(s * 0.080, -0.107, 1.795), (s * 0.108, -0.100, 1.820), (s * 0.112, -0.096, 1.858)], [0.009, 0.006, 0.001], 'iron', 5, up=(0, 1, 0)))
    pieces.append(tube('jewel', [(0, -0.112, 1.744), (0, -0.120, 1.722), (0, -0.112, 1.694)], [0.001, 0.012, 0.001], 'crimson', 4))
    return [weigh(p, 'Head') for p in pieces]


def collar():
    """Stands behind the head up to the brow and falls away towards the breast."""
    angle = np.linspace(2 * math.pi - 0.62, 0.62, 25)[None]
    back = 0.5 - 0.5 * np.cos(angle)
    t = np.linspace(1, 0, 6)[:, None]
    r = 0.112 + 0.085 * t ** 1.4 + 0.012 * t * np.sin(angle * 9)
    z = 1.452 + t * (0.085 + 0.225 * back ** 1.2)
    co = np.stack(np.broadcast_arrays(r * np.sin(angle), 0.040 - 0.92 * r * np.cos(angle) - 0.035 * (1 - t) * (1 - back), z), -1)
    flap = lined('collar', co, 'pale', 'crimson', sash=(CLOTH, LINING))
    high = 0.4 * smooth(1.52, 1.72, positions(flap)[:, 2])
    return weigh(flap, {'spine_03': 1 - high, 'neck_01': high})


def coat(kit, torso):
    """The white coat over the breast, open in front, with the crimson lining turned out along its edges."""
    rows = [(0.118, 0.100, 1.478), (0.150, 0.112, 1.455), (0.166, 0.122, 1.400), (0.166, 0.128, 1.330), (0.150, 0.118, 1.240), (0.138, 0.108, 1.150), (0.146, 0.118, 1.060), (0.158, 0.132, 1.010)]
    rx, ry, z = (np.array(v)[:, None] for v in zip(*rows))
    middle = np.array([0.036, 0.034, 0.022, 0.012, 0.006, 0.010, 0.034, 0.040])[:, None]
    wide = np.linspace(0.62, OPEN, len(rows))[:, None]

    def shell(share, lift=0.0):
        angle = 2 * math.pi - wide - (2 * math.pi - 2 * wide) * np.asarray(share)[None]
        return np.stack(np.broadcast_arrays((rx + lift) * np.sin(angle), middle - (ry + lift) * np.cos(angle), z), -1)

    pieces = [grid('coat', shell(np.linspace(0, 1, 27)), 'pale', thick=0.006)]
    mark(pieces[0], sash=CLOTH)
    for ends in ((0.0, 0.035, 0.085), (0.915, 0.965, 1.0)):
        pieces.append(mark(grid('lapel', shell(ends, 0.009), 'crimson', thick=0.006), sash=LINING))
    return [torso.weigh(p) for p in pieces]


def skirts(kit):
    hang = coat_tails(1.00, 0.57, TAILS, 0.90)   # close behind the thighs, or they come through
    waist = (0.158, 0.132, 1.040)

    def cloth(name, arc, top, bottom, rows, cols, folds, fold, rag):
        return lined(name, drape(arc, top, bottom, kit.rng, rows, cols, folds, fold, rag, cy=0.040), 'pale', 'crimson', sash=(CLOTH, LINING))

    long, low = (0.350, 0.320, 0.075), (0.352, 0.445, 0.035)
    wide = (0.166, 0.142, 1.045)
    back = 2 * math.pi
    pieces = [
        hanging('under', 'soot', (-0.80, 0.80), (0.122, 0.100, 1.030), (0.280, 0.258, 0.060), kit.rng, 13, 15, 3, 0.014, 0.05, cy=0.040),
        cloth('skirt', (OPEN, 1.90), waist, long, 13, 15, 3, 0.024, 0.07),
        cloth('skirt', (-1.90, -OPEN), waist, long, 13, 15, 3, 0.024, 0.07),
        cloth('train', (1.72, back - 1.72), waist, low, 13, 19, 4, 0.028, 0.06),
        cloth('tier', (0.62, 1.95), wide, (0.310, 0.280, 0.46), 9, 12, 2, 0.022, 0.10),
        cloth('tier', (-1.95, -0.62), wide, (0.310, 0.280, 0.40), 9, 12, 2, 0.022, 0.10),
        cloth('tier', (1.80, back - 1.80), wide, (0.300, 0.330, 0.50), 9, 15, 3, 0.024, 0.09),
        hanging('panel', 'crimson', (-0.24, 0.24), (0.168, 0.146, 1.050), (0.250, 0.290, 0.24), kit.rng, 12, 7, 1, 0.010, 0.05, cy=0.040),
        hanging('panel', 'soot', (-0.15, 0.15), (0.172, 0.152, 1.050), (0.250, 0.297, 0.42), kit.rng, 9, 5, 1, 0.006, 0.05, cy=0.040),
    ]
    return [hang(p) for p in pieces]


def trousers():
    """Black legs into the boots, and a seat that closes the coat below the waist: thrown on his back, he shows both.

    The legs bend over the whole thigh, not at the hip: the cloth does the same, and they stay inside it.
    """
    def rim(co, angle):
        co[0, :, 1] = 0.042 - 0.131 * np.cos(angle[0])   # out to the coat, under the belt
        return co

    seat = lathe('seat', [(0.157, 1.046), (0.150, 1.010), (0.150, 0.955), (0.125, 0.900), (0.060, 0.868), (0.001, 0.862)], 'soot', (0, 0.045), 0.62, 14, shape=rim)
    legs = []
    for side, tag in ((1, 'l'), (-1, 'r')):
        path = [(side * x, y, z) for x, y, z in ((0.086, 0.052, 1.010), (0.090, 0.054, 0.960), (0.092, 0.052, 0.880), (0.094, 0.044, 0.720), (0.096, 0.040, 0.590),
                                                 (0.097, 0.044, 0.520), (0.100, 0.070, 0.440), (0.102, 0.086, 0.390))]
        leg = tube('trousers', path, [0.040, 0.070, 0.072, 0.064, 0.056, 0.055, 0.056, 0.050], 'soot', 8, up=(0, 1, 0), caps=False)
        z = positions(leg)[:, 2]
        free, calf = smooth(0.96, 0.52, z), smooth(0.61, 0.50, z)
        legs.append(weigh(leg, {'pelvis': 1 - free, f'thigh_{tag}': free * (1 - calf), f'calf_{tag}': free * calf}))
    return [weigh(seat, 'pelvis'), join(legs, 'trousers')]


def sleeve(arms, side):
    along = (0.205, 0.260, 0.330, 0.400, 0.450, 0.505, 0.560, 0.610, 0.650, 0.662)
    co = hanging_sleeve(arms, side, along, (0.016, 0.014, 0.013, 0.014, 0.020, 0.030, 0.042, 0.052, 0.060, 0.056),
                        (0, 0, 0.004, 0.018, 0.045, 0.095, 0.160, 0.225, 0.275, 0.265), ARM)
    piece = lined('sleeve', co, 'pale', 'crimson', True, sash=(CLOTH, LINING))
    low = smooth(0.35, 0.47, np.abs(positions(piece)[:, 0]))
    tag = 'l' if side > 0 else 'r'
    return weigh(piece, {f'lowerarm_{tag}': low, f'upperarm_{tag}': 1 - low})


def shoe(side):
    """A pointed iron cap over the toes."""
    path = [(side * x, y, z) for x, y, z in ((0.096, 0.075, 0.060), (0.097, 0.020, 0.058), (0.100, -0.050, 0.044), (0.102, -0.110, 0.034), (0.103, -0.165, 0.026), (0.103, -0.215, 0.022))]
    cap = tube('shoe', path, [0.044, 0.052, 0.054, 0.046, 0.026, 0.002], 'iron', 8, flatten=0.62)
    tag = 'l' if side > 0 else 'r'
    toes = smooth(-0.02, -0.09, positions(cap)[:, 1])
    return weigh(cap, {f'ball_{tag}': toes, f'foot_{tag}': 1 - toes})


def solid(name, co, faces, cls='pale'):
    return flat(mark(new(name, co, faces), cls, glow=1.0, sash=0.0))


def pointed(name, rows, count, turn=0.0):
    """A body of rings (radius, z) that ends in a point above and below."""
    co, faces = [(0, 0, rows[0][1])], []
    for k, (r, z) in enumerate(rows[1:-1]):
        a = np.linspace(0, 2 * math.pi, count, endpoint=False) + turn * k
        co += list(np.stack([r * np.cos(a), r * np.sin(a), np.full(count, z)], -1))
    co.append((0, 0, rows[-1][1]))
    ring = [[1 + k * count + i for i in range(count)] for k in range(len(rows) - 2)]
    for i in range(count):
        j = (i + 1) % count
        faces.append((0, ring[0][i], ring[0][j]))
        faces += [(a[i], b[i], b[j], a[j]) for a, b in zip(ring, ring[1:])]
        faces.append((ring[-1][i], len(co) - 1, ring[-1][j]))
    return solid(name, co, faces)


def orbs():
    """One small body per element, on a circle around his head: a crystal, a flame, a spark, a pebble, a bead with a ring."""
    crystal = pointed('orb frost', [(0, 0.060), (0.026, 0.024), (0.026, -0.024), (0, -0.060)], 6)
    flame = pointed('orb fire', [(0, 0.070), (0.012, 0.036), (0.030, 0.0), (0.032, -0.024), (0.018, -0.044), (0, -0.050)], 7, 0.25)
    pebble = pointed('orb stone', [(0, 0.040), (0.032, 0.026), (0.046, -0.002), (0.034, -0.028), (0, -0.036)], 6, 0.4)
    co = positions(pebble) * (1.0, 0.82, 1.0) + 0.004 * np.sin(positions(pebble) * 190)
    pebble.data.vertices.foreach_set('co', co.ravel())
    faces = [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]
    points, spikes = [], []
    axes = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float) * 0.030
    for a, b, c in faces:                     # a spike on every face of an octahedron
        n = len(points)
        points += [axes[a], axes[b], axes[c], (axes[a] + axes[b] + axes[c]) / 3 * 3.3]
        spikes += [(n, n + 1, n + 3), (n + 1, n + 2, n + 3), (n + 2, n, n + 3)]
    spark = solid('orb storm', points, spikes)
    bead = pointed('orb void', [(0, 0.030), (0.022, 0.020), (0.030, 0.0), (0.022, -0.020), (0, -0.030)], 7)
    mark(bead, 'void')
    turn = np.linspace(0, 2 * math.pi, 15)
    hoop = tube('hoop', np.stack([0.052 * np.cos(turn), 0.052 * np.sin(turn), 0.016 * np.cos(turn)], -1), 0.0045, 'pale', 3, caps=False)
    ringed = join([bead, mark(hoop, glow=1.0)], 'orb void')
    out = {}
    for k, (name, obj) in enumerate((('frost', crystal), ('fire', flame), ('storm', spark), ('stone', pebble), ('void', ringed))):
        a = 2 * math.pi * k / 5
        at = np.array([ORBS * math.sin(a), 0.012 - ORBS * math.cos(a), 1.690])
        obj.data.vertices.foreach_set('co', (positions(obj) + at).ravel())
        out[f'Orb_{name}'] = obj
    return out


def build(kit):
    torso, arms = kit.skin('Superhero_Female'), kit.skin('Superhero_Female', 'Gauntlet_l', 'Gauntlet_r')
    under = mantle(kit, 1.498, 0.240, 'soot', 0.07)
    over = mark(mantle(kit, 1.545, 0.236, 'pale', 0.03), sash=CLOTH)
    pieces = [*face(), *circlet(), collar(), under, over, *coat(kit, torso), *skirts(kit), *trousers()]
    belt = lathe('belt', [(0.148, 1.084), (0.172, 1.080), (0.177, 1.050), (0.180, 1.022), (0.166, 1.014)], 'leather', (0, 0.040), 0.90, 30)
    clasp = lathe('clasp', [(0.001, 0.016), (0.020, 0.014), (0.026, 0.004), (0.040, 0.008), (0.046, -0.010)], 'iron', count=12)
    front = positions(belt)[:, 1].min()
    pieces += [torso.weigh(belt), weigh(stand(clasp, (0, front - 0.002, 1.047), 0), 'pelvis')]
    for side in (-1, 1):
        pieces += [sleeve(arms, side), shoe(side)]
    return pieces
