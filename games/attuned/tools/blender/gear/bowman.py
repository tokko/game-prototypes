"""Bowman: peaked hood over a dark face with a cloth on the mouth, crimson sash, torn coat tails, quiver."""
import math

import numpy as np
from mathutils import Matrix

from lib.forge import grid, hanging, hip_weights, lathe, ragged, smooth, strap, weigh
from lib.mesh import positions

TAILS = [('Cloak_1', (0, 0.15, 1.02)), ('Cloak_2', (0, 0.20, 0.80)), ('Cloak_3', (0, 0.24, 0.58)), (None, (0, 0.26, 0.38))]
BONES = {'pelvis': TAILS}
WORN = {'Quiver': Matrix.Translation((-0.075, 0.205, 1.36)) @ Matrix.Rotation(math.radians(-24), 4, 'Y')
        @ Matrix.Rotation(math.radians(8), 4, 'X')}


def peak(obj, height=0.085, back=0.05, brim=0.03):
    """Pulls the crown of a hood up and back into a point and its brim over the face."""
    top = max(v.co.z for v in obj.data.vertices)
    for v in obj.data.vertices:
        x, y, z = v.co
        t = max(0.0, (z - top + 0.17) / 0.17)
        v.co.x = x * (1 - 0.45 * t ** 2)
        v.co.z = z + height * t ** 2
        v.co.y = y + back * t ** 2 - brim * smooth(0.0, -0.10, y) * smooth(top - 0.26, top - 0.12, z) * (1 - 0.4 * t)


def shape_parts(parts):
    peak(parts['Male_Ranger_Head_Hood'])


def face(z, y=-0.005, mask='crimson'):
    """A dark head inside the hood and a cloth over mouth and nose; z is the height of the eyes."""
    dark = lathe('face', [(0.001, z + 0.12), (0.055, z + 0.10), (0.082, z + 0.05), (0.088, z), (0.082, z - 0.06),
                          (0.066, z - 0.11), (0.055, z - 0.16)], 'void', (0, y), 1.12, 16)
    cloth = lathe('cloth', [(0.090, z - 0.030), (0.094, z - 0.055), (0.088, z - 0.09), (0.080, z - 0.13), (0.088, z - 0.175)],
                  mask, (0, y), 1.18, 18, thick=0.005, arc=(-1.9, 1.9),
                  shape=lambda co, a: co - np.stack([0 * a, 0.016 * np.clip(np.cos(a), 0, 1) ** 8, 0 * a], -1))
    return [weigh(dark, 'Head'), weigh(cloth, 'Head')]


def mantle(kit, z=1.545, hem=0.235, cls='soot', rag=0.05):
    """A short cape over the shoulders, under the hood."""
    cape = lathe('mantle', [(0.090, z), (0.125, z - 0.012), (0.175, z - 0.030), (hem, z - 0.070), (hem + 0.030, z - 0.125)],
                 cls, (0, 0.035), 0.74, 30, thick=0.007)
    co = positions(cape)
    low = co[:, 2] < z - 0.115
    co[low, 2] -= rag * kit.rng.random(low.sum())
    cape.data.vertices.foreach_set('co', co.ravel())
    side = 0.6 * smooth(0.12, 0.27, np.abs(co[:, 0]))
    return weigh(cape, {'spine_03': 1 - side, 'clavicle_l': np.where(co[:, 0] > 0, side, 0),
                        'clavicle_r': np.where(co[:, 0] < 0, side, 0)})


def tail(kit, cls, top, bottom, width, rag):
    """The back of the coat, on its own chain of bones."""
    rows, cols = 12, 13
    t = np.linspace(0, 1, rows)[:, None]
    s = np.linspace(-1, 1, cols)[None]
    x = s * (width[0] + (width[1] - width[0]) * t)
    y = 0.150 + 0.12 * t - 0.05 * s ** 2 * (1 - t * 0.5) + 0.016 * t * np.sin(s * 9 + 1)
    co = np.stack(np.broadcast_arrays(x, y, top + (bottom - top) * t), -1)
    return grid('tail', ragged(co, rag, kit.rng), cls, thick=-0.006)


def coat_tails(waist, knee, chain, share=0.75):
    """Weights for the cloth of a coat: thighs in front, the chain behind."""
    follow = ([n for n, _ in chain[:-1]], [p[2] for _, p in chain[:-1]], 0.8)

    def hang(piece):
        return weigh(piece, hip_weights(positions(piece), waist, knee, share, tail=follow))
    return hang


def build(kit):
    torso = kit.skin('Male_Ranger_Body')
    pieces = [*face(1.715), mantle(kit)]
    hang = coat_tails(1.0, 0.58, TAILS)
    cloth = [
        hanging('side', 'soot', (0.35, 2.1), (0.160, 0.125, 1.04), (0.275, 0.230, 0.46), kit.rng, 9, 13, 3, 0.018, 0.20, cy=0.035),
        hanging('side', 'soot', (-2.1, -0.35), (0.160, 0.125, 1.04), (0.275, 0.230, 0.42), kit.rng, 9, 13, 3, 0.018, 0.20, cy=0.035),
        hanging('front', 'ash', (-0.02, 0.62), (0.164, 0.132, 1.05), (0.235, 0.215, 0.50), kit.rng, 9, 8, 2, 0.012, 0.14, cy=0.035),
        hanging('front', 'ash', (-0.62, -0.10), (0.164, 0.132, 1.05), (0.235, 0.215, 0.60), kit.rng, 9, 7, 2, 0.012, 0.14, cy=0.035),
        hanging('sash end', 'crimson', (-1.05, -0.62), (0.172, 0.140, 1.06), (0.275, 0.245, 0.44), kit.rng, 9, 6, 1, 0.016, 0.14, cy=0.035),
        tail(kit, 'soot', 1.06, 0.36, (0.12, 0.23), 0.20),
    ]
    pieces += [hang(piece) for piece in cloth]
    sash = strap('sash', torso, 'crimson', lambda a: 1.26 - 0.15 * np.sin(a) + 0.02 * np.cos(a), 0.085, 0.010, count=36, radius=(0.2, 0.15))
    belt = strap('belt', torso, 'crimson', lambda a: 1.045 + 0.008 * np.sin(2 * a), 0.075, 0.014, count=30, radius=(0.2, 0.15))
    return pieces + [torso.weigh(sash), torso.weigh(belt)]
