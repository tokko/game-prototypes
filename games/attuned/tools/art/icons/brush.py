"""Brush-stroke engine: repaints a picture with oriented, bristled, overlapping strokes."""
import cv2
import numpy as np
from numba import njit


def noise(shape, cell, rng):
    """Smooth value noise in 0..1 with features of about `cell` pixels (scalar or (y, x))."""
    cy, cx = (cell, cell) if np.isscalar(cell) else cell
    h, w = shape
    grid = rng.random((int(h / cy) + 3, int(w / cx) + 3)).astype(np.float32)
    big = cv2.resize(grid, None, fx=cx, fy=cy, interpolation=cv2.INTER_CUBIC)
    oy, ox = rng.integers(0, max(1, big.shape[0] - h)), rng.integers(0, max(1, big.shape[1] - w))
    return np.clip(big[oy:oy + h, ox:ox + w], 0, 1)


def bristles(rng):
    """Streaks: fine across the stroke (rows), long along it (columns)."""
    n = 0.6 * noise((256, 512), (3, 60), rng) + 0.4 * noise((256, 512), (9, 110), rng)
    n = (n - n.min()) / (n.max() - n.min())
    return n.astype(np.float32)


@njit(cache=True, fastmath=True)
def _stroke(img, hgt, clip, best, su, ss, xs, ys, n, w, col, tex, ty, tx, opacity, dry, streak):
    h, wd = clip.shape
    x0 = max(0, int(xs[:n].min() - w - 2)); x1 = min(wd, int(xs[:n].max() + w + 3))
    y0 = max(0, int(ys[:n].min() - w - 2)); y1 = min(h, int(ys[:n].max() + w + 3))
    if x1 <= x0 or y1 <= y0:
        return
    for y in range(y0, y1):
        for x in range(x0, x1):
            best[y, x] = 1e9
    total = 0.0
    for i in range(n - 1):
        total += np.hypot(xs[i + 1] - xs[i], ys[i + 1] - ys[i])
    run = 0.0
    for i in range(n - 1):
        ax, ay, bx, by = xs[i], ys[i], xs[i + 1], ys[i + 1]
        dx, dy = bx - ax, by - ay
        l2 = dx * dx + dy * dy
        if l2 < 1e-6:
            continue
        ln = np.sqrt(l2)
        for y in range(max(y0, int(min(ay, by) - w - 1)), min(y1, int(max(ay, by) + w + 2))):
            for x in range(max(x0, int(min(ax, bx) - w - 1)), min(x1, int(max(ax, bx) + w + 2))):
                t = ((x - ax) * dx + (y - ay) * dy) / l2
                t = min(1.0, max(0.0, t))
                px, py = x - ax - t * dx, y - ay - t * dy
                d = px * px + py * py
                if d < best[y, x]:
                    best[y, x] = d
                    su[y, x] = (dx * (y - ay) - dy * (x - ax)) / ln
                    ss[y, x] = run + t * ln
        run += ln
    for y in range(y0, y1):
        for x in range(x0, x1):
            d = best[y, x]
            if d > (w + 1) * (w + 1) or clip[y, x] <= 0.003:
                continue
            s = ss[y, x] / max(total, 1e-6)
            grow = min(1.0, 0.45 + s * 5.0) * min(1.0, 0.25 + (1.0 - s) * 3.0)
            r = max(0.6, w * grow)
            edge = min(1.0, max(0.0, r + 0.5 - np.sqrt(d)))
            if edge <= 0:
                continue
            b = tex[(ty + int((su[y, x] / max(w, 1.0) + 1.2) * 30)) % 256, (tx + int(ss[y, x])) % 512]
            lift = dry * (0.25 + 0.75 * s)
            a = min(1.0, max(0.0, (b - lift * 0.8) * 6.0 + 1.0 - lift * 0.4))
            a *= edge * opacity * clip[y, x]
            k = 1.0 + streak * (b - 0.5)
            for c in range(3):
                img[y, x, c] += a * (min(1.0, max(0.0, col[c] * k)) - img[y, x, c])
            ridge = 0.35 + 0.65 * abs(su[y, x]) / max(r, 1.0)
            hgt[y, x] += a * (0.5 * b + 0.5 * ridge - hgt[y, x])


@njit(cache=True, fastmath=True)
def _trace(target, angle, x, y, step, count, limit, xs, ys, sign):
    """Follow the angle field from (x, y) until the picture changes colour by more than `limit`."""
    h, w = angle.shape
    n = 0
    c0 = target[int(y), int(x)].copy()
    pdx, pdy = 0.0, 0.0
    for i in range(count):
        xs[n] = x; ys[n] = y; n += 1
        a = angle[min(h - 1, max(0, int(y))), min(w - 1, max(0, int(x)))]
        dx, dy = np.cos(a) * sign, np.sin(a) * sign
        if i > 0 and dx * pdx + dy * pdy < 0:
            dx, dy = -dx, -dy
        x += dx * step; y += dy * step
        pdx, pdy = dx, dy
        if x < 0 or y < 0 or x >= w or y >= h:
            break
        t = target[int(y), int(x)]
        if abs(t[0] - c0[0]) + abs(t[1] - c0[1]) + abs(t[2] - c0[2]) > limit:
            break
    return n


@njit(cache=True, fastmath=True)
def _pass(img, hgt, target, clip, angle, seeds, w, length, limit, thresh, tex, rnd, opacity, dry, streak, vary):
    h, wd = clip.shape
    best = np.empty((h, wd), np.float32); su = np.empty((h, wd), np.float32); ss = np.empty((h, wd), np.float32)
    step = max(1.0, w * 0.5)
    half = max(2, int(length / step / 2))
    xa = np.empty(half + 1); ya = np.empty(half + 1); xb = np.empty(half + 1); yb = np.empty(half + 1)
    xs = np.empty(2 * half + 2); ys = np.empty(2 * half + 2)
    col = np.empty(3)
    for i in range(seeds.shape[0]):
        x, y = seeds[i, 0], seeds[i, 1]
        iy, ix = int(y), int(x)
        if clip[iy, ix] < 0.15:
            continue
        t = target[iy, ix]
        if thresh > 0:
            e = abs(img[iy, ix, 0] - t[0]) + abs(img[iy, ix, 1] - t[1]) + abs(img[iy, ix, 2] - t[2])
            if e < thresh:
                continue
        na = _trace(target, angle, x, y, step, half, limit, xa, ya, -1.0)
        nb = _trace(target, angle, x, y, step, half, limit, xb, yb, 1.0)
        n = 0
        for j in range(na - 1, 0, -1):
            xs[n] = xa[j]; ys[n] = ya[j]; n += 1
        for j in range(nb):
            xs[n] = xb[j]; ys[n] = yb[j]; n += 1
        if n < 2:
            continue
        if rnd[i, 0] > 0.5:
            xs[:n] = xs[:n][::-1].copy(); ys[:n] = ys[:n][::-1].copy()
        v = 1.0 + vary * (rnd[i, 1] - 0.5)
        for c in range(3):
            col[c] = min(1.0, max(0.0, t[c] * v + vary * 0.12 * (rnd[i, 2 + c] - 0.5)))
        _stroke(img, hgt, clip, best, su, ss, xs, ys, n, w * (0.75 + 0.5 * rnd[i, 5]), col, tex,
                int(rnd[i, 6] * 256), int(rnd[i, 7] * 512), opacity, dry, streak)


def flow(rgb, sigma=4.0, fallback=0.9):
    """Direction along the structures of a picture, smoothed; weak areas lean to `fallback` radians."""
    g = cv2.cvtColor(rgb.astype(np.float32), cv2.COLOR_RGB2GRAY)
    g = cv2.GaussianBlur(g, (0, 0), 1.2)
    gx, gy = cv2.Scharr(g, cv2.CV_32F, 1, 0), cv2.Scharr(g, cv2.CV_32F, 0, 1)
    e = [cv2.GaussianBlur(v, (0, 0), sigma) for v in (gx * gx, gy * gy, gx * gy)]
    weak = 0.02 * (e[0] + e[1]).mean() + 1e-6
    n = fallback + np.pi / 2
    e[0] += weak * np.cos(n) ** 2; e[1] += weak * np.sin(n) ** 2; e[2] += weak * np.cos(n) * np.sin(n)
    return (0.5 * np.arctan2(2 * e[2], e[0] - e[1]) + np.pi / 2).astype(np.float32)


def paint(target, clip, angle, rng, passes, base=None, relief=0.35, height=None):
    """Paint `target` (H, W, 3 in 0..1) inside `clip`.

    passes: dicts with w (half width in px), len, and optional density, limit, thresh, opacity, dry, streak, vary.
    """
    h, w = clip.shape
    clip = clip.astype(np.float32)
    angle = np.broadcast_to(np.asarray(angle, np.float32), (h, w)).copy()
    img = (target if base is None else base).astype(np.float32).copy()
    hgt = np.full((h, w), 0.5, np.float32) if height is None else height
    tex = bristles(rng)
    for p in passes:
        width = p['w']
        soft = cv2.GaussianBlur(target.astype(np.float32), (0, 0), max(0.6, width * p.get('blur', 0.35)))
        gap = width * 0.9 / p.get('density', 1.0)
        gy, gx = np.mgrid[0:h:gap, 0:w:gap]
        seeds = np.stack([gx.ravel(), gy.ravel()], 1) + rng.uniform(-0.6, 0.6, (gx.size, 2)) * gap
        seeds = seeds[(seeds[:, 0] >= 0) & (seeds[:, 1] >= 0) & (seeds[:, 0] < w - 1) & (seeds[:, 1] < h - 1)]
        rng.shuffle(seeds)
        wobble = angle + (noise((h, w), max(8, width * 5), rng) - 0.5) * p.get('wobble', 0.5)
        _pass(img, hgt, soft, clip, wobble.astype(np.float32), seeds, width, p['len'], p.get('limit', 0.35),
              p.get('thresh', 0.0), tex, rng.random((len(seeds), 8)), p.get('opacity', 0.9), p.get('dry', 0.3),
              p.get('streak', 0.25), p.get('vary', 0.12))
    if relief:
        img = emboss(img, hgt, relief, clip)
    return img


def emboss(img, hgt, k, clip=None):
    """Light the paint ridges from the upper left."""
    s = cv2.GaussianBlur(hgt, (0, 0), 0.8)
    d = cv2.Scharr(s, cv2.CV_32F, 1, 0) + cv2.Scharr(s, cv2.CV_32F, 0, 1)
    d = np.clip(d / 16.0, -0.35, 0.35)
    if clip is not None:
        d = d * clip
    return np.clip(img * (1 + k * d[..., None]), 0, 1)
