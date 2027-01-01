"""What all Ashen share: a plain stance and gait, the reactions, and being bound, afloat or on ice.

A type's own clip of the same name wins over these.
"""
from motion.clips import common
from motion.gait import cycle, feet
from motion.keys import DEFAULTS, pose
from motion.pack import clip

HEIGHT = 0.949
LIE = 0.16

STAND = pose(
    DEFAULTS, hips=(0, -0.035, -0.01), turn=(4, 0, 0), spine=(12, 0, 0), head=(5, 0, 0),
    hand=(0.26, -0.90, 0.14), wr=(4, 20, 0), grip=0.75, sh=(0, 4),
    footL=(0.03, 0, 0.07), footR=(0.03, 0, -0.08), ftL=(0, 8, 0), ftR=(0, 16, 0), kn=0.12)


# On the ground the palms look down whatever the body does, so a shield lies face up and a shaft lies flat.
ARMED = {
    'lying': {'gndL': (0.64, 0.07, -0.62), 'palmL': (0.45, 0, -0.89), 'aimL': (0.25, 0, -1), 'elL': (0, 0, -1), 'gripL': 0.7,
              'gndR': (0.56, 0.12, -0.52), 'palmR': (-0.45, 0, -0.89), 'aimR': (0.20, 0.03, -1), 'elR': (1, 0.2, 0), 'gripR': 0.7, 'gw': 1},
    'propped': {'gndL': (0.60, 0.07, -0.75), 'palm': (0, -0.9, -0.4), 'aimL': (0.6, 0, -1), 'elL': (0, -0.8, -1)},
    'sitting': {'palm': (0, -1, -0.4), 'aim': (1, 0, 0.6), 'el': (0, 0, -1)}, 'thrown': {'aimL': (1, 0, 0.3), 'elL': (0, 1, 0)}, 'flung': {}}


def breath(depth=1.0, turns=2):
    return (('spine', 0, 1.8 * depth, turns, 0), ('sh', 0, 3.0 * depth, turns, 0.02), ('hand', 0, 0.012 * depth, turns, 0.06),
            ('head', 0, 0.9 * depth, turns, 0.1))


def idle(stand, sway=0.024, dur=4.0, look=10):
    """Breathing with the weight going from one leg to the other."""
    left = pose(stand, hips=tuple(a + b for a, b in zip(stand['hips'], (sway, -0.008, 0))),
                turn=tuple(a + b for a, b in zip(stand['turn'], (0, 2, 2))),
                spine=tuple(a + b for a, b in zip(stand['spine'], (1, -4, -3))),
                head=tuple(a + b for a, b in zip(stand['head'], (1, look, 0))))
    right = pose(stand, hips=tuple(a + b for a, b in zip(stand['hips'], (-sway, -0.004, 0))),
                 turn=tuple(a + b for a, b in zip(stand['turn'], (0, -2, -2))),
                 spine=tuple(a + b for a, b in zip(stand['spine'], (0, 4, 3))),
                 head=tuple(a + b for a, b in zip(stand['head'], (-1, -look, 0))))
    return clip('base', [(0, stand), (dur * 0.27, left), (dur * 0.44, left), (dur * 0.76, right), (dur, stand)], loop=True, waves=breath())


def gait(stand, height, speed, dur, duty, lean, swing, bob=0.05, twist=14, lift=0.24, front=0.42, arms=None, out=-0.05, **foot):
    """Walk or run. arms(phase) gives channels for contact, down, passing and flight; without it both arms swing."""
    base = pose(stand, turn=(lean * 0.45, 0, 0), spine=(lean, 0, 0), head=(4, 0, 0))
    low = stand['hips'][1]

    def key(phase, up, yaw, roll, reach):
        channels = arms(phase) if arms else {
            'handR': (0.20, -0.86 + 0.25 * max(reach, 0) * swing, 0.10 + 0.55 * reach * swing),
            'handL': (0.24, -0.86 + 0.18 * max(-reach, 0) * swing, 0.10 - 0.50 * reach * swing)}
        return pose(base, hips=(0.012 * -(roll / 4), low + up * bob, 0), turn=(lean * 0.45, yaw, roll),
                    spine=(lean, -yaw * 1.9, -roll), **channels)

    contact, down = key(0, -0.3, -twist * 0.7, 0, 1.0), key(1, -1.0, -twist * 0.4, -4, 0.75)
    passing, flight = key(2, 0.1, twist * 0.1, -3, 0.0), key(3, 1.0, twist * 0.6, 0, -0.7)
    return clip('base', cycle(dur, contact, down, passing, flight), loop=True, rate=30, speed=speed,
                extra=feet(dur, speed, height, duty=duty, front=front, out=out, lift=lift, **foot),
                events=((0, 'footL'), (dur / 2, 'footR')))


def walk(stand, height, speed=1.4, dur=1.0, **options):
    return gait(stand, height, speed, dur, **{**dict(duty=0.62, lean=10, swing=0.45, bob=0.02, twist=8, lift=0.09, front=0.5,
                                                    heel=(-12, 32, 42, -6)), **options})


PINNED = {'hand': (-0.02, -0.98, 0.10), 'aim': (0.05, 1, 0.45), 'grip': 0.9}


def held(stand, arms=PINNED):
    """In Naga coils: arms pinned, legs hang, he writhes. The hold lifts the origin, not the clip."""
    base = pose(stand, hips=(0, 0, 0), turn=(0, 0, 0), spine=(4, 0, 0), head=(-6, 0, 0), air=1, follow=0.6, sh=(8, 6),
                leg=(0.02, -0.97, 0.05), ft=(38, 4, 0), kn=0, **arms)
    one = pose(base, turn=(4, 8, 6), spine=(-14, 14, 8), head=(-22, 18, 8), legL=(0.04, -0.88, 0.34), legR=(0.02, -0.96, -0.12), sh=(20, -6))
    two = pose(base, turn=(-3, -7, -6), spine=(18, -12, -8), head=(14, -20, -6), legL=(0.03, -0.96, -0.14), legR=(0.04, -0.90, 0.28), sh=(12, 14))
    return clip('full', [(0, base), (0.24, one, 'io'), (0.42, pose(one, head=(-18, 6, 4), spine=(-9, 8, 5))), (0.68, two, 'io'),
                         (0.84, pose(two, head=(8, -10, -3))), (1.0, base, 'io')], loop=True, floor=False)


def afloat(stand):
    """Lifted off the feet: arms drift up, legs trail, the body rolls slowly."""
    base = pose(stand, hips=(0, 0, 0), turn=(-16, 0, 0), spine=(-6, 0, 0), head=(-12, 0, 0), air=1, follow=0.5, grip=0.5, sh=(12, 0),
                handL=(0.80, 0.22, 0.26), handR=(0.74, 0.02, 0.36), legL=(0.12, -0.86, 0.36), legR=(0.10, -0.94, -0.06), ft=(42, 6, 0), kn=0.1)
    one = pose(base, turn=(-20, 8, 9), spine=(-10, 10, 6), head=(-18, 14, 6), handL=(0.70, 0.50, 0.20), handR=(0.82, -0.12, 0.20),
               legL=(0.14, -0.92, 0.14), legR=(0.10, -0.84, 0.32))
    two = pose(base, turn=(-12, -8, -9), spine=(-2, -10, -6), head=(-8, -14, -6), handL=(0.86, -0.06, 0.12), handR=(0.62, 0.42, 0.42),
               legL=(0.12, -0.82, 0.44), legR=(0.12, -0.92, -0.22))
    return clip('full', [(0, base), (0.38, one), (0.75, pose(base, handL=(0.80, 0.20, 0.36), handR=(0.80, 0.16, 0.20))), (1.13, two), (1.5, base)],
                loop=True, waves=(('hips', 1, 0.03, 1, 0),), floor=False)


def slip(stand, **arms):
    """Both feet run away forwards; he windmills and saves himself. `arms`: channels while both arms are up."""
    return clip('full', [
        (0, stand),
        (0.10, pose(stand, hips=(0, -0.08, -0.12), turn=(-16, 8, 4), spine=(-4, -10, 0), head=(4, 0, 0), sh=(16, 0), grip=0.6,
                    handL=(0.86, 0.10, 0.30), handR=(0.90, -0.20, -0.10), footL=(0.05, 0.02, 0.34), footR=(0.04, 0, 0.05), ftL=(-22, 8, 0),
                    ftR=(-6, 14, 0), **arms), 'out'),
        (0.22, pose(stand, hips=(0.02, -0.26, -0.26), turn=(-26, -6, -6), spine=(26, 10, 6), head=(14, 0, 0), sh=(18, 0), grip=0.6,
                    handL=(0.76, 0.52, 0.10), handR=(0.70, 0.36, 0.42), footL=(0.08, 0.0, 0.40), footR=(0.10, 0.12, 0.34), ftL=(-12, 14, 0),
                    ftR=(-30, 18, 0), kn=0.3, **arms), 'io'),
        (0.36, pose(stand, hips=(-0.02, -0.30, -0.10), turn=(12, 6, 5), spine=(38, -8, -4), head=(10, 0, 0), sh=(8, 0), grip=0.6,
                    handL=(0.74, -0.40, 0.50), handR=(0.86, 0.08, -0.32), footL=(0.12, 0, 0.18), footR=(0.12, 0, -0.10), kn=0.4, **arms), 'io'),
        (0.60, stand, 'io')])


def clips():
    return {
        'idle': idle(STAND), 'walk': walk(STAND, HEIGHT),
        'run': gait(STAND, HEIGHT, 4.0, 0.66, duty=0.33, lean=20, swing=1.0),
        **common.reactions(STAND, LIE, ARMED), 'bound': held(STAND), 'float': afloat(STAND), 'slip': slip(STAND)}
