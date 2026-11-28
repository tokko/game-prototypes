"""Regenerate the comparison pieces: python generate.py [knight|beast] [--preview] [--out DIR]

Writes <name>-night-4x.png, <name>-neutral-4x.png, the 1x (game scale) versions
and <name>-compare.png next to this file. Deterministic: no random state.
Needs numpy, Pillow and scipy. Comparison art only; the game never loads it.
"""
import os
import sys
import time
import numpy as np
from PIL import Image

import cel
import knight
import beast

HERE = os.path.dirname(os.path.abspath(__file__))
PIECES = {'knight': knight, 'beast': beast}


def paint(name, out_dir, preview=False):
    mod = PIECES[name]
    zoom = 4                                   # the large version is 4x game scale
    ss = 1 if preview else 2                   # supersampling on top of the large version
    scale = 2 if preview else zoom
    ppu = cel.PPU_GAME * scale * ss
    x0, x1, y0, y1 = mod.VIEW
    t = time.time()
    c = cel.Canvas(x0, x1, y0, y1, ppu, mod.MATERIALS)
    c.push(cel.rot_y(mod.YAW))
    mod.build(c)
    c.pop()
    c.ground()
    print(f'{name}: forms {time.time() - t:.1f}s, {c.W}x{c.H}')
    done = {}
    for label, light in (('night', cel.night_light(mod.LIFT_NIGHT)), ('neutral', cel.neutral_light(mod.CONTACT))):
        t = time.time()
        img = c.render(light)
        if preview:
            cel.save(img, os.path.join(out_dir, f'{name}-{label}-preview.png'), ss)
        else:
            big = cel.save(img, os.path.join(out_dir, f'{name}-{label}-4x.png'), ss)
            small = cel.save(img, os.path.join(out_dir, f'{name}-{label}-1x.png'), ss * zoom)
            done[label] = (big, small)
        print(f'{name} {label}: {time.time() - t:.1f}s')
    if not preview:
        # comparison sheet: night 4x beside neutral 4x, each with its 1x version inset
        (nb, ns), (db, ds) = done['night'], done['neutral']
        gap = 12
        sheet = np.full((nb.shape[0], nb.shape[1] * 2 + gap, 3), 24, dtype=np.uint8)
        sheet[:, :nb.shape[1]] = nb
        sheet[:, nb.shape[1] + gap:] = db
        for big_x, small in ((0, ns), (nb.shape[1] + gap, ds)):
            h, w = small.shape[:2]
            y = nb.shape[0] - h - 10
            x = big_x + nb.shape[1] - w - 10
            sheet[y - 2:y + h + 2, x - 2:x + w + 2] = 24
            sheet[y:y + h, x:x + w] = small
        Image.fromarray(sheet, 'RGB').save(os.path.join(out_dir, f'{name}-compare.png'))


if __name__ == '__main__':
    argv = sys.argv[1:]
    out_dir = HERE
    if '--out' in argv:                         # previews can be sent elsewhere
        k = argv.index('--out')
        out_dir = argv[k + 1]
        del argv[k:k + 2]
    names = [a for a in argv if not a.startswith('--')] or list(PIECES)
    for n in names:
        paint(n, out_dir, preview='--preview' in argv)
