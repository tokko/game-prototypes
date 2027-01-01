"""Clips that every body shares. Each table takes the stance of the character, so one set of poses fits all.

`lie` is the height of the hips above the ground when lying, in hip heights.
"""
from motion.keys import pose
from motion.pack import clip


def lying(stand, lie, arms):
    """On the back, half turned, one knee up. `knockdown`, `fall`, `down`, `rise` and `revived` meet here."""
    return pose(stand, hips=(0, lie - 1, -0.22), turn=(0, 16, 0), tumble=-86, spine=(16, 4, 6), head=(-8, 24, 8),
                follow=1, air=1, footL=(0.05, 0, 0.50), footR=(0.02, 0, 0.56),
                legL=(0.20, -0.82, 0.28), legR=(0.12, -0.96, 0.03), ftL=(20, 10, 0), ftR=(35, 10, 0), knL=0.3, knR=0.4,
                grip=0.35, spread=0, sh=(0, 0), jaw=0.25, ears=(25, 10), **arms['lying'])


# Channels of the arms of one who holds nothing: on the back, coming up on one hand. What a weapon asks for is in ashen.py.
EMPTY = {'lying': {'wr': (0, -20, 0), 'handL': (0.78, 0.22, 0.32), 'handR': (0.62, -0.62, -0.26)}, 'propped': {'palm': (0, -0.9, -0.4)},
         'sitting': {}, 'thrown': {}, 'flung': {}}


def reactions(stand, lie, arms=EMPTY):
    """`arms`: channels for `lying`, `propped` (coming up on them), `sitting` (going down), `thrown` (falling on
    the back), `flung` (staggering)."""
    down = lying(stand, lie, arms)
    planted = pose(stand, footL=(0.02, 0, 0.12), footR=(0.02, 0, -0.10))

    hit = clip('add', [
        (0, stand),
        (0.05, pose(stand, spine=(stand['spine'][0] - 20, 12, -6), head=(-16, 10, -6), sh=(12, -8), jaw=0.5,
                    handL=(0.62, -0.62, 0.22), handR=(0.60, -0.66, 0.10), ears=(30, 10)), 'out3'),
        (0.25, stand, 'io')])

    stagger = clip('full', [
        (0, planted),
        (0.10, pose(planted, hips=(0, -0.05, -0.10), turn=(-12, 14, 0), spine=(-16, 16, -6), head=(-24, 12, 0), jaw=0.7,
                    handL=(0.72, -0.30, 0.42), handR=(0.80, -0.20, 0.05), sh=(18, -10), spread=0.8, ears=(40, 20),
                    footR=(0.02, 0.10, -0.24), ftR=(30, 12, 0), **arms['flung']), 'out'),
        (0.24, pose(planted, hips=(-0.03, -0.13, -0.24), turn=(6, 10, 4), spine=(18, 14, 6), head=(8, 6, 0), jaw=0.3,
                    handL=(0.60, -0.62, 0.36), handR=(0.72, -0.60, 0.10), footR=(0.06, 0, -0.42), ftR=(4, 16, 0),
                    footL=(0.02, 0, 0.10), ftL=(6, 6, 0), **arms['flung']), 'io'),
        (0.40, pose(planted, hips=(-0.02, -0.16, -0.20), turn=(18, 4, 2), spine=(34, 6, 2), head=(16, 0, 0),
                    handL=(0.40, -0.80, 0.40), handR=(0.46, -0.84, 0.20), footR=(0.06, 0, -0.42), ftR=(10, 16, 0),
                    footL=(0.02, 0, 0.10))),
        (0.62, pose(planted, hips=(0, -0.09, -0.06), turn=(10, 0, 0), spine=(26, 0, 0), head=(6, 0, 0),
                    footR=(0, 0.06, -0.24), ftR=(26, 10, 0), footL=(0.0, 0, 0.10))),
        (0.80, stand, 'io')])

    knockdown = clip('full', [
        (0, planted),
        (0.09, pose(planted, hips=(0, -0.02, -0.05), turn=(-18, 0, 0), spine=(-22, 0, 0), head=(-10, 0, 0), jaw=0.9,
                    handL=(0.55, 0.05, 0.72), handR=(0.60, -0.05, 0.70), spread=1, sh=(20, 10),
                    footL=(0.02, 0.05, 0.20), footR=(0.02, 0.05, 0.10), ft=(-14, 6, 0)), 'out3'),
        (0.24, pose(down, hips=(0, -0.18, -0.14), tumble=-48, turn=(0, 6, 0), spine=(22, 0, 0), head=(18, 0, 0), jaw=0.9, gw=0,
                    handL=(0.45, 0.10, 0.80), handR=(0.55, 0.0, 0.75), spread=1, air=1,
                    legL=(0.16, -0.72, 0.52), legR=(0.12, -0.80, 0.42), **arms['thrown']), 'lin'),
        (0.42, pose(down, tumble=-82, spine=(6, 0, 0), head=(-26, 0, 0), jaw=0.8, gw=0, handL=(0.85, 0.35, 0.18),
                    handR=(0.90, -0.05, 0.10), legL=(0.22, -0.62, 0.66), legR=(0.16, -0.72, 0.58), **arms['thrown']), 'in'),
        (0.52, pose(down, hips=(0, lie - 0.955, -0.23), spine=(21, 2, 4), head=(12, 10, 0), handL=(0.78, 0.30, 0.44),
                    handR=(0.72, -0.40, -0.06), legL=(0.20, -0.76, 0.44), legR=(0.12, -0.92, 0.20)), 'out'),
        (0.66, pose(down, spine=(13, 4, 6), head=(-12, 20, 6), legR=(0.12, -0.96, 0.0))),
        (0.80, down, 'io')], events=((0.42, 'land'),))

    fall = clip('full', [
        (0, planted),
        (0.12, pose(planted, hips=(0, -0.06, -0.04), turn=(-6, 8, 0), spine=(-10, 14, -4), head=(-26, 8, 0), jaw=0.8,
                    handL=(0.55, -0.62, 0.30), handR=(0.50, -0.45, 0.45), sh=(14, 0), ears=(40, 20)), 'out3'),
        (0.36, pose(planted, hips=(0.01, -0.34, -0.10), turn=(14, 10, 3), spine=(34, 8, 4), head=(38, 8, 6), jaw=0.3,
                    handL=(0.36, -0.90, 0.22), handR=(0.34, -0.86, 0.30), sh=(-6, 0), kn=0.4, ears=(40, 20)), 'in'),
        (0.56, pose(planted, hips=(0, lie - 0.90, -0.25), turn=(-28, 14, 2), spine=(30, 6, 4), head=(30, 14, 8), jaw=0.3,
                    handL=(0.52, -0.80, 0.10), handR=(0.46, -0.84, 0.14), footL=(0.02, 0, 0.18), footR=(0.02, 0, 0.06),
                    ft=(6, 10, 0), kn=0.5, **arms['sitting']), 'in'),
        (0.62, pose(down, hips=(0, lie - 0.89, -0.25), tumble=-36, turn=(0, 16, 0), spine=(22, 6, 4), head=(26, 18, 8), air=0.3, follow=0.5, gw=0,
                    footL=(0.05, 0, 0.30), footR=(0.04, 0, 0.22), ft=(0, 12, 0), kn=0.45,
                    handL=(0.62, -0.60, 0.20), handR=(0.60, -0.70, 0.16), legL=(0.20, -0.72, 0.50), legR=(0.16, -0.84, 0.40), **arms['sitting']), 'lin'),
        (0.76, pose(down, hips=(0, lie - 0.985, -0.22), spine=(10, 4, 6), head=(-20, 24, 8), gw=0, handL=(0.80, 0.34, 0.44), handR=(0.66, -0.52, -0.10), **arms['thrown']), 'in'),
        (0.84, pose(down, spine=(19, 4, 6), head=(-2, 26, 8), hips=(0, lie - 0.985, -0.22), handL=(0.80, 0.24, 0.38)), 'out'),
        (1.0, down, 'io')], events=((0.56, 'land'), (0.76, 'land')))

    hold = clip('full', [
        (0, down), (0.9, pose(down, spine=(14, 4, 6), head=(-13, 23, 8), jaw=0.45)),
        (1.5, pose(down, spine=(18, 4, 6), head=(-9, 27, 8))), (2.0, down)], loop=True)

    crouch = pose(planted, hips=(0.03, -0.46, -0.02), turn=(26, 8, 6), spine=(38, 6, 4), head=(6, 0, 0), kn=0.35,
                  footL=(0.0, 0, 0.10), footR=(0.02, 0, -0.14), ftR=(26, 12, 0))
    rise = clip('full', [
        (0, down),
        (0.22, pose(down, hips=(0, lie - 0.94, -0.22), tumble=-64, turn=(4, 20, 0), spine=(34, 10, 4), head=(22, 10, 0), follow=0.6, jaw=0.4,
                    handL=(0.55, -0.55, 0.25), handR=(0.62, -0.72, -0.20), **arms['propped'], legL=(0.18, -0.58, 0.52), legR=(0.14, -0.72, 0.40)), 'io'),
        (0.46, pose(planted, hips=(-0.05, -0.68, -0.22), turn=(-14, 30, -8), spine=(38, 6, -4), head=(10, -12, 0), jaw=0.2,
                    handL=(0.20, -0.45, 0.66), handR=(0.70, -0.68, -0.18), footL=(0.02, 0, 0.12), footR=(0.06, 0, 0.0),
                    ftL=(0, 8, 0), ftR=(10, 16, 0), kn=0.4, air=0), 'io'),
        (0.72, pose(crouch, handL=(0.30, -0.92, 0.30), handR=(0.30, -0.95, 0.24)), 'io'),
        (0.86, pose(crouch, hips=(0.02, -0.40, 0.0), handL=(0.32, -0.92, 0.24), handR=(0.34, -0.94, 0.12)), 'io'),
        (1.06, pose(stand, hips=(0, -0.10, 0.02), turn=(6, 0, 0), spine=(stand['spine'][0] - 8, 0, 0), head=(-6, 0, 0),
                    hand=(0.52, -0.74, 0.02), footR=(stand['footR'][0], 0.03, stand['footR'][2]), ftR=(14, 12, 0)), 'io'),
        (1.2, stand, 'io')])
    return {'hit': hit, 'stagger': stagger, 'knockdown': knockdown, 'fall': fall, 'down': hold, 'rise': rise}


def party(stand, lie):
    """What the four of the party have in common."""
    down = lying(stand, lie, EMPTY)
    revived = clip('full', [
        (0, down),
        (0.14, pose(down, hips=(0, lie - 0.93, -0.22), spine=(-14, 0, 0), head=(-34, 0, 0), jaw=0.9, hand=(0.85, -0.10, -0.15), spread=1, ears=(0, 0)), 'out'),
        (0.38, pose(stand, hips=(0, -0.42, -0.06), turn=(10, 0, 0), spine=(36, 0, 0), head=(26, 0, 0), kn=0.4, air=0,
                    hand=(0.30, -0.90, 0.36), grip=0.7, footL=(0, 0, 0.14), footR=(0, 0, -0.06), ftR=(18, 12, 0)), 'io'),
        (0.58, pose(stand, hips=(0, 0.0, 0.03), turn=(-4, 0, 0), spine=(-14, 0, 0), head=(-34, 0, 0), jaw=1,
                    hand=(0.86, -0.34, -0.10), spread=1, sh=(16, -14), palm=(0, 0.2, 1)), 'back'),
        (0.66, pose(stand, hips=(0, 0.0, 0.03), turn=(-4, 0, 0), spine=(-12, 0, 0), head=(-30, 0, 0), jaw=0.8,
                    hand=(0.84, -0.40, -0.10), spread=1, sh=(14, -12), palm=(0, 0.2, 1))),
        (0.80, stand, 'io')])
    return {'revived': revived}
