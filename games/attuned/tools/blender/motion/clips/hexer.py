"""Hexer: upright and still, the staff planted beside her; every gesture comes from the orb."""
from motion.clips.ashen import breath, gait, idle, walk
from motion.clips.reaver import armed
from motion.keys import DEFAULTS, pose
from motion.pack import clip

HEIGHT = 0.932

STAND = pose(
    DEFAULTS, hips=(0, -0.025, 0), turn=(0, 10, 0), spine=(2, 6, 0), head=(8, 0, 0), sh=(0, -4),
    handR=(0.34, -0.62, 0.42), aimR=(-0.06, 1, 0.05), gripR=1, handL=(0.40, -0.70, 0.30), wrL=(-16, 62, 0), gripL=0.18, spreadL=0.5,
    footL=(0.0, 0, -0.06), footR=(0.02, 0, 0.12), ftL=(0, 22, 0), ftR=(0, 6, 0), kn=0.08)


def carried(phase):
    """The staff slants forwards with its foot outside the coat, the free hand trails."""
    staff = ((0.30, -0.66, 0.40), (0.30, -0.68, 0.38), (0.30, -0.64, 0.42), (0.30, -0.60, 0.44))[phase]
    free = ((0.42, -0.82, -0.20), (0.44, -0.82, -0.14), (0.42, -0.84, -0.02), (0.40, -0.82, 0.10))[phase]
    return dict(handR=staff, aimR=(-0.10, 1, 0.75), handL=free, wrL=(-20, 50, 0))


def bolt(stand):
    """The orb is drawn back beside the head and thrust at the target."""
    back = pose(stand, spine=(-6, -34, 4), head=(4, 0, 0), handR=(0.44, 0.20, -0.20), elR=(1, 0.1, -0.4), aimR=(-0.25, 1, 0.25),
                handL=(0.10, -0.06, 0.86), palmL=(0.1, 0.1, 1), gripL=0.05, spreadL=0.9, sh=(4, 0))
    deep = pose(back, spine=(-9, -42, 5), handR=(0.42, 0.28, -0.28), aimR=(-0.20, 1, 0.05))
    thrust = pose(stand, spine=(20, 34, -3), head=(2, 0, 0), handR=(-0.04, 0.04, 0.97), aimR=(-0.02, 0.30, 1), shR=(4, 18),
                  handL=(0.60, -0.42, -0.30), wrL=(-20, 40, 0), gripL=0.1, spreadL=0.8)
    return clip('upper', [
        (0, stand), (0.26, back, 'io'), (0.51, deep), (0.60, thrust, 'in3'), (0.70, pose(thrust, handR=(-0.04, 0.10, 0.90), aimR=(-0.02, 0.44, 1), spine=(16, 32, -3)), 'out'),
        (0.90, stand, 'io')], events=((0.55, 'whoosh'), (0.60, 'release')))


def hex_(stand):
    """The staff rises over the head while the free hand closes slowly; then both come down."""
    lift = pose(stand, spine=(-12, 8, 0), head=(-4, 0, 0), handR=(0.34, 0.74, 0.24), aimR=(-0.10, 1, 0.10), elR=(1, 0, 0),
                handL=(0.14, -0.16, 0.78), elL=(-0.3, -1, 0), palmL=(-0.4, 1, 0.1), gripL=0.0, spreadL=1, sh=(8, 0))
    closing = pose(lift, spine=(-16, 14, 0), head=(-2, 0, 0), handR=(0.30, 0.82, 0.18), aimR=(-0.14, 1, -0.10), handL=(0.10, 0.02, 0.76),
                   gripL=0.55, spreadL=0.6)
    down = pose(stand, spine=(30, -10, 0), head=(12, 0, 0), handR=(0.20, -0.30, 0.74), aimR=(-0.05, 1, 0.55), handL=(0.26, -0.72, 0.40),
                elL=(-0.3, -1, 0), palmL=(-0.4, 1, 0.1), gripL=1, spreadL=0, sh=(-4, 8))
    return clip('upper', [
        (0, stand), (0.34, lift, 'io'), (0.78, closing), (0.90, down, 'in3'), (1.0, pose(down, spine=(27, -8, 0), handR=(0.20, -0.36, 0.72))),
        (1.2, stand, 'io')], events=((0.82, 'whoosh'), (0.90, 'release')))


def ward_hold(stand):
    """The staff stands before the breast, the free hand pours into the orb; the arms tremble."""
    base = pose(stand, spine=(14, 0, 0), head=(16, 0, 0), handR=(-0.14, -0.38, 0.60), aimR=(0.0, 1, 0.06), handL=(-0.10, 0.18, 0.62),
                palmL=(-0.9, 0.2, 0.3), gripL=0.12, spreadL=0.9, sh=(10, 10))
    swell = pose(base, spine=(10, 0, 0), head=(11, 0, 0), handL=(-0.06, 0.24, 0.62), sh=(15, 6), handR=(-0.14, -0.33, 0.60))
    return clip('upper', [(0, base), (0.5, swell, 'io'), (1.0, base, 'io')], loop=True, waves=(('hand', 0, 0.010, 7, 0), ('hand', 1, 0.007, 5, 0.3)))


def fizzle(stand):
    """The spell dies in the orb: it kicks the staff aside and she shakes the burnt hand."""
    kick = pose(stand, spine=(-14, -22, 8), head=(-12, -18, 0), handR=(0.74, 0.02, 0.24), aimR=(0.75, 1, -0.3), handL=(0.50, 0.10, 0.42),
                gripL=0.6, spreadL=0.2, sh=(20, -8))
    shake = pose(stand, spine=(16, -8, 2), head=(20, 10, 0), handR=(0.52, -0.60, 0.30), aimR=(0.30, 1, 0.1), handL=(0.30, -0.66, 0.34), wrL=(30, 40, 0),
                 gripL=0.1, spreadL=0.8)
    return clip('upper', [(0, stand), (0.07, kick, 'out3'), (0.17, pose(kick, spine=(-8, -18, 6))), (0.28, shake, 'io'),
                          (0.34, pose(shake, wrL=(-24, 40, 0)), 'io'), (0.40, pose(shake, wrL=(20, 40, 0)), 'io'), (0.50, stand, 'io')])


def dash(stand):
    """Folds, shoots forward low above the ground, and stands again."""
    low = pose(stand, hips=(0, -0.26, -0.04), turn=(18, 12, 0), spine=(34, 8, 0), head=(8, 0, 0), handR=(0.40, -0.60, 0.10), aimR=(-0.08, 0.7, 1),
               handL=(0.50, -0.62, -0.20), footL=(0.0, 0, -0.20), footR=(0.02, 0, 0.18), ftL=(26, 18, 0), kn=0.15)
    fly = pose(stand, hips=(0, -0.12, 0.10), turn=(44, 6, 0), spine=(22, 4, 0), head=(2, 0, 0), handR=(0.46, -0.50, -0.55), aimR=(-0.12, 0.35, 1),
               handL=(0.56, -0.40, -0.62), sh=(0, -16), footL=(0.0, 0.10, -0.62), footR=(0.02, 0.06, 0.10), ftL=(62, 10, 0), ftR=(34, 6, 0))
    stop = pose(stand, hips=(0, -0.18, -0.12), turn=(-8, 14, 0), spine=(22, 8, 0), head=(10, 0, 0), handR=(0.44, -0.52, 0.44), aimR=(0, 1, 0.3),
                handL=(0.62, -0.40, 0.20), footL=(0.0, 0, -0.14), footR=(0.03, 0, 0.26), ftR=(-10, 6, 0), kn=0.15)
    return clip('full', [(0, stand), (0.07, low, 'out'), (0.15, fly, 'in'), (0.24, pose(fly, hips=(0, -0.10, 0.10))), (0.31, stop, 'io'), (0.40, stand, 'io')],
                events=((0.08, 'whoosh'), (0.30, 'land')))


def casts(stand):
    return {'bolt': bolt(stand), 'hex': hex_(stand), 'ward_hold': ward_hold(stand), 'fizzle': fizzle(stand), 'dash': dash(stand)}


def clips():
    planted = pose(STAND, gndR=(0.253, 1.079, 0.233), gwR=1)   # breathing must not lift the staff or push it into the ground
    stand = idle(planted, 0.012, look=8)
    stand['waves'] = breath(0.7)
    return {'idle': stand, 'walk': armed(walk(STAND, HEIGHT, speed=1.3, lean=6, swing=0.3), carried),
            'run': armed(gait(STAND, HEIGHT, 3.8, 0.64, duty=0.34, lean=22, swing=0.6, bob=0.035, lift=0.2), carried),
            **casts(STAND)}
