"""Palettes, noise fields and outlines used by the painters."""
import cv2
import numpy as np
from scipy.spatial import Voronoi, cKDTree


def rgb(text):
    return np.array([int(text[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def ramp(*texts):
    return np.stack([rgb(t) for t in texts])


def mix(a, b, t):
    return a + (b - a) * np.asarray(t, np.float32)[..., None]


def smooth(lo, hi, v):
    t = np.clip((v - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def fbm(w, h, cells, rng, octaves=4, gain=0.5, aspect=1.0):
    """Smooth noise with mean 0 and deviation 1 that wraps on both axes. `aspect` above 1 stretches along x."""
    out = np.zeros((h, w), np.float32)
    amp = 1.0
    for o in range(octaves):
        cx = max(1, round(cells * 2 ** o / aspect))
        cy = max(1, round(cells * 2 ** o * h / w))
        g = rng.normal(size=(cy, cx)).astype(np.float32)
        g = np.pad(g, 3, mode='wrap')
        sx, sy = w / cx, h / cy
        m = np.float32([[1 / sx, 0, 3 - 0.5 + 0.5 / sx], [0, 1 / sy, 3 - 0.5 + 0.5 / sy]])
        out += amp * cv2.warpAffine(g, m, (w, h), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)
        amp *= gain
    out -= out.mean()
    return out / out.std()


def rank(v):
    """Replace values by their rank, 0 to 1, so that a threshold is a share of the area."""
    flat = np.argsort(np.argsort(v.ravel(), kind='stable'), kind='stable')
    return (flat.reshape(v.shape) / (v.size - 1)).astype(np.float32)


def sampler(img, wrap=True):
    """Function of (x, y) in final pixels, nearest pixel."""
    h, w = img.shape[:2]
    def at(x, y):
        i, j = np.floor(y).astype(int), np.floor(x).astype(int)
        return img[i % h, j % w] if wrap else img[i.clip(0, h - 1), j.clip(0, w - 1)]
    return at


def polygon(w, h, pts, ss=1):
    """Antialiased mask of a polygon in final pixels, drawn at ss times the size."""
    m = np.zeros((h * ss, w * ss), np.uint8)
    cv2.fillPoly(m, [np.round(np.asarray(pts) * ss * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return m.astype(np.float32) / 255


def blob(rng, n, r, rough=0.18, squash=1.0, turn=0.0):
    """A rough round outline of n corners about the origin."""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False) + rng.uniform(-0.35, 0.35, n) * 2 * np.pi / n
    rr = r * (1 + rng.uniform(-rough, rough, n))
    x, y = np.cos(a) * rr, np.sin(a) * rr * squash
    c, s = np.cos(turn), np.sin(turn)
    return np.stack([x * c - y * s, x * s + y * c], 1)


def band(size, lo, hi, rng, angle=0.0, stretch=1.0):
    """Even noise ranked from 0 to 1: only waves between lo and hi per tile, so no large patch gives a repeat away."""
    fy, fx = np.fft.fftfreq(size)[:, None] * size, np.fft.rfftfreq(size)[None] * size
    c, s = np.cos(angle), np.sin(angle)
    f = np.hypot((fx * c + fy * s) * stretch, -fx * s + fy * c)
    gain = smooth(lo * 0.7, lo, f) * (1 - smooth(hi, hi * 1.6, f)) / np.maximum(f, 1)
    return rank(np.fft.irfft2(np.fft.rfft2(rng.normal(size=(size, size))) * gain, (size, size)))


def cells(size, pts, metric=(1.0, 1.0)):
    """Voronoi cells that wrap: index of the nearest point, and how much closer it is than the second."""
    y, x = np.mgrid[0:size, 0:size].reshape(2, -1) + 0.5
    m = np.asarray(metric)
    d, i = cKDTree(np.mod(pts, size) * m, boxsize=size * m).query(np.stack([x, y], 1) * m, k=2, workers=-1)
    return i[:, 0].reshape(size, size), (d[:, 1] - d[:, 0]).reshape(size, size).astype(np.float32)


def borders(size, pts, rng, share, n=9, wander=0.06):
    """A share of the borders between wrapping cells, as wandering paths: X and Y with n points each."""
    grid = np.concatenate([pts + np.array([i, j]) * size for i in (-1, 0, 1) for j in (-1, 0, 1)])
    v = Voronoi(grid)
    ends = np.array([v.vertices[r] for r in v.ridge_vertices if -1 not in r])
    mid = ends.mean(1)
    ends = ends[((mid >= 0) & (mid < size)).all(1)]
    ends = ends[rng.random(len(ends)) < share]
    return wandering(ends[:, 0], ends[:, 1], rng, n, wander)


def wandering(a, b, rng, n=9, amount=0.06):
    """Paths from a to b that stray sideways by a share of their length."""
    q = np.linspace(0, 1, n)
    d = b - a
    off = np.cumsum(rng.normal(0, 1, (len(a), n)), 1)
    off -= off[:, :1] + (off[:, -1:] - off[:, :1]) * q
    off *= amount * 1.4 / np.sqrt(n)
    return a[:, :1] + d[:, :1] * q - d[:, 1:] * off, a[:, 1:] + d[:, 1:] * q + d[:, :1] * off


def without_specks(mask, area):
    """The mask without islands and holes smaller than `area` pixels."""
    mask = mask.astype(np.uint8)
    for value in (1, 0):
        _, label, stats, _ = cv2.connectedComponentsWithStats((mask == value).astype(np.uint8))
        small = stats[:, cv2.CC_STAT_AREA] < area
        small[0] = False
        mask = np.where(small[label], 1 - value, mask).astype(np.uint8)
    return mask > 0
