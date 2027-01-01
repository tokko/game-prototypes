"""Shapes the icons share: faceted solids, tubes, flames, bolts, feathers."""
import numpy as np
from scipy.spatial import ConvexHull, cKDTree

import brush
import canvas as cv
from canvas import mix, ramp, rgb, spline

LIGHT = np.array([-0.55, -0.7, 0.55]) / np.linalg.norm([-0.55, -0.7, 0.55])


def turn(rx=0.0, ry=0.0, rz=0.0):
    """Rotation matrix from degrees; y points down, z to the viewer."""
    a, b, c = np.radians([rx, ry, rz])
    x = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return z @ y @ x


def facets(verts):
    """Flat faces of the convex hull: list of (normal, ordered vertices)."""
    v = np.asarray(verts, float)
    hull = ConvexHull(v)
    groups = {}
    for tri, eq in zip(hull.simplices, hull.equations):
        groups.setdefault(tuple(np.round(eq, 2)), set()).update(tri)
    out = []
    for eq, idx in groups.items():
        n = np.array(eq[:3]); n /= np.linalg.norm(n) + 1e-9
        p = v[list(idx)]
        c = p.mean(0)
        u = p[0] - c; u /= np.linalg.norm(u) + 1e-9
        w = np.cross(n, u)
        out.append((n, p[np.argsort(np.arctan2((p - c) @ w, (p - c) @ u))]))
    return out


def solid(layer, verts, stops, rng, light=LIGHT, jitter=0.08, edge=None, edge_w=0.5, edge_a=0.7, inner=0.12,
          alpha=1.0, back=0.0, grain=None):
    """Draw a convex solid with flat facets. `stops` maps light 0..1 to colour; `back` shows the far side through."""
    faces = facets(verts)
    for front in ((False, True) if back else (True,)):
        for n, p in sorted(faces, key=lambda f: f[1][:, 2].mean()):
            if (n[2] > 0.02) != front:
                continue
            v = 0.5 + 0.5 * float(n @ light) + rng.uniform(-jitter, jitter)
            q = p[:, :2]
            d = np.linalg.norm(q[:, None] - q[None], axis=-1)
            i, j = np.unravel_index(d.argmax(), d.shape)
            axis = q[i] - q[j]
            a = np.arctan2(axis[1], axis[0]) if grain is None else grain
            lo, hi = q[i], q[j]
            if lo[1] > hi[1]:
                lo, hi = hi, lo
            fill = (lo, ramp(stops, v + inner), hi, ramp(stops, v - inner))
            rim = None if edge is None else mix(ramp(stops, v + 0.16), edge, np.clip((v - 0.45) * 2.4, 0, 1))
            layer.poly(q, fill, alpha=alpha if front else back, angle=a, edge=rim,
                       edge_w=edge_w, edge_a=edge_a * (1 if front else 0.3))


def shard(tail, tip, width, sides=6, belly=0.62, roll=0.0, rng=None, rough=0.0, depth=1.0):
    """Vertices of a long crystal between two points of the picture plane; `belly` is where it is thickest."""
    a, b = np.array([*tail, 0.0]), np.array([*tip, 0.0])
    d = b - a; ln = np.linalg.norm(d); d /= ln
    n = np.array([-d[1], d[0], 0]); z = np.array([0, 0, 1.0])
    v = [a, b]
    for at, k in ((belly, 1.0), (belly - 0.16, 0.86), (belly * 0.38, 0.42)):
        for i in range(sides):
            t = roll + 2 * np.pi * i / sides
            r = width * k * (1 + (rng.uniform(-rough, rough) if rng is not None else 0))
            s = at + (rng.uniform(-rough, rough) * 0.12 if rng is not None else 0)
            v.append(a + d * ln * s + (n * np.cos(t) + z * np.sin(t) * depth) * r)
    return np.array(v)


def rock(rng, r=(1, 1, 1), n=26, square=0.35):
    """Vertices of a rough boulder with radii r."""
    p = rng.normal(size=(n, 3))
    p /= np.linalg.norm(p, axis=1)[:, None]
    cube = p / np.abs(p).max(1)[:, None]
    p = p * (1 - square) + cube * square
    return p * rng.uniform(0.82, 1.06, (n, 1)) * np.asarray(r)


def sample(path, t):
    """Point and direction (radians) at 0..1 of a curve."""
    p = np.asarray(path, float)
    i = np.clip(t * (len(p) - 1), 0, len(p) - 1.001)
    k = int(i)
    q = p[k] + (p[k + 1] - p[k]) * (i - k)
    d = p[k + 1] - p[k]
    return q, np.arctan2(d[1], d[0])


def along(path, width, caps=False):
    """Per pixel: position along a curve in icon units, signed offset / half width, and direction. `caps` rounds the ends."""
    p = np.asarray(path, float)
    d = np.gradient(p, axis=0)
    a = np.arctan2(d[:, 1], d[:, 0])
    ln = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    t = ln / ln[-1]
    w = np.array([width(v) for v in t]) if callable(width) else np.full(len(p), float(width))
    x, y = cv.grid()
    far, i = cKDTree(p).query(np.stack([x.ravel(), y.ravel()], 1))
    dx, dy = x.ravel() - p[i, 0], y.ravel() - p[i, 1]
    side = -dx * np.sin(a[i]) + dy * np.cos(a[i])
    on = dx * np.cos(a[i]) + dy * np.sin(a[i])
    s = (ln[i] + on).reshape(x.shape)
    u = (side / np.maximum(w[i], 1e-3)).reshape(x.shape)
    ends = ((i == 0) & (on < 0) | (i == len(p) - 1) & (on > 0)).reshape(x.shape)
    alpha = np.clip((1 - np.abs(u)) * w[i].reshape(x.shape) * cv.U + 0.5, 0, 1) * (far < w[i] + 0.5).reshape(x.shape)
    alpha = np.where(ends, np.clip((w[i] - far) * cv.U + 0.5, 0, 1).reshape(x.shape) * caps, alpha)
    return s.astype(np.float32), u.astype(np.float32), alpha.astype(np.float32), a[i].reshape(x.shape).astype(np.float32)


def tube(path, width, rng, stops, light=(-0.55, -0.8), streak=0.22, fibre=0.14, low=0.12, gloss=0.5, height=None, caps=False):
    """Round body along a curve (water, coil, cord): colour, alpha, brush direction and the coordinates (s, u).

    `height(s, u)` may add relief, for example scales, as a brightness offset.
    """
    s, u, a, ang = along(path, width, caps)
    up = np.clip(u, -1, 1)
    nz = np.sqrt(1 - up ** 2)
    side = -np.sin(ang) * light[0] + np.cos(ang) * light[1]
    h, n = 128, 1024
    tex = brush.noise((h, n), (h * fibre, 70), rng)
    tex = (tex - tex.mean()) / (tex.std() * 3)
    v = low + 0.62 * np.clip(up * side + nz * 0.55, 0, 1) + streak * tex[((up * 0.5 + 0.5) * (h - 1)).astype(int), np.clip(s * 5, 0, n - 1).astype(int)]
    v = v + gloss * np.clip(up * side * 0.9 + nz * 0.45, 0, 1) ** 9
    if height is not None:
        v = v + height(s, u)
    return ramp(stops, np.clip(v, 0, 1)), a, ang


def even(s, alpha, width):
    """Turn a position along a curve into one that keeps a pattern in proportion where the width changes."""
    q = np.linspace(0, max(1e-3, s[alpha > 0.5].max()), 200)
    w = np.maximum([width(v) for v in np.linspace(0, 1, 200)], 0.6)
    return np.interp(s, q, np.cumsum((q[1] - q[0]) / w)).astype(np.float32)


def hexes(x, y, size):
    """Hexagon tiling: 0 on the borders to 1 in the middle, and a random number per cell."""
    q = np.stack([x / size, y / size], -1)
    r = np.array([1, np.sqrt(3)])
    a = (q + r / 2) % r - r / 2
    b = q % r - r / 2
    g = np.where((a ** 2).sum(-1, keepdims=True) < (b ** 2).sum(-1, keepdims=True), a, b)
    ids = np.round((q - g) * 2).astype(int)
    e = np.abs(g)
    edge = 1 - 2 * np.maximum(e[..., 0], e[..., 0] * 0.5 + e[..., 1] * np.sqrt(3) / 2)
    cell = np.abs(np.sin(ids[..., 0] * 12.9898 + ids[..., 1] * 78.233) * 43758.5453) % 1
    return edge.astype(np.float32), cell.astype(np.float32)


def fire(path, width, rng, stops, ragged=0.9, cool=0.6, calm=0.12, fibre=0.16, length=16, cap=True):
    """Streaming fire as a field around a curve that runs from head to tail.

    `stops` map heat 0..1 to colour. The edge breaks into tongues towards the tail; the head stays round.
    Returns colour, alpha and brush direction.
    """
    p = np.asarray(path, float)
    d = np.gradient(p, axis=0)
    ang = np.arctan2(d[:, 1], d[:, 0])
    ln = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    x, y = cv.grid()
    dist, i = cKDTree(p).query(np.stack([x.ravel(), y.ravel()], 1))
    dx, dy = x.ravel() - p[i, 0], y.ravel() - p[i, 1]
    on = dx * np.cos(ang[i]) + dy * np.sin(ang[i])
    side = -dx * np.sin(ang[i]) + dy * np.cos(ang[i])
    t = ln[i] / ln[-1]
    w = np.maximum(np.array([width(v) for v in np.linspace(0, 1, 256)])[(t * 255).astype(int)], 0.05)
    h, n = 256, 1024
    tex = 0.65 * brush.noise((h, n), (h * fibre / 2, length * 4), rng) + 0.35 * brush.noise((h, n), (h * fibre / 5, length * 2), rng)
    tex = (tex - tex.mean()) / (tex.std() * 3.2)
    streak = tex[np.clip((side / w * 0.3 + 0.5) * h, 0, h - 1).astype(int), np.clip((ln[i] + on) * 4 + 80, 0, n - 1).astype(int)]
    v = 1 - dist / w + streak * (calm + (ragged - calm) * t ** 0.8)
    if not cap:
        v = np.where((i == 0) & (on < 0) | (i == len(p) - 1) & (on > 0), -1, v)
    heat = np.clip(v, 0, 1) ** 0.75 * (1 - cool * t) + 0.05 * streak
    a = ang[i] + np.where((i == 0) & (on < 0), np.arctan2(side, -on) , 0)
    shape = x.shape
    alpha = np.clip(v * w * cv.U * 0.6 + 0.5, 0, 1) * (v > -0.5)
    return ramp(stops, np.clip(heat, 0, 1)).reshape(*shape, 3), alpha.reshape(shape).astype(np.float32), a.reshape(shape).astype(np.float32)


def cloud(puffs, rng, stops, light=(-0.5, -0.7), rough=1.6, lumps=0.55, warm=None):
    """Billow of smoke, steam or dust from overlapping balls (x, y, r), lit from one side.

    `warm` = (colour, direction) adds a second light.
    """
    x, y = cv.grid()
    x = x + (brush.noise(x.shape, 26, rng) - 0.5) * 5 * rough + (brush.noise(x.shape, 9, rng) - 0.5) * 1.8 * rough
    y = y + (brush.noise(x.shape, 26, rng) - 0.5) * 5 * rough + (brush.noise(x.shape, 9, rng) - 0.5) * 1.8 * rough
    h = np.full(x.shape, -9.0, np.float32)
    for px, py, r in puffs:
        q = 1 - ((x - px) ** 2 + (y - py) ** 2) / r ** 2
        h = np.maximum(h, np.where(q > 0, np.sqrt(np.maximum(q, 0)) * r, q * r))
    alpha = np.clip(h * 0.9 + 0.2, 0, 1)
    g = cv.blur(np.maximum(h, 0) + lumps * brush.noise(x.shape, 14, rng), 0.5) * cv.U
    gy, gx = np.gradient(g)
    nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    v = 0.42 - 0.5 * (gx * light[0] + gy * light[1]) * nz * -1 * -1 + 0.18 * nz
    col = ramp(stops, np.clip(v, 0, 1))
    if warm is not None:
        k = np.clip(-(gx * warm[1][0] + gy * warm[1][1]) * nz * 1.2 - 0.1, 0, 1)[..., None]
        col = col * (1 - k) + rgb(warm[0]) * k
    return col, alpha.astype(np.float32), np.arctan2(gx, -gy).astype(np.float32)


def drop(peak=0.25, w=1.0, tail=1.0):
    """Width profile: round at the start, thickest at `peak`, pointed at the end."""
    def f(t):
        if t < peak:
            return w * np.sqrt(max(0.0, 1 - ((peak - t) / peak) ** 2))
        return w * max(0.0, 1 - ((t - peak) / (1 - peak)) ** tail) ** 1.15
    return f


def relief(height, light=(-0.55, -0.72, 0.62), depth=1.0):
    """Shading 0..1 of a height field in icon units, and its brush direction."""
    gy, gx = np.gradient(height * depth * cv.U)
    n = np.stack([-gx, -gy, np.ones_like(gx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    q = np.asarray(light) / np.linalg.norm(light)
    v = np.clip(n @ q, 0, 1)
    shine = np.clip(2 * n[..., 2] * v - q[2], 0, 1) ** 12
    return np.clip(0.12 + 0.72 * v + 0.55 * shine, 0, 1).astype(np.float32), np.arctan2(gx, -gy).astype(np.float32)


def leaf(w, peak=0.4):
    """Width profile pointed at both ends."""
    return lambda t: w * np.sin(np.pi * t ** (np.log(0.5) / np.log(peak))) ** 0.8


def bolt(a, b, rng, kinks=9, spread=0.13):
    """Jagged lightning path with hard angles."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a; ln = np.linalg.norm(d); d /= ln; n = np.array([-d[1], d[0]])
    t = np.sort(np.concatenate([[0, 1], (np.arange(1, kinks) + rng.uniform(-0.28, 0.28, kinks - 1)) / kinks]))
    side = rng.choice([-1, 1])
    off = [0.0]
    for i in range(1, kinks):
        off.append(side * rng.uniform(0.35, 1.0) * spread * ln * np.sin(np.pi * min(0.85, 0.2 + t[i])))
        side = -side
    off.append(0.0)
    return a + d * (t[:, None] * ln) + n * np.array(off)[:, None]


def jagged(layer, pts, w0, w1, colour, alpha=1.0):
    """Lightning stroke with hard corners, thinning from w0 to w1."""
    p = np.asarray(pts, float)
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    w = w0 + (w1 - w0) * t / t[-1]
    left, right = [], []
    for i in range(len(p)):
        d0 = p[i] - p[i - 1] if i else p[1] - p[0]
        d1 = p[i + 1] - p[i] if i < len(p) - 1 else d0
        d0 = d0 / np.linalg.norm(d0); d1 = d1 / np.linalg.norm(d1)
        m = d0 + d1; m /= np.linalg.norm(m) + 1e-9
        n = np.array([-m[1], m[0]])
        k = min(2.2, 1 / max(0.35, abs(n @ np.array([-d0[1], d0[0]]))))
        left.append(p[i] + n * w[i] * k); right.append(p[i] - n * w[i] * k)
    layer.poly(left + right[::-1], colour, alpha)
    layer.follow(p, max(w0, w1) * 2)


def feather(layer, base, tip, width, dark, light, shaft, rng, bend=0.12, gold=None, notch=3):
    """Flight feather: two vanes of slanted barbs on a bent shaft."""
    a, b = np.asarray(base, float), np.asarray(tip, float)
    d = b - a; n = np.array([-d[1], d[0]])
    path = spline([a, a + d * 0.5 + n * bend, b], 60)
    prof = lambda t: width * (np.clip((t - 0.10) / 0.18, 0, 1) ** 0.7) * np.clip((1 - t) / 0.30, 0, 1) ** 0.55
    cuts = rng.uniform(0.35, 0.92, notch)
    def cut(t, side):
        k = 1.0
        for i, c in enumerate(cuts):
            if i % 2 == side:
                k *= 1 - 0.5 * np.exp(-((t - c) / 0.018) ** 2)
        return k
    ts = np.linspace(0, 1, len(path))
    g = np.gradient(path, axis=0); g /= np.linalg.norm(g, axis=1)[:, None]
    nn = np.stack([-g[:, 1], g[:, 0]], 1)
    for side, col in ((0, dark), (1, light)):
        s = -1 if side == 0 else 1
        k = 0.72 if side == 0 else 1.0
        rim = path + nn * s * np.array([prof(t) * cut(t, side) * k for t in ts])[:, None]
        layer.poly(np.vstack([path, rim[::-1]]), (path[0], mix(col, dark, 0.35), path[-1], mix(col, light, 0.25)))
        if gold is not None:
            layer.line(rim[8:], width * 0.13, gold, 0.9)
        for i in range(8, len(path) - 4, 3):
            e = path[i] + (rim[min(i + 5, len(rim) - 1)] - path[i]) * 0.92
            layer.line([path[i], e], width * 0.05, mix(col, dark if i % 2 else light, 0.4), 0.7)
    layer.follow(path, 2 * width)
    layer.taper(path, lambda t: width * 0.09 * (1.2 - t), shaft, turn=False)
