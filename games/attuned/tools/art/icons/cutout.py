"""Cut heads and figures out of the character sheets (flat grey ground) into figures/.

python cutout.py [name | render.png ...]     a .png (from figures.py) is trimmed and stored under its own name
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image
from pymatting import estimate_alpha_cf, estimate_foreground_ml

HERE = os.path.dirname(os.path.abspath(__file__))
SHEETS = os.path.join(HERE, '..', '..', '..', 'reference', 'sheets')

# name: sheet, box, enlargement, largest gap to close (px), rectangles (in sheet px) to rub out: drool
CUTS = {
    'varn': ('werewolf-head', (520, 0, 960, 484), 2.4, 99999, []),
    'varn_side': ('werewolf-head', (1000, 0, 1536, 490), 1.3, 99999, []),
    'borran': ('minotaur-head', (650, 0, 1185, 425), 2.2, 99999, [(1026, 322, 1040, 384)]),
    'borran_front': ('minotaur-head', (60, 0, 622, 430), 1.2, 99999, []),
    'ysra': ('naga-head', (526, 8, 996, 500), 2.4, 900, []),
    'hernshaw': ('heron-body', (640, 0, 880, 190), 5.0, 30, []),
    'heron_front': ('heron-body', (625, 0, 890, 492), 1.8, 30, []),
    'heron_side': ('heron-body', (1150, 0, 1370, 180), 4.0, 30, []),
}

# drool hanging in front of dark fur: bright pixels inside these rectangles are painted over from their surroundings
HEAL = {'borran_front': [(298, 294, 307, 363), (336, 326, 351, 394), (346, 294, 356, 348)]}


def ground(rgb):
    """The sheet's grey, fitted with a plane on the pixels that are clearly ground."""
    h, w = rgb.shape[:2]
    y, x = np.mgrid[0:h, 0:w] / max(h, w)
    basis = np.stack([np.ones_like(x), x, y, x * y], -1).reshape(-1, 4)
    border = np.concatenate([rgb[:6].reshape(-1, 3), rgb[:, :6].reshape(-1, 3), rgb[:, -6:].reshape(-1, 3)])
    keep = np.abs(rgb - np.median(border, 0)).max(-1).ravel() < 0.03
    k, *_ = np.linalg.lstsq(basis[keep], rgb.reshape(-1, 3)[keep], rcond=None)
    return (basis @ k).reshape(h, w, 3)


def cut(name):
    sheet, (x0, y0, x1, y1), scale, gap, rub = CUTS[name]
    im = np.asarray(Image.open(os.path.join(SHEETS, sheet + '.png')).convert('RGB'))[y0:y1, x0:x1]
    if name in HEAL:
        spit = np.zeros(im.shape[:2], np.uint8)
        for a, b, c, d in HEAL[name]:
            spit[b - y0:d - y0, a - x0:c - x0] = im[b - y0:d - y0, a - x0:c - x0].max(-1) > 58
        im = cv2.inpaint(im, cv2.dilate(spit, np.ones((3, 3), np.uint8)), 4, cv2.INPAINT_TELEA)
    im = im.astype(np.float64) / 255
    back = ground(im)
    diff = np.abs(im - back).max(-1)
    core = cv2.morphologyEx((diff > 0.075).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, lab, stat, _ = cv2.connectedComponentsWithStats(core)
    core = (lab == 1 + np.argmax(stat[1:, 4])).astype(np.uint8)
    holes = cv2.bitwise_not(core * 255)
    n, lab, stat, _ = cv2.connectedComponentsWithStats((holes > 0).astype(np.uint8))
    for i in range(1, n):
        x, y, w, h, area = stat[i]
        inside = x > 0 and y > 0 and x + w < core.shape[1] and y + h < core.shape[0]
        if inside and area < gap:
            core[lab == i] = 1
    for a, b, c, d in rub:
        core[b - y0:d - y0, a - x0:c - x0] = 0
    sure = cv2.erode(core, np.ones((5, 5), np.uint8))
    near = cv2.dilate(core, np.ones((7, 7), np.uint8))
    trimap = np.where(sure > 0, 1.0, np.where(near > 0, 0.5, 0.0))
    trimap[(diff < 0.012) & (sure == 0)] = 0
    for a, b, c, d in rub:
        trimap[b - y0:d - y0, a - x0:c - x0] = 0
    alpha = estimate_alpha_cf(im, trimap)
    alpha = np.clip((alpha - 0.06) / 0.88, 0, 1)
    fore = estimate_foreground_ml(im, alpha)
    pre = np.dstack([fore * alpha[..., None], alpha]).astype(np.float32)
    big = np.clip(cv2.resize(pre, None, fx=scale, fy=scale, interpolation=cv2.INTER_LANCZOS4), 0, 1)
    a = big[..., 3]
    col = np.clip(big[..., :3] / np.maximum(a, 1e-3)[..., None], 0, 1)
    out = (np.dstack([col, a]) * 255 + 0.5).astype(np.uint8)
    ys, xs = np.nonzero(a > 0.03)
    out = out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    Image.fromarray(out).save(os.path.join(HERE, 'figures', name + '.webp'), quality=92, method=6)
    print(name, out.shape[1], 'x', out.shape[0])


def trim(path):
    im = Image.open(path)
    im = im.crop(im.getchannel('A').point(lambda v: 255 * (v > 8)).getbbox())
    im.thumbnail((520, 520), Image.LANCZOS)
    name = os.path.splitext(os.path.basename(path))[0]
    im.save(os.path.join(HERE, 'figures', name + '.webp'), quality=88, method=6)


if __name__ == '__main__':
    for name in sys.argv[1:] or CUTS:
        trim(name) if name.endswith('.png') else cut(name)
