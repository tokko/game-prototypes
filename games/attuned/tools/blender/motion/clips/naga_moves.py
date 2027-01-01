"""The naga's whole-body clips: riding the wave, the hold (VISUAL.md 10b.3, TECH.md 10.3) and the ritual."""
from motion.keys import pose
from motion.pack import clip


def moves(stand, hips):
    ride = pose(stand, hips=hips(1.1, 0.10), turn=(30, 0, 0), spine=(22, 0, 0), head=(0, 0, 0), handL=(0.50, 0.02, 0.76), handR=(0.62, -0.28, 0.40), palm=(0, -1, 0.3), spread=0.8, hood=0.5,
                sh=(2, 8), jaw=0.3)
    riptide_ride = clip('full', [
        (0, ride), (0.25, pose(ride, hips=hips(1.13, 0.10, 0.04), turn=(28, 6, -8), spine=(21, -6, 5))), (0.5, pose(ride, hips=hips(1.07, 0.12))),
        (0.75, pose(ride, hips=hips(1.12, 0.10, -0.04), turn=(29, -6, 8), spine=(22, 6, -5), handR=(0.60, -0.16, 0.50)))
        , (1.0, ride)], loop=True, rate=30, waves=(('hand', 1, 0.02, 3, 0),))

    sunk = pose(stand, hips=hips(0.86, -0.26), turn=(-18, 0, 0), spine=(48, 0, 0), head=(-2, 0, 0), hood=1, jaw=0.35, hand=(0.46, -0.16, 0.10), el=(0.7, -0.2, -0.9), palm=(-0.2, 0, 1),
                spread=1, grip=0.2, sh=(16, -14))
    shot = pose(stand, hips=hips(0.95, 0.35), turn=(58, 0, 0), spine=(8, 0, 0), head=(-6, 0, 0), hood=0.7, jaw=0.8, hand=(0.10, 0.16, 0.97), el=(1, -0.2, 0), palm=(-0.6, -0.4, 0.6),
                spread=1, grip=0.1, sh=(10, 20))
    strike = clip('full', [(0, stand), (0.12, sunk, 'out'), (0.25, shot, 'in')], events=((0.12, 'release'),), floor=False)

    flat = pose(stand, hips=hips(0.24, 0.45), turn=(80, 0, 0), spine=(-16, 0, 0), head=(6, 0, 0), hood=0.1, jaw=0.3, gnd=(0.20, 0.10, 1.05), gw=0.8, hand=(0.2, 0.0, 0.98),
                palm=(0, -1, 0.2), spread=0.7, grip=0.15, sh=(10, 14))
    miss = clip('full', [
        (0, shot), (0.10, flat, 'in'), (0.16, pose(flat, spine=(-8, 0, 0), head=(16, 0, 0), jaw=0.6), 'out'), (0.34, pose(flat, hips=hips(0.25, 0.40), spine=(-22, 0, 0), head=(4, 8, 0))),
        (0.50, pose(flat, hips=hips(0.36, 0.26), turn=(66, 0, 0), spine=(-34, 0, 0), head=(6, 0, 0), gw=0.6))], events=((0.10, 'land'),))

    # Behind the victim, its axis 0.8 to 1.1 m ahead: she rises over its right shoulder, out of the way of every
    # body it may be, the left hand on the far shoulder, the right one on the arm below her. Hands are placed in the room.
    hold = pose(stand, hips=hips(1.5, -0.165), turn=(50, -3, -28), spine=(17, 18, -16), head=(14, 24, -6), hood=1, jaw=0.15, gw=1,
                gndL=(0.24, 1.84, 0.53), palmL=(0, -1, 0.1), elL=(0.3, 0.6, -1), gndR=(0.46, 1.68, 0.74), palmR=(-0.3, -1, 0.1), elR=(1, 0, -0.2), grip=0.4, spread=0.7, sh=(8, 10))
    # She passes the victim's left side and turns behind it: it stays on her left hand all the way.
    wind = clip('full', [
        (0, shot),
        (0.13, pose(stand, hips=hips(1.15, 0.20), turn=(40, 14, -26), spine=(14, 24, -14), head=(0, 26, -8), hood=1, jaw=0.4, handL=(0.62, -0.10, 0.62), palmL=(0.6, 0, 0.5), handR=(0.10, 0.10, 0.90),
                    spread=1, sh=(8, 12)), 'io'),
        (0.27, pose(stand, hips=hips(1.38, 0.08), turn=(22, 18, -20), spine=(20, 24, -10), head=(8, 24, -4), hood=1, jaw=0.2, handL=(0.40, -0.20, 0.70), palmL=(0.4, -0.3, 0.6), handR=(-0.10, 0.0, 0.92),
                    spread=1, sh=(8, 14)), 'io'),
        (0.40, hold, 'io')])
    holding = clip('full', [
        (0, hold), (0.3, pose(hold, spine=(17, 19, -16), head=(12, 28, -8), jaw=0.3)), (0.65, pose(hold, hips=hips(1.485, -0.165), spine=(15, 17, -15), head=(8, 20, -4))), (1.0, hold)], loop=True,
        waves=(('sh', 0, 3.0, 1, 0),))
    release = clip('full', [
        (0, hold), (0.12, pose(stand, hips=hips(1.5, -0.04), turn=(-2, 0, 0), spine=(-8, 0, 0), head=(4, 0, 0), hood=0.8, hand=(0.72, -0.10, 0.58), palm=(0.4, 0.2, 1), spread=1, sh=(4, 0)), 'out'),
        (0.40, stand, 'io')])
    torn = clip('full', [
        (0, hold),
        (0.09, pose(stand, hips=hips(1.44, -0.14), turn=(-30, 0, 10), spine=(-34, -10, 10), head=(-40, 0, 0), hood=1, jaw=1, handL=(0.84, 0.30, 0.30), handR=(0.90, 0.20, 0.10), spread=1, sh=(20, -6)), 'out3'),
        (0.24, pose(stand, hips=hips(0.82, -0.20, 0.06), turn=(-10, 24, -24), spine=(30, 26, -20), head=(20, 16, -8), hood=0.2, jaw=0.4, handL=(0.60, -0.50, 0.48), handR=(0.80, -0.30, 0.0)), 'io'),
        (0.36, pose(stand, hips=hips(0.78, -0.08, -0.05), turn=(24, -16, 18), spine=(26, -18, 14), head=(14, -10, 4), hood=0.4, handL=(0.56, -0.66, 0.40), handR=(0.56, -0.70, 0.30)), 'io'),
        (0.50, pose(stand, hips=hips(1.10), turn=(10, 0, 0), spine=(8, 0, 0), head=(8, 0, 0), hood=0.6), 'io')])

    # On top of the hold: the arms give way against the chest, so that the hands stay where they lie.
    squeezed = pose(stand, spine=(5, 0, 0), head=(-4, 0, 0), sh=(6, -8), handL=(0.45, -0.78, -0.02), handR=(0.52, -0.59, 0.02), grip=0.55, hood=1, jaw=0.35)
    closing = pose(stand, spine=(12, -8, 4), handL=(0.45, -0.71, 0.03), handR=(0.69, -0.46, -0.02), hood=0.7)
    squeeze = clip('add', [(0, stand), (0.08, squeezed, 'out'), (0.18, pose(squeezed, spine=(4, 0, 0))), (0.50, stand, 'io')])
    bite = clip('add', [
        (0, stand), (0.11, pose(stand, spine=(-14, 6, 0), head=(-18, 6, 0), handL=(0.39, -0.71, 0.47), handR=(0.28, -0.74, 0.44), jaw=1, hood=1), 'out'), (0.18, pose(closing, head=(30, -14, 14), jaw=0.45), 'in'),
        (0.24, pose(closing, spine=(14, -8, 4), head=(34, -10, 18), jaw=0.25), 'out'), (0.29, pose(closing, head=(32, -18, 10), jaw=0.25)),
        (0.40, stand, 'io')], events=((0.18, 'release'),))
    return {'riptide_ride': riptide_ride, 'constrict_strike': strike, 'constrict_miss': miss, 'constrict_wind': wind, 'constrict_hold': holding, 'constrict_release': release,
            'constrict_torn': torn, 'constrict_squeeze': squeeze, 'constrict_bite': bite}


def ritual(stand, hips):
    """The censer stands in the core before her; every sigil is poured from it (VISUAL.md 8.1)."""
    over = pose(stand, hips=hips(1.15, -0.05), turn=(14, 0, 0), spine=(26, 8, 0), head=(16, 0, 0), hood=0.5, handR=(0.06, -0.58, 0.68), palmR=(-0.2, -1, 0.2), spreadR=0.8,
                handL=(0.44, -0.40, 0.56), palmL=(0, 0.8, 0.5), spreadL=0.6)
    high = pose(stand, hips=hips(1.6), turn=(-4, 0, 0), spine=(-20, 0, 0), head=(-8, 0, 0), hood=1, handR=(-0.10, 0.80, 0.40), wrR=(0, 30, 0), gripR=0.8, handL=(0.60, 0.30, 0.50), palmL=(0, 0.6, 1),
                spreadL=1, sh=(8, 0), jaw=0.3)
    setting = pose(over, hips=hips(0.92, -0.05), turn=(34, 0, 0), spine=(44, 6, 0), head=(34, 0, 0), handR=(-0.18, -0.86, 0.44), wrR=(0, 30, 0), gripR=0.7, spreadR=0, handL=(0.26, -0.80, 0.50))
    plant = clip('full', [
        (0, stand), (0.18, high, 'io'), (0.34, setting, 'in'), (0.46, pose(setting, hips=hips(0.95, -0.05), gripR=0.2, spreadR=0.4), 'out'),
        (0.82, pose(over, hips=hips(1.08, -0.05), spine=(34, 0, 0), handR=(0.60, -0.50, 0.40), handL=(0.66, -0.46, 0.36), palm=(0, -1, 0.1), head=(26, 0, 0), hood=0.8), 'io'),
        (1.2, over, 'io')], events=((0.34, 'land'),))
    idle = clip('full', [
        (0, over), (0.55, pose(over, hips=hips(1.16, -0.05, 0.02), turn=(14, 4, -3), spine=(25, 2, 5), handR=(0.14, -0.52, 0.70), head=(14, 6, 0))),
        (1.1, pose(over, hips=hips(1.14, -0.05), handR=(0.02, -0.50, 0.72), handL=(0.44, -0.36, 0.58), hood=0.7)),
        (1.6, pose(over, hips=hips(1.15, -0.05, -0.02), turn=(14, -4, 3), spine=(26, 12, -5), handR=(-0.02, -0.56, 0.70), head=(15, -6, 0))), (2.0, over)], loop=True)
    inscribe = clip('full', [
        (0, over), (0.10, pose(over, hips=hips(1.24, -0.05), spine=(12, -14, 0), head=(8, 0, 0), handR=(0.30, 0.10, 0.52), palmR=(0, 0.6, 0.6), gripR=0.6, spreadR=0, hood=0.9), 'out'),
        (0.20, pose(over, hips=hips(1.16, -0.02), spine=(28, 14, 0), handR=(-0.10, -0.16, 0.94), palmR=(-0.3, -0.7, 0.7), gripR=0.2, hood=1, jaw=0.3), 'in'),
        (0.29, pose(over, spine=(32, 20, 0), handR=(-0.22, -0.40, 0.84), palmR=(-0.3, -1, 0.3), hood=0.8), 'out'), (0.45, over, 'io')], events=((0.20, 'release'),))

    # Both palms lift something that does not want to rise.
    risen = pose(stand, hips=hips(1.36, -0.04), turn=(2, 0, 0), spine=(6, 0, 0), head=(-6, 0, 0), hood=0.9, handL=(0.44, -0.02, 0.62), handR=(0.44, 0.02, 0.62), palm=(-0.1, 1, 0.2), spread=1, sh=(8, 4),
                 jaw=0.3)
    gather = clip('full', [
        (0, risen), (0.55, pose(risen, hips=hips(1.44, -0.04, 0.015), spine=(1, 4, 3), handL=(0.42, 0.14, 0.62), handR=(0.44, 0.10, 0.62))),
        (1.0, pose(risen, hips=hips(1.40, -0.04), spine=(5, 0, 0), handL=(0.44, 0.06, 0.62), handR=(0.44, 0.06, 0.62))),
        (1.55, pose(risen, hips=hips(1.48, -0.04, -0.015), spine=(-2, -4, -3), hand=(0.42, 0.18, 0.62), jaw=0.6, hood=1)), (2.0, risen)],
        loop=True, waves=(('hand', 1, 0.012, 11, 0), ('spine', 1, 0.8, 9, 0.2)))
    strike = clip('full', [
        (0, risen), (0.19, pose(high, handR=(0.10, 0.94, -0.10), handL=(0.30, 0.90, 0.0), palm=(0, 0.3, 1), grip=0.2, spread=1, head=(-20, 0, 0), jaw=0.8), 'out'),
        (0.32, pose(over, hips=hips(0.98, 0.04), turn=(34, 0, 0), spine=(44, 0, 0), head=(4, 0, 0), hand=(0.24, -0.56, 0.78), palm=(0, -1, 0.3), spread=1, hood=1, jaw=1), 'in'),
        (0.41, pose(over, hips=hips(0.92, 0.0), turn=(36, 0, 0), spine=(48, 0, 0), head=(6, 0, 0), hand=(0.40, -0.76, 0.46), palm=(0, -1, 0.1), spread=1, hood=0.9, jaw=0.7), 'out'),
        (0.60, pose(over, hips=hips(1.02, -0.02), turn=(26, 0, 0), spine=(36, 0, 0), hand=(0.48, -0.66, 0.44), palm=(0, -1, 0.1), jaw=0.2))], events=((0.32, 'release'),))
    leave = clip('full', [
        (0, over), (0.20, pose(setting, hips=hips(1.0, -0.05), gripR=0.8), 'io'), (0.42, pose(stand, hips=hips(1.36), spine=(-14, 0, 0), handR=(0.10, -0.64, 0.50), gripR=0.7, hood=0.6), 'io'),
        (0.60, stand, 'io')])
    return {'ritual_plant': plant, 'ritual_idle': idle, 'ritual_inscribe': inscribe, 'ritual_gather': gather, 'ritual_strike': strike, 'ritual_leave': leave}
