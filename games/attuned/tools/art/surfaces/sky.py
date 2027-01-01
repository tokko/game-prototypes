"""sky-clouds: half a dusk panorama, from the sun on the left to the dark side on the right, and the moon.

The colour is a complete sky without its alpha. Alpha is the coverage of the clouds alone, taken from their strokes.
How far a cloud is lit from below is in its red; the formula that reads it, with its numbers, is in build.py.
"""
import cv2
import numpy as np

from engine import Canvas, lay, paint_guide, scatter, stamp, vary
from shapes import fbm, mix, ramp, sampler, smooth, without_specks

W, H = 1536, 1024
# a cloud from its shadow to its brightest edge: towards the sun, and away from it
TOWARDS = ramp('#6A4A6E', '#94566F', '#D76865', '#F47C68')
AWAY = ramp('#443653', '#604663', '#8E5269', '#A25A6A')

# degrees from the sun, height of the lower edge, length, thickness; the picture spans 180 x 90 degrees.
# The outer 8 percent on both sides stay open, because the picture is mirrored there.
CLOUDS = (
    (90, 59, 46, 7), (128, 56, 34, 9), (50, 51, 40, 10), (138, 41, 22, 6), (94, 40, 46, 13), (45, 37, 30, 7),
    (124, 29, 42, 11), (69, 28, 42, 9), (33, 25, 20, 4), (139, 22.5, 22, 5), (100, 18.5, 34, 8), (47, 17, 38, 6),
    (128, 14, 40, 5), (77, 12, 32, 4.4), (30, 11, 20, 2.6), (145, 8, 22, 2.4), (108, 7.2, 40, 3), (55, 6.8, 38, 2.4),
    (82, 3.8, 30, 1.5), (32, 4, 24, 1.3), (134, 3.4, 34, 1.4),
)


def _gradient(stops, colours, v):
    return np.stack([np.interp(v, stops, colours[:, i]) for i in range(3)], -1).astype(np.float32)


def _open_sky(rng):
    """Broad flat steps; most of the change happens in the lowest 30 degrees, the part seen in play."""
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    up, away = 1 - y / H, x / W
    rough = fbm(W, H, 7, rng, 4, 0.5, 2.4)
    lift = np.round((up + rough * 0.012) * 36) / 36
    side = smooth(0.12, 0.95, np.round((away + rough * 0.03) * 20) / 20)
    stops = [0, .04, .10, .19, .36, .8]
    guide = mix(_gradient(stops, ramp('#EE9A74', '#EC8C74', '#C4707A', '#94597A', '#6A4C70', '#4B3B5C'), lift),
                _gradient(stops, ramp('#A5707E', '#8E6279', '#765472', '#614968', '#524061', '#4B3B5C'), lift), side).astype(np.float32)
    lean = sampler(fbm(W, H, 4, rng, 2, 0.5, 2) * 0.13, wrap=False)
    cv = Canvas(W, H)
    cv.cov[:] = 1
    paint_guide(cv, guide, lambda px, py: 0.14 + lean(px, py), ((30, 180, 21, False), (18, 110, 13, True), (10, 62, 8, True)), rng,
                tol=0.03, streak=0.05, dry=0.1, rag=0.2, wob=0.3)
    return cv


def _cloud(rng, torn, left, long, thick):
    """One torn cloud on a canvas of its own. Its lower edge is lit; from there strokes sweep up and lose themselves.

    `left` is its place in the picture, for the colour. Returns the canvas and where the middle of the lower edge lies on it.
    """
    small = np.interp(thick, [14, 80], [1, 0])
    # the strokes climb away from the sun; flatter near the horizon, and near both sides, where the mirror would make a V
    steep = np.interp(abs((left + long / 2) / W - 0.5), [0.1, 0.34], [1, 0.35])
    sweep = (0.62 - 0.32 * small) * (0.4 + 0.6 * steep)
    climb = rng.uniform(0.06, 0.13) * steep * long
    pad = 24
    w, h = (int(np.ceil(v / 8)) * 8 for v in (long + 1.6 * thick / np.tan(sweep) + 2 * pad, climb + thick * 1.6 + 2 * pad))
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    ends = np.linspace(0, 1, 9)
    bumps = np.concatenate([[0], rng.uniform(-0.2, 0.2, 7), [0]]) * thick
    gusts = rng.uniform(0.25, 0.95, 9)
    gusts[rng.integers(2, 7)] = 1.2

    def base(at):
        t = (at - pad) / long
        return h - pad - 0.2 * thick - climb * t + np.interp(t, ends, bumps)

    foot = x
    for _ in range(4):  # follow the sweep back down to the lower edge
        foot = x - (base(foot) - y) / np.tan(sweep)
    rise, t = base(foot) - y, (foot - pad) / long
    shift = rng.integers(0, 1024, 2)
    along = x * np.cos(sweep) - y * np.sin(sweep) + shift[0]
    across = x * np.sin(sweep) + y * np.cos(sweep) + shift[1]
    grain = max(0.45, min(1, thick / 70))
    tear = torn(along / grain, across / grain)
    full = np.interp(t, ends, gusts) * np.clip(t / 0.16, 0, 1) ** 0.7 * np.clip((1 - t) / 0.4, 0, 1) ** 0.6 * thick
    part = rise / np.maximum(full, 1e-3)
    inside = (t > 0) & (t < 1) & (full > 2) & (rise > full * 0.13 * tear) & (part < np.minimum(0.8 + 0.3 * tear, 1.25))
    mask = without_specks(inside, thick ** 2 / 3).astype(np.float32)
    step = np.digitize(part + 0.17 * tear, np.array([0.26, 0.52, 0.8]) * (1 + 0.5 * small))  # low bands have hardly any dark caps
    step = 3 - cv2.medianBlur(step.astype(np.uint8), 5 if small > 0.5 else 9)
    away = np.clip((x + left) / W, 0, 1)
    guide = mix(TOWARDS[step], AWAY[step], away).astype(np.float32)

    cv = Canvas(w, h)
    bend = sampler(fbm(w, h, 3, rng, 2) * 0.10, False)
    field = lambda px, py: -sweep + bend(px, py)
    size = np.clip(thick / 80, 0.3, 1.15)
    paint_guide(cv, guide, field, [(a * size, b * size, c * size, d) for a, b, c, d in (
        (17, 96, 9, False), (10, 66, 7, True), (6, 40, 5, True))], rng, tol=0.03, mask=mask, streak=0.05, dry=0.25, rag=0.4, wob=0.45)
    core = cv2.erode(mask, np.ones((5, 5), np.uint8)).repeat(cv.ss, 0).repeat(cv.ss, 1)
    cv.cov = np.maximum(cv.cov, core)
    # loose strokes over both edges
    px, py = scatter(w, h, 9 * size, rng)
    rim = (cv2.dilate(mask, np.ones((3, 3), np.uint8), iterations=2) > 0) & (cv2.erode(mask, np.ones((3, 3), np.uint8), iterations=3) == 0)
    on = sampler(rim, False)(px, py) & (rng.random(len(px)) < 0.4)
    px, py = px[on], py[on]
    lay(cv, px, py, field(px, py), rng.uniform(24, 80, len(px)) * size, rng.uniform(2.5, 6, len(px)) * size,
        vary(sampler(guide, False)(px, py), rng), field=field, profile='tear', dry=0.4, rag=0.3, streak=0.05, rng=rng)
    return cv, (pad + long / 2, h - pad - climb / 2)


def sky_clouds():
    rng = np.random.default_rng(41)
    sky = _open_sky(rng)
    torn = sampler(fbm(1024, 1024, 44, rng, 3, 0.55, 9))
    clouds = Canvas(W, H)
    for sun, height, length, thick in CLOUDS:
        cx, cy, long, thick = sun / 180 * W, (1 - height / 90) * H, length / 180 * W, thick / 90 * H
        cv, (mx, my) = _cloud(rng, torn, cx - long / 2 - 24, long, thick)
        stamp(clouds, cv, cx + cv.w / cv.ss / 2 - mx, cy + cv.h / cv.ss / 2 - my)
    for cv in (sky, clouds):
        cv.relief(0.035)
    out, cloud = sky.down(), clouds.down()
    # the cloud's colour reaches one pixel further than its alpha, so that no sky colour is filtered into its edge
    cover = cloud[..., 3]
    near = cv2.blur(cover, (3, 3))
    spread = cv2.blur(cloud[..., :3] * cover[..., None], (3, 3)) / np.maximum(near, 1e-5)[..., None]
    colour = np.where((cover > 0.3)[..., None], cloud[..., :3], spread)
    out[..., :3] = np.where((near > 0.01)[..., None], colour, out[..., :3])
    out[..., 3] = cover
    return out


def sky_moon():
    size = 512
    rng = np.random.default_rng(36)
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) + 0.5
    r = size * 0.4
    dx, dy = (x - size / 2) / r, (y - size / 2) / r
    d = np.hypot(dx, dy)
    seas = fbm(size, size, 3.2, rng, 4, 0.55) + 0.5 * fbm(size, size, 9, rng, 2) - 0.5 * smooth(0.6, 1, d) - 0.08 * dx
    tones = ramp('#6E6496', '#9690B0', '#BAC6CC', '#DDEFE2', '#EFF7EC')
    guide = tones[cv2.medianBlur(np.digitize(-seas, [-1.35, -0.75, -0.15, 0.95]).astype(np.uint8), 9)]
    cx, cy = rng.uniform(-0.7, 0.7, (2, 26)) * r + size / 2
    for i in range(26):
        rr = rng.uniform(5, 22) * (1 - 0.3 * abs(cx[i] / size - 0.5))
        q = np.hypot(x - cx[i], y - cy[i])
        guide = np.where((q < rr)[..., None], guide * 0.94, guide)
        guide = np.where(((q > rr * 0.8) & (q < rr) & (x + y < cx[i] + cy[i]))[..., None], guide * 1.08, guide)
    guide = guide.astype(np.float32)
    cv = Canvas(size)
    disc = (np.hypot(*((np.mgrid[0:cv.h, 0:cv.w] + 0.5) / cv.ss - size / 2)) - r)
    mask = np.clip(0.5 - disc, 0, 1).astype(np.float32)
    field = lambda px, py: np.arctan2(py - size / 2 + 0.35 * r, px - size / 2 + 0.9 * r) + np.pi / 2
    cv.cov[:] = mask
    paint_guide(cv, guide, field, ((26, 110, 15, False), (15, 60, 10, True), (8, 32, 6, True)), rng, tol=0.03, mask=(d < 1.02) * 1.0,
                streak=0.07, dry=0.12, rag=0.18)
    cv.cov = cv.cov * mask
    cv.relief(0.05)
    out = cv.down()
    # carry the rim colour a few pixels outwards, so that filtering finds no black next to the disc
    pull = np.minimum(1, 0.985 / d)
    rim = cv2.remap(out[..., :3], size / 2 + dx * pull * r - 0.5, size / 2 + dy * pull * r - 0.5, cv2.INTER_LINEAR)
    out[..., :3] = np.where((d < 1.04)[..., None], rim, 0)
    return out
