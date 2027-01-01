"""brush-strokes: R long strokes, G dabs, B dry-brush gaps. canvas-grain: weave with low ridges of paint."""
import cv2
import numpy as np

from engine import Canvas, lay, scatter
from shapes import fbm, rank, sampler

SIZE = 1024


def _greys(rng, n, levels):
    """Few flat values, in the order in which a painter would lay them: mixed, not sorted."""
    return np.repeat(rng.choice(levels, n)[:, None], 3, 1).astype(np.float32)


def _own(rng, n):
    """A grey of its own for each stroke, spread evenly. A rising threshold then takes the strokes one after another."""
    return np.repeat((0.35 + 0.6 * (rng.permutation(n) + 0.5) / n)[:, None], 3, 1).astype(np.float32)


def _slope(greys, rng, amount):
    """The grey at the end of each stroke, so that a stroke is eaten from one end and does not vanish at once."""
    return greys + rng.choice([-1, 1], len(greys))[:, None] * amount


def _even(v, lo=0.04, hi=0.96):
    """Every value covers the same area: a threshold of 0.3 cuts away 30 percent, and the mean is 0.5."""
    return lo + (hi - lo) * rank(v)


def _long(rng):
    cv = Canvas(SIZE, fill=0.65, wrap=True)
    swing = sampler(fbm(SIZE, SIZE, 3, rng, 2) * 0.17)
    field = lambda x, y: -0.86 + swing(x, y)
    for width, length, spacing in ((54, 330, 40), (40, 270, 31), (26, 200, 44)):
        x, y = scatter(SIZE, SIZE, spacing, rng)
        k = len(x)
        grey = _own(rng, k)
        lay(cv, x, y, field(x, y) + rng.normal(0, 0.13, k), length * rng.uniform(0.55, 1.2, k),
            width * rng.uniform(0.6, 1.25, k), grey, tip=_slope(grey, rng, 0.05), field=field, curve=rng.normal(0, 0.18, k),
            streak=0.1, dry=rng.uniform(0, 0.35, k), rag=0.16, pitch=2.0, rng=rng)
    cv.relief(0.05)
    return _even(cv.down()[..., 0])


def _dabs(rng):
    cv = Canvas(SIZE, fill=0.65, wrap=True)
    swing = sampler(fbm(SIZE, SIZE, 5, rng, 2) * 0.55)
    field = lambda x, y: 0.7 + swing(x, y)
    for width, length, spacing in ((26, 58, 17), (17, 38, 15), (10, 26, 16)):
        x, y = scatter(SIZE, SIZE, spacing, rng)
        k = len(x)
        grey = _own(rng, k)
        lay(cv, x, y, field(x, y) + rng.normal(0, 0.3, k), length * rng.uniform(0.6, 1.3, k),
            width * rng.uniform(0.6, 1.2, k), grey, tip=_slope(grey, rng, 0.04), profile='dab', curve=rng.normal(0, 0.5, k),
            streak=0.07, rag=0.14, pitch=1.8, rng=rng)
    cv.relief(0.05)
    return _even(cv.down()[..., 0])


def _dry(rng):
    """Dry bristles over a dark ground. Above 0.5 on 60 % of the area."""
    cv = Canvas(SIZE, fill=0.12, wrap=True)
    swing = sampler(fbm(SIZE, SIZE, 3, rng, 2) * 0.12)
    field = lambda x, y: -0.86 + swing(x, y)
    for width, length, spacing, dry in ((46, 260, 40, 0.75), (30, 170, 34, 0.85), (16, 120, 34, 0.7)):
        x, y = scatter(SIZE, SIZE, spacing, rng)
        k = len(x)
        lay(cv, x, y, field(x, y) + rng.normal(0, 0.1, k), length * rng.uniform(0.6, 1.2, k),
            width * rng.uniform(0.7, 1.2, k), _greys(rng, k, np.array([0.7, 0.85, 1.0])), field=field, streak=0.1,
            dry=dry * rng.uniform(0.7, 1.1, k), rag=0.3, pitch=1.7, wob=0.35, rng=rng)
        lay(cv, *scatter(SIZE, SIZE, spacing * 1.2, rng), None, length * 0.7, width * 0.5, (0.12,) * 3, field=field,
            streak=0, dry=0.8, rag=0.3, pitch=1.7, rng=rng)
    v = cv.down()[..., 0]
    q = rank(v)
    return np.interp(q, [0, 0.36, 0.44, 0.72, 1], [0, 0.18, 0.72, 0.9, 1]).astype(np.float32)


def _calm(v):
    """Without single stray pixels, which nobody sees and which cost an eighth of the file."""
    edge = 4
    v = cv2.medianBlur(np.round(np.pad(v, edge, mode='wrap') * 255).astype(np.uint8), 3)
    return v[edge:-edge, edge:-edge].astype(np.float32) / 255


def brush_strokes():
    rng = np.random.default_rng(11)
    return np.dstack([_calm(channel(rng)) for channel in (_long, _dabs, _dry)])


def canvas_grain():
    rng = np.random.default_rng(12)
    threads = 224
    y, x = np.mgrid[0:SIZE * 2, 0:SIZE * 2].astype(np.float32) / (SIZE * 2)
    warp = fbm(SIZE * 2, SIZE * 2, 12, rng, 3) * 0.0006
    u, v = (x + warp) * threads, (y + np.roll(warp, 300, 0)) * threads
    thick = rng.normal(0, 1, (2, threads))
    over = (np.floor(u) + np.floor(v)) % 2
    warp_thread = np.abs(np.sin(np.pi * u)) * (1 + 0.16 * thick[0][np.floor(u).astype(int) % threads])
    weft_thread = np.abs(np.sin(np.pi * v)) * (1 + 0.16 * thick[1][np.floor(v).astype(int) % threads])
    weave = np.where(over > 0, warp_thread + 0.35 * weft_thread, weft_thread + 0.35 * warp_thread)
    weave = weave.reshape(SIZE, 2, SIZE, 2).mean((1, 3))
    cv = Canvas(SIZE, fill=0.5, wrap=True)
    px, py = scatter(SIZE, SIZE, 90, rng)
    k = len(px)
    lay(cv, px, py, rng.normal(-0.8, 0.5, k), rng.uniform(160, 380, k), rng.uniform(24, 60, k), _greys(rng, k, [0.47, 0.5, 0.53]),
        curve=rng.normal(0, 0.4, k), streak=0.05, dry=rng.uniform(0.1, 0.6, k), rag=0.3, pitch=2.4, body=0.4, rng=rng)
    cv.relief(0.16)
    paint = cv.down()[..., 0]
    out = (weave - weave.mean()) * 0.17 + (paint - paint.mean()) * 0.8
    return np.clip(0.5 + out - out.mean(), 0.2, 0.8).astype(np.float32)
