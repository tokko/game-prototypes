"""The weapons of the Ashen. In Blender the shaft runs along +Z and the blade, shield face or target is at -Y;
in the GLB that is +Y and +Z. The origin is the middle of the grip.

A function returns the pieces of one weapon, or {node name: (pieces, origin, rotation)} for parts that move.
"""
import math

import numpy as np
from mathutils import Euler, Matrix, Vector

from lib.forge import apply, chain, faced, flat, lathe, mark, move, prism, tube


def straight(z0, z1, n=4):
    return [(0, 0, z) for z in np.linspace(z0, z1, n)]


def laid(obj):
    """Turns a lathe piece so that its top looks to -Y."""
    return move(obj, Matrix.Rotation(math.radians(90), 4, 'X'))


def axe():
    haft = tube('haft', [(0, 0.012, -0.27), (0, 0.0, -0.08), (0, -0.004, 0.12), (0, 0, 0.32), (0, 0.004, 0.52)],
                [0.021, 0.017, 0.016, 0.017, 0.019], 'wood', 7)
    wrap = tube('wrap', [(0, 0.006, -0.17), (0, 0, -0.05), (0, -0.003, 0.10)], [0.023, 0.021, 0.021], 'leather', 7)
    butt = tube('butt', [(0, 0.014, -0.29), (0, 0.012, -0.24)], [0.024, 0.025], 'iron', 7)
    socket = tube('socket', straight(0.375, 0.505, 2), 0.032, 'iron', 6)
    blade = prism('blade', [(0.055, 0.40), (0.055, 0.48), (-0.02, 0.49), (-0.09, 0.525), (-0.155, 0.575), (-0.20, 0.51),
                            (-0.215, 0.41), (-0.20, 0.30), (-0.155, 0.20), (-0.125, 0.225), (-0.105, 0.31),
                            (-0.07, 0.37), (-0.02, 0.395)], 0.036, 'iron', edge=(4, 5, 6, 7, 8))
    steel = prism('steel', [(-0.150, 0.565), (-0.158, 0.582), (-0.208, 0.512), (-0.224, 0.41), (-0.208, 0.295),
                            (-0.158, 0.190), (-0.148, 0.215), (-0.180, 0.31), (-0.192, 0.41), (-0.178, 0.50)],
                  0.020, 'pale', edge=(1, 2, 3, 4, 5))
    return [haft, wrap, butt, socket, blade, steel]


def shield():
    face = faced(laid(lathe('face', [(0.001, 0.105), (0.10, 0.100), (0.20, 0.090), (0.30, 0.072), (0.375, 0.050)], 'plank', count=28)))
    back = faced(laid(lathe('back', [(0.385, 0.044), (0.20, 0.070), (0.001, 0.080)], 'wood', count=28)))
    rim = laid(lathe('rim', [(0.352, 0.066), (0.378, 0.066), (0.402, 0.050), (0.402, 0.034), (0.380, 0.028), (0.362, 0.042)],
                     'iron', count=28))
    boss = laid(lathe('boss', [(0.001, 0.158), (0.035, 0.150), (0.062, 0.126), (0.072, 0.104), (0.092, 0.100), (0.094, 0.090)],
                      'iron', count=16))
    grip = tube('grip', [(0, 0, -0.10), (0, 0, 0), (0, 0, 0.10)], 0.016, 'leather', 6)
    arms = [tube('arm', [(0, 0, s * 0.10), (0, -0.05, s * 0.13), (0, -0.078, s * 0.15)], 0.014, 'iron', 5, up=(1, 0, 0))
            for s in (-1, 1)]
    studs = [laid(lathe('stud', [(0.001, 0.074), (0.011, 0.070), (0.013, 0.060)], 'iron', count=6,
                        centre=(0.380 * math.sin(a), 0.380 * math.cos(a)))) for a in np.arange(12) * math.pi / 6]
    return [face, back, rim, boss, grip, *arms, *studs]


NOCK = (0.158, 0.770)   # where the string meets the limb: back from the grip, up
BRACE = 0.165           # the string's distance from the grip at rest


def bow():
    limb = [(-0.018, 0.0), (-0.024, 0.10), (-0.012, 0.24), (0.024, 0.40), (0.074, 0.55), (0.124, 0.68), (0.156, 0.765),
            (0.150, 0.810)]
    half = [(0, y, z) for y, z in limb]
    path = [(x, y, -z) for x, y, z in half[:0:-1]] + half
    size = [0.018, 0.019, 0.017, 0.016, 0.014, 0.012, 0.010, 0.006]
    wood = tube('limbs', path, size[:0:-1] + size, 'wood', 7, up=(1, 0, 0), flatten=0.8)
    grip = tube('grip', [(0, -0.022, -0.085), (0, -0.018, 0), (0, -0.022, 0.085)], [0.022, 0.024, 0.022], 'leather', 8)
    bands = [tube('band', [(0, y, s * z), (0, y + 0.012, s * (z + 0.035))], 0.0185, 'iron', 7)
             for s in (-1, 1) for y, z in ((-0.004, 0.27),)]
    rags = [prism('rag', [(0.142, 0.735), (0.160, 0.750), (0.205, 0.66), (0.196, 0.60), (0.182, 0.655), (0.170, 0.61),
                          (0.160, 0.68)], 0.006, 'crimson')]
    strings = {}
    for n, s in (('Upper', 1), ('Lower', -1)):
        top, low = Vector((0, NOCK[0], s * NOCK[1])), Vector((0, BRACE, 0))
        bar = tube('string', [(0, 0, 0), (0, 0, 0.5), (0, 0, 1)], 0.0035, 'bone', 4)
        turn = (low - top).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        strings[f'Bow_String_{n}'] = ([bar], Matrix.Translation(top) @ turn @ Matrix.Diagonal((1, 1, (low - top).length, 1)))
    return {'Bow': ([wood, grip, *bands, *rags], Matrix()), **strings}


def hex_staff():
    shaft = tube('shaft', straight(-1.0, 0.40, 6), [0.012, 0.016, 0.016, 0.016, 0.016, 0.018], 'iron', 7)
    foot = lathe('foot', [(0.019, -0.94), (0.022, -0.97), (0.014, -1.00), (0.001, -1.08)], 'iron', count=7)
    wrap = tube('wrap', straight(-0.13, 0.13, 4), [0.020, 0.022, 0.022, 0.020], 'leather', 8)
    knots = [lathe('knot', [(0.016, z + 0.03), (0.029, z + 0.012), (0.029, z - 0.012), (0.016, z - 0.03)], 'iron', count=8)
             for z in (0.20, 0.38)]
    orb = mark(lathe('orb', [(0.072 * math.sin(a), 0.565 + 0.072 * math.cos(a)) for a in np.linspace(0.01, 3.13, 9)],
                     'pale', count=14), glow=1.0)
    cage = []
    for k in range(6):
        a = k * math.pi / 3
        out = np.array([math.sin(a), -math.cos(a), 0])
        path = [out * r + (0, 0, z) for r, z in ((0.020, 0.395), (0.080, 0.430), (0.128, 0.505), (0.128, 0.625), (0.080, 0.700),
                                                 (0.018, 0.735))]
        cage.append(tube('bar', path, [0.012, 0.011, 0.012, 0.012, 0.011, 0.010], 'iron', 4, up=np.cross(out, (0, 0, 1))))
    for z in (0.505, 0.625):
        hexagon = [(0.128 * math.sin(a), -0.128 * math.cos(a), z) for a in np.arange(7) * math.pi / 3]
        cage.append(tube('hoop', hexagon, 0.008, 'iron', 4))
    tip = lathe('tip', [(0.001, 0.86), (0.014, 0.78), (0.030, 0.745), (0.022, 0.725)], 'iron', count=7)
    return [shaft, foot, wrap, *knots, orb, *cage, tip]


def feathers(back, count=3, size=1.0, cls='bone'):
    """Vanes of an arrow that flies to -Y; its nock is at y = back."""
    out = []
    for k in range(count):
        vane = prism('vane', [(back - 0.015, 0.004), (back - 0.03, 0.030 * size), (back - 0.12, 0.024 * size),
                              (back - 0.17, 0.004)], 0.004, cls)
        out.append(move(vane, Matrix.Rotation(k * 2 * math.pi / count, 4, 'Y')))
    return out


def arrow():
    shaft = tube('shaft', [(0, 0, 0), (0, -0.40, 0), (0, -0.80, 0)], 0.0055, 'wood', 5)
    head = lathe('head', [(0.001, 0.90), (0.017, 0.83), (0.007, 0.795)], 'iron', count=4)
    return [shaft, flat(laid(head)), *feathers(0.0)]


def quiver():
    case = lathe('case', [(0.066, 0.20), (0.060, 0.06), (0.056, -0.12), (0.050, -0.27), (0.001, -0.285)], 'leather', count=12,
                 squash=0.8)
    inside = lathe('inside', [(0.060, 0.19), (0.001, 0.18)], 'void', count=12, squash=0.8)
    rims = [lathe('rim', [(0.064, z + 0.016), (0.071, z + 0.014), (0.071, z - 0.014), (0.063, z - 0.016)], 'iron', count=12,
                  squash=0.8) for z in (0.185, -0.20)]
    arrows = []
    for x, y, lean, turn, cls in ((-0.03, 0.01, 4, 0.2, 'bone'), (0.0, -0.022, -3, 1.0, 'crimson'), (0.03, 0.012, -5, 0.6, 'bone'),
                                  (0.005, 0.028, 2, 1.7, 'crimson'), (0.034, -0.016, 6, 0.9, 'bone')):
        up = Matrix.Rotation(math.radians(90), 4, 'X')
        place = Matrix.Translation((x, y, 0.40 + 0.03 * turn)) @ Euler((math.radians(lean), math.radians(lean), turn)).to_matrix().to_4x4()
        pieces = [tube('shaft', [(0, 0, 0), (0, -0.12, 0), (0, -0.30, 0)], 0.006, 'wood', 4), *feathers(0.0, 3, 1.2, cls)]
        arrows += [move(p, place @ up) for p in pieces]
    return [case, inside, *rims, *arrows]


def slab_wheel(x, y, z, radius):
    """The eight-spoked wheel, carved into the side of the slab."""
    ring = [(x, y + radius * math.cos(a), z + radius * math.sin(a)) for a in np.arange(17) * math.pi / 8]
    spokes = [[(x, y - radius * math.cos(a), z - radius * math.sin(a)), (x, y + radius * math.cos(a), z + radius * math.sin(a))]
              for a in np.arange(4) * math.pi / 4]
    return [tube('carving', ring, 0.011, 'crimson', 4, caps=False)] + [tube('carving', s, 0.009, 'crimson', 4) for s in spokes]


def maul():
    """A grave slab on its side, its foot towards the target, tied to the haft with iron bands and chains."""
    haft = tube('haft', straight(-0.66, 1.16, 7), [0.034, 0.031, 0.029, 0.029, 0.031, 0.033, 0.031], 'wood', 8)
    wraps = [tube('wrap', straight(a, b, 4), [0.034, 0.037, 0.037, 0.034], 'leather', 8) for a, b in ((-0.12, 0.12), (-0.54, -0.28))]
    butt = lathe('butt', [(0.034, -0.61), (0.045, -0.63), (0.045, -0.68), (0.026, -0.71), (0.001, -0.74)], 'iron', count=8)
    cap = lathe('cap', [(0.001, 1.20), (0.036, 1.17), (0.046, 1.12), (0.046, 1.07)], 'iron', count=8)
    outline = [(-0.36, 0.63), (-0.375, 0.71), (-0.36, 0.95), (-0.335, 1.075), (-0.20, 1.09), (0.05, 1.085), (0.18, 1.075), (0.27, 1.03),
               (0.335, 0.95), (0.355, 0.86), (0.335, 0.765), (0.27, 0.68), (0.18, 0.635), (-0.08, 0.625), (-0.16, 0.65), (-0.24, 0.62)]
    slab = prism('slab', outline[::-1], 0.25, 'stone')
    apply(slab, 'BEVEL', width=0.022, segments=1, limit_method='ANGLE', angle_limit=math.radians(50))
    carved = []
    for side in (-1, 1):
        x = side * 0.127
        carved += slab_wheel(x, 0.185, 0.86, 0.115)
        for y, low, high in ((-0.125, 0.70, 1.01), (-0.185, 0.72, 0.99), (-0.245, 0.70, 0.93)):
            carved.append(tube('carving', [(x, y, low), (x, y + 0.006, (low + high) / 2), (x, y, high)], 0.008, 'crimson', 4))
    carved = [mark(piece, glow=1.0) for piece in carved]
    bands = []
    for y in (-0.052, 0.052):
        ring = [(-0.137, y, 0.605), (0.137, y, 0.605), (0.137, y, 1.108), (-0.137, y, 1.108), (-0.137, y, 0.605)]
        bands.append(tube('band', ring, 0.017, 'iron', 4, up=(0, 1, 0), caps=False))
    turns = np.linspace(0, 1, 40)
    wound = chain('chain', [(0.047 * math.sin(6 * math.pi * t), 0.047 * math.cos(6 * math.pi * t), 0.20 + 0.40 * t) for t in turns],
                  link=0.082, width=0.048, wire=0.0085)
    corners = [(-0.150, 0.58), (0.150, 0.60), (0.150, 1.11), (-0.150, 1.13), (-0.150, 0.58)]
    tied = chain('chain', [(x, -0.02 + 0.10 * math.sin(k * 1.7), z) for k, (x, z) in enumerate(corners)], link=0.10, width=0.058, wire=0.011)
    return [haft, *wraps, butt, cap, slab, *carved, *bands, wound, tied]


def small_orb(z, radius):
    return mark(lathe('orb', [(radius * math.sin(a), z + radius * math.cos(a)) for a in np.linspace(0.01, 3.13, 7)], 'pale', count=10), glow=1.0)


def carving_staff():
    """A long stylus: the point that cuts circles into the ground is at the top, the orb hangs in a hoop below it."""
    shaft = tube('shaft', [(0.010, 0, -1.00), (-0.006, 0.006, -0.60), (0.004, 0, -0.2), (0, 0, 0.2), (0.006, -0.004, 0.50), (0, 0, 0.70)],
                 [0.015, 0.019, 0.018, 0.018, 0.019, 0.022], 'wood', 7)
    foot = lathe('foot', [(0.020, -0.93), (0.024, -0.96), (0.018, -1.02), (0.001, -1.06)], 'iron', centre=(0.010, 0), count=7)
    wrap = tube('wrap', straight(-0.15, 0.15, 4), [0.021, 0.024, 0.024, 0.021], 'leather', 8)
    ties = [lathe('tie', [(0.020, z + 0.025), (0.028, z + 0.010), (0.028, z - 0.010), (0.020, z - 0.025)], 'bone', count=7) for z in (0.30, 0.42, 0.66)]
    hoop = [(0.098 * math.sin(a), 0, 0.80 + 0.098 * math.cos(a)) for a in np.linspace(-0.12, 2 * math.pi + 0.12, 15)[::-1]]
    ring = tube('hoop', hoop, 0.012, 'iron', 5, up=(0, 1, 0))
    pins = [tube('pin', [(s * 0.090, 0, 0.80), (s * 0.045, 0, 0.80)], [0.008, 0.004], 'iron', 4, up=(0, 1, 0)) for s in (-1, 1)]
    blade = prism('blade', [(0.014, 0.885), (0.024, 0.96), (0.016, 1.04), (0.010, 1.17), (0.012, 1.32), (-0.018, 1.18), (-0.032, 1.06),
                            (-0.030, 0.96), (-0.014, 0.885)], 0.026, 'pale', edge=(4, 5, 6, 7))
    barbs = [prism('barb', [(0.018, 0.93), (0.070, 0.99), (0.062, 1.045), (0.045, 1.00), (0.012, 0.98)], 0.016, 'iron')]
    rag = prism('rag', [(0.022, 0.52), (0.036, 0.33), (0.048, 0.42), (0.062, 0.30), (0.075, 0.46), (0.040, 0.60), (0.024, 0.68)], 0.006, 'crimson')
    return [shaft, foot, wrap, *ties, ring, *pins, small_orb(0.80, 0.052), blade, *barbs, rag]


def sorn_staff():
    """Black iron; its two prongs repeat the ones on his brow and hold a bead between them."""
    shaft = tube('shaft', straight(-1.28, 0.78, 8), [0.013, 0.017, 0.017, 0.018, 0.018, 0.018, 0.018, 0.022], 'iron', 8)
    foot = lathe('foot', [(0.018, -1.20), (0.028, -1.23), (0.020, -1.28), (0.001, -1.40)], 'iron', count=8)
    wrap = tube('wrap', straight(-0.16, 0.16, 4), [0.022, 0.025, 0.025, 0.022], 'crimson', 8)
    knots = [lathe('knot', [(0.018, z + 0.035), (0.034, z + 0.012), (0.034, z - 0.012), (0.018, z - 0.035)], 'iron', count=8) for z in (0.24, 0.52, 0.76)]
    prongs = []
    for s in (-1, 1):
        path = [(s * x, y, z) for x, y, z in ((0.0, 0, 0.77), (0.060, 0, 0.80), (0.098, 0, 0.88), (0.100, 0, 0.99), (0.082, 0, 1.10), (0.074, 0, 1.24))]
        prongs.append(tube('prong', path, [0.020, 0.020, 0.019, 0.016, 0.012, 0.002], 'iron', 6, up=(0, 1, 0)))
        prongs.append(tube('thorn', [(s * 0.098, 0, 0.90), (s * 0.150, 0, 0.94), (s * 0.158, 0, 1.00)], [0.011, 0.008, 0.001], 'iron', 5, up=(0, 1, 0)))
    claw = tube('claw', [(0, 0, 0.80), (0, 0, 0.86), (0, 0, 0.895)], [0.016, 0.010, 0.004], 'iron', 5)
    return [shaft, foot, wrap, *knots, *prongs, claw, small_orb(0.945, 0.048)]


WEAPONS = {'Axe': axe, 'Shield': shield, 'Bow': bow, 'HexStaff': hex_staff, 'Quiver': quiver, 'Arrow': arrow,
           'Maul': maul, 'CarvingStaff': carving_staff, 'SornStaff': sorn_staff}


def nodes(name):
    """{node name: (pieces, matrix)} of a weapon."""
    made = WEAPONS[name]()
    return made if isinstance(made, dict) else {name: (made, Matrix())}
