"""Small painted things that are stamped on the ground and on sprites: leaves and stones."""
import numpy as np

from engine import Canvas, draw, lay, scatter, stamp, vary
from shapes import blob, polygon, rgb, wandering


def leaf(rng, length, colours, teeth=7, mixed=False):
    """One birch leaf: a pointed oval with a toothed edge, a light and a dark half, a rib and a stalk.

    `mixed` gives every stroke its own colour of the set and adds side veins.
    """
    box = int(length * 1.7) // 2 * 2
    cv = Canvas(box)
    turn = rng.uniform(0, 2 * np.pi)
    c, s = np.cos(turn), np.sin(turn)
    place = lambda u, v: np.stack([box / 2 + (u * c - v * s) * length, box / 2 + (u * s + v * c) * length], -1)
    q = np.linspace(0, 1, teeth * 6 + 1)
    wide = np.interp(q, [0, .1, .22, .34, .6, .85, 1], [0, .2, .31, .33, .23, .07, 0]) * rng.uniform(0.85, 1.15)
    tooth = (1 - np.mod(q * teeth, 1)) * 0.3 / teeth * (wide > 0.03)
    bend = rng.uniform(-0.12, 0.12) * np.sin(np.pi * q)
    base = colours[rng.integers(len(colours))]
    rows = max(9, int(teeth * 1.5))
    for side, tone in ((1, 1.02), (-1, 0.8)):
        edge = place(q - 0.5, bend + side * (wide + tooth))
        rib = place(q[::-1] - 0.5, bend[::-1])
        m = polygon(box, box, np.concatenate([edge, rib]), cv.ss)
        u = np.linspace(-0.62, 0.45, rows)
        p = place(u, np.interp(u + 0.5, q, bend))
        paint = colours[rng.integers(len(colours), size=rows)] if mixed else np.repeat(base[None], rows, 0)
        lay(cv, p[:, 0], p[:, 1], turn + side * 0.75, length * 0.5, length * 1.6 / rows, vary(paint * tone, rng, 0.05), mask=m,
            centred=False, rag=0.1, streak=0.12, wob=0.1, n=4, rng=rng)
        if mixed:
            lay(cv, p[:, 0], p[:, 1], turn + side * 0.75, length * 0.36, length * 0.012, base * tone * 0.72, mask=m, centred=False,
                profile='thread', rag=0, n=4, rng=rng)
    mid = place(np.linspace(-0.5, 0.47, 9), np.interp(np.linspace(0, 0.97, 9), q, bend))
    draw(cv, mid[None, :, 0], mid[None, :, 1], max(1.7, length * 0.02), base * 0.66, profile='thread', rag=0, rng=rng)
    lay(cv, mid[:1, 0], mid[:1, 1], turn + np.pi + rng.uniform(-0.4, 0.4), length * 0.24, max(2.2, length * 0.022), base * 0.6, profile='thread',
        centred=False, rag=0, curve=rng.uniform(-0.6, 0.6), n=4, rng=rng)
    return cv


def shade_of(cv, amount=0.55):
    """The same outline in one dark flat value, to sit under a shape."""
    out = Canvas(cv.w // cv.ss, cv.h // cv.ss)
    out.rgb[:] = rgb('#2A2224')
    out.cov = cv.cov * amount
    return out


def strew(cv, make, x, y, kinds=40, drop=(2.5, 3)):
    """Stamp a small set of painted shapes on many places."""
    pool = [make() for _ in range(min(kinds, len(x)))]
    under = [shade_of(p) for p in pool]
    for i in range(len(x)):
        j = i % len(pool)
        if drop:
            stamp(cv, under[j], x[i] + drop[0], y[i] + drop[1])
        stamp(cv, pool[j], x[i], y[i])


def stone(rng, r, tones, corners=7, squash=0.8, edge=1.25):
    """A stone from above: an angular outline cut into two or three facets, each painted in its own direction."""
    box = int(r * 2.7) // 2 * 2
    cv = Canvas(box)
    turn = rng.uniform(0, np.pi)
    out = blob(rng, corners, r, 0.16, squash, turn) + box / 2
    whole = polygon(box, box, out, cv.ss)
    lit = out[np.argsort((out - box / 2) @ np.array([0.6, 0.8]))]
    hub = box / 2 + rng.uniform(-0.25, 0.25, 2) * r
    cut = [0, *np.sort(rng.choice(np.arange(1, corners), 2, replace=False)), corners]
    for a, b in zip(cut[:-1], cut[1:]):
        pts = np.concatenate([out[[i % corners for i in range(a, b + 1)]], hub[None]])
        toward = (pts.mean(0) - box / 2) @ np.array([-0.6, -0.8]) / r
        tone = tones[int(np.clip(np.round((0.5 + toward * 1.1 + rng.normal(0, 0.12)) * (len(tones) - 1)), 0, len(tones) - 1))]
        m = np.minimum(whole, np.maximum(polygon(box, box, pts, cv.ss), 0))
        x, y = scatter(box, box, max(r * 0.28, 4), rng)
        k = len(x)
        lay(cv, x, y, rng.uniform(0, np.pi) + rng.normal(0, 0.15, k), r * 1.1, max(r * 0.42, 5), vary(np.repeat(tone[None], k, 0), rng, 0.04),
            mask=m, streak=0.1, dry=0.15, n=3, rng=rng)
    p, q = lit[0], lit[1]
    d = q - p
    lay(cv, p[:1], p[1:], np.arctan2(d[1], d[0]), np.hypot(*d), max(r * 0.1, 1.8), np.clip(tones[-1] * edge, 0, 1), profile='lens',
        centred=False, mask=whole, rag=0, dry=0.3, n=3, rng=rng)
    return cv


def slab(rng, r, tones, corners=8, squash=0.8, rough=0.14, crack=None):
    """A flat stone set in the ground: a painted top with a darker edge below right and a worn light edge above left."""
    box = int(r * 2.8) // 2 * 2
    cv = Canvas(box)
    turn = rng.uniform(-0.5, 0.5)
    out = blob(rng, corners, r, rough, squash, turn) + box / 2
    whole = polygon(box, box, out, cv.ss)
    cv.rgb[:] = tones[0] * 0.72
    cv.cov[:] = whole
    drop = np.array([0.6, 0.8]) * max(r * 0.12, 1.4)
    top = np.minimum(whole, polygon(box, box, out - drop, cv.ss))
    split = rng.uniform(-0.3, 0.3) * r
    a = rng.uniform(0, np.pi)
    x, y = scatter(box, box, max(r * 0.24, 3.5), rng)
    far = (x - box / 2) * np.cos(a) + (y - box / 2) * np.sin(a) > split
    pair = np.sort(rng.integers(1, len(tones), 2))
    lay(cv, x, y, a + np.pi / 2 + rng.normal(0, 0.18, len(x)), r * 0.9, max(r * 0.34, 4), vary(tones[np.where(far, pair[1], pair[0])], rng, 0.045),
        mask=top, streak=0.1, dry=0.2, n=3, rng=rng)
    lit = np.argsort((out - box / 2) @ np.array([0.6, 0.8]))[:3]
    lit = np.sort(lit) if lit.max() - lit.min() < 4 else np.sort((lit + 3) % corners) - 3
    p, q = out[lit[:-1]] - drop, out[lit[1:]] - drop
    X, Y = wandering(p, q, rng, 5, 0.05)
    draw(cv, X, Y, max(r * 0.11, 1.5), np.clip(tones[-1] * 1.12, 0, 1), profile='lens', mask=top, rag=0, dry=0.35, rng=rng)
    if crack is not None:
        i = rng.integers(corners, size=1)
        X, Y = wandering(out[i], out[(i + corners // 2 + rng.integers(-1, 2)) % corners], rng, 9, 0.2)
        draw(cv, X, Y, r * 0.07, crack, profile='thread', mask=top, rag=0, dry=0.25, rng=rng)
    return cv
