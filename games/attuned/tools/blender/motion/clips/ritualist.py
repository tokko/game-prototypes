"""Ritualist: bowed over the staff he holds across himself with both hands; he writes on the ground with its point."""
from motion.clips.ashen import ARMED, afloat, breath, gait, held, idle, slip, walk
from motion.clips.common import reactions
from motion.clips.reaver import armed
from motion.clips.two_hands import keep_hold, loose
from motion.keys import DEFAULTS, pose
from motion.pack import clip

HEIGHT = 0.996
LIE = 0.21      # the iron ring lies under his shoulders
UPPER = 0.27    # where the left hand holds the shaft, in metres above the right one

STAND = pose(
    DEFAULTS, hips=(0, -0.045, -0.01), turn=(5, 6, 0), spine=(16, 4, 0), head=(9, 0, 0), sh=(2, 6), grip=1,
    handR=(-0.18, -0.76, 0.56), aimR=(0.22, 1, 0.06), haft=UPPER, handL=(-0.3, -0.3, 0.6),
    footL=(0.02, 0, 0.09), footR=(0.02, 0, -0.08), ftL=(0, 8, 0), ftR=(0, 22, 0), kn=0.10)
LOOSE = loose(STAND)


# Sleeves this wide lie on the ground only with the left palm up and the right hand on its edge.
ROBED = {**ARMED, 'lying': {**ARMED['lying'], 'palmL': (0, 0.2, 1), 'elL': (0, -1, -1), 'palmR': (-1, 0, 0.1)}}
del ROBED['lying']['aimL']


def carried(phase):
    """The staff goes along across the body; both hands hold it."""
    hand = ((-0.32, -0.76, 0.50), (-0.32, -0.79, 0.49), (-0.32, -0.75, 0.52), (-0.32, -0.72, 0.53))[phase]
    way = ((0.24, 1, 0.24), (0.24, 1, 0.28), (0.22, 1, 0.22), (0.22, 1, 0.18))[phase]
    return dict(handR=hand, aimR=way, haft=UPPER, handL=(-0.3, -0.3, 0.6))


def plant(stand):
    """Staff over the head, its foot driven into the ground, then the free hand presses the circle out and lifts its rim."""
    high = pose(stand, hips=(0, 0.0, 0.0), turn=(-6, 0, 0), spine=(-14, 0, 0), head=(-16, 0, 0), sh=(16, 0), handR=(-0.34, 0.02, 0.66), aimR=(0.02, 1, 0.10), ft=(0, 10, 0))
    peak = pose(high, hips=(0, 0.005, -0.02), spine=(-19, 0, 0), handR=(-0.34, 0.10, 0.62), aimR=(0.02, 1, 0.0))
    struck = pose(stand, hips=(0, -0.30, 0.04), turn=(16, 0, 0), spine=(34, 0, 0), head=(20, 0, 0), sh=(-4, 10), handR=(-0.24, -0.52, 0.72), aimR=(0.04, 1, 0.10),
                  footL=(0.05, 0, 0.26), footR=(0.05, 0, -0.26), ftR=(34, 16, 0), kn=0.3)
    press = pose(struck, hips=(-0.01, -0.38, 0.02), turn=(20, 6, 0), spine=(40, 10, 0), head=(26, 10, 0), handL=(0.30, -0.96, 0.44), palmL=(0, -1, 0.1), gripL=0.05, spreadL=1)
    press.pop('haft')
    sweep = pose(press, turn=(18, -8, 0), spine=(36, -14, 4), head=(20, -22, 0), handL=(0.88, -0.72, 0.10), palmL=(0.2, -1, 0))
    raised = pose(press, hips=(0, -0.20, 0), turn=(8, -4, 0), spine=(14, -10, 2), head=(4, -6, 0), handL=(0.72, 0.02, 0.46), palmL=(0.0, 1, 0.1), gripL=0.25, spreadL=0.6, sh=(8, 0),
                  ftR=(20, 18, 0), footL=(0.04, 0, 0.18), footR=(0.03, 0, -0.18))
    return clip('full', [
        (0, stand), (0.34, high, 'io'), (0.50, peak), (0.62, struck, 'in3'), (0.74, pose(struck, hips=(0, -0.33, 0.04)), 'out'), (1.02, press, 'io'), (1.34, sweep, 'io'),
        (1.68, raised, 'io'), (2.0, stand, 'io')], events=((0.56, 'whoosh'), (0.62, 'land')))


def inscribe(stand):
    """One hooked stroke of the point over the seat; then he lifts what he has cut with the open hand."""
    wind = pose(stand, turn=(2, -16, 0), spine=(4, -22, 0), head=(6, 10, 0), handR=(-0.30, -0.42, 0.62), aimR=(0.16, 1, -0.10), sh=(6, 0))
    cut = pose(stand, hips=(0, -0.14, 0.05), turn=(12, 8, 0), spine=(34, 14, 0), head=(18, 0, 0), handR=(-0.16, -0.50, 0.82), aimR=(0.16, -0.62, 1), haft=-0.34,
               footL=(0.03, 0, 0.18), footR=(0.03, 0, -0.16), ftR=(18, 20, 0), kn=0.2)
    hook = pose(cut, turn=(10, 14, 0), spine=(32, 24, 0), handR=(-0.36, -0.46, 0.78), aimR=(-0.40, -0.55, 1))
    lift = pose(stand, turn=(2, -4, 0), spine=(6, -8, 0), head=(0, 0, 0), handR=(0.10, -0.62, 0.48), aimR=(0.30, 1, 0.20), handL=(0.26, 0.10, 0.76), palmL=(0, 1, 0.2),
                gripL=0.2, spreadL=0.7, sh=(8, 0))
    lift.pop('haft')
    return clip('full', [
        (0, stand), (0.20, wind, 'io'), (0.36, cut, 'in'), (0.48, hook, 'io'), (0.68, lift, 'io'), (0.76, pose(lift, handL=(0.24, 0.18, 0.72))), (0.90, stand, 'io')],
        events=((0.32, 'whoosh'),))


def drawn(stand, x, near, lean):
    """The staff as a brush: held behind the orb with both hands, its point a hand above the ground."""
    return pose(stand, hips=(0.014 * lean, -0.16, 0.05), turn=(14, 5 * lean, 0), spine=(30, 9 * lean, 2 * lean), head=(16, 7 * lean, 0), haft=-0.38,
                handR=(-0.10 - x, -0.44, 0.80 + near), aimR=(0.05 - 0.45 * x, -0.60, 1), sh=(0, 10),
                footL=(0.05, 0, 0.24), footR=(0.05, 0, -0.18), ftL=(0, 10, 0), ftR=(16, 24, 0), kn=0.25)


def draw(stand):
    """Even strokes from side to side while the body rocks with them."""
    return clip('full', [(0, drawn(stand, 0, 0.02, 0)), (0.25, drawn(stand, 0.30, 0, 1)), (0.5, drawn(stand, 0, -0.10, 0)), (0.75, drawn(stand, -0.18, 0, -1)), (1.0, drawn(stand, 0, 0.02, 0))], loop=True)


def strike(stand):
    """The line is closed: the staff is torn up and its foot rammed down, the free hand thrown at the sky."""
    up = pose(stand, hips=(0, -0.02, -0.02), turn=(-6, 0, 0), spine=(-16, -6, 0), head=(-14, 0, 0), handR=(-0.32, 0.02, 0.64), aimR=(0.04, 1, 0.02), sh=(14, 0))
    down = pose(stand, hips=(0, -0.16, 0.03), turn=(8, 6, 0), spine=(18, 8, 0), head=(-12, 0, 0), handR=(0.02, -0.56, 0.62), aimR=(0.10, 1, 0.12), handL=(0.44, 0.86, 0.24),
                palmL=(0, 0.4, 1), gripL=0.0, spreadL=1, sh=(14, 0), footL=(0.05, 0, 0.18), footR=(0.05, 0, -0.18), ftR=(14, 22, 0), kn=0.2)
    down.pop('haft')
    return clip('full', [(0, drawn(stand, 0, 0.02, 0)), (0.17, up, 'out'), (0.28, down, 'in3'), (0.40, pose(down, hips=(0, -0.19, 0.02), spine=(20, 8, 0))), (0.60, stand, 'io')],
                events=((0.24, 'whoosh'), (0.28, 'release')))


def backlash(stand):
    """The broken circle hits its maker: thrown back, doubled up over the staff, then he drags himself upright on it."""
    burst = pose(stand, hips=(0, -0.05, -0.12), turn=(-16, 10, 0), spine=(-24, 12, -6), head=(-26, 14, 0), sh=(20, -10), handR=(0.66, 0.16, 0.30), aimR=(0.70, 1, 0.10),
                 handL=(0.80, 0.20, 0.30), palmL=(0, 0.2, 1), gripL=0.1, spreadL=1, footR=(0.03, 0.10, -0.26), ftR=(28, 20, 0), footL=(0.02, 0, 0.12))
    reel = pose(burst, hips=(-0.03, -0.20, -0.26), turn=(6, 8, 6), spine=(26, 8, 8), head=(18, 0, 0), handR=(0.44, -0.44, 0.40), aimR=(0.30, 1, 0.25), handL=(0.44, -0.40, 0.52), gripL=0.7, spreadL=0.2,
                footR=(0.06, 0, -0.44), ftR=(12, 24, 0), kn=0.3)
    knee = pose(stand, hips=(0, -0.40, -0.18), turn=(18, 4, 0), spine=(44, 0, 0), head=(34, 0, 0), handR=(0.02, -0.14, 0.72), aimR=(0.06, 1, 0.16), sh=(8, 6),
                handL=(-0.34, -0.42, 0.40), palmL=(-0.6, 0.2, -1), gripL=0.6,
                footL=(0.04, 0, 0.12), footR=(0.05, 0, -0.42), ftR=(46, 14, 0), kn=0.35)
    for p in (burst, reel, knee):
        p.pop('haft')
    return clip('full', [(0, stand), (0.08, burst, 'out3'), (0.24, reel, 'io'), (0.44, knee, 'in'), (0.62, pose(knee, hips=(0, -0.42, -0.18), spine=(48, 0, 0), head=(38, 0, 0))),
                         (0.84, pose(stand, hips=(0, -0.20, -0.06), turn=(12, 4, 0), spine=(30, 2, 0), head=(20, 0, 0), handR=(-0.18, -0.56, 0.62), footR=(0.04, 0.02, -0.24)), 'io'),
                         (1.0, stand, 'io')], events=((0.03, 'whoosh'), (0.44, 'land')))


def rituals(stand):
    return {'ritual_plant': plant(stand), 'ritual_inscribe': inscribe(stand), 'ritual_draw': draw(stand), 'ritual_strike': strike(stand), 'backlash': backlash(stand)}


def clips():
    stand = idle(STAND, 0.012, look=7)
    stand['waves'] = breath(0.9)
    return {'idle': stand, 'walk': armed(walk(STAND, HEIGHT, speed=1.2, dur=1.1, lean=16, bob=0.014, lift=0.07, front=0.48), carried),
            'run': armed(gait(STAND, HEIGHT, 3.2, 0.66, duty=0.38, lean=26, swing=0.5, bob=0.03, lift=0.16), carried), **rituals(STAND),
            **keep_hold({**reactions(LOOSE, LIE, ROBED), 'float': afloat(LOOSE), 'slip': slip(LOOSE)}, STAND), 'bound': held(LOOSE)}
