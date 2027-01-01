"""Paint the surface, sky and sprite pictures of assets/art and write them as WebP.

    python build.py              all pictures
    python build.py ground-ash   only the named ones
    python build.py --check      measure the written files

What the pictures hold:
- brush-strokes: data, not colour (load as linear). R long strokes, G dabs, B dry-brush breakup, above 0.5 on 60 percent.
  In R and G every value from 0.04 to 0.96 covers the same area: the mean is 0.5, and a threshold that rises evenly takes
  the strokes one after another. Lossless, because lossy WebP mixes the three channels.
- canvas-grain: grey, mean 0.5.
- ground-*, rock-paint: base colour, wrapping on all sides, drawn for about 5 m per tile.
- sky-clouds: u runs from the sun (0) to the side away from it (1), mirrored to close the circle; v runs evenly from the
  horizon to the zenith. The colour is a complete sky. For scrolling layers that get their colours from the shader, load
  it as linear, take the coverage of the clouds from alpha and how far they are lit from below from red:
      lit = clamp((r - 0.42 + 0.15 * u) / (0.54 - 0.17 * u), 0, 1)
  The outer 8 percent of both sides are open. Start the two layers at different angles, or the mirror shows.
- sky-moon: the disc fills 80 percent of the width; alpha is the disc; black further out.
- vfx-*, foliage: 2 x 2 cells of 512, row by row, straight alpha, colour continued under the transparent parts.
  vfx-smoke:    steam, rolling smoke, dust burst, low mist (grey, to be tinted; alpha is the density, thin at the rim)
  vfx-flame:    tall tongue, tongue curling right, two tips, feather-shaped flame
  vfx-feathers: black feather, white feather, reed plume, leaf
  foliage:      grass tuft, heather, hanging birch spray (hangs from the top centre), reeds; the others stand on y = 492

Needs numpy, scipy, opencv, numba and Pillow.
"""
import io
import sys
from concurrent.futures import ProcessPoolExecutor
from importlib import import_module
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[3] / 'assets' / 'art'
TILE = dict(quality=82)
SPRITE = dict(quality=86, alpha_quality=90)

# name: (module, function, WebP options)
PICTURES = {
    'brush-strokes': ('brushes', 'brush_strokes', dict(lossless=True, quality=100, levels=(52, 52, 9))),
    'canvas-grain': ('brushes', 'canvas_grain', dict(quality=60)),
    'ground-heath': ('ground', 'heath', TILE),
    'ground-leaflitter': ('ground', 'leaflitter', TILE),
    'ground-shore': ('ground', 'shore', TILE),
    'ground-scree': ('ground', 'scree', TILE),
    'ground-ash': ('ground', 'ash', TILE),
    'ground-snow': ('ground', 'snow', TILE),
    'rock-paint': ('ground', 'rock_paint', TILE),
    'sky-clouds': ('sky', 'sky_clouds', SPRITE),
    'sky-moon': ('sky', 'sky_moon', SPRITE),
    'vfx-smoke': ('smoke', 'vfx_smoke', SPRITE),
    'vfx-flame': ('fire', 'vfx_flame', SPRITE),
    'vfx-feathers': ('plants', 'vfx_feathers', SPRITE),
    'foliage': ('plants', 'foliage', SPRITE),
}


def encode(picture, levels=None, **options):
    picture = np.clip(picture, 0, 1)
    if levels:
        steps = np.array(levels) - 1
        picture = np.round(picture * steps) / steps
    out = io.BytesIO()
    Image.fromarray(np.round(picture * 255).astype(np.uint8)).save(out, 'WEBP', method=6, exact=True, **options)
    return out.getvalue()


def build(name):
    module, function, options = PICTURES[name]
    data = encode(getattr(import_module(module), function)(), **options)
    (OUT / f'{name}.webp').write_bytes(data)
    return name


def seam(a):
    """Difference across the wrapped border divided by the usual difference between neighbours; about 1 without a seam."""
    ratios = []
    for axis in (0, 1):
        step = np.abs(np.diff(a, axis=axis, append=np.take(a, [0], axis))).mean(tuple(i for i in range(a.ndim) if i != axis))
        ratios.append(step[-1] / step[:-1].mean())
    return max(ratios)


def check(names):
    total = 0
    for name in names:
        path = OUT / f'{name}.webp'
        size = path.stat().st_size
        total += size
        image = Image.open(path)
        a = np.asarray(image, np.float32)
        note = 'mean ' + ' '.join(f'{v:.0f}' for v in a.reshape(-1, a.shape[-1]).mean(0))
        if a.shape[-1] == 3:
            note += f'  seam {seam(a):.2f}'
        elif a.shape[0] == a.shape[1] == 1024:
            cells = a[..., 3].reshape(2, 512, 2, 512).transpose(0, 2, 1, 3).reshape(4, 512, 512)
            rim = max(max(c[0].max(), c[-1].max(), c[:, 0].max(), c[:, -1].max()) for c in cells)
            note += f'  highest alpha on a cell border {rim:.0f}'
        print(f'{name:18} {image.size[0]}x{image.size[1]} {image.mode:4} {size / 1024:7.0f} KB  {note}')
    print(f'{"total":18} {total / 1024:.0f} KB')


if __name__ == '__main__':
    named = [a for a in sys.argv[1:] if not a.startswith('-')]
    names = named or list(PICTURES)
    if '--check' not in sys.argv:
        OUT.mkdir(parents=True, exist_ok=True)
        with ProcessPoolExecutor(4) as pool:
            for name in pool.map(build, names):
                print('painted', name)
    check(names)
