"""Repaints a picture with short overlapping strokes, so that it reads as painted and not as sampled."""
import math

import cv2
import numpy as np

ANGLES = 24


def stamps(length, width, rng, count=5):
    """Stroke shapes: a flat brush with bristle gaps, for every angle."""
    size = int(math.ceil(length * 1.2)) | 1
    middle = size // 2
    y, x = np.mgrid[:size, :size] - middle
    out = []
    for a in range(ANGLES):
        turn = math.pi * a / ANGLES
        along, across = x * math.cos(turn) + y * math.sin(turn), -x * math.sin(turn) + y * math.cos(turn)
        shapes = []
        for _ in range(count):
            bristle = 0.75 + 0.25 * np.interp(across, np.linspace(-width, width, 7), rng.random(7))
            ends = length / 2 * (0.8 + 0.2 * np.interp(across, np.linspace(-width, width, 6), rng.random(6)))
            soft = np.clip((width / 2 - np.abs(across)) / 1.2 + 0.5, 0, 1) * np.clip((ends - np.abs(along)) / 2.0 + 0.5, 0, 1)
            shapes.append((soft * bristle).astype(np.float32))
        out.append(shapes)
    return out


def paint_over(image, groups, direction, rng, length=20, width=6, cover=5.0, jitter=0.07, strength=0.85):
    """image: h x w x c, 0 to 1. A stroke takes the colour under its middle and stays inside its group.

    groups: h x w integers (0 is empty); direction: angle of the stroke at each texel.
    """
    out = image.astype(np.float32).copy()
    shapes = stamps(length, width, rng)
    size = shapes[0][0].shape[0]
    middle = size // 2
    ys, xs = np.nonzero(groups)
    number = int(cover * len(ys) / (length * width))
    turn = (np.rint(direction / math.pi * ANGLES).astype(int)) % ANGLES
    high, wide = groups.shape
    for n in rng.integers(0, len(ys), number):
        y, x = ys[n], xs[n]
        y0, x0 = max(0, y - middle), max(0, x - middle)
        y1, x1 = min(high, y + middle + 1), min(wide, x + middle + 1)
        a = (turn[y, x] + rng.integers(-2, 3)) % ANGLES
        shape = shapes[a][rng.integers(5)][y0 - y + middle:y1 - y + middle, x0 - x + middle:x1 - x + middle]
        mask = shape * strength * (groups[y0:y1, x0:x1] == groups[y, x])
        colour = image[y, x] * (1 + jitter * rng.uniform(-1, 1))
        out[y0:y1, x0:x1] += mask[..., None] * (colour - out[y0:y1, x0:x1])
    return np.clip(out, 0, 1)


def median(image, size):
    """Median of a picture of floats; size in texels."""
    return cv2.medianBlur((np.clip(image, 0, 1) * 255).astype(np.uint8), size | 1).astype(np.float32) / 255
