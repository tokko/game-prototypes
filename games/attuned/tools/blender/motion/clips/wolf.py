"""Varn, the wolf: stance, gait and the poses that carry his character."""
from motion.clips import common, wolf_casts, wolf_moves
from motion.gait import cycle, feet
from motion.keys import DEFAULTS, pose
from motion.pack import clip

HEIGHT = 1.2
LIE = 0.21

STAND = pose(
    DEFAULTS,
    hips=(0, -0.09, -0.02), turn=(10, 0, 0), spine=(24, 0, 0), head=(4, 0, 0), ears=(0, 0),
    hand=(0.44, -0.80, 0.10), wr=(8, 40, 0), grip=0.12, spread=0.35, sh=(0, 6),
    footL=(-0.04, 0, 0.10), footR=(-0.02, 0, -0.10), ftL=(0, 6, 0), ftR=(0, 14, 0), kn=0.14)


def idle():
    left = pose(STAND, hips=(0.030, -0.105, -0.018), turn=(10, 4, 3.5), spine=(26, -7, -4), head=(5, 8, 0),
                handR=(0.42, -0.79, 0.16), ears=(-4, 5))
    right = pose(STAND, hips=(-0.034, -0.09, -0.028), turn=(10, -4, -3.5), spine=(24, 5, 4), head=(3, -12, 0),
                 handL=(0.44, -0.79, 0.17), ears=(6, -4))
    return clip('base', [(0, STAND), (1.05, left), (1.7, pose(left, ears=(16, 12), head=(3, 13, 3))), (3.0, right), (4.0, STAND)],
                loop=True, waves=(('spine', 0, 2.6, 2, 0), ('sh', 0, 4.0, 2, 0.02), ('hand', 0, 0.02, 2, 0.06), ('head', 0, 1.2, 2, 0.1)))


def walk():
    dur, speed = 1.0, 1.55
    base = pose(STAND, turn=(11, 0, 0), spine=(24, 0, 0), head=(3, 0, 0))
    contact = pose(base, hips=(0.004, -0.105, 0), turn=(11, -9, 0), spine=(24, 17, 0),
                   handR=(0.34, -0.80, 0.34), handL=(0.44, -0.84, -0.16))
    down = pose(base, hips=(0.024, -0.12, 0), turn=(11, -5, -4), spine=(26, 10, 4),
                handR=(0.34, -0.82, 0.28), handL=(0.45, -0.84, -0.12))
    passing = pose(base, hips=(0.030, -0.085, 0), turn=(11, 0, -3), spine=(23, 0, 3),
                   handR=(0.40, -0.84, 0.10), handL=(0.40, -0.84, 0.06))
    push = pose(base, hips=(0.018, -0.078, 0), turn=(11, 6, 0), spine=(23, -10, 0),
                handR=(0.43, -0.84, -0.08), handL=(0.36, -0.81, 0.24))
    return clip('base', cycle(dur, contact, down, passing, push), loop=True, rate=30, speed=speed,
                extra=feet(dur, speed, HEIGHT, duty=0.60, front=0.5, out=-0.15, lift=0.12, heel=(-10, 34, 44, -4)),
                events=((0, 'footL'), (dur / 2, 'footR')))


def run():
    dur, speed = 0.62, 5.6
    base = pose(STAND, turn=(18, 0, 0), spine=(26, 0, 0), head=(4, 0, 0), ears=(24, 0), jaw=0.12)
    contact = pose(base, hips=(0, -0.105, 0), turn=(18, -14, 0), spine=(26, 28, 0),
                   handR=(0.28, -0.50, 0.62), handL=(0.50, -0.62, -0.42))
    down = pose(base, hips=(0.014, -0.15, 0), turn=(21, -7, -5), spine=(31, 16, 5),
                handR=(0.28, -0.62, 0.56), handL=(0.50, -0.70, -0.34))
    passing = pose(base, hips=(0.014, -0.095, 0), turn=(18, 2, -3), spine=(26, -4, 3),
                   handR=(0.38, -0.80, 0.24), handL=(0.42, -0.80, 0.02))
    flight = pose(base, hips=(0.004, -0.045, 0), turn=(16, 11, 0), spine=(23, -22, 0),
                  handR=(0.46, -0.72, -0.20), handL=(0.32, -0.66, 0.42))
    return clip('base', cycle(dur, contact, down, passing, flight), loop=True, rate=30, speed=speed,
                extra=feet(dur, speed, HEIGHT, duty=0.27, front=0.42, out=-0.19, lift=0.32),
                events=((0, 'footL'), (dur / 2, 'footR')))


def swim():
    """Paddles like a dog. The surface of the water lies 1.05 m above the origin."""
    dur = 1.0
    base = pose(STAND, hips=(0, -0.42, -0.30), turn=(52, 0, 0), spine=(16, 0, 0), head=(-14, 0, 0), air=1, grip=0.05, spread=0,
                ears=(26, 8), wr=(10, 70, 0))
    reach = pose(base, turn=(52, 6, 5), spine=(16, 10, 4), handR=(0.02, 0.02, 0.92), handL=(0.22, -0.86, -0.10),
                 legL=(0.10, -0.92, 0.18), legR=(0.10, -0.90, -0.26), ftL=(30, 0, 0), ftR=(50, 0, 0))
    catch = pose(base, turn=(53, 3, 2), spine=(17, 4, 1), handR=(0.06, -0.38, 0.88), handL=(0.20, -0.70, 0.22),
                 legL=(0.10, -0.95, -0.04), legR=(0.10, -0.88, -0.10), ftL=(45, 0, 0), ftR=(40, 0, 0))
    pull = pose(base, turn=(52, 0, -2), spine=(16, -3, -2), handR=(0.14, -0.86, 0.42), handL=(0.10, -0.48, 0.52),
                legL=(0.10, -0.90, -0.20), legR=(0.10, -0.90, 0.10), ftL=(52, 0, 0), ftR=(30, 0, 0))
    recover = pose(base, turn=(51, -4, -4), spine=(15, -8, -3), handR=(0.20, -0.92, 0.10), handL=(0.04, -0.16, 0.80),
                   legL=(0.10, -0.89, -0.26), legR=(0.10, -0.92, 0.18), ftL=(50, 0, 0), ftR=(30, 0, 0))
    return clip('base', cycle(dur, reach, catch, pull, recover), loop=True, speed=2.5, waves=(('hips', 1, 0.012, 2, 0.1),))


def clips():
    return {'idle': idle(), 'walk': walk(), 'run': run(), 'swim': swim(),
            **common.reactions(STAND, LIE), **common.party(STAND, LIE),
            **wolf_casts.casts(STAND), **wolf_casts.shifts(STAND), **wolf_moves.moves(STAND), **wolf_moves.ritual(STAND)}
