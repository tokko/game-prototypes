"""Paint the portraits, the spell icons and the ink panel into assets/art.

python build.py [portraits] [icons] [panel] [frost|fire|storm|stone|void|borran|ysra|hernshaw ...]
Needs numpy, scipy, opencv, pillow, pycairo and numba. The cut-outs and figures it uses are stored in figures/;
cutout.py and figures.py (Blender) make them again.
"""
import importlib
import os
import sys

import numpy as np
from PIL import Image

import ink_panel
import portraits

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'assets', 'art')

# row by row, as in VISUAL.md section 14; the number in a file name is the place in this list
ICONS = {
    'frost': ['ice_lance', 'rime_fan', 'hail_crown', 'glissade'],
    'fire': ['cinder_trio', 'flame_lash', 'comet', 'phoenix_rush'],
    'storm': ['arc', 'thunderclap', 'ball_lightning', 'boltstep'],
    'stone': ['boulder', 'spine_ridge', 'obelisk', 'quakestep'],
    'void': ['null_dart', 'gravity_well', 'eclipse', 'riftwalk'],
    'borran': ['magma_maul', 'kiln_roar', 'slag_barrage', 'horn_charge', 'bulwark', 'medallion'],
    'ysra': ['tidehook', 'riptide', 'constrict', 'mirrorpool', 'pour', 'medallion'],
    'hernshaw': ['pinions', 'reedbed', 'stillpoint', 'moult', 'crossing', 'coin'],
}
LARGE = {'borran-5': 256, 'ysra-5': 256, 'hernshaw-5': 512}     # medallions of 148 px; the coin is also a body in the sky


def save(pixels, name, quality):
    path = os.path.join(OUT, name + '.webp')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.fromarray(pixels).save(path, quality=quality, method=6)
    print(f'{name}.webp  {pixels.shape[1]} x {pixels.shape[0]}  {os.path.getsize(path) / 1024:.1f} KB', flush=True)


def main(want):
    if 'portraits' in want:
        for name in ('varn', 'borran', 'ysra', 'hernshaw'):
            img = portraits.sharpen(getattr(portraits, name)())
            save((img * 255 + 0.5).astype(np.uint8), 'portrait-' + name, 88)
        mask = Image.fromarray((portraits.varn_tint() * 255 + 0.5).astype(np.uint8)).resize((512, 512), Image.LANCZOS)
        save(np.dstack([np.full((512, 512, 3), 255, np.uint8), mask]), 'portrait-varn-tint', 88)      # a CSS mask: eyes and veins
    if 'panel' in want:
        save(ink_panel.panel(), 'ui-ink-panel', 86)
    for sheet, names in ICONS.items():
        if 'icons' in want or sheet in want:
            paint = importlib.import_module(sheet)
            for n, name in enumerate(names):
                cell = f'{sheet}-{n}'
                save(getattr(paint, name)().finish(LARGE.get(cell, 128)), 'icons/' + cell, 90)


if __name__ == '__main__':
    main(sys.argv[1:] or ['portraits', 'icons', 'panel'])
