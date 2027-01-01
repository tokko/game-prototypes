"""vfx-smoke: steam, rolling smoke, a burst of dust and low mist.

Two things are painted at once with the same strokes: the grey of the smoke and how dense it is. The density becomes
the alpha, in a few steps from a nearly closed core to thin loose strokes at the rim, so that overlapping puffs melt
into each other and a rising threshold eats them from the outside inwards.
"""
import cv2
import numpy as np

from engine import Canvas, lay, scatter
from shapes import fbm, sampler, smooth, without_specks
from sprites import CELL, sheet

DENSITY = np.array([0, 0.13, 0.27, 0.44, 0.62, 0.8, 0.94], np.float32)


def _paint(tone, density):
    """Colour of a stroke: grey in the first channel, density in the others."""
    return np.stack([tone, density, density], -1).astype(np.float32)


def _picture(cv):
    """Grey with straight alpha from a canvas that was painted with grey and density."""
    out = cv.down()
    return np.dstack([out[..., :1].repeat(3, 2), out[..., 1] * out[..., 3]])


def _brushwork(cv, rng, field, tone, step, passes, dry=(0.1, 0.45), profile='dab', stray=0.2):
    """Paint pictures of grey and of density steps. Strokes may run across the borders between two values, which softens
    them; dense paint comes last."""
    for width, length, spacing in passes:
        px, py = scatter(CELL, CELL, spacing, rng)
        here = sampler(step, False)(px, py)
        order = np.argsort(here + rng.normal(0, 0.7, len(px)))
        px, py, here = (v[order][here[order] > 0] for v in (px, py, here))
        k = len(px)
        colour = _paint(sampler(tone, False)(px, py) * (1 + rng.normal(0, 0.02, k)), DENSITY[here] * (1 + rng.normal(0, 0.05, k)))
        lay(cv, px, py, field(px, py) + rng.normal(0, stray, k), length * rng.uniform(0.6, 1.2, k), width * rng.uniform(0.6, 1.2, k), colour,
            field=field, profile=profile, curve=rng.normal(0, 0.2, k), streak=0.03, dry=rng.uniform(*dry, k), rag=0.3, wob=0.4, pitch=1.8, rng=rng)


def puffs(rng, balls, tones, limits, thin=0.45, fold=0.25, core=1.0, fray=0.12, reach=1.25,
          passes=((26, 84, 12), (16, 58, 9), (9, 36, 9)), loose=60, burst=None):
    """Overlapping balls of smoke, painted with strokes that run around each ball.

    `balls` holds x, y, radius and depth. Light comes from the upper left; a ball darkens the one behind it.
    Density falls from `core` to nothing at the rim, by `thin` through drifting noise and by `fold` in the shaded folds.
    With `burst`, a point, the strokes also fly away from it. `loose` strokes leave the rim.
    """
    y, x = np.mgrid[0:CELL, 0:CELL].astype(np.float32) + 0.5
    wob = fbm(CELL, CELL, 9, rng, 3)
    grain = fbm(CELL, CELL, 14, rng, 2)
    drift = fbm(CELL, CELL, 6, rng, 4)
    height = np.full((CELL, CELL), -1e3, np.float32)
    light, angle, gap = np.zeros_like(height), np.zeros_like(height), np.ones_like(height)
    for bx, by, r, z in balls:
        dx, dy = (x - bx) / r, (y - by) / r
        d = np.hypot(dx, dy) * (1 + fray * wob)
        n = np.sqrt(np.clip(1 - (d / reach) ** 2, 0, 1))
        h = z + r * n
        on = (d < reach) & (h > height)
        light = np.where(on, -0.52 * dx - 0.72 * dy + 0.34 * n, light)
        angle = np.where(on, np.arctan2(dy, dx) + np.pi / 2 + rng.choice([-1, 1]) * 0.5 * np.clip(1 - d, 0, 1), angle)
        height = np.where(on, h, height)
        gap *= 1 - 0.75 * n ** 2
    level = np.where(height > -999, height, height[height > -999].min())
    hollow = np.clip(cv2.GaussianBlur(level, (0, 0), 14) - level, 0, 40) / 40
    light += -0.45 * hollow + 0.10 * grain
    body = smooth(0.02, 0.9, 1 - gap)
    amount = core * body + 0.16 * thin * drift * smooth(0, 0.35, body) - fold * hollow - fold * 0.5 * smooth(0.1, -0.5, light)
    edge = np.minimum(np.minimum(x, y), CELL - np.maximum(x, y))
    amount *= smooth(8, 36, edge)
    step = np.digitize(amount, [0.10, 0.24, 0.4, 0.56, 0.72, 0.88])
    step = cv2.medianBlur(step.astype(np.uint8), 5) * without_specks(step > 0, 1500)
    tone = np.asarray(tones, np.float32)[np.digitize(light, limits)]
    cv = Canvas(CELL)
    if burst:
        ax, ay = x - burst[0], y - burst[1]
        far = np.hypot(ax, ay) + 1
        same = np.where(ax * np.cos(angle) + ay * np.sin(angle) < 0, -1, 1)
        angle = np.arctan2(1.3 * ay / far + same * np.sin(angle), 1.3 * ax / far + same * np.cos(angle))
    field = sampler(angle, False)
    _brushwork(cv, rng, field, tone, step, passes)
    px, py = scatter(CELL, CELL, 9, rng)
    rim = sampler((step == 1) & (edge > 45), False)(px, py)
    px, py = px[rim][:loose], py[rim][:loose]
    k = len(px)
    turn = np.arctan2(py - burst[1], px - burst[0]) if burst else field(px, py) + rng.normal(0, 0.3, k)
    lay(cv, px, py, turn, np.minimum(rng.uniform(30, 90, k), sampler(edge, False)(px, py) - 16), rng.uniform(5, 13, k),
        _paint(rng.choice(np.asarray(tones[1:], np.float32), k), rng.choice(DENSITY[1:5 if burst else 4], k)), profile='lens',
        curve=rng.normal(0, 0.15 if burst else 0.7, k), centred=burst is None, dry=0.5, rag=0.3, streak=0.04, rng=rng)
    return cv


def cluster(rng, centre, spread, count, sizes, squash=1.0):
    """Balls around a centre: large ones behind and in the middle, small ones on the rim and in front."""
    a = np.arange(count) * 2.4 + rng.uniform(-0.25, 0.25, count)
    d = np.sqrt(np.linspace(0.02, 1, count))
    r = np.interp(d, [0, 1], sizes) * rng.uniform(0.8, 1.2, count)
    x = centre[0] + np.cos(a) * d * spread
    y = centre[1] + np.sin(a) * d * spread * squash
    return np.stack([x, y, r, (y - centre[1]) * 0.5 + rng.uniform(-14, 14, count) + d * 26], 1)


def vfx_smoke():
    rng = np.random.default_rng(42)
    steam = puffs(rng, cluster(rng, (256, 256), 120, 20, (84, 46)), (0.68, 0.8, 0.91, 1.0), (-0.25, 0.1, 0.42), thin=1.5, fold=0.5, core=0.86, reach=1.35)
    roll = puffs(rng, cluster(rng, (256, 256), 130, 17, (92, 50)), (0.46, 0.62, 0.8, 0.97), (-0.12, 0.2, 0.5), thin=0.6, fold=0.2)
    return sheet([_picture(cv) for cv in (steam, roll, dust(rng), mist(rng))])


def dust(rng):
    ox, oy = 256, 396
    balls = [(ox + dx, oy + dy, r, z) for dx, dy, r, z in (
        (0, -30, 70, 60), (-78, 4, 50, 44), (80, 6, 52, 44), (-34, -92, 54, 20), (44, -98, 56, 16))]
    for a in np.linspace(-np.pi * 0.97, -np.pi * 0.03, 12) + rng.uniform(-0.1, 0.1, 12):
        far = rng.uniform(140, 200)
        for share, low, high in ((1, 14, 32), (0.72, 28, 46)):
            balls.append((ox + np.cos(a) * far * share, oy + np.sin(a) * far * share, rng.uniform(low, high), rng.uniform(-30, 10)))
    return puffs(rng, balls, (0.5, 0.66, 0.82, 0.97), (-0.2, 0.15, 0.5), thin=1.1, fold=0.3, fray=0.18, reach=1.2,
                 passes=((22, 84, 11), (13, 60, 9), (7, 40, 9)), loose=150, burst=(ox, oy + 20))


def mist(rng):
    """Long separate strokes of a dry brush. Nothing closes the gaps between them."""
    y, x = np.mgrid[0:CELL, 0:CELL].astype(np.float32) + 0.5
    middle = 272 + 16 * np.sin((x - 90) / 74)
    across, along = (y - middle) / 54, (x - 256) / 168
    band = np.clip(1 - across ** 2 - np.abs(along) ** 2.6, 0, 1)
    amount = 0.62 * band ** 0.7 + 0.2 * fbm(CELL, CELL, 30, rng, 3, 0.6, 7) * smooth(0, 0.3, band)
    step = np.digitize(amount, [0.14, 0.28, 0.42, 0.56, 0.72])
    tone = np.float32([0.8, 0.9, 1.0])[np.digitize(-across + 0.3 * fbm(CELL, CELL, 12, rng, 2, 0.5, 5), [-0.3, 0.3])]
    sway = sampler(np.arctan(16 / 74 * np.cos((x - 90) / 74)) + 0.05 * fbm(CELL, CELL, 4, rng, 2), False)
    cv = Canvas(CELL)
    _brushwork(cv, rng, sway, tone, step, ((19, 130, 17), (11, 110, 14), (6, 80, 14)), dry=(0.4, 0.8), profile='lens', stray=0.08)
    return cv
