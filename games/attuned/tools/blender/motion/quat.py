"""Quaternions [x, y, z, w] and vectors as numpy arrays with the time axis first."""
import numpy as np


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def mul(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a), -1, 0)
    bx, by, bz, bw = np.moveaxis(np.asarray(b), -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
                     aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)


def inv(q):
    return np.asarray(q) * (-1, -1, -1, 1)


def turn(q, v):
    """Rotates vectors."""
    q, v = np.asarray(q), np.asarray(v)
    t = 2 * np.cross(q[..., :3], v)
    return v + q[..., 3:] * t + np.cross(q[..., :3], t)


def about(axis, degrees):
    half = np.radians(np.asarray(degrees, float))[..., None] / 2
    axis = np.broadcast_to(unit(np.asarray(axis, float)), half.shape[:-1] + (3,))
    return np.concatenate([axis * np.sin(half), np.cos(half)], -1)


def euler(pyr):
    """[pitch, yaw, roll] in degrees: forward, to the left, leaning to the left. Yaw is applied last."""
    p, y, r = np.moveaxis(np.asarray(pyr, float), -1, 0)
    return mul(about((0, 1, 0), y), mul(about((1, 0, 0), p), about((0, 0, 1), -r)))


def slerp(a, b, k):
    a, b = np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float))
    k = np.asarray(k, float)[..., None]
    dot = (a * b).sum(-1, keepdims=True)
    b = np.where(dot < 0, -b, b)
    angle = np.arccos(np.clip(np.abs(dot), 0, 1))
    s = np.sin(angle)
    small = s < 1e-5
    s = np.where(small, 1, s)
    return unit(np.where(small, a + (b - a) * k, (np.sin((1 - k) * angle) * a + np.sin(k * angle) * b) / s))


def frame(x, y):
    """Quaternion of the rotation that takes the axes to (x, y made square to x, x cross y)."""
    x = unit(x)
    y = unit(y - (x * y).sum(-1, keepdims=True) * x)
    return from_matrix(np.stack([x, y, np.cross(x, y)], -1))


def from_matrix(m):
    m = np.asarray(m, float)
    t = np.trace(m, axis1=-2, axis2=-1)
    options = np.stack([
        np.stack([1 + 2 * m[..., 0, 0] - t, m[..., 0, 1] + m[..., 1, 0], m[..., 0, 2] + m[..., 2, 0], m[..., 2, 1] - m[..., 1, 2]], -1),
        np.stack([m[..., 0, 1] + m[..., 1, 0], 1 + 2 * m[..., 1, 1] - t, m[..., 1, 2] + m[..., 2, 1], m[..., 0, 2] - m[..., 2, 0]], -1),
        np.stack([m[..., 0, 2] + m[..., 2, 0], m[..., 1, 2] + m[..., 2, 1], 1 + 2 * m[..., 2, 2] - t, m[..., 1, 0] - m[..., 0, 1]], -1),
        np.stack([m[..., 2, 1] - m[..., 1, 2], m[..., 0, 2] - m[..., 2, 0], m[..., 1, 0] - m[..., 0, 1], 1 + t], -1)], -2)
    best = np.argmax(np.stack([options[..., i, i] for i in range(4)], -1), -1)
    return unit(np.take_along_axis(options, best[..., None, None], -2)[..., 0, :])


def continuous(q):
    """Flips signs so that neighbours in time lie on the same half of the sphere."""
    sign = np.sign((q[1:] * q[:-1]).sum(-1))
    q = q.copy()
    q[1:] *= np.cumprod(np.where(sign == 0, 1, sign))[:, None]
    return q


def blend(a, b, k):
    """Like slerp, for whole movements over time: during one change from a to b it keeps to the same way round.

    slerp takes the shorter way at every moment and jumps when the two are half a turn apart.
    """
    way = continuous(mul(inv(a), b))
    moving = (k > 1e-3) & (k < 1 - 1e-3)
    change = np.cumsum(~moving)
    for n in np.unique(change[moving]):
        during = moving & (change == n)
        if (way[during, 3] * k[during] * (1 - k[during])).sum() < 0:
            way[during] *= -1
    half = np.arccos(np.clip(way[:, 3:], -1, 1))
    step = k[:, None] * half
    return mul(a, np.concatenate([unit(way[:, :3]) * np.sin(step), np.cos(step)], -1))
