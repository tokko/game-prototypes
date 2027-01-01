"""What the sprite sheets share: joining four cells, and a bent axis to paint along."""
import cv2
import numpy as np

CELL = 512


def sheet(cells):
    """Join four cells and spread their colours under the transparent parts, so that no dark fringe appears."""
    out = np.concatenate([np.concatenate(cells[:2], 1), np.concatenate(cells[2:], 1)], 0)
    colour, alpha = out[..., :3], out[..., 3:]
    size = out.shape[0]
    near = colour * alpha
    known = alpha.copy()
    fill = np.zeros_like(colour)
    have = np.zeros_like(alpha)
    for k in (3, 9, 27, 81, 201):
        w = cv2.blur(known, (k, k)).reshape(size, size, 1)
        c = cv2.blur(near, (k, k)) / np.maximum(w, 1e-6)
        use = (have == 0) & (w > 1e-4)
        fill = np.where(use, c, fill)
        have = np.maximum(have, use)
    out[..., :3] = colour * alpha + np.where(have > 0, fill, near.sum((0, 1)) / known.sum()) * (1 - alpha)
    return np.where(alpha > 0.98, np.dstack([colour, alpha]), out).astype(np.float32)


class Spine:
    """A bent axis with a width: turns (along, across) into pixels."""

    def __init__(self, pts, width):
        t = np.linspace(0, 1, 80)
        k = np.linspace(0, 1, len(pts))
        c = np.polyfit(k, np.asarray(pts, float), min(3, len(pts) - 1))
        self.p = np.stack([np.polyval(c[:, i], t) for i in (0, 1)], 1)
        d = np.gradient(self.p, axis=0)
        self.d = d / np.hypot(*d.T)[:, None]
        self.w = np.interp(t, *width)

    def at(self, u, v):
        i = np.clip(u, 0, 1) * 79
        look = lambda a: np.interp(i, np.arange(80), a)
        beyond = np.clip(u - 1, 0, None) * 300
        x = look(self.p[:, 0]) - look(self.d[:, 1]) * look(self.w) * v + look(self.d[:, 0]) * beyond
        y = look(self.p[:, 1]) + look(self.d[:, 0]) * look(self.w) * v + look(self.d[:, 1]) * beyond
        return x, y
