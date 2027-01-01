"""Reaver: hunched behind his shield, left side first, the axe low and ready."""
from motion.clips.ashen import ARMED, HEIGHT, LIE, breath, gait, held, idle, slip, walk
from motion.clips.common import reactions
from motion.keys import DEFAULTS, pose
from motion.pack import clip

STAND = pose(
    DEFAULTS, hips=(0, -0.14, -0.01), turn=(12, -22, 0), spine=(30, 6, 0), head=(6, 0, 0), sh=(4, 10),
    handL=(0.06, -0.52, 0.56), palmL=(-0.20, -0.12, -1), gripL=0.9,
    handR=(0.42, -0.76, 0.16), aimR=(0.15, 0.10, 1.0), gripR=1.0,
    footL=(0.08, 0, 0.27), footR=(0.13, 0, -0.24), ftL=(0, 4, 0), ftR=(0, 34, 0), kn=0.24)

SHIELD_UP = dict(handL=(-0.06, -0.14, 0.62), palmL=(-0.12, 0.02, -1))

# In the coils the shield is pressed flat to the chest, the axe arm is pinned at the elbow and the hand has let go.
CAUGHT = dict(handL=(-0.42, -0.42, 0.46), palmL=(0, 0.1, -1), gripL=0.9, handR=(0.40, -0.70, 0.46), aimR=(0.40, -1, 0.15), palmR=(-1, 0, 0), gripR=0.25, spreadR=0.7)


def carried(phase):
    """The shield stays before the chest, the axe swings behind."""
    axe = ((0.44, -0.70, -0.26), (0.44, -0.74, -0.18), (0.42, -0.80, 0.06), (0.38, -0.72, 0.24))[phase]
    shield = ((-0.02, -0.44, 0.58), (-0.02, -0.48, 0.56), (0.0, -0.42, 0.60), (0.02, -0.38, 0.60))[phase]
    return dict(handL=shield, palmL=(0.22, -0.05, -1), handR=axe, aimR=((0.35, -0.10, 1), (0.35, -0.05, 1), (0.3, 0.1, 1), (0.25, 0.3, 1))[phase])


def run():
    """Both sides differ, so the second half cannot be the mirror of the first: only legs and trunk are."""
    made = gait(STAND, HEIGHT, 4.4, 0.62, duty=0.32, lean=30, swing=1, bob=0.05, twist=11, lift=0.26)
    return armed(made, carried)


def armed(made, arms):
    """Gives the arms of a gait their own keys: phases 0 to 3 of the left step, then back again."""
    order = [0, 1, 2, 3, 3, 2, 1, 0, 0]
    keys = []
    for (t, p, *ease), phase in zip(made['keys'], order):
        p = {k: v for k, v in p.items() if not k.startswith(('hand', 'palm', 'aim', 'wr', 'el'))}
        keys.append((t, pose(p, **arms(phase)), *ease))
    return {**made, 'keys': keys}


def lunge():
    """0.45 s the axe is back over the shoulder, then one long step and a chop from above."""
    back = pose(STAND, hips=(-0.03, -0.20, -0.16), turn=(4, -34, 0), spine=(16, -26, 4), head=(6, 0, 0),
                handL=(0.04, -0.20, 0.66), palmL=(0.2, 0, -1), handR=(0.46, 0.62, -0.22), elR=(1, 0.5, 0.3), aimR=(0.45, 0.80, -0.55), palmR=(-1, 0, 0.3), sh=(6, 0),
                footL=(0.05, 0, 0.26), footR=(0.10, 0, -0.30), ftL=(-4, 4, 0), ftR=(6, 40, 0))
    swing = pose(back, hips=(-0.02, -0.17, -0.09), turn=(8, -28, 0), spine=(23, -10, 2), handR=(0.58, 0.10, 0.02), elR=(1, 0, 0), aimR=(0.40, 1, 0.40),
                 palmR=(-1, 0, 0), handL=(0.05, -0.36, 0.62), footR=(0.12, 0.03, -0.27))
    deep = pose(back, hips=(-0.03, -0.24, -0.20), spine=(10, -34, 6), handR=(0.42, 0.66, -0.32), aimR=(0.45, 0.45, -0.85))
    strike = pose(STAND, hips=(0.02, -0.24, 0.22), turn=(22, 4, 0), spine=(36, 24, -2), head=(-2, 0, 0),
                  handL=(0.52, -0.52, 0.10), palmL=(-0.7, -0.1, -0.7), elL=(1, 1, -1), handR=(0.02, 0.02, 0.98), aimR=(-0.10, 0.10, 1), palmR=(-1, 0, 0), sh=(0, 16),
                  footL=(0.05, 0, 0.62), footR=(0.10, 0, -0.30), ftL=(0, 4, 0), ftR=(38, 30, 0))
    follow = pose(strike, hips=(0.03, -0.32, 0.26), turn=(26, 12, 0), spine=(46, 34, -4), handR=(-0.30, -0.66, 0.68), aimR=(-0.35, -0.45, 1),
                  handL=(0.66, -0.50, -0.16), ftR=(46, 30, 0))
    return clip('full', [
        (0, STAND), (0.09, swing, 'in'), (0.20, back, 'out'), (0.36, deep), (0.45, strike, 'in3'), (0.53, follow, 'out'), (0.68, pose(follow, hips=(0.03, -0.31, 0.25))),
        (0.92, pose(STAND, hips=(0, -0.20, 0.06), turn=(18, -4, 0), spine=(38, 14, 0), handR=(0.30, -0.86, 0.26), aimR=(0.1, -0.2, 1),
                    handL=(0.24, -0.58, 0.44), palmL=(-0.4, -0.1, -1), elL=(1, 1, -1), footL=(0.05, 0.05, 0.44), ftR=(16, 32, 0)), 'io'),
        (1.15, STAND, 'io')], events=((0.32, 'whoosh'), (0.45, 'release')))


def guard():
    """Shield up to the eyes, the axe cocked beside the helm; he rolls behind the rim."""
    base = pose(STAND, spine=(26, -4, 0), head=(6, 0, 0), handR=(0.52, 0.10, -0.04), aimR=(0.25, 1, -0.35), elR=(1, -0.6, -0.2), **SHIELD_UP)
    one = pose(base, spine=(28, 2, 3), handL=(-0.02, -0.18, 0.60), handR=(0.54, 0.06, 0.0), aimR=(0.32, 1, -0.2))
    two = pose(base, spine=(25, -10, -3), handL=(-0.10, -0.11, 0.62), handR=(0.50, 0.14, -0.08), aimR=(0.18, 1, -0.5))
    return clip('upper', [(0, base), (0.25, one), (0.5, base), (0.75, two), (1.0, base)], loop=True)


def block():
    """The blow lands on the shield: he meets it, is driven back, and settles."""
    meet = pose(STAND, spine=(34, 14, 0), head=(16, 0, 0), handL=(-0.10, -0.02, 0.80), palmL=(-0.15, 0.12, -1), handR=(0.50, -0.50, -0.24),
                aimR=(0.5, 0.4, 0.8), sh=(16, 16))
    driven = pose(STAND, spine=(10, -10, 0), head=(-4, 0, 0), handL=(-0.02, 0.0, 0.38), palmL=(-0.08, 0.30, -1), handR=(0.66, -0.52, -0.10),
                  aimR=(0.7, 0.5, 0.6), sh=(20, -6))
    return clip('upper', [(0, STAND), (0.08, meet, 'out'), (0.14, driven, 'out3'), (0.22, pose(driven, spine=(16, -6, 0), handL=(-0.04, -0.06, 0.48))),
                          (0.34, pose(STAND, **SHIELD_UP), 'io'), (0.50, STAND, 'io')])


def clips():
    stand = idle(STAND, 0.02, look=14)
    stand['waves'] = breath(1.2)
    # Where he bends deeply only his own clips can let the cloak hang. The axe comes round sideways, the shield looks ahead.
    own = reactions(STAND, LIE, {**ARMED, 'propped': {**ARMED['propped'], 'aimR': (1, 0, 0.3), 'elR': (0, -0.5, -1)}, 'flung': {'elL': (1, 1, -1)}})
    return {'idle': stand, 'walk': armed(walk(STAND, HEIGHT, lean=26), carried), 'run': run(),
            'guard_circle': guard(), 'block': block(), 'lunge': lunge(), 'bound': held(STAND, CAUGHT),
            'stagger': own['stagger'], 'rise': own['rise'], 'slip': slip(STAND, elL=(0, 1, -0.2))}
