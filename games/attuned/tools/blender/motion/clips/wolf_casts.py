"""The wolf's gestures: basic attacks, casts and wards (upper body), and the five shifts (additive)."""
from motion.keys import mirror, pose
from motion.pack import clip


def cast(keys, release, **options):
    return clip('upper', keys, events=((release, 'release'),), **options)


def casts(stand):
    lean = stand['spine'][0]

    swipe_wind = pose(stand, spine=(lean - 10, -34, 6), head=(0, -4, 0), sh=(6, 0), handR=(0.70, 0.42, -0.22), handL=(0.30, -0.52, 0.52),
                      palmR=(-0.2, -0.3, 1), spreadR=1, jaw=0.35)
    swipe_hit = pose(stand, spine=(lean + 8, 12, -2), head=(4, 0, 0), handR=(0.18, -0.02, 0.94), handL=(0.50, -0.66, 0.08),
                     palmR=(-0.7, -0.5, 0.5), spreadR=1, jaw=0.55)
    swipe_end = pose(stand, spine=(lean + 12, 36, -8), head=(6, 2, 0), handR=(-0.52, -0.52, 0.62), handL=(0.58, -0.68, -0.14),
                     palmR=(-0.6, -0.5, -0.4), spreadR=0.6, jaw=0.3)
    basic = [(0, stand), (0.05, swipe_wind, 'out'), (0.10, swipe_hit, 'in'), (0.155, swipe_end, 'out'),
             (0.21, pose(swipe_end, handR=(-0.56, -0.60, 0.54))), (0.35, stand, 'io')]

    both_low = pose(stand, spine=(lean + 24, 0, 0), head=(10, 0, 0), hand=(0.02, -0.92, 0.42), wr=(20, 20, 0), grip=0.5, sh=(-6, 10))
    high = pose(stand, spine=(lean - 34, -14, 0), head=(-14, 0, 0), handR=(0.02, 0.88, -0.36), handL=(0.10, 0.80, 0.10), grip=0.4,
                jaw=0.5, wr=(-30, 40, 0))
    throw = [
        (0, stand), (0.11, both_low, 'out'), (0.215, high, 'io'),
        (0.30, pose(stand, spine=(lean + 16, 16, 0), head=(4, 0, 0), handR=(0.02, 0.38, 0.90), handL=(0.44, -0.30, 0.40), wr=(10, 60, 0),
                    grip=0.05, spread=1, jaw=0.9), 'in'),
        (0.38, pose(stand, spine=(lean + 34, 30, -4), head=(12, 0, 0), handR=(-0.22, -0.52, 0.80), handL=(0.62, -0.58, -0.26), wr=(30, 60, 0),
                    grip=0.15, spread=1, jaw=0.6), 'out'),
        (0.47, pose(stand, spine=(lean + 32, 30, -4), head=(10, 0, 0), handR=(-0.24, -0.62, 0.74), handL=(0.60, -0.62, -0.26), wr=(30, 60, 0),
                    grip=0.2, spread=0.6)),
        (0.70, stand, 'io')]

    flick = [
        (0, stand),
        (0.065, pose(stand, spine=(lean - 2, 26, -4), head=(2, 2, 0), handR=(-0.40, 0.02, 0.40), handL=(0.50, -0.62, -0.10),
                     elR=(0.9, 0.2, 0.3), wr=(40, 60, 0), gripR=0.55, shR=(8, 8)), 'out'),
        (0.12, pose(stand, spine=(lean + 4, -16, 2), head=(3, 0, 0), handR=(0.16, 0.14, 0.97), handL=(0.56, -0.62, -0.22),
                    elR=(0.8, -0.3, 0.0), wr=(-26, 60, 0), gripR=0.0, spreadR=0.7, shR=(4, 14), jaw=0.45), 'in'),
        (0.175, pose(stand, spine=(lean + 3, -26, 3), head=(3, 0, 0), handR=(0.42, 0.20, 0.88), handL=(0.56, -0.62, -0.22),
                     elR=(0.8, -0.3, 0.0), wr=(-34, 60, 0), gripR=0.0, spreadR=1, shR=(4, 10), jaw=0.45), 'out'),
        (0.25, pose(stand, spine=(lean + 3, -25, 3), head=(3, 0, 0), handR=(0.44, 0.14, 0.87), handL=(0.55, -0.64, -0.18),
                    elR=(0.8, -0.3, 0.0), wr=(-28, 60, 0), gripR=0.05, spreadR=0.9)),
        (0.40, stand, 'io')]

    sweep = [
        (0, stand),
        (0.10, pose(stand, spine=(lean + 20, 0, 0), head=(14, 0, 0), handL=(-0.34, -0.34, 0.56), handR=(-0.40, -0.48, 0.50),
                    palm=(-0.9, 0, -0.4), grip=0.4, sh=(10, 14)), 'out'),
        (0.18, pose(stand, spine=(lean + 10, 0, 0), head=(2, 0, 0), hand=(0.50, -0.56, 0.72), palm=(0.3, -0.4, 0.9), grip=0, spread=1,
                    sh=(0, 6), jaw=0.7), 'in'),
        (0.25, pose(stand, spine=(lean - 14, 0, 0), head=(-6, 0, 0), hand=(0.96, -0.46, 0.14), palm=(0.2, -0.3, 0.9), grip=0, spread=1,
                    sh=(-2, -14), jaw=0.7), 'out'),
        (0.35, pose(stand, spine=(lean - 13, 0, 0), head=(-5, 0, 0), hand=(0.95, -0.52, 0.10), palm=(0.2, -0.3, 0.9), grip=0, spread=1,
                    sh=(-4, -14), jaw=0.5)),
        (0.50, stand, 'io')]

    whip = [
        (0, stand),
        (0.09, pose(stand, spine=(lean - 16, -44, 8), head=(0, -6, 0), handR=(0.72, 0.52, -0.52), handL=(0.18, -0.42, 0.66), wr=(-20, 30, 0),
                    grip=0.6, shR=(8, -10), jaw=0.4), 'out'),
        (0.15, pose(stand, spine=(lean - 2, -18, 4), head=(2, 0, 0), handR=(0.84, 0.34, 0.34), handL=(0.40, -0.56, 0.36), wr=(-10, 30, 0),
                    grip=0.6, jaw=0.6), 'in'),
        (0.23, pose(stand, spine=(lean + 10, 20, -2), head=(4, 0, 0), handR=(0.10, 0.02, 0.98), handL=(0.58, -0.62, -0.16), wr=(20, 50, 0),
                    grip=0.6, jaw=0.8), 'lin'),
        (0.31, pose(stand, spine=(lean + 12, 44, -8), head=(6, 0, 0), handR=(-0.62, -0.14, 0.62), handL=(0.66, -0.58, -0.30), wr=(34, 50, 0),
                    grip=0.6, jaw=0.5), 'out'),
        (0.37, pose(stand, spine=(lean + 12, 44, -8), head=(6, 0, 0), handR=(-0.62, -0.24, 0.58), handL=(0.64, -0.60, -0.28), wr=(30, 50, 0),
                    grip=0.5)),
        (0.50, stand, 'io')]

    clap = [
        (0, stand),
        (0.105, pose(stand, spine=(lean - 16, 0, 0), head=(-10, 0, 0), hand=(0.94, 0.06, -0.22), palm=(-0.4, 0.2, 0.9), grip=0, spread=1,
                     jaw=0.3, sh=(4, -12)), 'out'),
        (0.20, pose(stand, spine=(lean - 26, 0, 0), head=(-24, 0, 0), hand=(-0.43, 0.84, 0.16), palm=(-1, 0, 0), grip=0, spread=0.4,
                    jaw=0.9), 'in3'),
        (0.255, pose(stand, spine=(lean - 14, 0, 0), head=(-14, 0, 0), hand=(-0.40, 0.80, 0.24), palm=(-1, 0, 0), grip=0, spread=0.6,
                     jaw=1)),
        (0.36, pose(stand, spine=(lean - 4, 0, 0), head=(0, 0, 0), hand=(0.84, 0.18, 0.40), palm=(0.4, 0.1, 0.9), grip=0, spread=1,
                    jaw=0.6), 'out'),
        (0.60, stand, 'io')]

    push = [
        (0, stand),
        (0.14, pose(stand, spine=(lean - 18, 0, 0), head=(6, 0, 0), handL=(-0.16, -0.40, 0.18), handR=(-0.16, -0.40, 0.18), el=(0.9, -0.3, -0.5),
                    palm=(-0.8, 0.1, 0.5), grip=0.3, spread=0.6, sh=(10, -10)), 'out'),
        (0.25, pose(stand, spine=(lean + 16, 0, 0), head=(2, 0, 0), hand=(-0.04, 0.10, 0.96), el=(0.95, -0.1, 0), palm=(-0.1, 0.05, 1),
                    grip=0, spread=1, sh=(0, 16), jaw=0.7), 'in3'),
        (0.31, pose(stand, spine=(lean + 20, 0, 0), head=(3, 0, 0), hand=(0.0, 0.10, 0.98), el=(0.95, -0.1, 0), palm=(-0.05, 0.05, 1),
                    grip=0, spread=1, sh=(0, 18), jaw=0.6), 'out'),
        (0.40, pose(stand, spine=(lean + 17, 0, 0), head=(3, 0, 0), hand=(0.02, 0.04, 0.95), el=(0.95, -0.1, 0), palm=(-0.05, 0.05, 1),
                    grip=0, spread=0.9, sh=(0, 14), jaw=0.3)),
        (0.60, stand, 'io')]

    ring = pose(stand, spine=(lean - 16, -8, 0), head=(-16, -6, 0), handL=(0.60, -0.56, 0.20), gripR=0.1, spreadR=0.8, wrR=(-10, 20, 0))
    circle = [
        (0, stand),
        (0.055, pose(ring, handR=(0.62, 0.62, 0.10), spine=(lean - 12, -14, 4)), 'out'),
        (0.10, pose(ring, handR=(0.05, 0.80, 0.52), spine=(lean - 10, -2, 0)), 'flow'),
        (0.15, pose(ring, handR=(-0.42, 0.86, 0.10), spine=(lean - 16, 6, -4)), 'flow'),
        (0.20, pose(ring, handR=(-0.04, 0.92, -0.30), spine=(lean - 22, -2, 0), jaw=0.3), 'flow'),
        (0.26, pose(ring, handR=(0.42, 0.86, 0.02), spine=(lean - 20, -12, 2), spreadR=1, jaw=0.5), 'flow'),
        (0.36, pose(ring, handR=(0.30, 0.92, 0.12), spine=(lean - 18, -10, 2), spreadR=1, jaw=0.3), 'flow'),
        (0.60, stand, 'io')]

    rake = [
        (0, stand),
        (0.12, pose(stand, spine=(lean + 30, -22, 4), head=(10, 0, 0), handR=(0.30, -0.94, -0.10), handL=(0.60, -0.50, 0.30), palmR=(-0.2, 0.2, 1),
                    grip=0.3, spread=0.6, shR=(-12, 0), jaw=0.3), 'out'),
        (0.18, pose(stand, spine=(lean + 26, -6, 2), head=(6, 0, 0), handR=(0.10, -0.80, 0.56), handL=(0.60, -0.54, 0.10), palmR=(0, 0.8, 0.6),
                    grip=0.25, spread=1, jaw=0.6), 'in'),
        (0.25, pose(stand, spine=(lean - 2, 14, 0), head=(0, 0, 0), handR=(0.02, 0.18, 0.96), handL=(0.62, -0.58, -0.18), palmR=(0, 1, -0.2),
                    grip=0.2, spread=1, jaw=0.9), 'lin'),
        (0.33, pose(stand, spine=(lean - 18, 20, -2), head=(-8, 0, 0), handR=(0.06, 0.72, 0.66), handL=(0.62, -0.58, -0.24), palmR=(0, 0.5, -1),
                    grip=0.3, spread=1, jaw=0.8), 'out'),
        (0.46, pose(stand, spine=(lean - 16, 18, -2), head=(-6, 0, 0), handR=(0.08, 0.68, 0.66), handL=(0.60, -0.60, -0.20), palmR=(0, 0.5, -1),
                    wrR=(8, -60, 0), grip=0.4, spread=1, jaw=0.4)),
        (0.57, pose(stand, spine=(lean - 6, 8, 0), head=(0, 0, 0), handR=(0.24, 0.10, 0.76), handL=(0.54, -0.68, -0.06), wrR=(8, -60, 0),   # back the way it came
                    grip=0.25, spread=0.7), 'io'),
        (0.70, stand, 'io')]

    lift = [
        (0, stand),
        (0.13, pose(stand, spine=(lean + 20, -8, 0), head=(8, 0, 0), handR=(0.10, -0.80, 0.46), handL=(0.56, -0.66, 0.0), palmR=(0, 1, 0.1),
                    gripR=0.25, spreadR=0.8, shR=(-8, 6)), 'out'),
        (0.22, pose(stand, spine=(lean + 14, -4, 0), head=(4, 0, 0), handR=(0.10, -0.40, 0.76), handL=(0.60, -0.62, -0.10), palmR=(0, 1, 0.1),
                    gripR=0.15, spreadR=1, jaw=0.4), 'in'),
        (0.33, pose(stand, spine=(lean - 14, 6, 0), head=(-10, 0, 0), handR=(0.10, 0.46, 0.80), handL=(0.66, -0.58, -0.16), palmR=(0, 1, 0.1),
                    gripR=0.1, spreadR=1, jaw=0.6, shR=(8, 4)), 'out'),
        (0.48, pose(stand, spine=(lean - 12, 6, 0), head=(-8, 0, 0), handR=(0.12, 0.40, 0.82), handL=(0.64, -0.60, -0.14), palmR=(0, 1, 0.1),
                    gripR=0.15, spreadR=1, jaw=0.2, shR=(4, 4))),
        (0.70, stand, 'io')]

    shove = [
        (0, stand),
        (0.085, pose(stand, spine=(lean - 8, -36, 4), head=(2, 0, 0), handR=(0.36, -0.12, -0.10), handL=(0.16, -0.36, 0.70), elR=(0.6, -0.3, -0.8),
                     palmR=(0, 0.1, 1), spreadR=0.8, gripR=0.1), 'out'),
        (0.15, pose(stand, spine=(lean + 14, 24, 0), head=(3, 0, 0), handR=(-0.02, 0.0, 0.98), handL=(0.54, -0.62, -0.10), elR=(0.7, -0.6, 0),
                    palmR=(0, 0.05, 1), spreadR=1, gripR=0, shR=(0, 18), jaw=0.8), 'in'),
        (0.24, pose(stand, spine=(lean + 16, 28, 0), head=(3, 0, 0), handR=(-0.04, -0.02, 0.98), handL=(0.56, -0.62, -0.16), elR=(0.7, -0.6, 0),
                    palmR=(0, 0.05, 1), spreadR=1, gripR=0, shR=(0, 18), jaw=0.5)),
        (0.40, stand, 'io')]

    pull = [
        (0, stand),
        (0.11, pose(stand, spine=(lean + 10, 22, 0), head=(2, 0, 0), handR=(0.02, 0.14, 0.98), handL=(0.50, -0.62, 0.0), wrR=(-10, 80, 0),
                    gripR=0.0, spreadR=1, shR=(0, 18), jaw=0.3), 'out'),
        (0.17, pose(stand, spine=(lean + 10, 20, 0), head=(2, 0, 0), handR=(0.02, 0.12, 0.96), handL=(0.50, -0.62, 0.0), wrR=(14, 60, 0),
                    gripR=1, spreadR=0, shR=(0, 18), jaw=0.2)),
        (0.25, pose(stand, spine=(lean - 14, -26, 4), head=(6, 0, 0), handR=(0.24, -0.34, 0.16), handL=(0.30, -0.36, 0.62), wrR=(20, -10, 0),
                    gripR=1, spreadR=0, shR=(4, -10), jaw=0.7), 'in'),
        (0.37, pose(stand, spine=(lean - 12, -30, 5), head=(8, 0, 0), handR=(0.26, -0.40, 0.10), handL=(0.30, -0.40, 0.60), wrR=(20, -10, 0),
                    gripR=1, spreadR=0, shR=(2, -10), jaw=0.4)),
        (0.60, stand, 'io')]

    beam = pose(stand, spine=(lean + 4, 0, 0), head=(4, 0, 0), handL=(-0.20, -0.10, 0.74), handR=(-0.24, -0.52, 0.66), elL=(1, 0.1, 0), elR=(1, -0.5, -0.1),
                palmL=(-0.3, -0.7, 0.6), palmR=(-0.2, 0.8, 0.6), grip=0.18, spread=0.9, sh=(4, 10), jaw=0.45, ears=(24, 4))
    beam_hold = clip('upper', [
        (0, beam), (0.27, pose(beam, spine=(lean + 1, 1.5, 0), handL=(-0.18, -0.07, 0.69), handR=(-0.22, -0.54, 0.61))),
        (0.5, pose(beam, spine=(lean + 5, 0, 0), jaw=0.55)),
        (0.77, pose(beam, spine=(lean + 2, -1.5, 0), handL=(-0.18, -0.08, 0.70), handR=(-0.22, -0.55, 0.62))), (1.0, beam)],
        loop=True, rate=30, waves=(('hand', 0, 0.008, 6, 0), ('hand', 1, 0.008, 5, 0.3)))

    guard = pose(stand, spine=(lean + 8, -12, 0), head=(16, 0, 0), handR=(0.02, -0.14, 0.80), palmR=(-0.15, 0.1, 1), gripR=0.05, spreadR=1,
                 handL=(0.32, -0.42, 0.62), palmL=(0.1, 0.0, 1), gripL=0.05, spreadL=1, sh=(4, 6), ears=(18, 4))
    ward_hold = clip('upper', [
        (0, guard), (0.5, pose(guard, spine=(lean + 11, -12, 0), handR=(0.02, -0.17, 0.77), handL=(0.33, -0.44, 0.59))), (1.0, guard)], loop=True)

    return {
        'basic_1': cast(basic, 0.10),
        'basic_2': cast([(t, mirror(p), *e) for t, p, *e in basic], 0.10),
        'throw_overarm': cast(throw, 0.30), 'flick': cast(flick, 0.12), 'sweep_low': cast(sweep, 0.18), 'whip': cast(whip, 0.15),
        'clap_overhead': cast(clap, 0.20), 'push_both': cast(push, 0.25), 'circle_overhead': cast(circle, 0.20),
        'stomp_rake': cast(rake, 0.25), 'lift_palm': cast(lift, 0.30), 'shove': cast(shove, 0.15), 'fist_pull': cast(pull, 0.25),
        'beam_hold': beam_hold, 'ward_hold': ward_hold}


def shifts(stand):
    """0.10 drain, 0.25 ready, 0.55 settle (VISUAL.md 5.3). Each gesture has a silhouette of its own."""
    lean = stand['spine'][0]
    ready = ((0.25, 'release'),)

    crossed = pose(stand, spine=(lean + 14, 0, 0), head=(18, 0, 0), handL=(-0.44, -0.22, 0.46), handR=(-0.48, -0.36, 0.42), wr=(20, 20, 0),
                   grip=0.6, sh=(12, 16))
    wide = pose(stand, spine=(lean - 20, 0, 0), head=(-4, 0, 0), hand=(0.88, -0.56, 0.20), wr=(-24, 60, 0), grip=0, spread=1, sh=(-4, -14),
                jaw=0.5, ears=(20, 10))
    frost = [(0, stand), (0.085, crossed, 'out'), (0.165, wide, 'in'), (0.27, wide, 'hold'),
             (0.50, pose(wide, hand=(0.84, -0.60, 0.18), spine=(lean - 14, 0, 0), jaw=0.2)), (0.70, stand, 'io')]

    roar = pose(stand, spine=(lean - 40, 8, 0), head=(-52, 6, 0), handR=(0.02, 0.98, 0.10), handL=(0.66, -0.56, -0.30), wrR=(0, 0, 0), gripR=1,
                gripL=0.05, spreadL=1, sh=(8, -10), jaw=1, ears=(40, 10))
    fire = [
        (0, stand),
        (0.085, pose(stand, spine=(lean + 18, -22, 6), head=(20, -4, 0), handR=(0.30, -0.72, -0.22), handL=(0.30, -0.60, 0.44), gripR=1, gripL=0.5,
                     shR=(-14, -6)), 'out'),
        (0.15, pose(stand, spine=(lean - 6, -4, 2), head=(-6, 0, 0), handR=(-0.08, 0.10, 0.60), handL=(0.50, -0.60, 0.10), gripR=1, jaw=0.4), 'in'),
        (0.22, roar, 'out'), (0.28, pose(roar, handR=(0.04, 1.0, 0.06), gripR=0.9)),
        (0.36, pose(roar, handR=(0.18, 0.92, 0.18), gripR=0.05, spreadR=1), 'out'),
        (0.54, pose(roar, spine=(lean - 32, 6, 0), head=(-42, 4, 0), handR=(0.44, 0.56, 0.40), wrR=(-10, 0, 0), gripR=0.2, spreadR=1, jaw=0.7)),
        (0.70, stand, 'io')]

    sky = pose(stand, spine=(lean - 26, -16, 12), head=(-30, -10, 0), handR=(0.04, 1.0, 0.0), wrR=(0, 0, 0), gripR=0.05, spreadR=1,
               handL=(0.52, -0.80, -0.06), sh=(10, 0), jaw=0.3, ears=(-6, 0))
    storm = [
        (0, stand), (0.07, sky, 'out3'), (0.135, sky, 'hold'),
        (0.185, pose(stand, spine=(lean + 6, 10, -4), head=(4, 0, 0), handR=(0.16, 0.30, 0.94), handL=(0.60, -0.60, -0.16), wrR=(10, 60, 0), gripR=0,
                     spreadR=1, jaw=0.9), 'in'),
        (0.24, pose(stand, spine=(lean + 26, 34, -10), head=(8, 0, 0), handR=(-0.40, -0.80, 0.34), handL=(0.70, -0.44, -0.40), wrR=(20, 60, 0), gripR=0.1,
                    spreadR=1, jaw=0.8), 'out'),
        (0.46, pose(stand, spine=(lean + 22, 30, -8), head=(6, 0, 0), handR=(-0.38, -0.84, 0.28), handL=(0.68, -0.50, -0.36), wrR=(20, 60, 0), gripR=0.2,
                    spreadR=0.8, jaw=0.3)),
        (0.70, stand, 'io')]

    together = pose(stand, spine=(lean + 22, 0, 0), head=(26, 0, 0), hand=(-0.32, -0.30, 0.52), el=(1, 0.1, 0), wr=(6, 90, 0), grip=1, sh=(26, 14),
                    jaw=0.3, ears=(30, 0))
    stone = [
        (0, stand),
        (0.10, pose(stand, spine=(lean + 10, 0, 0), head=(20, 0, 0), hand=(0.70, -0.10, 0.36), el=(0.6, -0.8, -0.2), wr=(0, 60, 0), grip=1, sh=(28, -6)), 'out'),
        (0.18, together, 'in3'),
        (0.215, pose(together, hand=(-0.24, -0.29, 0.54), spine=(lean + 18, 0, 0)), 'out'), (0.27, together, 'io'),
        (0.40, pose(together, sh=(22, 14))),
        (0.55, pose(stand, spine=(lean + 6, 0, 0), head=(10, 0, 0), hand=(0.70, -0.70, 0.30), el=(0.7, -0.3, -0.6), wr=(-30, 90, 0), grip=0.05, spread=1,
                    sh=(0, 0)), 'io'),
        (0.70, stand, 'io')]

    lifted = pose(stand, spine=(lean - 2, 14, 0), head=(4, 2, 0), handR=(-0.36, 0.24, 0.62), elR=(0.8, -0.6, 0.1), palmR=(-0.1, 0.1, -1), gripR=0, spreadR=1,
                  handL=(0.66, -0.52, -0.40), palmL=(0, 0.2, -1), spreadL=0.8, sh=(4, 0))
    void = [
        (0, stand), (0.11, lifted, 'out'), (0.17, pose(lifted, handR=(-0.36, 0.28, 0.66))),
        (0.225, pose(lifted, handR=(-0.36, 0.20, 0.54), gripR=1, spreadR=0, head=(12, 4, 0), spine=(lean + 6, 18, 0)), 'in'),
        (0.50, pose(lifted, handR=(-0.36, 0.10, 0.46), gripR=1, spreadR=0, head=(24, 6, 0), spine=(lean + 14, 20, 0), handL=(0.62, -0.60, -0.36))),
        (0.70, stand, 'io')]
    return {f'shift_{name}': clip('add', keys, events=ready)
            for name, keys in (('frost', frost), ('fire', fire), ('storm', storm), ('stone', stone), ('void', void))}
