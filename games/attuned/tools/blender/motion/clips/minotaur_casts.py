"""The minotaur's upper body: basic attacks, the three casts and the Bulwark. He carries no weapon; what he swings is an effect."""
from motion.keys import pose
from motion.pack import clip


def cast(keys, release):
    return clip('upper', keys, events=((release, 'release'),))


def casts(stand):
    lean = stand['spine'][0]

    # The right forearm swings back across the body to the outside, wrappings first.
    back_wind = pose(stand, spine=(lean + 4, 34, -6), head=(12, 0, 0), handR=(-0.52, -0.06, 0.48), elR=(0.7, 0.2, 0.7), handL=(0.56, -0.62, -0.16),
                     wrR=(10, 80, 0), gripR=0.9, shR=(16, 16))
    back_hit = pose(stand, spine=(lean + 6, -10, 2), head=(12, 0, 0), handR=(0.22, -0.04, 0.88), elR=(0.8, 0.2, 0.3), handL=(0.44, -0.62, 0.30),
                    wrR=(-6, 90, 0), gripR=1, shR=(10, 12), jaw=0.5)
    back_end = pose(stand, spine=(lean + 2, -38, 8), head=(10, 0, 0), handR=(0.90, 0.06, 0.18), elR=(0.4, -0.2, -0.8), handL=(0.28, -0.60, 0.48),
                    wrR=(-10, 90, 0), gripR=1, shR=(8, -8), jaw=0.6)
    backhand = [(0, stand), (0.045, back_wind, 'out'), (0.10, back_hit, 'in'), (0.155, back_end, 'out'),
                (0.21, pose(back_end, handR=(0.90, -0.02, 0.12), jaw=0.3)), (0.35, stand, 'io')]

    # The hoof is the legs' business; the whole trunk drives down on it with both fists.
    heave = pose(stand, spine=(lean - 24, 0, 0), head=(-10, 0, 0), hand=(0.52, -0.18, 0.40), el=(0.9, -0.1, -0.4), wr=(6, 70, 0), grip=1, sh=(26, 0), jaw=0.3)
    stamp_hit = pose(stand, spine=(lean + 26, 0, 0), head=(26, 0, 0), hand=(0.46, -0.86, 0.34), el=(0.9, -0.1, -0.4), wr=(10, 60, 0), grip=1, sh=(-14, 6), jaw=0.6)
    stamp = [(0, stand), (0.05, heave, 'out'), (0.10, stamp_hit, 'in'), (0.155, pose(stamp_hit, spine=(lean + 20, 0, 0), sh=(-6, 6), hand=(0.52, -0.82, 0.30)), 'out'),
             (0.35, stand, 'io')]

    # Hands stacked on a haft that does not exist: right above left.
    grasp = {'grip': 0.85, 'spread': 0}
    over = pose(stand, spine=(lean - 36, -14, 4), head=(-4, 0, 0), handR=(-0.06, 0.92, -0.04), handL=(-0.34, 0.78, 0.18), el=(0.9, 0.3, 0.3),
                aimR=(-0.2, 0.75, -0.6), aimL=(0.2, 0.75, -0.6), sh=(18, 0), jaw=0.3, **grasp)
    side = pose(stand, spine=(lean - 2, -44, 10), head=(6, 0, 0), handR=(0.66, -0.06, 0.16), handL=(-0.62, -0.18, 0.56), elL=(0.4, 0.1, 0.9),
                aimR=(0.85, 0.25, -0.4), aimL=(-0.85, 0.25, -0.4), sh=(8, 6), jaw=0.6, **grasp)
    front = pose(stand, spine=(lean + 8, 6, 0), head=(8, 0, 0), handR=(-0.06, -0.20, 0.90), handL=(-0.02, -0.34, 0.72),
                 aimR=(-0.05, 0.1, 1), aimL=(0.05, 0.1, 1), sh=(2, 14), jaw=0.9, **grasp)
    through = pose(stand, spine=(lean + 8, 46, -10), head=(8, 0, 0), handR=(-0.66, -0.16, 0.54), handL=(0.60, -0.22, 0.20), elR=(0.4, 0.1, 0.9),
                   aimR=(-0.95, 0.1, -0.25), aimL=(0.95, 0.1, -0.25), sh=(4, 6), jaw=0.7, **grasp)
    cleave = [(0, stand), (0.18, over, 'out'), (0.23, pose(over, spine=(lean - 38, -20, 5))), (0.30, side, 'in'), (0.39, front, 'lin'), (0.48, through, 'lin'),
              (0.55, pose(through, spine=(lean + 10, 52, -11), handR=(-0.68, -0.26, 0.46), jaw=0.4), 'out'), (0.70, stand, 'io')]

    # Rears back with a furnace in his chest, then bellows downwards and outwards.
    rear = pose(stand, spine=(lean - 44, 0, 0), head=(-42, 0, 0), hand=(0.66, -0.34, -0.30), el=(0.6, -0.4, -0.7), palm=(0.2, 0.2, 1), grip=0.75, sh=(10, -16),
                jaw=0.4, ears=(40, 10))
    bellow = pose(stand, spine=(lean + 14, 0, 0), head=(-4, 0, 0), hand=(0.70, -0.52, 0.34), el=(0.9, 0.0, -0.5), palm=(0, -0.2, 1), grip=0.7, sh=(6, 6),
                  jaw=1, ears=(50, 14))
    roar = [(0, stand), (0.08, pose(stand, spine=(lean + 10, 0, 0), head=(24, 0, 0), hand=(0.40, -0.80, 0.34), grip=0.7), 'out'), (0.21, rear, 'io'),
            (0.27, pose(rear, spine=(lean - 40, 0, 0), jaw=0.8)), (0.36, bellow, 'in'), (0.42, pose(bellow, spine=(lean + 18, 0, 0), head=(-2, 0, 0)), 'out'),
            (0.50, pose(bellow, head=(-6, 9, 3), spine=(lean + 13, 2, 0))), (0.57, pose(bellow, head=(-6, -9, -3), spine=(lean + 13, -2, 0))),
            (0.65, pose(bellow, head=(-3, 4, 1), jaw=0.8)), (0.90, stand, 'io')]

    scoop = pose(stand, spine=(lean + 40, 0, 0), head=(16, 0, 0), hand=(0.02, -0.96, 0.30), palm=(-0.2, 0.9, 0.5), grip=0.35, spread=0.5, sh=(-14, 12), jaw=0.2)
    load = pose(stand, spine=(lean + 20, 0, 0), head=(12, 0, 0), hand=(-0.14, -0.50, 0.62), palm=(-0.2, 1, 0.1), grip=0.3, spread=0.6, sh=(0, 12), jaw=0.3)
    toss = pose(stand, spine=(lean - 24, 0, 0), head=(-18, 0, 0), hand=(0.04, 0.52, 0.80), palm=(-0.1, 0.6, -0.8), grip=0.05, spread=1, sh=(14, 8), jaw=0.9)
    slag = [(0, stand), (0.13, scoop, 'io'), (0.17, pose(scoop, spine=(lean + 41, 0, 0), grip=0.6)), (0.24, load, 'in'), (0.30, pose(toss, spine=(lean - 8, 0, 0), hand=(0.0, 0.14, 0.94)), 'lin'),
            (0.37, toss, 'out'), (0.50, pose(toss, hand=(0.12, 0.62, 0.66), spine=(lean - 20, 0, 0), jaw=0.5)), (0.80, stand, 'io')]

    # The wrapped left forearm lies across before him as if a shield hung on it.
    wall = pose(stand, spine=(lean + 6, -26, 4), head=(14, 0, 0), handL=(-0.40, -0.02, 0.66), elL=(1, -0.45, 0.35), palmL=(0, -0.35, -1), gripL=1, shL=(10, 20),
                handR=(0.46, -0.66, -0.22), gripR=1, jaw=0.2, ears=(30, 6))
    return {
        'basic_1': cast(backhand, 0.10), 'basic_2': cast(stamp, 0.10),
        'maul_cleave': cast(cleave, 0.30), 'kiln_roar': cast(roar, 0.25), 'slag_heave': cast(slag, 0.30),
        'bulwark_raise': cast([(0, stand), (0.08, wall, 'out')], 0.08),
        'bulwark_hold': clip('upper', [
            (0, wall), (0.6, pose(wall, spine=(lean + 9, -25, 4), handL=(-0.39, -0.05, 0.62), jaw=0.3)), (1.2, wall)],
            loop=True, waves=(('hand', 2, 0.006, 13, 0), ('sh', 0, 1.5, 2, 0))),
        'ward_hold': clip('upper', [
            (0, pose(stand, spine=(lean + 6, 10, 0), head=(22, 0, 0), handL=(0.40, -0.46, 0.52), palmL=(0, 0.1, 1), gripL=0.1, spreadL=0.8,
                     handR=(0.46, -0.70, 0.30), palmR=(0, -0.3, 1), gripR=0.3, sh=(0, 8), ears=(20, 4))),
            (0.5, pose(stand, spine=(lean + 9, 10, 0), head=(23, 0, 0), handL=(0.40, -0.48, 0.49), palmL=(0, 0.1, 1), gripL=0.1, spreadL=0.8,
                       handR=(0.46, -0.71, 0.28), palmR=(0, -0.3, 1), gripR=0.3, sh=(2, 8), ears=(20, 4))),
            (1.0, pose(stand, spine=(lean + 6, 10, 0), head=(22, 0, 0), handL=(0.40, -0.46, 0.52), palmL=(0, 0.1, 1), gripL=0.1, spreadL=0.8,
                       handR=(0.46, -0.70, 0.30), palmR=(0, -0.3, 1), gripR=0.3, sh=(0, 8), ears=(20, 4)))], loop=True)}
