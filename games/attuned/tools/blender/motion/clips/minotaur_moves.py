"""The minotaur's whole-body clips: the horn charge, and the ritual on both fists."""
from motion.keys import pose
from motion.gait import cycle, feet
from motion.pack import clip

HEIGHT = 1.36


def charge(stand):
    low = pose(stand, hips=(0, -0.20, -0.06), turn=(34, 0, 0), spine=(40, 0, 0), head=(46, 0, 0), ears=(50, -6), kn=0.25, grip=1,
               hand=(0.56, -0.60, -0.10), sh=(6, 0), footL=(-0.04, 0, 0.20), footR=(-0.04, 0, -0.16), ftR=(16, 8, 0), jaw=0.2)
    paw = pose(low, hips=(0.05, -0.12, -0.05), turn=(22, 0, -4), spine=(34, 0, 0), head=(34, 0, 0), footL=(-0.02, 0, 0.12), footR=(-0.10, 0.10, 0.16), ftR=(24, 4, 0))
    start = clip('full', [
        (0, stand), (0.055, paw, 'out'), (0.105, pose(paw, footR=(-0.06, 0.01, -0.26), ftR=(40, 6, 0)), 'in'),
        (0.15, pose(paw, footR=(-0.10, 0.10, 0.12), hips=(0.05, -0.15, -0.05), head=(40, 0, 0)), 'out'),
        (0.20, pose(low, hips=(0.03, -0.20, -0.07), footR=(-0.06, 0.01, -0.30), ftR=(46, 6, 0)), 'in'),
        (0.25, pose(low, hips=(0, -0.20, 0.02), turn=(38, 0, 0)), 'in')], events=((0.10, 'footR'), (0.20, 'footR')))

    # Two strides of the loop carry him 12 m in the 0.6 s of the travel, faster than his legs: a gallop that reads as weight.
    dur, speed = 0.6, 9.0
    base = pose(low, turn=(36, 0, 0), grip=1)
    contact = pose(base, hips=(0, -0.17, 0), turn=(36, -12, 0), spine=(38, 16, 0), handR=(0.50, -0.42, 0.44), handL=(0.60, -0.50, -0.44))
    down = pose(base, hips=(0.016, -0.22, 0), turn=(39, -6, -5), spine=(42, 9, 5), handR=(0.50, -0.52, 0.40), handL=(0.60, -0.56, -0.36))
    passing = pose(base, hips=(0.016, -0.16, 0), turn=(36, 2, -3), spine=(39, -3, 3), handR=(0.54, -0.62, 0.10), handL=(0.56, -0.62, -0.06))
    flight = pose(base, hips=(0.004, -0.11, 0), turn=(33, 10, 0), spine=(36, -13, 0), handR=(0.58, -0.58, -0.28), handL=(0.52, -0.50, 0.26))
    loop = clip('full', cycle(dur, contact, down, passing, flight), loop=True, rate=30, speed=speed,
                extra=feet(dur, speed, HEIGHT, duty=0.22, front=0.42, out=-0.10, lift=0.24, heel=(0, 46, 72, 8), toe_out=6),
                events=((0, 'footL'), (dur / 2, 'footR')))

    toss = clip('full', [
        (0, contact),
        (0.07, pose(low, hips=(0, -0.24, 0.02), turn=(42, 0, 0), spine=(48, 0, 0), head=(58, 0, 0), footL=(-0.02, 0, 0.30), footR=(-0.02, 0, -0.10), jaw=0.4), 'out'),
        (0.17, pose(stand, hips=(0, -0.02, 0.0), turn=(-4, 10, 0), spine=(-14, 14, -8), head=(-40, 14, -8), hand=(0.66, -0.36, 0.30), palm=(0, 0.2, 1), grip=0.6, sh=(20, 0),
                    jaw=1, ears=(40, 10), footL=(-0.02, 0, 0.26), footR=(0, 0, -0.16), ftR=(20, 14, 0)), 'in'),
        (0.24, pose(stand, hips=(0, -0.03, -0.01), turn=(-2, 12, 0), spine=(-10, 18, -10), head=(-34, 18, -10), hand=(0.70, -0.44, 0.22), palm=(0, 0.2, 1), grip=0.6, sh=(14, 0),
                    jaw=0.7, ears=(40, 10), footL=(-0.02, 0, 0.26), footR=(0, 0, -0.16), ftR=(14, 14, 0)), 'out'),
        (0.40, stand, 'io')], events=((0.12, 'release'),))
    return {'horn_charge_start': start, 'horn_charge_loop': loop, 'horn_charge_toss': toss}


def ritual(stand):
    """Both fists in the ground knuckles down, head low, horns forwards (VISUAL.md 8.1). A hoof stamps every sigil."""
    fists = {'gnd': (0.44, 0.26, 0.64), 'gw': 1, 'hand': (0.0, -0.94, 0.28), 'el': (1, 0.1, -0.5), 'palm': (-0.4, 0, -1), 'grip': 1}
    down = pose(stand, hips=(0, -0.42, -0.22), turn=(66, 0, 0), spine=(34, 0, 0), head=(36, 0, 0), kn=0.5, sh=(0, 8), ears=(20, 4),
                footL=(0.02, 0, 0.0), footR=(0.02, 0, -0.18), ftL=(4, 14, 0), ftR=(12, 20, 0), **fists)
    high = pose(stand, hips=(0, -0.02, -0.02), turn=(-4, 0, 0), spine=(-16, 0, 0), head=(-16, 0, 0), hand=(0.30, 0.78, 0.20), el=(0.9, 0.2, 0.3), wr=(0, 40, 0), grip=1,
                sh=(20, 0), jaw=0.8, gw=0)
    plant = clip('full', [
        (0, stand), (0.18, high, 'io'),
        (0.32, pose(down, hips=(0, -0.46, -0.20), turn=(68, 0, 0), spine=(38, 0, 0), head=(26, 0, 0), jaw=0.7), 'in'),
        (0.42, pose(down, hips=(0, -0.40, -0.22), head=(32, 0, 0)), 'out'),
        (0.80, pose(down, head=(44, 0, 0), spine=(37, 0, 0), jaw=0.2)), (1.20, down, 'io')], events=((0.32, 'land'),))
    idle = clip('full', [
        (0, down), (0.7, pose(down, hips=(0.012, -0.405, -0.22), spine=(31, 0, 2), head=(32, 6, 0), sh=(4, 8))),
        (1.3, pose(down, hips=(-0.008, -0.425, -0.22), spine=(36, 0, -1), head=(38, -6, 0), jaw=0.2, sh=(12, 8))), (2.0, down)], loop=True)
    inscribe = clip('full', [
        (0, down),
        (0.11, pose(down, hips=(0.05, -0.37, -0.22), turn=(64, 4, -6), footR=(-0.04, 0.22, -0.06), ftR=(20, 10, 0), head=(26, 0, 0), jaw=0.3), 'out'),
        (0.20, pose(down, hips=(-0.01, -0.45, -0.22), turn=(67, 0, 2), footR=(0, 0, -0.10), ftR=(4, 14, 0), head=(44, 0, 0), jaw=0.6), 'in'),
        (0.28, pose(down, hips=(0, -0.41, -0.22), footR=(0, 0, -0.10), ftR=(4, 14, 0), head=(38, 0, 0)), 'out'),
        (0.45, down, 'io')], events=((0.20, 'release'),))

    # Rises against a weight: the fists come up as if chained to the ground.
    risen = pose(stand, hips=(0, -0.20, -0.10), turn=(26, 0, 0), spine=(32, 0, 0), head=(10, 0, 0), kn=0.4, hand=(0.46, -0.72, 0.44), el=(0.9, 0.1, -0.5), wr=(0, 60, 0), grip=1,
                 sh=(16, 8), jaw=0.5, gw=0, footL=(-0.02, 0, 0.08), footR=(0.0, 0, -0.18), ftR=(6, 20, 0), ears=(30, 6))
    gather = clip('full', [
        (0, risen), (0.55, pose(risen, hips=(0, -0.165, -0.10), spine=(28, 0, 0), hand=(0.46, -0.64, 0.46), sh=(24, 6), jaw=0.7)),
        (1.0, pose(risen, hips=(0, -0.185, -0.10), spine=(31, 0, 0), hand=(0.46, -0.68, 0.45))),
        (1.55, pose(risen, hips=(0, -0.145, -0.10), spine=(26, 0, 0), hand=(0.46, -0.60, 0.47), sh=(26, 6), jaw=0.8, head=(6, 0, 0))), (2.0, risen)],
        loop=True, waves=(('hand', 1, 0.010, 13, 0), ('spine', 1, 0.7, 11, 0.2), ('head', 1, 1.0, 9, 0.4)))
    strike = clip('full', [
        (0, risen), (0.20, pose(high, hips=(0, 0.0, -0.03), footL=(0, 0, 0.12), footR=(0, 0.0, -0.16), ftR=(16, 18, 0)), 'out'),
        (0.33, pose(down, hips=(0, -0.48, -0.18), turn=(70, 0, 0), spine=(40, 0, 0), head=(18, 0, 0), jaw=1), 'in'),
        (0.42, pose(down, hips=(0, -0.44, -0.20), head=(20, 0, 0), jaw=0.8), 'out'),
        (0.60, pose(down, head=(28, 0, 0), jaw=0.3))], events=((0.33, 'release'),))
    leave = clip('full', [
        (0, down), (0.20, pose(down, hips=(0, -0.24, -0.12), turn=(34, 0, 0), spine=(34, 0, 0), gw=0, hand=(0.44, -0.82, 0.36), head=(20, 0, 0)), 'io'),
        (0.60, stand, 'io')])
    return {'ritual_plant': plant, 'ritual_idle': idle, 'ritual_inscribe': inscribe, 'ritual_gather': gather, 'ritual_strike': strike, 'ritual_leave': leave}
