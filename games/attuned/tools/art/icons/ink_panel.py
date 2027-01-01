"""Ink wash laid down with a wide dry brush from left to right, on a transparent ground.

The HUD cuts it into nine slices, INSET pixels from each side; the middle is flat, so it can be stretched.
"""
import numpy as np

import brush

W, H, INSET = 768, 512, 96
INK = np.array([0x1B, 0x15, 0x26], np.float32) / 255


def bristle_ends(depth, row, rng):
    """Left or right edge: every clump of bristles lifts off at its own distance and leaves streaks."""
    clump = brush.noise((H, 4), (17, 4), rng)[:, 1] - 0.5
    fine = brush.noise((H, 4), (5, 4), rng)[:, 1] - 0.5
    reach = INSET * 0.40 - clump * 62 - fine * 26
    streak = brush.noise((H, INSET * 4), (2.6, 150), rng)[row, np.minimum(depth, INSET * 4 - 1)]
    inside = (depth - reach[row]) / 34
    tip = 4 + 26 * brush.noise((H, 4), (3, 4), rng)[:, 1]
    return np.clip((depth - tip[row]) / 9, 0, 1) * np.clip((inside + (streak - 0.5) * 2.6 + 0.35) * 3.2, 0, 1)


def long_side(depth, column, rng):
    """Top or bottom edge: runs along the stroke, so it waves slowly and frays into thin parallel lines."""
    wave = brush.noise((4, W), (4, 150), rng)[1] - 0.5
    line = INSET * 0.24 - wave[column] * 26
    streak = brush.noise((INSET * 4, W), (2.4, 170), rng)[np.minimum(depth, INSET * 4 - 1), column]
    return np.clip(depth / 5, 0, 1) * np.clip(((depth - line) / 16 + (streak - 0.5) * 2.8) * 3.0 + 0.5, 0, 1)


def panel():
    rng = np.random.default_rng(904)
    y, x = np.mgrid[0:H, 0:W]
    a = np.minimum.reduce([bristle_ends(x, y, rng), bristle_ends(W - 1 - x, y, rng), long_side(y, x, rng), long_side(H - 1 - y, x, rng)])
    border = np.minimum.reduce([x, W - 1 - x, y, H - 1 - y])
    edge = np.clip((INSET - border) / 30, 0, 1)
    a = a * edge + 1 - edge
    wash = (brush.noise((H, W), (4, 160), rng) - 0.5) * 0.05 * edge
    col = INK + wash[..., None] * [1.0, 0.85, 1.25]
    return (np.clip(np.dstack([col, a]), 0, 1) * 255 + 0.5).astype(np.uint8)
