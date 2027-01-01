"""Magister Sorn: he stands like a statue, the staff planted beside him and an open palm at his belt for the active orb.

His spells are the Hexer's gestures, his rituals the Ritualist's; the five shifts are the wolf's, done with the left hand
around a staff that does not move.
"""
from motion.clips.ashen import afloat, breath, gait, held, idle, slip, walk
from motion.clips.common import reactions
from motion.clips.hexer import casts
from motion.clips.reaver import armed
from motion.clips.ritualist import ROBED, rituals
from motion.clips.two_hands import keep_hold, loose
from motion.keys import DEFAULTS, pose
from motion.pack import clip

HEIGHT = 1.205
LIE = 0.205

STAND = pose(
    DEFAULTS, hips=(0, -0.02, 0), turn=(0, 8, 0), spine=(-2, 6, 0), head=(7, 0, 0), sh=(0, -6),
    handR=(0.34, -0.64, 0.42), aimR=(-0.05, 1, 0.05), gripR=1, handL=(0.18, -0.50, 0.62), palmL=(-0.1, 1, 0.15), elL=(0.5, -1, -0.4), gripL=0.16, spreadL=0.5,
    footL=(0.0, 0, 0.10), footR=(0.02, 0, -0.07), ftL=(0, 8, 0), ftR=(0, 24, 0), kn=0.08)
PALM = ('palmL', 'elL')
LOOSE = loose(STAND, PALM)
PLANTED = dict(gndR=(0.40, 1.40, 0.30), gwR=1)

# For a ritual the second hand joins the first on the staff.
BOTH = pose(LOOSE, spine=(8, 4, 0), head=(9, 0, 0), handR=(-0.16, -0.66, 0.58), aimR=(0.16, 1, 0.05), haft=0.30, gripL=1, spreadL=0)


def carried(phase):
    """He walks as if carried: the staff upright a hand above the ground, the palm always level."""
    staff = ((0.36, -0.60, 0.40), (0.36, -0.60, 0.42), (0.36, -0.58, 0.44), (0.36, -0.58, 0.44))[phase]
    return dict(handR=staff, aimR=(-0.06, 1, 0.10), handL=(0.18, -0.50, 0.62), palmL=(-0.1, 1, 0.15), elL=(0.5, -1, -0.4))


def driven(phase):
    """Running, the staff points ahead and the free hand trails."""
    staff = ((0.32, -0.60, 0.36), (0.32, -0.62, 0.34), (0.32, -0.58, 0.40), (0.32, -0.56, 0.42))[phase]
    free = ((0.42, -0.80, -0.26), (0.44, -0.80, -0.20), (0.42, -0.82, -0.08), (0.40, -0.80, 0.04))[phase]
    return dict(handR=staff, aimR=(-0.10, 1, 0.80), handL=free, wrL=(-20, 50, 0))


def shifts():
    """The orb falls into the palm while the hand moves; at 0.25 s the element is ready."""
    stand = pose(STAND, **PLANTED)

    crossed = pose(stand, spine=(12, -18, 0), head=(16, 0, 0), handL=(-0.46, -0.24, 0.48), palmL=(-0.2, 0.2, -1), elL=(1, -0.3, 0.2), gripL=0.6, spreadL=0, shL=(12, 16))
    wide = pose(stand, spine=(-14, 12, 0), head=(-4, 0, 0), handL=(0.90, -0.38, 0.18), palmL=(0.1, 1, 0.3), elL=(0, -1, -0.3), gripL=0.0, spreadL=1, shL=(-4, -12))
    frost = [(0, stand), (0.085, crossed, 'out'), (0.165, wide, 'in'), (0.27, wide, 'hold'), (0.50, pose(wide, handL=(0.86, -0.44, 0.20), spine=(-10, 10, 0))), (0.70, stand, 'io')]

    low = pose(stand, spine=(18, -18, 4), head=(20, -4, 0), handL=(0.26, -0.88, -0.06), palmL=(-1, 0.1, 0.2), elL=(0.4, 0.2, -1), gripL=1, spreadL=0, shL=(-12, -6))
    ripped = pose(stand, spine=(-24, 10, -3), head=(-40, 6, 0), handL=(0.04, 0.98, 0.12), palmL=(-1, 0, 0.2), elL=(1, 0, 0.2), gripL=1, spreadL=0, shL=(10, -8))
    opened = pose(ripped, handL=(0.22, 0.90, 0.20), palmL=(0.1, 0.6, 0.8), gripL=0.05, spreadL=1)
    fire = [
        (0, stand), (0.085, low, 'out'), (0.15, pose(low, spine=(-4, -4, 0), head=(-6, 0, 0), handL=(-0.06, 0.10, 0.62), elL=(1, -0.6, 0), shL=(0, 0)), 'in'),
        (0.22, ripped, 'out'), (0.28, pose(ripped, handL=(0.05, 1.0, 0.08))), (0.36, opened, 'out'),
        (0.54, pose(opened, spine=(-17, 8, -2), head=(-30, 4, 0), handL=(0.44, 0.56, 0.42), gripL=0.2)), (0.70, stand, 'io')]

    sky = pose(stand, spine=(-16, 14, -9), head=(-26, 10, 0), handL=(0.05, 1.0, 0.0), palmL=(-1, 0, 0.2), elL=(1, 0, 0.2), gripL=0.05, spreadL=1, shL=(12, 0))
    struck = pose(stand, spine=(18, -26, 7), head=(8, 0, 0), handL=(-0.30, -0.74, 0.44), palmL=(-0.4, -0.6, 0.4), elL=(1, 0.2, 0), gripL=0.1, spreadL=1)
    storm = [
        (0, stand), (0.07, sky, 'out3'), (0.135, sky, 'hold'),
        (0.185, pose(stand, spine=(4, -8, 3), head=(4, 0, 0), handL=(0.16, 0.30, 0.94), palmL=(-0.4, -1, 0.3), elL=(1, 0, 0), gripL=0, spreadL=1), 'in'),
        (0.24, struck, 'out'), (0.46, pose(struck, spine=(15, -22, 6), handL=(-0.28, -0.78, 0.38), spreadL=0.8, gripL=0.2)), (0.70, stand, 'io')]

    drawn_out = pose(stand, spine=(6, 6, 0), head=(16, 0, 0), handL=(0.72, -0.06, 0.34), palmL=(-1, 0, 0), elL=(0.6, -0.8, -0.2), gripL=1, spreadL=0, shL=(26, -6))
    pressed = pose(stand, spine=(20, 0, 0), head=(26, 0, 0), handL=(-0.36, -0.30, 0.50), palmL=(-0.2, 0, -1), elL=(1, 0.1, 0), gripL=1, spreadL=0, sh=(22, 12))
    stone = [
        (0, stand), (0.10, drawn_out, 'out'), (0.18, pressed, 'in3'), (0.215, pose(pressed, spine=(16, 0, 0), handL=(-0.30, -0.29, 0.54)), 'out'), (0.27, pressed, 'io'),
        (0.40, pose(pressed, sh=(19, 12))),
        (0.55, pose(stand, spine=(4, 0, 0), head=(10, 0, 0), handL=(0.60, -0.66, 0.36), palmL=(0, 1, 0.2), gripL=0.05, spreadL=1), 'io'), (0.70, stand, 'io')]

    lifted = pose(stand, spine=(-6, -12, 0), head=(4, -2, 0), handL=(-0.36, 0.24, 0.62), palmL=(-0.1, 0.1, -1), elL=(0.8, -0.6, 0.1), gripL=0, spreadL=1, shL=(6, 4))
    caught = pose(lifted, spine=(4, -16, 0), head=(13, -4, 0), handL=(-0.36, 0.18, 0.54), gripL=1, spreadL=0)
    void = [
        (0, stand), (0.11, lifted, 'out'), (0.17, pose(lifted, handL=(-0.36, 0.28, 0.66))), (0.225, caught, 'in'),
        (0.50, pose(caught, spine=(12, -18, 0), head=(24, -6, 0), handL=(-0.36, 0.06, 0.46))), (0.70, stand, 'io')]
    return {f'shift_{name}': clip('add', keys, events=((0.25, 'release'),))
            for name, keys in (('frost', frost), ('fire', fire), ('storm', storm), ('stone', stone), ('void', void))}


def phase_change():
    """A third of him is gone: he breaks over his staff, then tears himself upright with it over his head and rams it down."""
    burst = pose(STAND, hips=(0, -0.05, -0.08), turn=(-10, 10, 0), spine=(-18, 14, -5), head=(-24, 12, 0), sh=(18, -8), handR=(0.44, -0.40, 0.44), aimR=(0.20, 1, 0.10),
                 handL=(0.76, 0.10, 0.36), palmL=(0, 0.3, 1), elL=(0.3, -1, 0), gripL=0.1, spreadL=1, footR=(0.03, 0.04, -0.24), ftR=(24, 24, 0))
    broken = pose(BOTH, hips=(0, -0.34, -0.06), turn=(18, 4, 0), spine=(42, 0, 0), head=(34, 0, 0), handR=(-0.06, -0.28, 0.70), aimR=(0.06, 1, 0.14), haft=0.26, sh=(10, 8),
                  footL=(0.05, 0, 0.18), footR=(0.05, 0, -0.32), ftR=(38, 16, 0), kn=0.3)
    deeper = pose(broken, hips=(0, -0.37, -0.06), spine=(46, 0, 0), head=(38, 0, 0))
    gather = pose(broken, hips=(0, -0.26, 0.0), turn=(12, 2, 0), spine=(30, 0, 0), head=(10, 0, 0), handR=(-0.20, -0.42, 0.66), ftR=(24, 18, 0))
    risen = pose(STAND, hips=(0, 0.03, 0.02), turn=(-8, 0, 0), spine=(-22, 0, 0), head=(-24, 0, 0), sh=(16, -8), handR=(0.30, 0.86, 0.10), aimR=(-0.04, 1, 0.02),
                 handL=(0.70, 0.62, 0.12), palmL=(0, 1, 0.3), elL=(0.6, -0.5, -0.6), gripL=0.0, spreadL=1, footL=(0.02, 0, 0.12), footR=(0.02, 0, -0.08), ft=(10, 14, 0))
    rammed = pose(STAND, hips=(0, -0.13, 0.03), turn=(8, 4, 0), spine=(16, 4, 0), head=(-4, 0, 0), handR=(0.32, -0.56, 0.50), aimR=(-0.04, 1, 0.10),
                  handL=(0.80, -0.36, 0.26), palmL=(0.1, -1, 0.2), elL=(0.4, 0.2, -1), gripL=0.05, spreadL=1, footL=(0.06, 0, 0.18), footR=(0.06, 0, -0.16), ftR=(14, 24, 0), kn=0.25)
    return clip('full', [
        (0, STAND), (0.12, burst, 'out3'), (0.42, broken, 'io'), (0.80, deeper), (1.02, gather, 'io'), (1.26, risen, 'in'),
        (1.44, pose(risen, hips=(0, 0.035, 0.02), spine=(-25, 0, 0), handR=(0.30, 0.90, 0.06), handL=(0.76, 0.58, 0.08))), (1.56, rammed, 'in3'),
        (1.68, pose(rammed, hips=(0, -0.15, 0.02), spine=(18, 4, 0))), (2.0, STAND, 'io')], events=((0.06, 'whoosh'), (1.5, 'whoosh'), (1.56, 'land')))


def stiff(c, share=0.65):
    """He does not give her the pleasure, and a wide swing of his shoulders would reach the naga's head beside his."""
    return {**c, 'keys': [(t, pose(p, **{name: tuple(share * v for v in p[name]) for name in ('turn', 'spine', 'head')}), *ease) for t, p, *ease in c['keys']]}


def clips():
    stand = idle(pose(STAND, **PLANTED), 0.008, look=6)
    stand['waves'] = breath(0.6)
    # Hips a little lower and short steps: where a leg does not reach its foot, the foot snaps to its toes and back.
    walking, running = pose(STAND, hips=(0, -0.035, 0), trail=16), pose(STAND, hips=(0, -0.05, 0), trail=24)
    return {'idle': stand, 'walk': armed(walk(walking, HEIGHT, speed=1.5, dur=1.04, duty=0.60, lean=3, bob=0.010, twist=5, front=0.46, kick=0.2, heel=(-10, 24, 28, -6)), carried),
            'run': armed(gait(running, HEIGHT, 4.6, 0.64, duty=0.35, lean=20, swing=0.6, bob=0.03, lift=0.18), driven),
            **casts(STAND), **rituals(BOTH), **shifts(), 'phase_change': phase_change(),
            **keep_hold({**reactions(LOOSE, LIE, ROBED), 'float': afloat(LOOSE), 'slip': slip(LOOSE)}, STAND, PALM), 'bound': stiff(held(LOOSE))}
