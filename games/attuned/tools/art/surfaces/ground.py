"""Ground tiles and rock, seen from above, about 5 m across. All wrap."""
import numpy as np

from engine import Canvas, draw, lay, paint_guide, pick, scatter, stamp, vary
from pieces import leaf, shade_of, slab, stone, strew
from shapes import band, borders, cells, fbm, ramp, rgb, sampler, wandering

SIZE = 1024


def underpaint(cv, rng, field, colours, width=46, length=170, spacing=30, streak=0.1, turn=0.25):
    """Broad overlapping strokes in a few close values."""
    x, y = scatter(SIZE, SIZE, spacing, rng)
    k = len(x)
    lay(cv, x, y, field(x, y) + rng.normal(0, turn, k), length * rng.uniform(0.6, 1.2, k),
        width * rng.uniform(0.6, 1.2, k), vary(colours[rng.integers(0, len(colours), k)], rng), field=field,
        streak=streak, dry=rng.uniform(0, 0.3, k), rng=rng)


def tufts(cv, rng, x, y, field, root, tip, blades=7, length=60, width=6, spread=0.45, curl=0.35, spill=9):
    """Fans of blades. `root` and `tip` hold one colour per tuft; blades of a tuft differ a little."""
    n = len(x)
    i = np.repeat(np.arange(n), blades)
    k = len(i)
    fan = np.tile(np.linspace(-1, 1, blades), n) + rng.normal(0, 0.25, k)
    a = field(x, y)[i] + fan * spread * rng.uniform(0.7, 1.2, n)[i]
    bx = x[i] + rng.normal(0, spill, k)
    by = y[i] + rng.normal(0, spill, k)
    size = rng.uniform(0.75, 1.2, n)[i]
    lay(cv, bx, by, a, length * size * rng.uniform(0.6, 1.1, k), width * size * rng.uniform(0.7, 1.15, k),
        vary(root[i], rng, 0.035), tip=vary(tip[i], rng, 0.05), profile='blade', curve=fan * curl + rng.normal(0, 0.15, k),
        centred=False, rag=0, wob=0.1, streak=0.12, pitch=1.3, ridge=0.35, n=6, rng=rng)


def dabs(cv, rng, x, y, colours, size=9, aspect=1.7, ang=None, **style):
    k = len(x)
    lay(cv, x, y, rng.uniform(0, np.pi, k) if ang is None else ang, size * aspect * rng.uniform(0.7, 1.3, k),
        size * rng.uniform(0.7, 1.25, k), vary(colours[rng.integers(0, len(colours), k)], rng, 0.05), profile='dab',
        curve=rng.normal(0, 0.4, k), rag=0.1, n=4, rng=rng, **style)


def clusters(rng, spacing, count, spread, keep=1.0):
    """Points in loose groups; also returns the group of each point."""
    gx, gy = scatter(SIZE, SIZE, spacing, rng)
    on = rng.random(len(gx)) < keep
    gx, gy = gx[on], gy[on]
    m = rng.integers(count[0], count[1] + 1, len(gx))
    g = np.repeat(np.arange(len(gx)), m)
    s = spread * rng.uniform(0.6, 1.2, len(gx))[g]
    return gx[g] + rng.normal(0, 1, len(g)) * s, gy[g] + rng.normal(0, 1, len(g)) * s, g


def keep(rng, x, y, v, above, soft=0.13):
    """Points where v is above a limit, with a soft border."""
    on = v + rng.normal(0, soft, len(x)) > above
    return x[on], y[on]


def finish(cv, relief=0.05, even=0.85, size=0.07):
    cv.relief(relief)
    cv.flatten(size, even)
    return cv.down()[..., :3]


def heath():
    rng = np.random.default_rng(21)
    cv = Canvas(SIZE, fill=rgb('#4A3B38'), wrap=True)
    swing = sampler(fbm(SIZE, SIZE, 4, rng, 2) * 0.28)
    field = lambda x, y: -0.75 + swing(x, y)
    clump = sampler(band(SIZE, 8, 22, rng))
    underpaint(cv, rng, field, ramp('#4A3B38', '#5C4640', '#43342F', '#684A3C'))
    steps = ramp('#4A3B38', '#664A3C', '#7E5C46', '#8E6E50', '#A27C56', '#B08C62')
    # broad strokes first, then blades on the crowns only: patches of flat value with a few sharp tips
    for level, spacing, reach, length, width in ((1, 19, 0.16, 82, 21), (2, 19, 0.36, 76, 19), (3, 20, 0.53, 70, 17),
                                                 (4, 24, 0.70, 60, 13)):
        x, y = scatter(SIZE, SIZE, spacing, rng)
        x, y = keep(rng, x, y, clump(x, y), reach)
        k = len(x)
        lay(cv, x, y, field(x, y) + rng.normal(0, 0.28, k), length * rng.uniform(0.55, 1.2, k),
            width * rng.uniform(0.55, 1.2, k), vary(np.repeat(steps[level:level + 1], k, 0), rng, 0.045), field=field,
            curve=rng.normal(0, 0.35, k), streak=0.14, dry=rng.uniform(0.05, 0.5, k), rag=0.26, rng=rng)
        x, y = scatter(SIZE, SIZE, spacing * 2.3, rng)
        x, y = keep(rng, x, y, clump(x, y), reach)
        one = np.ones((len(x), 1), np.float32)
        tufts(cv, rng, x, y, field, one * steps[level - 1], one * steps[level], blades=6, length=length * 0.9, width=6.5)
    x, y = scatter(SIZE, SIZE, 62, rng)
    x, y = keep(rng, x, y, clump(x, y), 0.55)
    one = np.ones((len(x), 1), np.float32)
    tufts(cv, rng, x, y, field, one * steps[3], one * steps[5], blades=5, length=62, width=6)
    x, y, _ = clusters(rng, 118, (2, 8), 10, keep=0.6)
    dabs(cv, rng, x + 1.5, y + 3, ramp('#5A3450', '#4E2F48'), 7)
    dabs(cv, rng, x, y, ramp('#9A4A8A', '#84407A', '#9A4A8A', '#C878B8'), 5.5, field(x, y) + rng.normal(0, 0.6, len(x)))
    return finish(cv)


def twigs(cv, rng, spacing, reach, width, colours, fork=0.5, bent=0.16):
    """Thin bent sticks with a side shoot on some."""
    x, y = scatter(SIZE, SIZE, spacing, rng, 1.3)
    k = len(x)
    a, size = rng.uniform(0, 2 * np.pi, k), rng.uniform(*reach, k)
    start = np.stack([x, y], 1)
    X, Y = wandering(start, start + np.stack([np.cos(a), np.sin(a)], 1) * size[:, None], rng, 7, bent)
    c = vary(colours[rng.integers(0, len(colours), k)], rng, 0.05)
    w = width * rng.uniform(0.6, 1.1, k)
    draw(cv, X + 1.5, Y + 2.5, w * 1.2, rgb('#2A2224'), profile='thread', rag=0, opac=0.6, rng=rng)
    draw(cv, X, Y, w, c, tip=c * 0.8, profile='thread', rag=0, rng=rng)
    on = rng.random(k) < fork
    lay(cv, X[on, 3], Y[on, 3], a[on] + rng.choice([-1, 1], on.sum()) * 0.7, size[on] * 0.3, w[on] * 0.7, c[on] * 0.9, profile='thread',
        centred=False, rag=0, curve=0.3, rng=rng)


def leaflitter():
    rng = np.random.default_rng(22)
    cv = Canvas(SIZE, fill=rgb('#4A3A30'), wrap=True)
    swing = sampler(fbm(SIZE, SIZE, 4, rng, 2) * 0.7)
    field = lambda x, y: 0.15 + swing(x, y)
    underpaint(cv, rng, field, ramp('#4A3A30', '#3C2F2A', '#55433A', '#44342E', '#5C483A'), width=30, length=95, spacing=20)
    green = sampler(band(SIZE, 7, 14, rng))
    x, y = scatter(SIZE, SIZE, 9, rng)
    x, y = keep(rng, x, y, green(x, y), 0.86, 0.05)
    dabs(cv, rng, x, y, ramp('#4A5030', '#565E36', '#5E6A3A', '#525A34'), 9)
    lie = sampler(band(SIZE, 6, 16, rng))
    for spacing, size, reach, colours in ((34, (30, 46), 0.12, ramp('#5E4334', '#54392E', '#664A36', '#6E5036')),
                                          (50, (32, 50), 0.40, ramp('#8E5C34', '#7E5636', '#87703E', '#96622F')),
                                          (64, (34, 54), 0.52, ramp('#C07C34', '#B0983C', '#C9B24A', '#A87A3A', '#D98A3A'))):
        x, y = scatter(SIZE, SIZE, spacing, rng, 1.4)
        x, y = keep(rng, x, y, lie(x, y), reach, 0.2)
        strew(cv, lambda: leaf(rng, rng.uniform(*size), colours), x, y, 90)
    twigs(cv, rng, 200, (60, 150), 4.2, ramp('#A8967E', '#8C7A68', '#96846E'))
    return finish(cv, 0.05, 0.8, 0.08)


def shore():
    rng = np.random.default_rng(23)
    cv = Canvas(SIZE, fill=rgb('#3A3230'), wrap=True)
    swing = sampler(fbm(SIZE, SIZE, 3, rng, 2) * 0.22)
    field = lambda x, y: -0.12 + swing(x, y)
    underpaint(cv, rng, field, ramp('#3A3230', '#453B39', '#2F292B', '#4E4442', '#3E3638'), width=34, length=150, spacing=24)
    wet = sampler(band(SIZE, 7, 18, rng, stretch=0.4))
    x, y = scatter(SIZE, SIZE, 24, rng)
    x, y = keep(rng, x, y, wet(x, y), 0.8, 0.06)
    k = len(x)
    lay(cv, x, y, field(x, y), 84 * rng.uniform(0.5, 1.3, k), 12 * rng.uniform(0.4, 1.1, k),
        vary(ramp('#5C5462', '#6E6674', '#4E4854')[rng.integers(0, 3, k)], rng), field=field, profile='lens', dry=0.35, rag=0.2, rng=rng)
    k = len(x) // 5
    lay(cv, x[:k], y[:k] - 2, field(x[:k], y[:k]), 46, 3.2, rgb('#A49CA8'), field=field, profile='lens', dry=0.3, rng=rng)
    greys = ramp('#403B43', '#524D57', '#645F6A', '#78727E')
    warm = ramp('#443A38', '#5E5049', '#786657')
    make = lambda lo, hi: lambda: slab(rng, rng.uniform(lo, hi), warm if rng.random() < 0.2 else greys, 11, rng.uniform(0.55, 0.85), 0.08)
    drift = sampler(band(SIZE, 6, 13, rng))
    for spacing, lo, hi, reach in ((17, 4, 8, 0.6), (30, 8, 14, 0.62), (60, 14, 27, 0.6)):
        x, y = scatter(SIZE, SIZE, spacing, rng, 1.2)
        x, y = keep(rng, x, y, drift(x, y), reach, 0.12)
        strew(cv, make(lo, hi), x, y, 60, (1.5, 2))
    twigs(cv, rng, 215, (50, 150), 4.4, ramp('#B8A070', '#9A845C', '#84704E'), 0.2, 0.05)
    return finish(cv, 0.05, 0.8, 0.08)


def scree():
    rng = np.random.default_rng(24)
    cv = Canvas(SIZE, fill=rgb('#4E4838'), wrap=True)
    swing = sampler(fbm(SIZE, SIZE, 4, rng, 2) * 0.4)
    field = lambda x, y: -0.35 + swing(x, y)
    underpaint(cv, rng, field, ramp('#4E4838', '#5C5440', '#686042', '#554A3C'), width=30, length=90, spacing=21)
    clump = sampler(band(SIZE, 9, 24, rng))
    steps = ramp('#5C5440', '#6A6142', '#7A7048', '#8E8354')
    for level, spacing, reach in ((1, 19, 0.2), (2, 19, 0.42), (3, 24, 0.7)):
        x, y = scatter(SIZE, SIZE, spacing, rng)
        x, y = keep(rng, x, y, clump(x, y), reach)
        k = len(x)
        lay(cv, x, y, field(x, y) + rng.normal(0, 0.35, k), 46 * rng.uniform(0.6, 1.2, k), 13 * rng.uniform(0.6, 1.2, k),
            vary(np.repeat(steps[level:level + 1], k, 0), rng, 0.05), field=field, streak=0.14, dry=rng.uniform(0, 0.4, k), rag=0.25, rng=rng)
        x, y = scatter(SIZE, SIZE, spacing * 2, rng)
        x, y = keep(rng, x, y, clump(x, y), reach)
        one = np.ones((len(x), 1), np.float32)
        tufts(cv, rng, x, y, field, one * steps[level - 1], one * steps[level], blades=5, length=36, width=5)
    tones = ramp('#5E5A66', '#726D7A', '#8A8590', '#9C97A0')
    crack = rgb('#2F2C3A')
    spill = sampler(band(SIZE, 5, 12, rng))
    for spacing, lo, hi, reach, corners in ((22, 4, 8, 0.6, 6), (40, 8, 15, 0.6, 6)):
        x, y = scatter(SIZE, SIZE, spacing, rng, 1.2)
        x, y = keep(rng, x, y, spill(x, y), reach, 0.1)
        strew(cv, lambda: slab(rng, rng.uniform(lo, hi), tones, corners, rng.uniform(0.6, 0.9), 0.18), x, y, 60, (1.5, 2))
    x, y = scatter(SIZE, SIZE, 112, rng, 1.0)
    big = rng.uniform(15, 40, len(x))
    for i in range(len(x)):
        rock = slab(rng, big[i], tones, rng.integers(6, 10), rng.uniform(0.5, 0.85), 0.2, crack if big[i] > 30 else None)
        stamp(cv, shade_of(rock, 0.6), x[i] + 2, y[i] + 3)
        stamp(cv, rock, x[i], y[i])
        m = rng.integers(4, 14)
        t = rng.uniform(0, 2 * np.pi)
        lx = x[i] + np.cos(t) * big[i] * 0.35 + rng.normal(0, big[i] * 0.2, m)
        ly = y[i] + np.sin(t) * big[i] * 0.25 + rng.normal(0, big[i] * 0.14, m)
        dabs(cv, rng, lx, ly, ramp('#B87A40', '#A06C3C') if rng.random() < 0.3 else ramp('#A8A070', '#8E8A62', '#98946C'), 4.5, 1.2)
    x, y = scatter(SIZE, SIZE, 52, rng)
    x, y = keep(rng, x, y, clump(x, y), 0.62)
    one = np.ones((len(x), 1), np.float32)
    tufts(cv, rng, x, y, field, one * steps[1], one * steps[3], blades=5, length=36, width=5)
    return finish(cv, 0.05, 0.8, 0.08)


def cracks(cv, rng, spacing, colour, width, share, wander=0.1):
    """A broken net of tapered cracks."""
    X, Y = borders(SIZE, np.stack(scatter(SIZE, SIZE, spacing, rng, 1.3), 1), rng, share, wander=wander)
    draw(cv, X, Y, width * rng.uniform(0.5, 1.3, len(X)), colour, profile='lens', rag=0, dry=rng.uniform(0, 0.35, len(X)), wob=0.45, rng=rng)


def ash():
    rng = np.random.default_rng(45)
    cv = Canvas(SIZE, fill=rgb('#1E1A1C'), wrap=True)
    swing = sampler(fbm(SIZE, SIZE, 3, rng, 2) * 0.3)
    field = lambda x, y: 0.25 + swing(x, y)
    underpaint(cv, rng, field, ramp('#1E1A1C', '#2A2526', '#353031', '#241F21', '#3E3839'), width=34, length=130, spacing=24, streak=0.16)
    cracks(cv, rng, 110, rgb('#0C090B'), 7, 0.6)
    drift = sampler(band(SIZE, 5, 12, rng, 0.25, 0.5))
    steps = ramp('#4A4544', '#605B59', '#777370', '#8A8680', '#A09B94')
    for level, spacing, reach, width, length in ((0, 23, 0.52, 32, 100), (1, 22, 0.62, 30, 96), (2, 21, 0.71, 27, 90),
                                                 (3, 21, 0.80, 23, 80), (4, 34, 0.90, 15, 60)):
        x, y = scatter(SIZE, SIZE, spacing, rng)
        x, y = keep(rng, x, y, drift(x, y), reach, 0.07)
        k = len(x)
        lay(cv, x, y, field(x, y) + rng.normal(0, 0.16, k), length * rng.uniform(0.5, 1.2, k), width * rng.uniform(0.5, 1.2, k),
            vary(np.repeat(steps[level:level + 1], k, 0), rng, 0.05, 0.004), field=field, streak=0.08,
            dry=rng.uniform(0.05, 0.5, k), rag=0.24, rng=rng)
    cracks(cv, rng, 150, rgb('#151113'), 4.5, 0.34)
    coal = ramp('#141012', '#221D20', '#3A3436')
    x, y, _ = clusters(rng, 150, (1, 6), 26, keep=0.75)
    strew(cv, lambda: stone(rng, rng.uniform(3, 13), coal, 6, rng.uniform(0.35, 0.8), edge=1.5), x, y, 60, (1.5, 2))
    x, y = scatter(SIZE, SIZE, 30, rng, 1.4)
    dabs(cv, rng, x, y, ramp('#A09B94', '#141012', '#8A8680'), 3.2)
    return finish(cv, 0.05, 0.85, 0.08)


def snow():
    rng = np.random.default_rng(26)
    turn = -0.6
    swing = fbm(SIZE, SIZE, 3, rng, 2) * 0.16
    at = sampler(swing)
    field = lambda x, y: turn + at(x, y)
    ridge = band(SIZE, 8, 26, rng, turn, 5.0)
    tones = ramp('#8890C0', '#A4AACF', '#C2C4DE', '#D8D7E9', '#E6E4EE')
    guide = tones[np.digitize(ridge, [0.035, 0.12, 0.31, 0.56])]
    cv = Canvas(SIZE, fill=rgb('#D6D6E8'), wrap=True)
    paint_guide(cv, guide, field, ((36, 200, 25, False), (22, 140, 17, True), (13, 96, 12, True)), rng, tol=0.06, streak=0.055, dry=0.15, rag=0.2)
    x, y = scatter(SIZE, SIZE, 30, rng)
    x, y = keep(rng, x, y, pick(ridge, x, y, True), 0.55)
    lay(cv, x, y, field(x, y) + rng.normal(0, 0.08, len(x)), rng.uniform(40, 130, len(x)), rng.uniform(3, 9, len(x)), rgb('#F2F0F6'),
        field=field, dry=0.5, rag=0.4, rng=rng)
    x, y, _ = clusters(rng, 180, (1, 3), 16, keep=0.7)
    strew(cv, lambda: stone(rng, rng.uniform(3, 9), ramp('#3A3848', '#4A475A', '#5E5A6E'), 6, 0.65), x, y, 30, None)
    return finish(cv, 0.045, 0.7, 0.09)


def rock_paint():
    rng = np.random.default_rng(27)
    px, py = scatter(SIZE, SIZE, 118, rng, 1.25)
    cell, _ = cells(SIZE, np.stack([px, py], 1))
    split, _ = cells(SIZE, np.stack(scatter(SIZE, SIZE, 62, rng, 1.3), 1), (1.2, 0.8))
    tones = ramp('#56525F', '#67636F', '#7B7682', '#8D8893', '#A09BA6')
    level = rng.choice(5, cell.max() + 1, p=[.2, .24, .26, .2, .1])[cell] + rng.choice([-1, 0, 0, 1], split.max() + 1)[split]
    guide = tones[level.clip(0, 4)]
    angle = sampler((rng.uniform(-1.2, 0.3, cell.max() + 1)[cell] + rng.normal(0, 0.2, split.max() + 1)[split]).astype(np.float32))
    cv = Canvas(SIZE, fill=rgb('#6C6875'), wrap=True)
    paint_guide(cv, guide, angle, ((46, 130, 27, False), (28, 84, 18, True), (15, 56, 11, True)), rng, tol=0.03,
                streak=0.1, dry=0.12, rag=0.14)
    x, y = scatter(SIZE, SIZE, 34, rng)
    k = len(x)
    lay(cv, x, y, angle(x, y) + rng.normal(0, 0.25, k), rng.uniform(26, 90, k), rng.uniform(6, 20, k),
        vary(pick(guide, x, y, True) * rng.choice([0.86, 1.1], k)[:, None], rng), dry=0.55, rag=0.35, streak=0.12, rng=rng)
    X, Y = borders(SIZE, np.stack([px, py], 1), rng, 0.3, wander=0.05)
    k = len(X)
    draw(cv, X + 2, Y + 3, 9 * rng.uniform(0.5, 1.4, k), rgb('#4A4656'), profile='lens', rag=0, dry=0.3, opac=0.7, rng=rng)
    draw(cv, X, Y, 7 * rng.uniform(0.4, 1.5, k), rgb('#2F2C3A'), profile='lens', rag=0, dry=0.15, wob=0.45, rng=rng)
    cracks(cv, rng, 74, rgb('#3A3646'), 3.2, 0.1)
    moss = sampler(band(SIZE, 5, 14, rng))
    x, y = scatter(SIZE, SIZE, 5, rng)
    x, y = keep(rng, x, y, moss(x, y), 0.955)
    dabs(cv, rng, x, y, ramp('#8E8A6A', '#7E7A62', '#98926E', '#A8A070'), 8, 1.3, opac=0.75, body=0.4, ridge=0.15)
    return finish(cv, 0.06, 0.8, 0.09)
