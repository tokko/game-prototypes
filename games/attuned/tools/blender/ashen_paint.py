"""Paints the atlas of an Ashen (or of the weapons) and puts it into the GLB levels (TECH.md 12).

The colours of the source pictures are not used: they only tell which material a texel is and how light it is.
"""
import os

import numpy as np
from PIL import Image
from scipy import ndimage

from ashen_kinds import ASHEN
from lib.brush import median, paint_over
from lib.glb import Glb
from lib.maps import webp
from lib.raster import paint
from palette import CLASSES, RAMPS, ramp
from paths import ENEMIES, OUTFITS

SIZE = 1024
COLOURS = np.array([ramp(c) for c in CLASSES])


def wheel(place):
    """The eight-spoked wheel on the shield's face, in the shield's own space (metres)."""
    x, z = place[..., 0], place[..., 2]
    r, a = np.hypot(x, z), np.arctan2(x, z)
    spoke = (a + np.pi / 8) % (np.pi / 4) - np.pi / 8
    off = np.abs(r * np.sin(spoke))
    along = r * np.cos(spoke)
    shaft = (off < 0.013) & (r > 0.07) & (along < 0.325)
    barb = (np.abs(off - (0.335 - along) * 0.62) < 0.012) & (along > 0.255) & (along < 0.335)
    hoop = np.abs(r - 0.205) < 0.012
    return shaft | barb | hoop | ((r > 0.092) & (r < 0.112))


def planks(place):
    """Dark joints between the boards."""
    return np.abs((place[..., 0] + 0.05) % 0.1 - 0.05) < 0.0035


class Source:
    """The colour picture of an outfit at 2048, as value and kind of texel."""

    def __init__(self, name):
        image = Image.open(f'{OUTFITS}/T_{name}_BaseColor.png').convert('RGB').resize((2048, 2048), Image.BOX)
        rgb = np.asarray(image, np.float32) / 255
        red, green, blue = np.moveaxis(rgb, 2, 0)
        high, low = rgb.max(2), rgb.min(2)
        dull = (high - low) / np.maximum(high, 1e-3)
        self.value = rgb @ np.array([0.30, 0.59, 0.11], np.float32)
        self.kinds = {'metal': (blue > red - 0.02) & (high > 0.42), 'green': (green > red * 1.12) & (green > blue * 1.05),
                      'light': (high > 0.40) & (dull < 0.42), 'rest': np.ones_like(high, bool)}

    def look(self, uv, dye, default):
        """Value relative to the material's usual value, and the class, at each uv."""
        x = np.clip((uv[:, 0] % 1) * 2048, 0, 2047).astype(int)
        y = np.clip((1 - uv[:, 1] % 1) * 2048, 0, 2047).astype(int)
        cls = np.full(len(uv), default)
        free = np.ones(len(uv), bool)
        value = self.value[y, x]
        out = np.zeros(len(uv), np.float32)
        for name in ('metal', 'green', 'light', 'rest'):
            if name not in dye:
                continue
            here = free & self.kinds[name][y, x]
            if here.sum() > 20:
                low, high = np.percentile(value[here], (4, 96))
                out[here] = np.clip((value[here] - low) / max(high - low, 0.02), 0, 1) - 0.5
            cls[here] = CLASSES.index(dye[name])
            free &= ~here
        return out, cls


def fill(image, covered):
    nearest = ndimage.distance_transform_edt(~covered, return_distances=False, return_indices=True)
    return image[tuple(nearest)]


def stroke_direction(z, covered):
    """Strokes run down the garment: along the steepest change of height in the picture."""
    z = ndimage.gaussian_filter(fill(z, covered), 6)
    dy, dx = np.gradient(z)
    return np.arctan2(dy, dx)


def paint_atlas(data, dyes, picture, seed=5):
    """data: arrays of lib.unwrap.triangle_data; dyes: per source number, starting with 1."""
    rng = np.random.default_rng(seed)
    count = len(data['uv'])
    flat = np.repeat(np.stack([data['cls'], data['source'], data['part'] + 1], 1)[:, None], 3, 1).astype(np.float32)
    vary = np.concatenate([data['source_uv'], data['place'], data['open'][..., None], data['edge'][..., None],
                           data['normal']], 2)
    drawn, covered = paint(data['uv'], np.concatenate([flat, vary], 2), SIZE)
    cls, source, part = (np.rint(drawn[..., i]).astype(int) for i in range(3))
    source_uv, place, sky, edge, normal = (drawn[..., 3:5], drawn[..., 5:8], np.clip(drawn[..., 8], 0, 1), drawn[..., 9], drawn[..., 10:13])

    detail = np.zeros((SIZE, SIZE), np.float32)
    for number, dye in enumerate(dyes, 1):
        here = covered & (source == number)
        if here.any():
            detail[here], cls[here] = picture.look(source_uv[here], dye, 0)
    detail = median(detail * covered + 0.5, 7) - 0.5

    board = covered & (cls == CLASSES.index('plank'))
    painted = board & wheel(place)
    joints = board & ~painted & planks(place)
    cls[painted] = CLASSES.index('crimson')

    noise = ndimage.gaussian_filter(rng.standard_normal((SIZE, SIZE)), 9)
    noise /= noise.std()
    value = 0.02 + 0.64 * sky ** 1.4 + 0.55 * detail + 0.16 * normal[..., 2] + 0.9 * np.clip(edge, -0.25, 0.35) + 0.05 * noise
    value[painted] += 0.22
    value[joints] -= 0.30
    value = np.clip(value, 0, 1)

    soft = np.clip(value * 3, 0, 3)
    steps = np.rint(soft) * 0.7 + soft * 0.3           # four values with a little transition between them
    low = np.clip(np.floor(steps).astype(int), 0, 2)
    t = (steps - low)[..., None]
    colour = COLOURS[cls, low] * (1 - t) + COLOURS[cls, low + 1] * t
    warm = ndimage.gaussian_filter(rng.standard_normal((SIZE, SIZE)), 14)
    warm = (warm / warm.std())[..., None] * np.array([0.022, 0.0, -0.022])
    colour = np.clip(colour * (1 + warm), 0, 1)

    groups = np.where(covered, part * 100 + cls + 1, 0)
    islands = ndimage.label(covered)[0]
    groups = np.where(covered, groups + islands * 10000, 0)
    way = stroke_direction(place[..., 2], covered)
    colour = paint_over(colour, groups, way, rng, 24, 7, 3.5)
    colour = paint_over(colour, groups, way, rng, 13, 4, 3.0)
    base = fill(colour, covered)

    rough, metal = (np.array([RAMPS[c][i] for c in CLASSES])[cls] for i in (4, 5))
    orm = np.dstack([np.clip(0.35 + 0.65 * sky, 0, 1), np.clip(rough - 0.10 * (value - 0.5), 0.05, 1), metal])
    return [Image.fromarray((np.clip(p, 0, 1) * 255).astype(np.uint8)) for p in (base, fill(orm, covered))]


def dress(path, target, materials, pictures):
    """Puts the atlas into a raw GLB; without pictures the materials stay plain."""
    glb = Glb(path)
    maps = {}
    if pictures:
        base, orm = pictures
        maps = {'base': glb.add_picture(webp(base, 'base'), 'base'),
                'orm': glb.add_picture(webp(orm.resize((SIZE // 2, SIZE // 2), Image.BOX), 'orm'), 'orm')}
    for name in materials:
        glb.set_material(name, maps)
    glb.save(target)


def pack(kind, raw):
    row = ASHEN[kind]
    os.makedirs(ENEMIES, exist_ok=True)
    data = np.load(f'{raw}/paint.npz')
    dyes = [p['dye'] for p in row['parts'].values() if 'dye' in p]
    picture = Source('Peasant' if 'Peasant' in row['source'] else 'Ranger') if dyes else None
    pictures = paint_atlas(data, dyes, picture)
    pictures[0].save(f'{raw}/{kind}.atlas.png')
    for level in ('E0', 'E1', 'E2'):
        dress(f'{raw}/{kind}.{level}.raw.glb', f'{ENEMIES}/{kind}.{level}.glb', [f'{kind}_body', f'{kind}_gear'],
              pictures if level != 'E2' else None)


def pack_weapons(raw):
    os.makedirs(ENEMIES, exist_ok=True)
    pictures = paint_atlas(np.load(f'{raw}/paint.npz'), [], None)
    pictures[0].save(f'{raw}/weapons.atlas.png')
    dress(f'{raw}/weapons.raw.glb', f'{ENEMIES}/weapons.glb', ['weapons'], pictures)
