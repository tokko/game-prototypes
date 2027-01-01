"""Draws per-triangle data into UV space, so that a texel knows where on the body it lies."""
import numpy as np


def paint(uv, values, size):
    """uv: n x 3 x 2, values: n x 3 x c. Returns size x size x c (row 0 is v = 1) and the covered area."""
    out = np.zeros((size, size, values.shape[2]), np.float32)
    covered = np.zeros((size, size), bool)
    px = np.stack([uv[..., 0] * size, (1 - uv[..., 1]) * size], -1)
    low = np.clip(np.floor(px.min(1)).astype(int) - 1, 0, size - 1)
    high = np.clip(np.ceil(px.max(1)).astype(int) + 1, 0, size - 1)
    for t in range(len(px)):
        a, b, c = px[t]
        area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(area) < 1e-9:
            continue
        x, y = np.meshgrid(np.arange(low[t, 0], high[t, 0] + 1) + 0.5, np.arange(low[t, 1], high[t, 1] + 1) + 0.5)
        w1 = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / area
        w2 = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area
        w0 = 1 - w1 - w2
        edge = -0.75 / max(np.sqrt(abs(area)), 1)
        inside = (w0 >= edge) & (w1 >= edge) & (w2 >= edge)
        rows, cols = (y[inside] - 0.5).astype(int), (x[inside] - 0.5).astype(int)
        w = np.stack([w0[inside], w1[inside], w2[inside]], 1)
        out[rows, cols] = w @ values[t]
        covered[rows, cols] = True
    return out, covered
