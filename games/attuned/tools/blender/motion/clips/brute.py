"""Brute: bowed under his own shoulders, the slab always low before he lifts it, and slow to stop.

He has all reactions of his own: no other body is built like his, and no other weapon has to stay out of the ground so far.
"""
from motion.clips.ashen import afloat, breath, gait, idle, slip, walk
from motion.clips.common import reactions
from motion.clips.reaver import armed
from motion.clips.two_hands import keep_hold, loose
from motion.keys import DEFAULTS, pose
from motion.pack import clip

HEIGHT = 1.181
LIE = 0.30
BUTT = -0.41    # where the left hand holds the haft, in metres from the right one

STAND = pose(
    DEFAULTS, hips=(0.01, -0.11, -0.02), turn=(12, -16, 0), spine=(34, 8, 0), head=(4, 4, 0), sh=(6, 6), grip=1,
    handR=(-0.02, -0.72, 0.52), aimR=(0.55, -0.50, 0.70), haft=BUTT, handL=(-0.4, -0.5, 0.4),
    footL=(0.11, 0, 0.17), footR=(0.18, 0, -0.16), ftL=(0, 10, 0), ftR=(0, 34, 0), kn=0.30)

# On the ground the slab lies flat beside him; the left hand has let go wherever he falls.
ARMED = {
    'lying': {'gndL': (0.92, 0.12, -0.80), 'palmL': (0, 0, -1), 'elL': (0, 0, -1), 'gripL': 0.4,
              'gndR': (0.80, 0.17, -0.62), 'palmR': (-0.2, 0, -1), 'aimR': (0.35, 0.02, -1), 'elR': (1, 0.2, 0), 'gripR': 0.8, 'gw': 1},
    'propped': {'gndL': (0.80, 0.10, -0.95), 'palm': (0, -0.9, -0.4), 'elL': (0, -0.8, -1), 'aimR': (1, 0, 0.3), 'elR': (0, -0.5, -1)},
    'sitting': {'palmL': (0, -1, -0.4), 'aimR': (1, 0, 0.4), 'el': (0, 0, -1)}, 'thrown': {}, 'flung': {'aimR': (0.9, -0.3, 0.4)}}


LOOSE = loose(STAND)


def propped(made):
    """He lies on such a back with the hips lower than the shoulders."""
    return {name: {**c, 'keys': [(t, pose(p, tumble=p['tumble'] * 0.9), *ease) for t, p, *ease in c['keys']]} for name, c in made.items()}


def hit():
    """He hardly bends, and does not let go."""
    return clip('add', [(0, STAND), (0.06, pose(STAND, spine=(STAND['spine'][0] - 14, 16, -4), head=(-12, 10, -4), sh=(10, -4)), 'out3'), (0.25, STAND, 'io')])


def carried(phase):
    """The slab swings low at his right side, a beat behind the steps."""
    hand = ((0.00, -0.76, 0.46), (0.00, -0.80, 0.46), (-0.02, -0.76, 0.52), (-0.02, -0.70, 0.54))[phase]
    way = ((0.62, -0.50, 0.60), (0.60, -0.56, 0.62), (0.54, -0.50, 0.72), (0.50, -0.42, 0.78))[phase]
    return dict(handR=hand, aimR=way, haft=BUTT, handL=(-0.4, -0.5, 0.4))


def hurried(phase):
    hand = ((-0.02, -0.68, 0.48), (-0.02, -0.72, 0.48), (-0.04, -0.68, 0.54), (-0.04, -0.62, 0.56))[phase]
    way = ((0.80, -0.22, 0.50), (0.78, -0.28, 0.52), (0.70, -0.22, 0.62), (0.66, -0.14, 0.68))[phase]
    return dict(handR=hand, aimR=way, haft=BUTT, handL=(-0.4, -0.5, 0.4))


def overhead():
    """0.9 s to heave the slab from behind his heels over his head, a tenth of it to bring it down."""
    drag = pose(STAND, hips=(-0.05, -0.20, -0.08), turn=(14, -38, 0), spine=(36, -26, -6), head=(4, 10, 0), handR=(0.10, -0.66, 0.40), aimR=(0.90, -0.42, 0.10),
                handL=(-0.5, -0.5, 0.4), footL=(0.10, 0, 0.24), footR=(0.18, 0, -0.24), kn=0.35)
    swing = pose(drag, hips=(-0.03, -0.12, -0.10), turn=(4, -30, 0), spine=(10, -20, -4), handR=(0.10, 0.10, 0.52), aimR=(0.80, 0.52, -0.40))
    top = pose(STAND, hips=(0, -0.03, -0.08), turn=(-8, -8, 0), spine=(-14, -4, 0), head=(6, 0, 0), handR=(-0.14, 0.86, 0.34), aimR=(0.10, 0.62, -0.80),
               handL=(0.0, 0.6, 0.5), sh=(20, 0), footL=(0.10, 0, 0.24), footR=(0.17, 0, -0.26), ftR=(8, 34, 0), kn=0.2)
    hung = pose(top, hips=(0, -0.01, -0.12), turn=(-12, -10, 0), spine=(-24, -6, 0), handR=(-0.14, 0.92, 0.16), aimR=(0.08, 0.10, -1), ftR=(4, 34, 0))
    over = pose(top, hips=(0, -0.10, 0.06), turn=(8, -4, 0), spine=(8, 0, 0), handR=(-0.22, 0.74, 0.60), aimR=(0.05, 0.95, 0.30), ftR=(20, 32, 0))
    slam = pose(STAND, hips=(0, -0.36, 0.20), turn=(34, 0, 0), spine=(50, 0, 0), head=(4, 0, 0), handR=(-0.28, -0.62, 0.74), aimR=(0.02, -0.40, 1),
                handL=(-0.1, -0.7, 0.5), sh=(-4, 16), footL=(0.12, 0, 0.44), footR=(0.18, 0, -0.30), ftR=(34, 30, 0), kn=0.45)
    sunk = pose(slam, hips=(0, -0.41, 0.19), spine=(56, 0, 0), handR=(-0.28, -0.70, 0.70))
    return clip('full', [
        (0, STAND), (0.24, drag, 'io'), (0.42, swing, 'in'), (0.58, top, 'out'), (0.80, hung), (0.86, over, 'in'), (0.90, slam, 'lin'), (0.97, sunk, 'out'), (1.10, pose(sunk, hips=(0, -0.39, 0.18))),
        (1.26, pose(STAND, hips=(0.01, -0.20, 0.06), turn=(20, -8, 0), spine=(40, 4, 0), handR=(-0.10, -0.76, 0.56), aimR=(0.35, -0.40, 0.85), footL=(0.11, 0.04, 0.30)), 'io'),
        (1.40, STAND, 'io')], events=((0.84, 'whoosh'), (0.90, 'release'), (0.90, 'land')))


def sweep():
    """0.7 s: wound up to the right until his back shows, then the slab goes round at the height of a man's hips."""
    wound = pose(STAND, hips=(-0.07, -0.18, -0.06), turn=(8, -50, 0), spine=(18, -44, 0), head=(4, 6, 0), handR=(0.16, -0.34, 0.50), aimR=(0.72, 0.04, -0.50), palmR=(0, 1, 0.1),
                 handL=(-0.6, -0.3, 0.5), footL=(0.12, 0, 0.22), footR=(0.20, 0, -0.24), kn=0.35)
    deep = pose(wound, hips=(-0.09, -0.21, -0.08), turn=(8, -58, 0), spine=(18, -50, 0), aimR=(0.50, 0.08, -0.80))
    front = pose(STAND, hips=(0.03, -0.24, 0.08), turn=(14, 8, 0), spine=(26, 16, 0), head=(4, 0, 0), handR=(-0.30, -0.44, 0.72), aimR=(0.16, -0.24, 1), palmR=(0, 1, 0),
                 handL=(-0.1, -0.5, 0.6), sh=(0, 14), footL=(0.12, 0, 0.34), footR=(0.18, 0, -0.26), ftR=(20, 24, 0), kn=0.38)
    past = pose(front, hips=(0.07, -0.22, 0.06), turn=(10, 34, 0), spine=(20, 46, 0), head=(4, 6, 0), handR=(-0.50, -0.24, 0.66), aimR=(-1, 0.02, 0.10), handL=(0.3, -0.4, 0.4), ftR=(34, 14, 0))
    spent = pose(past, turn=(10, 40, 0), spine=(22, 52, 0), aimR=(-0.86, 0.10, -0.40))
    return clip('full', [
        (0, STAND), (0.26, wound, 'io'), (0.56, deep), (0.70, front, 'in3'), (0.79, past, 'lin'), (0.87, spent, 'out'),
        (0.99, pose(STAND, hips=(0.03, -0.18, 0), turn=(14, 8, 0), spine=(36, 18, 0), handR=(-0.26, -0.64, 0.60), aimR=(0.05, -0.45, 0.9), footR=(0.18, 0.04, -0.20)), 'io'),
        (1.10, STAND, 'io')], events=((0.62, 'whoosh'), (0.70, 'release')))


# In the coils the weapon arm is bound to the body and the maul has fallen; his other hand is free.
PINNED = {'handR': (-0.04, -0.96, 0.12), 'aimR': (0.55, -0.45, 0.7), 'gripR': 0.3, 'spreadR': 0.5, 'gripL': 0.5, 'spreadL': 0.6}


def caught():
    return pose(LOOSE, hips=(0, -0.06, -0.02), turn=(2, 0, 0), spine=(12, 0, 0), head=(-4, 0, 0), sh=(12, 4), handL=(-0.52, -0.40, 0.50),
                palmL=(0, -0.2, -1), elL=(1, 0.1, 0), footL=(0.12, 0, 0.10), footR=(0.14, 0, -0.10), ftL=(20, 8, 0), ftR=(24, 18, 0), kn=0.25, **PINNED)


def bound_struggle():
    base = caught()
    claw = pose(base, hips=(0.03, -0.08, -0.03), turn=(-2, 10, 5), spine=(2, 16, 6), head=(-20, 14, 8), handL=(-0.46, -0.24, 0.62), gripL=0.25, spreadL=1, sh=(18, 0), ftL=(28, 8, 0))
    drag = pose(base, hips=(-0.03, -0.12, 0.02), turn=(8, -10, -5), spine=(28, -14, -6), head=(18, -14, -6), handL=(-0.30, -0.56, 0.50), gripL=0.9, spreadL=0.1, sh=(6, 14), ftR=(34, 18, 0))
    return clip('full', [(0, base), (0.22, claw, 'io'), (0.34, pose(claw, gripL=0.8, head=(-14, 6, 4))), (0.62, drag, 'io'), (0.78, pose(drag, spine=(24, -10, -4), head=(10, -6, 0))),
                         (1.0, base, 'io')], loop=True, waves=(('hand', 1, 0.012, 9, 0),))


def tear_free():
    """The free hand hooks the coil, wrenches it up over the helm, and throws it off with both arms."""
    base = caught()
    hook = pose(base, hips=(0, -0.20, 0), turn=(12, -8, 0), spine=(36, -10, 0), head=(16, 0, 0), handL=(-0.44, -0.44, 0.44), gripL=1, spreadL=0, ftL=(4, 8, 0), ftR=(10, 24, 0), kn=0.35)
    lift = pose(base, hips=(0, 0.0, -0.02), turn=(-8, 6, 0), spine=(-12, 10, 0), head=(18, 0, 0), handL=(-0.10, 0.80, 0.40), gripL=1, spreadL=0, handR=(0.30, -0.80, 0.20), sh=(22, 0), ftL=(10, 8, 0), ftR=(16, 24, 0))
    throw = pose(base, hips=(0, -0.10, 0.06), turn=(8, 16, 0), spine=(4, 16, 0), head=(-14, 0, 0), handL=(0.86, 0.36, 0.10), gripL=0.2, spreadL=1, handR=(0.80, -0.10, 0.10), palm=(0, 0.2, 1), sh=(16, -10),
                 ftL=(0, 10, 0), ftR=(4, 34, 0))
    return clip('full', [(0, base), (0.12, hook, 'io'), (0.25, lift, 'in'), (0.33, throw, 'out'), (0.41, {'part': 1, 'handL': (0.30, -0.25, 0.86)}), (0.50, STAND, 'io')], events=((0.25, 'release'),))


def clips():
    stand = idle(STAND, 0.022, look=12)
    stand['waves'] = breath(1.5)
    struggle = bound_struggle()
    return {
        'idle': stand, 'walk': armed(walk(STAND, HEIGHT, speed=1.3, dur=1.25, lean=34, twist=9, bob=0.03, front=0.5, out=0.05, lift=0.10), carried),
        'run': armed(gait(STAND, HEIGHT, 3.0, 0.86, duty=0.42, lean=42, swing=1, bob=0.05, twist=10, lift=0.20, out=0.04), hurried),
        'overhead': overhead(), 'sweep': sweep(), 'bound_struggle': struggle, 'bound': struggle, 'tear_free': tear_free(),
        **keep_hold({**propped(reactions(LOOSE, LIE, ARMED)), 'float': afloat(LOOSE), 'slip': slip(LOOSE)}, STAND), 'hit': hit()}
