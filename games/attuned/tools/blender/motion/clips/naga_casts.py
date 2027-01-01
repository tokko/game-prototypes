"""The naga's upper body: bite and slap, and the casts that come out of the censer or the palm."""
from motion.keys import pose
from motion.pack import clip


def cast(keys, release):
    return clip('upper', keys, events=((release, 'release'),))


def casts(stand):
    coiled = pose(stand, spine=(-36, 0, 0), head=(-4, 0, 0), hand=(0.66, -0.36, -0.10), palm=(0, 0, 1), spread=1, sh=(14, -10), jaw=0.6, hood=1)
    snap = pose(stand, spine=(72, 0, 0), head=(12, 0, 0), hand=(0.70, -0.42, -0.44), palm=(0, -0.3, 1), spread=1, sh=(4, -16), jaw=0.05, hood=0.4)
    bite = [(0, stand), (0.045, coiled, 'out'), (0.085, pose(snap, spine=(60, 0, 0), jaw=1, head=(2, 0, 0)), 'in'), (0.11, snap, 'out'),
            (0.18, pose(snap, spine=(66, 0, 0), head=(18, 0, 0))), (0.35, stand, 'io')]

    # The tail does the slapping; she throws her shoulders against it.
    wound = pose(stand, spine=(6, 40, -8), head=(6, 0, 0), handL=(0.70, -0.50, -0.10), handR=(-0.10, -0.40, 0.70), hood=0.6, spread=0.8)
    thrown = pose(stand, spine=(10, -42, 10), head=(6, 0, 0), handL=(0.30, -0.34, 0.76), handR=(0.84, -0.40, -0.24), hood=1, spread=1, jaw=0.4)
    slap = [(0, stand), (0.05, wound, 'out'), (0.115, thrown, 'in'), (0.19, pose(thrown, spine=(8, -46, 10))), (0.35, stand, 'io')]

    # Right hand to the chain at her hip, back over the shoulder, and out: the censer flies ahead of the hook.
    take = pose(stand, spine=(4, 12, 0), head=(8, 0, 0), handR=(-0.16, -0.76, 0.50), wrR=(10, 40, 0), gripR=0.8, spreadR=0, handL=(0.52, -0.60, 0.20), hood=0.5)
    swing = pose(stand, spine=(-24, -38, 6), head=(0, -2, 0), handR=(0.62, 0.42, -0.50), wrR=(-20, 20, 0), gripR=0.9, spreadR=0, handL=(0.10, -0.20, 0.74), palmL=(0, 0, 1), hood=1, jaw=0.3)
    fling = pose(stand, spine=(16, 26, -4), head=(4, 0, 0), handR=(-0.04, 0.16, 0.98), wrR=(10, 60, 0), gripR=0.75, spreadR=0, handL=(0.62, -0.44, -0.24), hood=1, jaw=0.7, shR=(0, 16))
    haul = pose(stand, spine=(-14, -22, 6), head=(6, 0, 0), handR=(0.28, -0.32, 0.22), wrR=(10, 30, 0), gripR=1, spreadR=0, handL=(0.06, -0.22, 0.72), palmL=(0, -0.2, 1), hood=0.8)
    tidehook = [(0, stand), (0.06, take, 'out'), (0.14, swing, 'io'), (0.20, fling, 'in'), (0.28, pose(fling, spine=(20, 30, -4), handR=(-0.08, 0.10, 0.98)), 'out'),
                (0.40, haul, 'in'), (0.45, pose(haul, spine=(-12, -24, 6))), (0.55, stand, 'io')]

    behind = pose(stand, spine=(-14, 0, 0), head=(0, 0, 0), hand=(0.46, -0.56, -0.66), wr=(-10, 0, 0), palm=(0, 0.2, 1), spread=0.7, sh=(0, -16), hood=0.6)
    scoop = pose(stand, spine=(26, 0, 0), head=(10, 0, 0), hand=(0.30, -0.86, 0.34), palm=(0, 0.4, 1), spread=0.6, sh=(-10, 8), hood=0.9)
    crest = pose(stand, spine=(12, 0, 0), head=(0, 0, 0), hand=(0.20, 0.12, 0.92), palm=(0, 0.5, 1), spread=1, sh=(4, 14), hood=1, jaw=0.6)
    riptide = [(0, stand), (0.11, behind, 'out'), (0.18, scoop, 'in'), (0.25, crest, 'lin'), (0.33, pose(crest, spine=(4, 0, 0), hand=(0.34, 0.34, 0.80), palm=(0, 0, 1)), 'out'),
               (0.42, pose(crest, spine=(6, 0, 0), hand=(0.36, 0.26, 0.80), palm=(0, 0, 1), jaw=0.2)), (0.60, stand, 'io')]

    lower = pose(stand, spine=(78, 10, 0), head=(36, 0, 0), handR=(-0.10, -0.95, 0.28), wrR=(0, 30, 0), gripR=0.7, spreadR=0, handL=(0.50, -0.40, 0.52), palmL=(0, -1, 0.2), hood=0.6)
    tip = pose(lower, spine=(80, 14, 0), palmR=(0.3, 0.9, 0.3), handR=(-0.08, -0.90, 0.40), handL=(0.62, -0.40, 0.50), hood=0.9)
    mirrorpool = [(0, stand), (0.08, take, 'out'), (0.21, lower, 'io'), (0.30, tip, 'in'), (0.46, pose(tip, spine=(76, 14, 0), handL=(0.72, -0.36, 0.40))), (0.70, stand, 'io')]

    giving = pose(stand, spine=(-10, -14, 0), head=(4, 0, 0), handR=(0.10, 0.34, 0.84), palmR=(0, 1, 0.45), gripR=0.05, spreadR=0.8, shR=(6, 6),
                  handL=(-0.02, -0.40, 0.46), palmL=(-0.4, 0.4, 1), hood=0.8)
    pour = clip('upper', [
        (0, giving), (0.25, pose(giving, handR=(0.10, 0.31, 0.83), spine=(-8, -13, 1))), (0.5, pose(giving, handR=(0.11, 0.36, 0.83), handL=(-0.02, -0.37, 0.48), spine=(-11, -14, 0))),
        (0.75, pose(giving, handR=(0.09, 0.32, 0.84), spine=(-9, -15, -1))), (1.0, giving)], loop=True, rate=30, waves=(('hand', 1, 0.007, 5, 0),), events=((0.15, 'release'),))

    guard = pose(stand, spine=(2, 14, 0), head=(18, 0, 0), handL=(0.22, -0.22, 0.72), palmL=(0, 0.1, 1), spreadL=1, handR=(0.50, -0.62, 0.30), palmR=(0, -0.2, 1), hood=0.9)
    ward = clip('upper', [(0, guard), (0.5, pose(guard, spine=(4, 14, 0), handL=(0.22, -0.25, 0.69), handR=(0.50, -0.64, 0.28))), (1.0, guard)], loop=True)

    tall = pose(stand, spine=(-26, 0, 0), head=(16, 0, 0), hand=(0.82, -0.40, 0.10), palm=(0, 0.1, 1), spread=1, grip=0, sh=(8, -10), hood=1, jaw=0.3)
    rear_up = clip('upper', [(0, stand), (0.18, tall, 'out'), (0.36, pose(tall, spine=(-23, 0, 0), hand=(0.80, -0.45, 0.12))), (0.50, stand, 'io')])
    return {'basic_1': cast(bite, 0.10), 'basic_2': cast(slap, 0.10), 'tidehook': cast(tidehook, 0.20), 'riptide': cast(riptide, 0.25),
            'mirrorpool': cast(mirrorpool, 0.30), 'pour': pour, 'ward_hold': ward, 'rear_up': rear_up}
