"""Ysra, the naga, from the hips up: the game lays her tail. Her torso stays level; a sway runs through it instead of steps.

Heights of the hips are those of TECH.md 10.2: 1.3 m gliding slowly, 1.0 m fast, 1.6 m rearing.
"""
from motion.clips import naga_casts, naga_moves
from motion.keys import DEFAULTS, mirror, pose
from motion.pack import clip

HEIGHT = 1.3
WAVE = 2.2    # metres of ground per wave of the tail; the torso sways in time with it


def hips(height, ahead=0.0, left=0.0):
    return (left / HEIGHT, height / HEIGHT - 1, ahead / HEIGHT)


STAND = pose(
    DEFAULTS,
    hips=hips(1.3), turn=(2, 0, 0), spine=(-6, 0, 0), head=(6, 0, 0), hood=0.2,
    hand=(0.44, -0.74, 0.30), wr=(-10, 50, 0), grip=0.12, spread=0.4, sh=(-6, -4))


def idle():
    """She rests on her coil: the sway of a snake that has seen you and is in no hurry."""
    left = pose(STAND, hips=hips(1.3, left=0.022), turn=(2, 5, -3), spine=(-4, -10, 7), head=(6, 6, -3), handR=(0.42, -0.72, 0.36), hood=0.35)
    right = pose(STAND, hips=hips(1.3, left=-0.022), turn=(2, -5, 3), spine=(-7, 10, -7), head=(5, -8, 3), handL=(0.40, -0.70, 0.38), hood=0.1)
    return clip('base', [(0, STAND), (1.1, left), (1.7, pose(left, head=(8, 9, -4))), (3.0, right), (4.0, STAND)],
                loop=True, waves=(('spine', 0, 1.8, 2, 0), ('sh', 0, 3.0, 2, 0.02), ('hand', 1, 0.02, 2, 0.06), ('grip', 0, 0.05, 1, 0.3)))


def sway(dur, base, side, **options):
    """A loop from one side of the sway to the other."""
    return clip('base', [(0, base), (dur / 4, side), (dur / 2, base), (dur * 3 / 4, pose(base, mirror(side))), (dur, base)], loop=True, rate=30, **options)


def walk():
    speed = 1.8
    base = pose(STAND, turn=(4, 0, 0), spine=(-4, 0, 0), head=(4, 0, 0), hand=(0.42, -0.80, 0.02), wr=(-14, 40, 0), hood=0.1)
    return sway(WAVE / speed, base, pose(base, turn=(4, 6, -3), spine=(-4, -9, 5), handL=(0.44, -0.80, -0.06), handR=(0.40, -0.80, 0.10)), speed=speed)


def run():
    """Low and leaning, the hood flat, the arms streaming behind."""
    speed = 5.4
    base = pose(STAND, hips=hips(1.0), turn=(22, 0, 0), spine=(26, 0, 0), head=(4, 0, 0), hand=(0.40, -0.40, -0.76), wr=(-6, 0, 0), grip=0.1, spread=0, sh=(-8, -14), hood=-1)
    return sway(2 * WAVE / speed, base, pose(base, turn=(22, 7, -5), spine=(26, -11, 7), handL=(0.42, -0.36, -0.78), handR=(0.38, -0.44, -0.74)), speed=speed)


def swim():
    """Flat on the water, as fast as on land. The surface lies 1.05 m above the origin."""
    base = pose(STAND, hips=hips(0.85), turn=(66, 0, 0), spine=(2, 0, 0), head=(-6, 0, 0), follow=0.3, hand=(0.22, -0.40, -0.88), wr=(0, 0, 0), grip=0.05, spread=0,
                sh=(-8, -14), hood=-0.9)
    return sway(2 * WAVE / 5.4, base, pose(base, turn=(66, 6, -8), spine=(5, -8, 13), handL=(0.26, -0.36, -0.88), handR=(0.18, -0.46, -0.86)), speed=5.4,
                waves=(('turn', 0, 3.0, 2, 0.1),))


def reactions():
    """She has no legs to fall over: hit hard enough, she goes down along her own length and the tail follows."""
    down = pose(STAND, hips=hips(0.20, 0.10), tumble=86, turn=(0, 0, 24), spine=(-2, 6, 14), head=(4, 64, 6), follow=1, hood=-0.6, jaw=0.2,
                handL=(0.52, 0.66, 0.20), handR=(0.58, -0.66, 0.16), palm=(0, 0, 1), grip=0.2, spread=0.3, sh=(0, 0))
    hit = clip('add', [
        (0, STAND),
        (0.05, pose(STAND, spine=(-24, 12, -8), head=(-14, 10, -8), sh=(12, -8), jaw=0.6, hood=0.9, handL=(0.62, -0.58, 0.22), handR=(0.60, -0.62, 0.10)), 'out3'),
        (0.25, STAND, 'io')])
    stagger = clip('full', [
        (0, STAND),
        (0.10, pose(STAND, hips=hips(1.24, -0.14), turn=(-16, 14, 6), spine=(-20, 16, -8), head=(-26, 12, 0), jaw=0.8, hood=1, handL=(0.78, -0.10, 0.44), handR=(0.86, -0.06, 0.05),
                    sh=(16, -10), spread=1), 'out'),
        (0.26, pose(STAND, hips=hips(1.04, -0.30, 0.05), turn=(14, 10, -8), spine=(26, 14, -10), head=(16, 6, 6), jaw=0.3, hood=0.3, handL=(0.62, -0.62, 0.36), handR=(0.70, -0.60, 0.10)), 'io'),
        (0.46, pose(STAND, hips=hips(1.08, -0.22, -0.03), turn=(20, -6, 6), spine=(28, -8, 8), head=(12, -8, 0), hood=0, handL=(0.44, -0.78, 0.36), handR=(0.50, -0.80, 0.16))),
        (0.80, STAND, 'io')])
    knockdown = clip('full', [
        (0, STAND),
        (0.09, pose(STAND, hips=hips(1.24, -0.10), turn=(-26, 0, 6), spine=(-30, 0, 0), head=(-24, 0, 0), jaw=1, hood=1, handL=(0.62, 0.10, 0.70), handR=(0.70, 0.0, 0.62), spread=1, sh=(20, 10)), 'out3'),
        (0.22, pose(STAND, hips=hips(0.90, -0.24), turn=(-30, 26, 26), spine=(-20, 20, 14), head=(-10, 20, 10), jaw=0.9, hood=0.6, handL=(0.80, 0.24, 0.40), handR=(0.86, 0.10, 0.10), spread=1), 'lin'),
        (0.42, pose(down, hips=hips(0.24, 0.02), tumble=62, turn=(0, 10, 40), spine=(8, 10, 16), head=(-8, 24, 10), jaw=0.7, handL=(0.70, 0.50, 0.36), handR=(0.72, -0.50, 0.30)), 'in'),
        (0.52, pose(down, spine=(8, 6, 16), head=(12, 56, 8), handL=(0.56, 0.62, 0.30)), 'out'), (0.64, pose(down, spine=(-6, 6, 14), head=(-10, 62, 8))),
        (0.80, down, 'io')], events=((0.42, 'land'),))
    fall = clip('full', [
        (0, STAND),
        (0.12, pose(STAND, hips=hips(1.36, -0.06), turn=(-8, 8, 0), spine=(-22, 12, -6), head=(-30, 8, 0), jaw=0.9, hood=1, handL=(0.60, -0.50, 0.36), handR=(0.44, -0.30, 0.46), sh=(14, 0)), 'out3'),
        (0.38, pose(STAND, hips=hips(0.96, -0.12, 0.03), turn=(10, 12, -10), spine=(30, 12, -10), head=(34, 10, -6), jaw=0.3, hood=0, handL=(0.40, -0.86, 0.26), handR=(0.36, -0.86, 0.26)), 'io'),
        (0.62, pose(STAND, hips=hips(0.42, -0.04, 0.02), turn=(44, 10, 10), spine=(34, 8, 4), head=(40, 20, 6), follow=0.5, hood=-0.4, handL=(0.62, -0.40, 0.56), handR=(0.58, -0.70, 0.30)), 'in'),
        (0.76, pose(down, hips=hips(0.21, 0.08), head=(12, 52, 8), spine=(6, 6, 14)), 'in'), (0.86, pose(down, head=(-10, 60, 8), spine=(-6, 6, 14)), 'out'),
        (1.0, down, 'io')], events=((0.62, 'land'), (0.76, 'land')))
    hold = clip('full', [(0, down), (0.9, pose(down, spine=(-6, 6, 14), head=(0, 63, 6), jaw=0.35)), (1.5, pose(down, spine=(0, 6, 15), head=(5, 66, 6))), (2.0, down)], loop=True)
    pushed = pose(STAND, hips=hips(0.24, 0.02), turn=(64, 0, 6), spine=(-46, 0, 0), head=(4, 0, 0), hood=0, gnd=(0.36, 0.10, 0.42), gw=1, el=(0.8, 0.6, -0.8), palm=(0, -1, 0.2), grip=0.05,
                  spread=0.8, hand=(0.3, -0.8, 0.4), sh=(20, 0), jaw=0.3)
    rise = clip('full', [
        (0, down), (0.30, pushed, 'io'), (0.42, pose(pushed, spine=(-38, 0, 0), head=(14, 0, 0))),
        (0.72, pose(STAND, hips=hips(0.70, -0.04), turn=(26, 6, -6), spine=(4, 6, -4), head=(12, 0, 0), hood=0.1, hand=(0.56, -0.70, 0.30)), 'io'),
        (0.98, pose(STAND, hips=hips(1.30, 0.0), turn=(2, -4, 4), spine=(-14, -6, 4), head=(-2, 0, 0), hood=0.7, hand=(0.56, -0.70, 0.10)), 'io'), (1.2, STAND, 'io')])
    reared = pose(STAND, hips=hips(1.56, 0.03), turn=(-6, 0, 0), spine=(-22, 0, 0), head=(-22, 0, 0), jaw=1, hood=1, hand=(0.88, -0.22, -0.06), palm=(0, 0.2, 1), spread=1, sh=(12, -12))
    revived = clip('full', [
        (0, down), (0.14, pose(down, spine=(-24, 0, 6), head=(-34, 0, 0), jaw=0.8, hood=0.4), 'out'),
        (0.38, pose(STAND, hips=hips(0.86, -0.04), turn=(18, 6, -4), spine=(30, 0, 0), head=(26, 0, 0), hand=(0.34, -0.80, 0.40), grip=0.6), 'io'),
        (0.58, reared, 'back'), (0.66, pose(reared, jaw=0.8)), (0.80, STAND, 'io')])
    return {'hit': hit, 'stagger': stagger, 'knockdown': knockdown, 'fall': fall, 'down': hold, 'rise': rise, 'revived': revived}


def clips():
    return {'idle': idle(), 'walk': walk(), 'run': run(), 'swim': swim(), **reactions(),
            **naga_casts.casts(STAND), **naga_moves.moves(STAND, hips), **naga_moves.ritual(STAND, hips)}
