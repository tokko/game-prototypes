"""Bowman: stands side-on, the bow hand towards the target."""
from motion.clips.ashen import breath, gait, idle, walk
from motion.clips.reaver import armed
from motion.keys import DEFAULTS, pose
from motion.pack import clip

HEIGHT = 0.921

STAND = pose(
    DEFAULTS, hips=(0, -0.05, 0), turn=(4, -42, 0), spine=(10, -10, 0), head=(4, 0, 0), sh=(0, 4),
    handL=(0.30, -0.80, 0.36), aimL=(-0.45, 1, 0.28), gripL=0.95, handR=(0.30, -0.88, 0.14), wrR=(6, 30, 0), gripR=0.45,
    footL=(0.05, 0, 0.20), footR=(0.08, 0, -0.20), ftL=(0, -8, 0), ftR=(0, 48, 0), kn=0.12)

def carried(phase):
    """The bow lies along the forearm, low at his side."""
    bow = ((0.34, -0.80, -0.16), (0.34, -0.82, -0.08), (0.32, -0.84, 0.12), (0.30, -0.78, 0.30))[phase]
    free = ((0.20, -0.52, 0.52), (0.20, -0.62, 0.46), (0.24, -0.84, 0.14), (0.30, -0.80, -0.20))[phase]
    return dict(handL=bow, aimL=(-0.10, 0.55, 1), handR=free, wrR=(6, 20, 0))


def bow_at(up, ahead, side=0.0, lean=0.06):
    """The bow hand in the room, in metres, so that bow, string hand and target stay on one line."""
    return dict(gndL=(side, up, ahead), gwL=1, aimL=(lean, 1, 0.03))


def string_at(up, ahead, side=0.0):
    return dict(gndR=(side, up, ahead), gwR=1, aimR=(-0.5, 1, 0.1), elR=(1, -0.3, 0), gripR=0.72)


DRAWN = pose(STAND, spine=(2, -36, 0), head=(0, 0, 0), shL=(-4, 0), shR=(4, -10), **bow_at(1.45, 0.64, 0.05), **string_at(1.47, -0.10, 0.03))
STILL = pose(DRAWN, spine=(0, -38, 0), **string_at(1.47, -0.13, 0.03))


def draw():
    """To the quiver, onto the string, and back to the jaw while the bow rises."""
    reach = pose(STAND, spine=(8, -22, -6), head=(8, 0, 0), handL=(0.70, -0.40, 0.34), aimL=(-0.10, 1, 0.1),
                 handR=(0.30, 0.52, -0.22), elR=(1, 0.8, 0.2), wrR=(20, 60, 0), gripR=0.2, shR=(16, -6))
    nock = pose(STAND, spine=(14, -26, 0), head=(12, 0, 0), **bow_at(1.24, 0.56, -0.02, -0.2), **string_at(1.24, 0.24, 0.10))
    return clip('upper', [
        (0, STAND), (0.15, reach, 'io'), (0.22, pose(reach, handR=(0.26, 0.44, -0.24), gripR=0.8)), (0.38, nock, 'io'),
        (0.62, DRAWN, 'io'), (0.80, STILL)])


def loose():
    snap = pose(STILL, gndR=(0.20, 1.50, -0.32), gripR=0.05, spreadR=0.6, aimL=(0.06, 0.90, 0.42), spine=(-3, -42, 0))
    return clip('upper', [(0, STILL), (0.05, snap, 'out3'), (0.14, pose(snap, gndR=(0.26, 1.42, -0.34), gndL=(0.04, 1.38, 0.62), aimL=(0.0, 0.72, 0.68))),
                          (0.30, STAND, 'io')], events=((0, 'release'),))


def backstep():
    """A low hop away from the target, bow kept between them."""
    guard = dict(handL=(0.62, -0.40, 0.50), aimL=(-0.35, 1, 0.1), handR=(0.62, -0.50, -0.20), wrR=(10, 40, 0))
    return clip('full', [
        (0, STAND),
        (0.09, pose(STAND, hips=(0, -0.22, 0.04), turn=(14, -36, 0), spine=(24, -8, 0), **guard, ftL=(18, -8, 0), kn=0.25), 'out'),
        (0.22, pose(STAND, hips=(0, -0.01, -0.10), turn=(18, -40, 0), spine=(20, -10, 0), head=(0, 0, 0), **guard, footL=(0.05, 0.16, 0.26),
                    footR=(0.08, 0.10, -0.34), ftL=(34, -8, 0), ftR=(26, 44, 0)), 'out'),
        (0.33, pose(STAND, hips=(0, -0.20, -0.10), turn=(12, -42, 0), spine=(26, -8, 0), head=(6, 0, 0), **guard, footL=(0.05, 0, 0.24),
                    footR=(0.10, 0, -0.32), kn=0.25), 'in'),
        (0.38, pose(STAND, hips=(0, -0.24, -0.08), turn=(14, -42, 0), spine=(28, -8, 0), head=(8, 0, 0), **guard, footL=(0.05, 0, 0.24),
                    footR=(0.10, 0, -0.32), kn=0.28), 'out'),
        (0.50, STAND, 'io')], events=((0.33, 'land'),))


def clips():
    stand = idle(STAND, 0.02, look=12)
    stand['waves'] = breath(0.9)
    return {'idle': stand, 'walk': armed(walk(STAND, HEIGHT, lean=9), carried),
            'run': armed(gait(STAND, HEIGHT, 4.0, 0.62, duty=0.33, lean=24, swing=1), carried),
            'draw': draw(), 'loose': loose(), 'backstep': backstep()}
