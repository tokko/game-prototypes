"""Borran, the minotaur: stance, gait and the weight that carries every other pose."""
from motion.clips import common, minotaur_casts, minotaur_moves
from motion.gait import cycle, feet
from motion.keys import DEFAULTS, pose
from motion.pack import clip

HEIGHT = 1.36
LIE = 0.25

STAND = pose(
    DEFAULTS,
    hips=(0, -0.045, -0.02), turn=(6, 0, 0), spine=(24, 0, 0), head=(12, 0, 0), ears=(0, 0),
    hand=(0.50, -0.80, 0.16), wr=(6, 34, 0), grip=0.45, spread=0.1, sh=(-4, 8),
    footL=(-0.02, 0, 0.09), footR=(0, 0, -0.10), ftL=(0, 10, 0), ftR=(0, 18, 0), kn=0.2)


def idle():
    """One slow breath, planted, and a snort at the top of the second."""
    left = pose(STAND, hips=(0.018, -0.052, -0.018), turn=(6, 2, 2), spine=(25, -4, -2), head=(13, 6, 0), handR=(0.49, -0.80, 0.20))
    right = pose(STAND, hips=(-0.016, -0.048, -0.024), turn=(6, -2, -2), spine=(24, 4, 2), head=(12, -8, 0), handL=(0.49, -0.80, 0.20))
    snort = pose(right, head=(4, -9, 2), jaw=0.15, ears=(24, 8), spine=(20, 5, 2), sh=(6, 6))
    drop = pose(right, head=(20, -7, -2), jaw=0.3, ears=(10, 4), spine=(28, 4, 2), sh=(-8, 10))
    return clip('base', [(0, STAND), (1.1, left), (2.2, right), (2.75, snort), (3.0, drop), (3.5, pose(STAND, head=(14, -2, 0))), (4.0, STAND)],
                loop=True, waves=(('spine', 0, 2.2, 1, 0), ('sh', 0, 4.5, 1, 0.02), ('hand', 0, 0.022, 1, 0.05), ('head', 0, -1.2, 1, 0.05)))


def walk():
    dur, speed = 1.16, 1.5
    base = pose(STAND, turn=(8, 0, 0), spine=(26, 0, 0), head=(14, 0, 0), grip=0.6)
    contact = pose(base, hips=(0.004, -0.065, 0), turn=(8, -8, 0), spine=(26, 15, 0), handR=(0.42, -0.78, 0.36), handL=(0.50, -0.82, -0.10))
    down = pose(base, hips=(0.034, -0.088, 0), turn=(9, -4, -5), spine=(30, 9, 7), head=(18, 0, 0), sh=(-8, 8),
                handR=(0.42, -0.80, 0.30), handL=(0.50, -0.83, -0.06))
    passing = pose(base, hips=(0.040, -0.045, 0), turn=(8, 0, -4), spine=(25, 0, 5), head=(12, 0, 0), handR=(0.48, -0.82, 0.12), handL=(0.48, -0.82, 0.12))
    push = pose(base, hips=(0.024, -0.042, 0), turn=(8, 5, 0), spine=(25, -9, 0), handR=(0.50, -0.82, -0.02), handL=(0.44, -0.80, 0.28))
    return clip('base', cycle(dur, contact, down, passing, push), loop=True, rate=30, speed=speed,
                extra=feet(dur, speed, HEIGHT, duty=0.63, front=0.5, out=-0.09, lift=0.10, kick=0.2, heel=(-4, 26, 40, 2), toe_out=8),
                events=((0, 'footL'), (dur / 2, 'footR')))


def run():
    dur, speed = 0.68, 5.2
    base = pose(STAND, turn=(16, 0, 0), spine=(32, 0, 0), head=(16, 0, 0), ears=(30, 0), jaw=0.15, grip=0.85, sh=(0, 8))
    contact = pose(base, hips=(0, -0.075, 0), turn=(16, -12, 0), spine=(32, 24, 0), handR=(0.34, -0.46, 0.58), handL=(0.52, -0.60, -0.36))
    down = pose(base, hips=(0.020, -0.125, 0), turn=(19, -6, -6), spine=(38, 14, 7), head=(20, 0, 0), handR=(0.34, -0.58, 0.54), handL=(0.52, -0.68, -0.28))
    passing = pose(base, hips=(0.020, -0.065, 0), turn=(16, 2, -4), spine=(32, -4, 4), handR=(0.42, -0.72, 0.26), handL=(0.46, -0.72, 0.06))
    flight = pose(base, hips=(0.004, -0.02, 0), turn=(14, 10, 0), spine=(29, -19, 0), handR=(0.48, -0.66, -0.16), handL=(0.38, -0.60, 0.40))
    return clip('base', cycle(dur, contact, down, passing, flight), loop=True, rate=30, speed=speed,
                extra=feet(dur, speed, HEIGHT, duty=0.30, front=0.44, out=-0.12, lift=0.24, heel=(-4, 40, 66, 6), toe_out=6),
                events=((0, 'footL'), (dur / 2, 'footR')))


def swim():
    """Ploughs through the water breast first, arms pulling in turn. The surface lies 1.05 m above the origin."""
    dur = 1.2
    base = pose(STAND, hips=(0, -0.50, -0.26), turn=(46, 0, 0), spine=(20, 0, 0), head=(-10, 0, 0), air=1, grip=0.1, spread=0,
                ears=(30, 8), wr=(10, 70, 0), jaw=0.15)
    reach = pose(base, turn=(46, 8, 7), spine=(20, 12, 5), handR=(0.10, 0.12, 0.92), handL=(0.40, -0.80, -0.16),
                 legL=(0.12, -0.92, 0.22), legR=(0.12, -0.90, -0.24), ftL=(20, 0, 0), ftR=(44, 0, 0))
    catch = pose(base, turn=(47, 4, 3), spine=(21, 5, 2), handR=(0.14, -0.30, 0.90), handL=(0.38, -0.62, 0.24),
                 legL=(0.12, -0.95, 0.0), legR=(0.12, -0.88, -0.08), ftL=(38, 0, 0), ftR=(36, 0, 0))
    pull = pose(base, turn=(46, 0, -3), spine=(20, -4, -2), handR=(0.24, -0.80, 0.44), handL=(0.24, -0.34, 0.60),
                legL=(0.12, -0.90, -0.18), legR=(0.12, -0.90, 0.12), ftL=(48, 0, 0), ftR=(24, 0, 0))
    recover = pose(base, turn=(45, -5, -6), spine=(19, -9, -4), handR=(0.34, -0.88, 0.08), handL=(0.14, -0.04, 0.84),
                   legL=(0.12, -0.89, -0.24), legR=(0.12, -0.92, 0.20), ftL=(46, 0, 0), ftR=(22, 0, 0))
    return clip('base', cycle(dur, reach, catch, pull, recover), loop=True, speed=2.5, waves=(('hips', 1, 0.014, 2, 0.1),))


def clips():
    return {'idle': idle(), 'walk': walk(), 'run': run(), 'swim': swim(),
            **common.reactions(STAND, LIE), **common.party(STAND, LIE),
            **minotaur_casts.casts(STAND), **minotaur_moves.charge(STAND), **minotaur_moves.ritual(STAND)}
