"""vfx-feathers and foliage: feathers, leaf, grass, heather, birch and reeds, seen from the side."""
import cv2
import numpy as np

from engine import Canvas, draw, lay, stamp, vary
from pieces import leaf
from shapes import mix, ramp, rgb, smooth
from sprites import CELL, sheet, Spine

GROUND = 492  # y of the ground line in a cell


def feather(seed, vane, dark, sheen, edge, shaft, gold_tip=None):
    """A flight feather, quill down. The same seed gives the same outline, so the two faces of a feather match."""
    rng = np.random.default_rng(seed)
    cv = Canvas(CELL)
    s = Spine([(236, 486), (232, 340), (252, 180), (296, 30)], ([0, 1], [1, 1]))
    q = np.linspace(0, 1, 7)
    n = 74
    root = np.linspace(0.15, 0.985, n)
    for side, wide in ((-1, 46), (1, 74)):
        full = wide * np.interp(root, [.15, .26, .5, .78, .92, 1], [.45, .85, 1, .84, .42, .04])
        gap = np.zeros(n)
        for c in rng.uniform(0.25, 0.8, 2):
            gap += np.exp(-((root - c) / 0.012) ** 2)
        reach = full * (1 - 0.4 * np.clip(gap, 0, 1)) * rng.uniform(0.98, 1.02, n)
        U = root[:, None] + (0.055 + 0.075 * reach[:, None] / wide) * q
        V = side * reach[:, None] * np.sin(q * np.pi / 2) ** 0.9
        X, Y = s.at(U, V)
        tone = vane[rng.integers(0, len(vane), n)]
        end = tone if gold_tip is None else mix(tone, gold_tip, smooth(0.45, 1, root) * 0.65)
        draw(cv, X, Y, 13, vary(tone, rng, 0.04), tip=vary(end, rng, 0.03), profile='tear', rag=0, streak=0.1, wob=0.1, pitch=1.4, rng=rng)
        on = rng.random(n) < 0.34
        X2, Y2 = s.at(U[on] * 1.0, V[on] * 0.72)
        draw(cv, X2, Y2, 5, vary(np.repeat((sheen if side > 0 else dark)[None], on.sum(), 0), rng, 0.05), profile='lens', rag=0, dry=0.3, rng=rng)
        rim = np.linspace(0.02, 0.98, 30)
        i = rim * (n - 1)
        ex, ey = (cv2.blur(np.interp(i, np.arange(n), P[:, -1]).astype(np.float32), (1, 5))[:, 0] for P in (X, Y))
        EX = np.stack([np.interp(rim + d, rim, ex) for d in np.linspace(0, 0.06, 5)], 1)
        EY = np.stack([np.interp(rim + d, rim, ey) for d in np.linspace(0, 0.06, 5)], 1)
        whole = np.interp(i, np.arange(n), gap) < 0.05
        draw(cv, (EX - side * 1.5)[whole], EY[whole], 4.6, vary(np.repeat(edge[None], whole.sum(), 0), rng, 0.06),
             profile='lens', rag=0, dry=0.2, streak=0.14, rng=rng)
    u = np.linspace(0.12, 0.2, 12)
    for side in (-1, 1):
        X, Y = s.at(u[:, None] + 0.05 * q, side * rng.uniform(18, 34, 12)[:, None] * q)
        draw(cv, X, Y, 5, vary(np.repeat(vane[-1:], 12, 0), rng, 0.05), profile='blade', rag=0, rng=rng)
    X, Y = s.at(np.linspace(0, 0.97, 9)[None], np.zeros((1, 9)))
    draw(cv, X + 1.5, Y, 9, dark, profile='blade', rag=0, rng=rng)
    draw(cv, X, Y, 6.5, shaft, profile='blade', rag=0, streak=0.12, rng=rng)
    return cv


def plume(cv, rng, x0, y0, height, lean, head, stalk, tones, width=5.0):
    """A reed: a bent stalk with a drooping plume of many small strokes. Returns the canvas."""
    s = Spine([(x0, y0), (x0 + lean * 0.2, y0 - height * 0.4), (x0 + lean * 0.55, y0 - height * 0.75), (x0 + lean, y0 - height)],
              ([0, 1], [1, 1]))
    X, Y = s.at(np.linspace(0, 1, 10)[None], np.zeros((1, 10)))
    draw(cv, X, Y, width, stalk, tip=stalk * 0.85, profile='blade', rag=0, streak=0.12, rng=rng)
    n = int(520 * head)
    a = np.sort(rng.uniform(1 - head, 0.985, n))[::-1]
    q = np.linspace(0, 1, 7)
    fat = np.interp((a - 1 + head) / head, [0, .25, .7, 1], [.3, 1, .7, .12]) * height * 0.13
    v = rng.normal(0, 0.5, n).clip(-1.1, 1.1) * fat
    U = a[:, None] + (rng.uniform(0.05, 0.12, n) * (0.6 + head))[:, None] * q
    V = v[:, None] * np.sin(q * np.pi / 2)
    X, Y = s.at(U, V)
    X = X + np.sign(lean) * fat[:, None] * 0.2 * q ** 2
    Y = Y + fat[:, None] * 0.7 * q ** 2.2
    order = np.argsort(-np.abs(v) - rng.uniform(0, 14, n))
    tone = tones[np.clip(np.round(np.linspace(0, len(tones) - 1, n) + rng.normal(0, 0.7, n)), 0, len(tones) - 1).astype(int)]
    draw(cv, X[order], Y[order], height * 0.0145 * rng.uniform(0.6, 1.4, n), vary(tone, rng, 0.05), profile='tear', rag=0, streak=0.1, rng=rng)
    return cv


def vfx_feathers():
    rng = np.random.default_rng(43)
    black = feather(7, ramp('#2A2622', '#34302F', '#24201F', '#3E3A3E'), rgb('#171416'), rgb('#6A6470'), rgb('#C79A4E'), rgb('#8A7A62'))
    white = feather(7, ramp('#EDE3CC', '#E2D5B8', '#F4ECDA', '#D6C8A8'), rgb('#B9A888'), rgb('#FFF9EA'),
                    rgb('#F2C76A'), rgb('#B8A070'), rgb('#F2C76A'))
    reed = plume(Canvas(CELL), rng, 236, 484, 440, 70, 0.72, rgb('#A89060'), ramp('#A08A5C', '#B8A070', '#D0BD8C', '#E8DCB8'), 9)
    rust = leaf(np.random.default_rng(5), 290, ramp('#C06A2C', '#CE7C34', '#D98A3A', '#E2A244', '#B45E28'), 13, mixed=True)
    small = Canvas(CELL)
    stamp(small, rust, CELL / 2, CELL / 2)
    return sheet([c.down() for c in (black, white, reed, small)])


def fan(cv, rng, count, height, spread, width, root, tip, base=70, lean=0.0, x0=256):
    """Blades from a common foot, back ones first and dark, front ones shorter and lighter."""
    side = rng.uniform(-1, 1, count)
    a = -np.pi / 2 + lean + side * spread
    x = x0 + side * base * rng.uniform(0.3, 1, count)
    depth = np.linspace(0, 1, count)
    curve = side * 0.7 + rng.normal(0, 0.2, count) + lean
    size = height * rng.uniform(0.62, 1.05, count) * (1.05 - 0.35 * depth) * (1 - 0.25 * np.abs(side))
    size = np.minimum(size, (228 - np.abs(x - 256)) / np.maximum(np.abs(np.cos(a + curve / 2)), 0.1))  # stay inside the cell
    level = np.minimum((depth * len(tip)).astype(int), len(tip) - 1)
    lay(cv, x, np.full(count, GROUND), a, size, width * rng.uniform(0.7, 1.2, count), vary(root[level], rng, 0.04), tip=vary(tip[level], rng, 0.05),
        profile='blade', curve=curve, centred=False, rag=0, streak=0.12, wob=0.1, n=9, rng=rng)


def grass_tuft(rng):
    cv = Canvas(CELL)
    fan(cv, rng, 64, 400, 0.46, 18, ramp('#4A3B38', '#5C4640', '#6A5040'), ramp('#7E5C46', '#A27C56', '#BE9A6A'), 74, 0.05)
    fan(cv, rng, 12, 410, 0.36, 12, ramp('#6A5040'), ramp('#D2B07E'), 60, 0.06)
    return cv


def heather(rng):
    cv = Canvas(CELL)
    fan(cv, rng, 130, 190, 0.75, 11, ramp('#2E2429', '#3A2E34', '#46383A'), ramp('#41323A', '#4E3F3A', '#5E5240'), 196)
    n = 150
    depth = np.linspace(0, 1, n)
    side = rng.uniform(-1, 1, n)
    x0 = 256 + side * 190
    dome = np.sqrt(np.clip(1 - side ** 2 * 0.95, 0, 1))
    top = 34 + dome * (186 - 128 * depth) + rng.uniform(-18, 18, n)
    a = -np.pi / 2 + side * 0.5 + rng.normal(0, 0.14, n)
    tones = ramp('#5E2F5A', '#7A3B72', '#9A4A8A', '#B25E9E', '#C878B8')
    m = 15
    for i in range(n):
        y0 = GROUND - top[i]
        size = rng.uniform(44, 74)
        lay(cv, [x0[i]], [y0 + 16], a[i], size + 16, 4, rgb('#4E3A3C'), centred=False, profile='blade', rag=0, rng=rng)
        q = np.sort(rng.uniform(0.0, 1, m))
        off = rng.normal(0, 1, m) * np.interp(q, [0, 1], [10, 3])
        px = x0[i] + np.cos(a[i]) * size * q - np.sin(a[i]) * off
        py = y0 + np.sin(a[i]) * size * q + np.cos(a[i]) * off
        sun = 1.4 * (dome[i] - 0.55) - 0.6 * side[i]
        level = np.clip(np.round(1.1 + sun + 1.7 * q - 0.05 * off + rng.normal(0, 0.5, m)), 0, 4).astype(int)
        lay(cv, px, py, a[i] + rng.normal(0, 0.7, m), rng.uniform(10, 17, m), rng.uniform(7, 11, m), vary(tones[level], rng, 0.05), profile='dab',
            rag=0.05, n=4, curve=0.3, rng=rng)
    return cv


def birch_spray(rng):
    """Twigs that hang from the top edge with small leaves; anchor at the top centre."""
    cv = Canvas(CELL)
    ends = [(110, 380), (196, 470), (276, 440), (352, 486), (420, 350), (72, 250), (450, 230)]
    spots = []
    for ex, ey in ends:
        s = Spine([(256, 18), (256 + (ex - 256) * 0.55, 60 + ey * 0.12), (256 + (ex - 256) * 0.92, ey * 0.55), (ex, ey)], ([0, 1], [1, 1]))
        X, Y = s.at(np.linspace(0, 1, 12)[None], np.zeros((1, 12)))
        draw(cv, X, Y, 7, rgb('#4A3A34'), profile='blade', rag=0, rng=rng)
        u = np.linspace(0.12, 1.0, 24)
        x, y = s.at(u, rng.choice([-1, 1], 24) * rng.uniform(4, 30, 24))
        spots += list(zip(x, y))
    spots = np.array(spots)[rng.permutation(len(spots))]
    spots = spots[(spots[:, 0] > 44) & (spots[:, 0] < 468) & (spots[:, 1] < 470) & (spots[:, 1] > 40)]
    sets = (ramp('#6E6A36', '#7E6A34'), ramp('#A08A3C', '#B07838'), ramp('#C9B24A', '#D9C45E', '#D98A3A'))
    for i, (x, y) in enumerate(spots):
        stamp(cv, leaf(rng, rng.uniform(34, 52), sets[min(2, i * 3 // len(spots))]), x, y)
    return cv


def reeds(rng):
    cv = Canvas(CELL)
    fan(cv, rng, 15, 340, 0.34, 13, ramp('#5E5038', '#7A6A48'), ramp('#9A845C', '#B8A070'), 70)
    dark = ramp('#6A5238', '#584430', '#7C6244', '#4A3A2C')
    for x, h, lean in ((196, 400, -66), (318, 386, 78), (256, 462, 26)):
        plume(cv, rng, x, GROUND, h, lean, 0.34, rgb('#B8A070'), dark, 10)
    return cv


def foliage():
    rng = np.random.default_rng(44)
    return sheet([c.down() for c in (grass_tuft(rng), heather(rng), birch_spray(rng), reeds(rng))])
