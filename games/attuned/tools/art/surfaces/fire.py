"""vfx-flame: tongues of fire in six flat colours, each made of strokes that run along a bent axis."""
import numpy as np

from engine import Canvas, draw, lay, vary
from shapes import ramp
from sprites import CELL, sheet, Spine

FIRE = ramp('#E2451B', '#F26A22', '#FF9A2E', '#FFC24A', '#FFE08A', '#FFF6DA')
# colour, count, first and last start, length, share of the width, outward flick, stroke width
LAYERS = ((FIRE[0], 22, (.04, .74), (.26, .50), 1.0, 58, 44), (FIRE[1], 26, (.02, .70), (.26, .46), .92, 44, 46),
          (FIRE[2], 28, (.0, .62), (.26, .44), .78, 26, 46), (FIRE[3], 22, (.0, .46), (.26, .42), .62, 14, 42),
          (FIRE[4], 16, (.0, .32), (.24, .38), .48, 6, 38), (FIRE[5], 11, (.0, .16), (.20, .32), .36, 2, 34))


def licks(cv, spine, rng, count, u0, reach, v0, flick, width, colour, close=0.55):
    """Tongues that start inside the body, run along it and end in points that turn outwards by up to `flick` pixels."""
    a = np.sort(rng.uniform(*u0, count))[::-1]
    v = np.where(np.arange(count) % 2, 1, -1) * rng.uniform(0.1, 1, count) * v0
    q = np.linspace(0, 1, 10)
    U = a[:, None] + rng.uniform(*reach, count)[:, None] * q
    X, Y = spine.at(U, v[:, None] * (1 - close * q))
    out = (np.sign(v) * rng.uniform(0.3, 1, count) * flick * np.abs(v) + rng.normal(0, 5, count))[:, None] * (q ** 2.4)
    dx, dy = np.gradient(X, axis=1), np.gradient(Y, axis=1)
    norm = np.hypot(dx, dy)
    X, Y = X - dy / norm * out, Y + dx / norm * out
    w = width * rng.uniform(0.6, 1.2, count) * np.interp(a, [0, 1], [1.1, 0.5])
    draw(cv, X, Y, w, vary(np.repeat(colour[None], count, 0), rng, 0.03), profile='tear', rag=0, streak=0.09, wob=0.14, pitch=1.7, rng=rng)


def flame(rng, spines, scale=1.0):
    """All spines share each layer, so that several tongues grow out of one body."""
    cv = Canvas(CELL)
    for colour, count, u0, reach, v0, flick, width in LAYERS:
        for s in spines:
            licks(cv, s, rng, count, u0, reach, v0, flick * scale, width * scale, colour)
    return cv


def slivers(cv, rng, places):
    """Loose shreds that have left the flame."""
    x, y, a, size = np.array(places, float).T
    lay(cv, x, y, a, size, size * 0.3, vary(FIRE[[1, 0, 1, 2]][np.arange(len(x)) % 4], rng), profile='tear', curve=0.5, rag=0, rng=rng)


def flame_feather(rng):
    """One long plume as on the firebird's wing: barbs of flame along a bent quill, red at the ends."""
    cv = Canvas(CELL)
    s = Spine([(140, 474), (184, 340), (274, 190), (388, 72)], ([0, .1, .4, .75, 1], [14, 40, 58, 40, 6]))
    for colour, count, spread, reach, width, last in ((FIRE[0], 30, 1.25, (.20, .36), 30, .80), (FIRE[1], 32, 1.0, (.20, .34), 32, .74),
                                                      (FIRE[2], 32, .76, (.20, .32), 32, .62), (FIRE[3], 24, .52, (.20, .30), 27, .44)):
        a = np.linspace(last, 0, count) + rng.uniform(-0.02, 0.02, count)
        side = np.where(np.arange(count) % 2, 1, -1) * rng.uniform(0.6, 1.2, count)
        q = np.linspace(0, 1, 9)
        U = a[:, None] + rng.uniform(*reach, count)[:, None] * q
        V = (side * spread)[:, None] * (np.sin(q * np.pi * 0.55) + 0.25 * q ** 3)
        X, Y = s.at(U, V)
        draw(cv, X, Y, width * rng.uniform(0.7, 1.15, count) * np.interp(a, [0, 1], [1, .6]), vary(np.repeat(colour[None], count, 0), rng, 0.03),
             profile='tear', rag=0, streak=0.1, wob=0.12, pitch=1.7, rng=rng)
    licks(cv, s, rng, 10, (0, .2), (.2, .34), .3, 0, 24, FIRE[4])
    licks(cv, s, rng, 6, (0, .08), (.16, .26), .2, 0, 20, FIRE[5])
    return cv


def vfx_flame():
    rng = np.random.default_rng(41)
    tall = flame(rng, [Spine([(256, 468), (236, 350), (272, 220), (252, 104)], ([0, .1, .32, .7, 1], [30, 74, 70, 34, 6]))])
    slivers(tall, rng, [(300, 92, -1.3, 44), (206, 130, -1.7, 30)])
    curled = flame(rng, [Spine([(196, 470), (164, 330), (238, 196), (384, 146)], ([0, .1, .32, .7, 1], [30, 68, 64, 34, 6]))], 0.95)
    slivers(curled, rng, [(440, 176, 0.5, 40), (330, 92, -0.5, 30)])
    split = flame(rng, [Spine([(258, 470), (256, 420), (257, 370), (262, 300)], ([0, .2, .5, 1], [50, 84, 70, 10])),
                        Spine([(268, 468), (308, 390), (318, 300), (362, 208)], ([0, .15, .4, .75, 1], [50, 62, 46, 24, 5])),
                        Spine([(246, 468), (208, 390), (206, 320), (160, 246)], ([0, .15, .4, .75, 1], [50, 62, 46, 24, 5]))], 0.72)
    slivers(split, rng, [(268, 226, -1.5, 34), (398, 156, -1.2, 26)])
    return sheet([c.down() for c in (tall, curled, split, flame_feather(rng))])
