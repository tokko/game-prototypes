"""The wolf's whole-body clips: five ways to move, and the ritual on one knee."""
from motion.keys import pose
from motion.pack import clip


def moves(stand):
    lean = stand['spine'][0]
    low = pose(stand, hips=(0, -0.42, -0.06), turn=(24, 0, 0), spine=(30, 0, 0), head=(4, 0, 0), kn=0.35,
               footL=(0.0, 0, 0.12), footR=(0.02, 0, -0.14), ftR=(20, 12, 0), ears=(30, 6))

    # Side on: the left shoulder leads and the right hand trails on the ice behind it.
    skate = pose(stand, hips=(0, -0.44, 0), turn=(16, -78, -8), spine=(26, 14, -10), head=(4, 0, 0), kn=0.5,
                 footL=(-0.32, 0, 0.30), footR=(0.30, 0, -0.32), ftL=(0, -62, 0), ftR=(4, 92, 0),
                 handL=(0.62, -0.30, 0.55), handR=(0.62, -0.95, 0.10), wr=(-10, 60, 0), grip=0.1, spread=1, jaw=0.25, ears=(34, 4))
    turned = pose(skate, turn=(10, 72, 14), spine=(20, 20, 8), head=(6, 0, 0), footL=(0.26, 0, -0.16), footR=(-0.30, 0, 0.34),
                  ftL=(4, 88, 0), ftR=(0, -58, 0), handR=(0.70, -0.50, 0.40), handL=(0.84, -0.36, -0.20))
    glissade = clip('full', [
        (0, stand),
        (0.12, pose(skate, hips=(0, -0.47, -0.02)), 'io'),
        (0.30, skate), (0.45, pose(skate, hips=(0, -0.42, -0.04), spine=(24, 10, -12))),
        (0.51, pose(skate, hips=(0, -0.38, -0.05), turn=(6, -20, 10), spine=(18, 24, 4), footL=(-0.05, 0.02, 0.14), footR=(-0.02, 0.05, -0.02),
                    ftL=(10, 0, 0), ftR=(20, 20, 0), hand=(0.84, -0.34, 0.10)), 'in'),
        (0.575, turned, 'out'),
        (0.67, pose(low, turn=(20, 26, 6), spine=(28, 10, 2), hand=(0.62, -0.66, 0.16)), 'io')], events=((0.12, 'whoosh'), (0.575, 'land')))

    # Level in the air. The simulation carries his origin 1.2 m above the ground; he lies 0.45 m above that.
    glide = pose(stand, hips=(0, -0.62, -0.20), turn=(74, 0, 0), spine=(6, 0, 0), head=(-6, 0, 0), air=1, jaw=0.6, ears=(46, 0), kn=0.1,
                 legL=(0.05, -0.97, -0.10), legR=(0.05, -0.90, -0.26), ftL=(62, 0, 0), ftR=(66, 0, 0),
                 hand=(0.55, -0.10, -0.80), wr=(0, 0, 0), grip=0.05, spread=1, sh=(4, -14))
    phoenix = clip('full', [
        (0, stand),
        (0.12, pose(low, hips=(0, -0.44, -0.04), turn=(34, 0, 0), spine=(34, 0, 0), head=(-4, 0, 0), hand=(0.42, -0.22, -0.88), spread=1, sh=(6, -16)), 'out'),
        (0.20, pose(glide, hips=(0, -0.52, 0.0), turn=(66, 0, 0), spine=(2, 0, 0), hand=(0.50, -0.05, -0.84),
                    legL=(0.05, -0.92, -0.26), legR=(0.05, -0.98, -0.12)), 'io'),
        (0.29, pose(glide, hand=(0.98, 0.30, -0.10), wr=(0, 80, 0), spine=(0, 0, 0)), 'io'),
        (0.37, pose(glide, hand=(0.86, -0.50, -0.20), wr=(0, 80, 0), hips=(0, -0.58, -0.20)), 'io'),
        (0.46, pose(glide, hand=(0.46, -0.20, -0.84))),
        (0.55, pose(stand, hips=(0, -0.24, -0.10), turn=(-2, 0, 0), spine=(4, 0, 0), head=(4, 0, 0), air=0.4, hand=(0.78, 0.10, 0.60),
                    wr=(0, 0, 0), legL=(0.06, -0.80, 0.40), legR=(0.06, -0.70, 0.10), footL=(-0.14, 0.02, 0.28), footR=(-0.14, 0.10, -0.10),
                    ftL=(-8, 0, 0), ftR=(30, 0, 0), spread=1, jaw=0.4), 'io'),
        (0.67, pose(stand, hips=(0, -0.16, 0), turn=(18, -8, 0), spine=(28, 14, 0), handR=(0.34, -0.56, 0.52), handL=(0.50, -0.70, -0.24),
                    footL=(-0.16, 0, 0.18), footR=(-0.16, 0.10, -0.34), ftR=(56, 4, 0)), 'io')], events=((0.12, 'whoosh'), (0.55, 'land')), floor=False)

    coil = pose(low, hips=(0, -0.50, -0.08), turn=(34, -14, 0), spine=(44, -20, 0), head=(-2, 0, 0), handL=(0.05, -0.62, 0.58), handR=(0.34, -0.46, -0.40),
                grip=0.8, sh=(16, 0), jaw=0.3, ears=(46, 0))
    three_points = pose(stand, hips=(-0.02, -0.60, -0.14), turn=(46, 12, -10), spine=(42, 10, -16), head=(-4, 4, 0), kn=0.45,
                        footL=(0.06, 0, 0.22), footR=(0.04, 0, -0.26), ftL=(0, 14, 0), ftR=(44, 20, 0),
                        gndR=(0.30, 0.17, 0.34), gwR=1, wrR=(4, 70, 0), gripR=1, handR=(0.05, -0.95, 0.25), elR=(1, 0.2, -0.2),
                        handL=(0.92, 0.40, 0.14), gripL=0.05, spreadL=1, sh=(4, 0), jaw=0.4, ears=(30, 6))
    bolt_land = clip('full', [
        (0, pose(three_points, hips=(-0.02, -0.57, -0.14), handL=(0.72, 0.70, 0.10))),
        (0.05, three_points, 'out'), (0.12, pose(three_points, hips=(-0.02, -0.585, -0.135))),
        (0.25, pose(low, hips=(0, -0.26, -0.02), hand=(0.46, -0.78, 0.16), gwR=0, elR=(0.5, -0.5, -0.5)), 'io')], events=((0, 'land'),))

    squat = pose(low, hips=(0, -0.58, -0.10), turn=(44, 0, 0), spine=(42, 0, 0), head=(-6, 0, 0), kn=0.55, gnd=(0.24, 0.17, 0.44), gw=1, hand=(0.0, -0.95, 0.25),
                 wr=(4, 70, 0), grip=1, footL=(0.04, 0, 0.02), footR=(0.04, 0, -0.06), ft=(6, 16, 0), jaw=0.5, sh=(6, 6))
    ball = pose(stand, hips=(0, -0.14, 0), turn=(0, 0, 0), spine=(62, 0, 0), head=(38, 0, 0), follow=1, air=1, legL=(0.14, -0.34, 0.50), legR=(0.14, -0.30, 0.42),
                ft=(30, 0, 0), kn=0.3, hand=(0.10, -0.62, 0.52), wr=(10, 30, 0), grip=0.5, gw=0, ears=(30, 0))
    quake = clip('full', [
        (0, stand), (0.12, squat, 'out'), (0.15, squat),
        (0.24, pose(ball, hips=(0, 0.02, 0), tumble=-14, spine=(-16, 0, 0), head=(-20, 0, 0), legL=(0.12, -0.94, -0.10), legR=(0.12, -0.84, -0.24), ft=(60, 0, 0),
                    hand=(0.44, 0.86, 0.12), grip=0.1, spread=1, jaw=1, follow=0.8), 'out'),
        (0.36, pose(ball, tumble=28), 'io'), (0.48, pose(ball, tumble=130), 'lin'), (0.60, pose(ball, tumble=240), 'lin'), (0.70, pose(ball, tumble=314), 'lin'),
        (0.80, pose(ball, tumble=352, spine=(24, 0, 0), head=(20, 0, 0), follow=0.6, legL=(0.18, -0.78, 0.40), legR=(0.16, -0.70, 0.26), ft=(0, 0, 0),
                    handR=(0.40, 0.80, 0.10), handL=(0.86, 0.20, 0.0), gripR=1), 'out'),
        (0.90, pose(three_points, tumble=360, hips=(-0.02, -0.40, -0.10), gwR=0.4, handR=(0.20, 0.10, 0.70)), 'in'),
        (0.95, pose(three_points, tumble=360), 'out'), (1.04, pose(three_points, tumble=360, hips=(-0.02, -0.58, -0.135))),
        (1.20, pose(low, tumble=360, hips=(0, -0.28, -0.02), gwR=0, elR=(0.5, -0.5, -0.5)), 'io')], events=((0.15, 'whoosh'), (0.90, 'land')), floor=False)

    line = pose(stand, hips=(0, 0.04, 0), turn=(0, 0, 0), spine=(-4, 0, 0), head=(-6, 0, 0), hand=(-0.34, -0.10, 0.34), wr=(10, 0, 0), grip=0.8, spread=0,
                sh=(24, 20), footL=(-0.26, 0, 0.02), footR=(-0.26, 0, -0.02), ft=(34, 0, 0), kn=0, ears=(50, -10))
    fold = clip('full', [(0, stand), (0.045, pose(low, hips=(0, -0.20, 0), hand=(0.70, -0.40, 0.30), spread=1), 'out'), (0.12, line, 'in')])
    unfold = clip('full', [
        (0, line),
        (0.07, pose(stand, hips=(0, -0.10, 0), turn=(2, 0, 0), spine=(lean - 22, 0, 0), head=(-10, 0, 0), hand=(0.92, -0.10, 0.10), wr=(-10, 40, 0), grip=0, spread=1, jaw=0.4), 'out'),
        (0.15, pose(stand, hips=(0, -0.14, 0), hand=(0.66, -0.62, 0.14)), 'io')])
    return {'mob_glissade': glissade, 'mob_phoenix': phoenix, 'mob_bolt_out': clip('full', [(0, stand), (0.12, coil, 'out')]),
            'mob_bolt_land': bolt_land, 'mob_quake': quake, 'mob_rift_fold': fold, 'mob_rift_unfold': unfold}


def ritual(stand):
    """On the right knee, the left claws in the core of the circle, the right hand free (VISUAL.md 8.1)."""
    kneel = pose(stand, hips=(0.02, -0.585, -0.17), turn=(44, -10, 10), spine=(40, -10, 16), head=(-2, 0, 0), kn=0.35,
                 footL=(0.02, 0, 0.22), footR=(-0.08, 0, -0.36), ftL=(0, 14, 0), ftR=(62, 6, 0), knR=0.1, kneelR=1,
                 gndL=(0.12, 0.19, 0.42), gwL=1, handL=(-0.1, -0.95, 0.3), wrL=(-10, 40, 0), gripL=0.45, spreadL=0.6, elL=(1, 0.1, -0.3),
                 handR=(0.30, -0.34, 0.62), wrR=(-10, 60, 0), gripR=0.15, spreadR=0.7, sh=(4, 4))
    draw = pose(kneel, handR=(0.16, 0.10, 0.88), head=(-6, 0, 0))
    plant = clip('full', [
        (0, stand),
        (0.16, pose(stand, hips=(0, -0.04, -0.04), turn=(2, -10, 0), spine=(4, -14, 6), head=(-6, 0, 0), handL=(0.40, 0.80, 0.10), handR=(0.60, -0.50, 0.20),
                    wrL=(-10, 40, 0), gripL=0.1, spreadL=1, jaw=0.5, footL=(-0.02, 0.05, 0.16), ftL=(16, 8, 0), gwL=0), 'io'),
        (0.30, pose(kneel, hips=(0.02, -0.62, -0.16), spine=(44, -8, 18), head=(10, -4, 0), jaw=0.8, handR=(0.66, -0.30, 0.10)), 'in'),
        (0.40, pose(kneel, hips=(0.02, -0.57, -0.17), head=(6, -4, 0), handR=(0.60, -0.40, 0.24)), 'out'),
        (0.80, pose(kneel, head=(12, -4, 0), handR=(0.50, -0.52, 0.34), jaw=0.2)),
        (1.20, kneel, 'io')], events=((0.30, 'land'),))
    idle = clip('full', [
        (0, kneel), (0.55, pose(kneel, handR=(0.22, -0.28, 0.66), head=(-1, 2, 0))), (1.05, pose(kneel, hips=(0.02, -0.575, -0.165), handR=(0.32, -0.24, 0.62), spine=(38, -10, 16))),
        (1.55, pose(kneel, handR=(0.40, -0.32, 0.58), head=(-1, -8, 0))), (2.0, kneel)], loop=True)
    inscribe = clip('full', [
        (0, kneel),
        (0.10, pose(kneel, spine=(34, -22, 16), handR=(0.60, 0.16, 0.24), head=(-4, 0, 0)), 'out'),
        (0.20, pose(draw, spine=(38, 0, 16), handR=(-0.02, 0.30, 0.90), gripR=0.2), 'in'),
        (0.28, pose(draw, spine=(42, 8, 16), handR=(-0.20, -0.16, 0.92), jaw=0.4, spreadR=1), 'out'),
        (0.45, kneel, 'io')], events=((0.20, 'release'),))
    risen = pose(kneel, hips=(0.02, -0.40, -0.14), turn=(20, 4, 2), spine=(20, 0, 2), head=(-16, 0, 0), jaw=0.5, handR=(0.36, 0.44, 0.60), elR=(0, -1, 0.3), palmR=(0, 1, 0.2), gripR=0.3,
                 gwL=0, handL=(0.30, -0.70, 0.52), gripL=0.6, wrL=(0, 20, 0))
    gather = clip('full', [
        (0, risen), (0.6, pose(risen, hips=(0.02, -0.36, -0.13), handR=(0.34, 0.56, 0.56), handL=(0.32, -0.62, 0.54))),
        (1.0, pose(risen, hips=(0.02, -0.385, -0.135), spine=(23, 0, 2), handR=(0.36, 0.50, 0.58))),
        (1.55, pose(risen, hips=(0.02, -0.345, -0.13), handR=(0.33, 0.58, 0.55), handL=(0.33, -0.60, 0.54), jaw=0.7)), (2.0, risen)],
        loop=True, waves=(('hand', 1, 0.010, 11, 0), ('spine', 1, 0.8, 9, 0.2)))
    strike = clip('full', [
        (0, risen),
        (0.20, pose(stand, hips=(0, -0.02, -0.04), turn=(-6, -8, 0), spine=(-14, -10, 0), head=(-26, 0, 0), jaw=0.9, handR=(0.06, 0.98, -0.10), handL=(0.70, -0.30, 0.30),
                    wrR=(-10, 60, 0), gripR=0.9, footL=(0.02, 0, 0.20), footR=(0.02, 0, -0.22), ftR=(24, 10, 0), palmR=(0, 0.2, 1)), 'out'),
        (0.30, pose(kneel, hips=(0.02, -0.42, -0.05), turn=(30, 8, 0), spine=(40, 14, 0), head=(6, 0, 0), jaw=1, handR=(0.0, -0.40, 0.92), handL=(0.80, -0.20, -0.30), gwL=0,
                    gripL=0.1, spreadL=1, gripR=0.9, footR=(-0.02, 0, -0.28), ftR=(40, 10, 0), palmR=(-0.1, -1, 0.1)), 'in'),
        (0.36, pose(kneel, hips=(0.02, -0.55, -0.10), turn=(36, 10, 0), spine=(44, 18, 0), head=(4, 0, 0), jaw=0.8, handR=(-0.05, -0.92, 0.44), handL=(0.80, 0.0, -0.44), gwL=0,
                    gripL=0.1, spreadL=1, gripR=0.9, palmR=(-0.1, -1, 0.1)), 'out'),
        (0.60, pose(kneel, hips=(0.02, -0.52, -0.12), turn=(34, 10, 0), spine=(40, 14, 0), head=(-4, 0, 0), jaw=0.3, handR=(0.0, -0.86, 0.46), handL=(0.76, -0.24, -0.30), gwL=0,
                    gripL=0.1, spreadL=1, gripR=0.7, palmR=(-0.1, -1, 0.1)))], events=((0.33, 'release'),))
    leave = clip('full', [
        (0, kneel), (0.16, pose(kneel, hips=(0.02, -0.50, -0.10), gwL=0, handL=(0.20, -0.86, 0.44), handR=(0.36, -0.66, 0.40), head=(6, 0, 0)), 'io'),
        (0.40, pose(stand, hips=(0, -0.13, 0.0), turn=(16, 0, 0), spine=(30, 0, 0), footR=(-0.04, 0.05, -0.24), ftR=(30, 12, 0)), 'io'),
        (0.60, stand, 'io')])
    return {'ritual_plant': plant, 'ritual_idle': idle, 'ritual_inscribe': inscribe, 'ritual_gather': gather, 'ritual_strike': strike, 'ritual_leave': leave}
