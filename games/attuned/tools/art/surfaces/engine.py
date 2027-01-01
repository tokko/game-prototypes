"""Brush-stroke engine.

A Canvas holds colour, coverage and paint thickness. `lay` puts batches of strokes on it, each with
bristle streaks that run along its curve, ragged ends, a wobbling edge and optional dry-brush gaps.
`paint_guide` turns a flat guide picture into strokes. A wrapping canvas is seamless by construction,
because every stroke that leaves one side comes back on the other.

Colours are sRGB floats from 0 to 1. Angles are radians, x to the right and y down.
"""
import os
import tempfile

import numpy as np

os.environ.setdefault('NUMBA_CACHE_DIR', os.path.join(tempfile.gettempdir(), 'attuned-surfaces-numba'))
from numba import njit, prange  # noqa: E402  (the cache directory must be set first)

SS = 2  # everything is painted at twice the size and averaged down


def _bristles(size=1024, seed=5):
    """Rows are bristles, columns run along the stroke. Mostly flat, with sparse light and dark streaks."""
    rng = np.random.default_rng(seed)
    f = np.fft.rfftfreq(size)
    soft = np.fft.irfft(np.fft.rfft(rng.normal(size=(size, size)), axis=1) * np.exp(-(f * 34) ** 2), size, axis=1)
    soft /= soft.std()
    streak = np.sign(soft) * np.clip(np.abs(soft) - 0.55, 0, 1.3) / 1.3
    load = soft + rng.normal(size=(size, 1)) * 0.8
    rank = np.argsort(np.argsort(load.ravel())).reshape(load.shape) / load.size
    return streak.astype(np.float32), rank.astype(np.float32)


STREAK, LOAD = _bristles()


@njit(cache=True, fastmath=True)
def _raster(rgb, cov, thick, X, Y, W, C0, C1, P, R0, K0, streak_t, load_t, mask, wrap):
    h, w = cov.shape
    n = X.shape[1]
    m = streak_t.shape[0] - 1
    use_mask = mask.shape[0] == h
    cum = np.zeros(n, np.float32)
    for k in range(X.shape[0]):
        opac, streak, dry, rag, wob, body, pitch, ridge = P[k]
        total = 0.0
        x0 = x1 = X[k, 0]
        y0 = y1 = Y[k, 0]
        wm = 0.0
        for i in range(n):
            if i:
                total += np.sqrt((X[k, i] - X[k, i - 1]) ** 2 + (Y[k, i] - Y[k, i - 1]) ** 2)
            cum[i] = total
            x0 = min(x0, X[k, i]); x1 = max(x1, X[k, i])
            y0 = min(y0, Y[k, i]); y1 = max(y1, Y[k, i])
            wm = max(wm, W[k, i])
        if total < 1.0:
            continue
        ix0 = int(np.floor(x0 - wm - 1)); ix1 = int(np.ceil(x1 + wm + 1))
        iy0 = int(np.floor(y0 - wm - 1)); iy1 = int(np.ceil(y1 + wm + 1))
        if not wrap:
            ix0 = max(ix0, 0); iy0 = max(iy0, 0); ix1 = min(ix1, w - 1); iy1 = min(iy1, h - 1)
        r0 = R0[k]; c0 = K0[k]
        for iy in range(iy0, iy1 + 1):
            # the part of this row that the stroke can touch
            lo = 1e6; hi = -1e6
            for i in range(n - 1):
                ay = Y[k, i]; dy = Y[k, i + 1] - ay
                ta = 0.0; tb = 1.0
                if abs(dy) > 1e-6:
                    ta = (iy - wm - 1 - ay) / dy; tb = (iy + wm + 1 - ay) / dy
                    if ta > tb:
                        ta, tb = tb, ta
                    ta = max(ta, 0.0); tb = min(tb, 1.0)
                elif abs(iy - ay) > wm + 1:
                    continue
                if ta > tb:
                    continue
                dx = X[k, i + 1] - X[k, i]
                xa = X[k, i] + ta * dx; xb = X[k, i] + tb * dx
                lo = min(lo, xa, xb); hi = max(hi, xa, xb)
            for ix in range(max(ix0, int(lo - wm - 1)), min(ix1, int(hi + wm + 1)) + 1):
                best = 1e12; u = 0.0; side = 0.0; hw = 0.0
                for i in range(n - 1):
                    ax = X[k, i]; ay = Y[k, i]
                    dx = X[k, i + 1] - ax; dy = Y[k, i + 1] - ay
                    l2 = dx * dx + dy * dy
                    if l2 < 1e-6:
                        continue
                    t = ((ix - ax) * dx + (iy - ay) * dy) / l2
                    if t < 0.0:
                        t = 0.0
                    elif t > 1.0:
                        t = 1.0
                    ex = ix - ax - t * dx; ey = iy - ay - t * dy
                    d2 = ex * ex + ey * ey
                    if d2 < best:
                        best = d2
                        u = cum[i] + t * (cum[i + 1] - cum[i])
                        hw = W[k, i] + t * (W[k, i + 1] - W[k, i])
                        side = 1.0 if dx * ey - dy * ex > 0 else -1.0
                d = np.sqrt(best)
                if hw < 0.3 or d > hw + 1.0:
                    continue
                s = side * d / hw
                v = (s + 1.0) * wm / pitch
                fr = r0 + v; fc = c0 + u / (pitch * 2.2)
                r = int(np.floor(fr)); c = int(np.floor(fc))
                tr = fr - r; tc = fc - c
                ra = r & m; rb = (r + 1) & m; ca = c & m; cb = (c + 1) & m
                st = ((streak_t[ra, ca] * (1 - tc) + streak_t[ra, cb] * tc) * (1 - tr)
                      + (streak_t[rb, ca] * (1 - tc) + streak_t[rb, cb] * tc) * tr)
                ld = ((load_t[ra, ca] * (1 - tc) + load_t[ra, cb] * tc) * (1 - tr)
                      + (load_t[rb, ca] * (1 - tc) + load_t[rb, cb] * tc) * tr)
                er = (r0 + 400 + (0 if side > 0 else 90)) & m
                edge = 1.0 - wob * (load_t[er, ca] * (1 - tc) + load_t[er, cb] * tc)
                a = (edge - abs(s)) * hw + 0.5
                if a <= 0.0:
                    continue
                a = min(a, 1.0)
                if rag > 0.0:
                    cut = load_t[ra, (c0 + 517) & m] * (1 - tr) + load_t[rb, (c0 + 517) & m] * tr
                    end = load_t[ra, (c0 + 233) & m] * (1 - tr) + load_t[rb, (c0 + 233) & m] * tr
                    a *= min(max((u - rag * 0.5 * cut) * 0.7 + 0.5, 0.0), 1.0)
                    a *= min(max((total - rag * end - u) * 0.7 + 0.5, 0.0), 1.0)
                q = u / total
                if dry > 0.0:
                    a *= min(max((ld - dry * (0.25 + 0.75 * q)) * 9.0 + 0.5, 0.0), 1.0)
                px = ix; py = iy
                if wrap:
                    px = ix % w; py = iy % h
                if use_mask:
                    a *= mask[py, px]
                a *= opac
                if a < 0.004:
                    continue
                f = 1.0 + streak * st
                old = cov[py, px]
                new = a + old * (1 - a)
                for j in range(3):
                    col = (C0[k, j] + (C1[k, j] - C0[k, j]) * q) * f
                    rgb[py, px, j] = (col * a + rgb[py, px, j] * old * (1 - a)) / new
                cov[py, px] = new
                z = body * (0.6 + 0.4 * ld) + ridge * max(0.0, abs(s) - 0.62) * 2.6
                thick[py, px] = z * a + thick[py, px] * (1 - a)


class Canvas:
    """Colour, coverage and paint thickness at SS times the final size."""

    def __init__(self, w, h=None, fill=None, wrap=False, ss=SS):
        h = h or w
        self.w, self.h, self.ss, self.wrap = w * ss, h * ss, ss, wrap
        self.rgb = np.zeros((self.h, self.w, 3), np.float32)
        self.cov = np.zeros((self.h, self.w), np.float32)
        self.thick = np.zeros((self.h, self.w), np.float32)
        if fill is not None:
            self.rgb[:] = fill
            self.cov[:] = 1

    def grid(self):
        """Pixel centres in final pixels."""
        y, x = np.mgrid[0:self.h, 0:self.w].astype(np.float32)
        return x / self.ss, y / self.ss

    def relief(self, amount=0.05, light=(-0.6, -0.8)):
        """Light on the ridges of the paint, from the upper left."""
        z = self.thick
        if self.wrap:
            gx = np.roll(z, -1, 1) - np.roll(z, 1, 1)
            gy = np.roll(z, -1, 0) - np.roll(z, 1, 0)
        else:
            gy, gx = np.gradient(z)
            gx, gy = gx * 2, gy * 2
        self.rgb *= (1 - amount * np.clip(gx * light[0] + gy * light[1], -1, 1))[..., None]

    def flatten(self, size=0.16, strength=0.7):
        """Even out brightness over large areas, so that repeats of a tile do not show."""
        lum = self.rgb @ np.array([0.3, 0.55, 0.15], np.float32)
        fy = np.fft.fftfreq(self.h)[:, None]
        fx = np.fft.rfftfreq(self.w)[None]
        sigma = size * self.w
        low = np.fft.irfft2(np.fft.rfft2(lum) * np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2)), lum.shape)
        self.rgb *= (1 + strength * (lum.mean() / np.maximum(low, 1e-3) - 1))[..., None].astype(np.float32)

    def down(self):
        """RGBA float picture at the final size; straight alpha."""
        s = self.ss
        a = self.cov.reshape(self.h // s, s, self.w // s, s).mean((1, 3))
        c = (self.rgb * self.cov[..., None]).reshape(self.h // s, s, self.w // s, s, 3).mean((1, 3))
        return np.dstack([c / np.maximum(a, 1e-4)[..., None], a]).clip(0, 1)


# Width along a stroke, q from 0 to 1.
PROFILES = {
    'flat': lambda q: np.minimum(1, 0.72 + 4 * q) * np.minimum(1, 0.6 + 3 * (1 - q)),
    'blade': lambda q: np.interp(q, [0, .25, .6, .85, 1], [.55, 1, .8, .4, 0]),
    'tear': lambda q: np.interp(q, [0, .06, .22, .5, .8, 1], [.25, .7, 1, .82, .36, 0]),
    'lens': lambda q: np.sin(np.pi * np.clip(q, 0, 1)) ** 0.75,
    'dab': lambda q: np.interp(q, [0, .1, .5, .9, 1], [.55, .95, 1, .8, .45]),
    'thread': lambda q: np.interp(q, [0, .1, .8, 1], [.6, 1, .8, .2]),
}


def _col(c, n, size=3):
    return np.broadcast_to(np.asarray(c, np.float32), (n, size)).copy()


def lay(cv, x, y, ang, length, width, colour, *, tip=None, profile='flat', curve=0.0, field=None, n=7,
        opac=0.96, streak=0.09, dry=0.0, rag=0.12, wob=0.22, body=1.0, pitch=1.5, ridge=0.5, mask=None,
        stop=None, centred=True, least=0.0, rng=None):
    """Lay strokes in the given order.

    x, y, length, width in final pixels. `field(x, y)` returns angles that the stroke follows; `curve` bends
    it by that many radians over its length. `rag` is the raggedness of the ends as a share of the length,
    `pitch` the width of a bristle. `stop(x, y, k)` returns True where a stroke must end.
    """
    rng = rng or np.random.default_rng(0)
    x = np.atleast_1d(np.asarray(x, np.float32))
    k = len(x)
    full = lambda v: np.broadcast_to(np.asarray(v, np.float32), (k,)).copy()
    y, length, width, curve = full(y), full(length), full(width), full(curve)
    ang = full(ang) if ang is not None else field(x, y)

    def march(x0, y0, dist, sign):
        X = np.empty((k, n), np.float32); Y = np.empty((k, n), np.float32)
        X[:, 0], Y[:, 0] = x0, y0
        step = dist / (n - 1)
        a, on = ang.copy(), np.ones(k, bool)
        base = ang - field(x, y) if field is not None else None
        for i in range(1, n):
            if field is not None:
                a = field(X[:, i - 1], Y[:, i - 1]) + base
            b = a + sign * curve * (i - 0.5) / (n - 1)
            nx, ny = X[:, i - 1] + sign * np.cos(b) * step, Y[:, i - 1] + sign * np.sin(b) * step
            if stop is not None:
                on &= ~stop(nx, ny, np.arange(k))
            X[:, i] = np.where(on, nx, X[:, i - 1])
            Y[:, i] = np.where(on, ny, Y[:, i - 1])
        return X, Y

    if centred:
        Xa, Ya = march(x, y, length / 2, -1)
        Xb, Yb = march(x, y, length / 2, 1)
        X = np.concatenate([Xa[:, ::-1], Xb[:, 1:]], 1); Y = np.concatenate([Ya[:, ::-1], Yb[:, 1:]], 1)
    else:
        X, Y = march(x, y, length, 1)
    draw(cv, X, Y, width, colour, tip=tip, profile=profile, opac=opac, streak=streak, dry=dry, rag=rag, wob=wob, body=body,
         pitch=pitch, ridge=ridge, mask=mask, least=least, rng=rng)


def draw(cv, X, Y, width, colour, *, tip=None, profile='flat', opac=0.96, streak=0.09, dry=0.0, rag=0.12, wob=0.22,
         body=1.0, pitch=1.5, ridge=0.5, mask=None, least=0.0, rng=None):
    """Paint strokes along given paths, one row of X and Y per stroke. Strokes shorter than `least` widths are left out."""
    k, s = len(X), cv.ss
    full = lambda v: np.broadcast_to(np.asarray(v, np.float32), (k,)).copy()
    width = full(width)
    seg = np.hypot(np.diff(X, axis=1), np.diff(Y, axis=1))
    cum = np.concatenate([np.zeros((k, 1)), np.cumsum(seg, 1)], 1)
    real = np.maximum(cum[:, -1:], 1e-3)
    W = PROFILES[profile](cum / real) * (width[:, None] / 2)
    W[real[:, 0] < least * width] = 0
    c0 = _col(colour, k)
    c1 = c0 if tip is None else _col(tip, k)
    P = np.stack([full(opac), full(streak), full(dry), full(rag) * real[:, 0] * s, full(wob), full(body),
                  full(pitch) * s, full(ridge)], 1).astype(np.float32)
    m = np.zeros((1, 1), np.float32) if mask is None else mask.astype(np.float32)
    _raster(cv.rgb, cv.cov, cv.thick, (X * s).astype(np.float32), (Y * s).astype(np.float32),
            (W * s).astype(np.float32), c0, c1, P, rng.integers(0, 1024, k), rng.integers(0, 1024, k),
            STREAK, LOAD, m, cv.wrap)


def scatter(w, h, spacing, rng, jitter=0.9):
    """Jittered grid in random order. Fits a whole number of cells, so it also wraps."""
    nx, ny = max(1, round(w / spacing)), max(1, round(h / spacing))
    gy, gx = np.mgrid[0:ny, 0:nx]
    x = (gx + 0.5 + rng.uniform(-jitter / 2, jitter / 2, gx.shape)) * w / nx
    y = (gy + 0.5 + rng.uniform(-jitter / 2, jitter / 2, gy.shape)) * h / ny
    order = rng.permutation(nx * ny)
    return x.ravel()[order].astype(np.float32), y.ravel()[order].astype(np.float32)


def vary(c, rng, value=0.03, hue=0.008):
    """Small differences between strokes of one value."""
    c = np.atleast_2d(np.asarray(c, np.float32))
    return np.clip(c * (1 + rng.normal(0, value, (len(c), 1))) + rng.normal(0, hue, c.shape) * c.max(1, keepdims=True), 0, 1).astype(np.float32)


def pick(img, x, y, wrap):
    """Nearest pixel of a picture in final pixels."""
    h, w = img.shape[:2]
    i, j = np.floor(y).astype(int), np.floor(x).astype(int)
    if wrap:
        return img[i % h, j % w]
    return img[i.clip(0, h - 1), j.clip(0, w - 1)]


def paint_guide(cv, guide, field, passes, rng, tol=0.045, mask=None, hue=0.008, **style):
    """Paint a guide picture (final size, few flat values) with strokes from large to small.

    Each pass is (width, length, spacing, detail). With `detail` only places where the canvas still differs from
    the guide by more than `tol` are painted. A stroke ends where the guide's colour changes, so borders
    stay crisp and are drawn by the strokes themselves.
    """
    h, w = guide.shape[:2]
    cv.rgb[:] = np.repeat(np.repeat(guide, cv.ss, 0), cv.ss, 1)  # whatever no stroke reaches still has the right value
    for width, length, spacing, detail in passes:
        x, y = scatter(w, h, spacing, rng)
        if detail:
            now = cv.rgb[::cv.ss, ::cv.ss] * cv.cov[::cv.ss, ::cv.ss, None]
            err = np.abs(pick(now, x, y, cv.wrap) - pick(guide, x, y, cv.wrap)).max(1)
            x, y = x[err > tol], y[err > tol]
        if mask is not None:
            on = pick(mask, x, y, cv.wrap) > 0.5
            x, y = x[on], y[on]
        if not len(x):
            continue
        own = pick(guide, x, y, cv.wrap)
        def stop(px, py, k):
            off = np.abs(pick(guide, px, py, cv.wrap) - own[k]).max(1) > tol
            if mask is not None:
                off |= pick(mask, px, py, cv.wrap) < 0.5
            return off
        jit = rng.normal(0, 0.12, len(x))
        opts = dict(profile='flat', curve=rng.normal(0, 0.15, len(x)), stop=stop, least=0.9, rng=rng)
        opts.update(style)
        lay(cv, x, y, field(x, y) + jit, length * rng.uniform(0.6, 1.25, len(x)),
            width * rng.uniform(0.7, 1.2, len(x)), vary(own, rng, hue=hue), field=field, **opts)


@njit(cache=True, parallel=True, fastmath=True)
def _over(dst, dc, dz, src, sa, sz, x0, y0, wrap):
    h, w = dc.shape
    for i in prange(sa.shape[0]):
        y = y0 + i
        if wrap:
            y %= h
        elif y < 0 or y >= h:
            continue
        for j in range(sa.shape[1]):
            a = sa[i, j]
            if a < 0.004:
                continue
            x = x0 + j
            if wrap:
                x %= w
            elif x < 0 or x >= w:
                continue
            new = a + dc[y, x] * (1 - a)
            for c in range(3):
                dst[y, x, c] = (src[i, j, c] * a + dst[y, x, c] * dc[y, x] * (1 - a)) / new
            dc[y, x] = new
            dz[y, x] = sz[i, j] * a + dz[y, x] * (1 - a)


def stamp(cv, layer, x, y):
    """Put a small transparent canvas on a large one, centred on x, y in final pixels."""
    _over(cv.rgb, cv.cov, cv.thick, layer.rgb, layer.cov, layer.thick,
          int(round(x * cv.ss)) - layer.w // 2, int(round(y * cv.ss)) - layer.h // 2, cv.wrap)
