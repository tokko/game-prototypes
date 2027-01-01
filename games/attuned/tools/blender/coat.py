"""The wolf's coat masks: R veins, G iris, B fur (TECH.md 9.2).

wolf_coat.webp fits the UVs of L0's body, wolf_coat_all.webp the atlas of L1 and L2.
The painted veins are blotches, so the network is grown over the body's surface and the painted strokes
of the face are kept.
"""
import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

from lib.maps import webp
from lib.raster import paint
from paths import CHARS, SORCERERS

SIZE = 2048
SKIN = f'{SORCERERS}/werewolf/tex/Werewolf_Skin_BaseColor.png'
FUR_SHELLS = 3                    # body, head and ruff; the other shells are ears, eyes, claws and teeth
TRUNK, TWIG = 0.0085, 0.0030      # half widths in metres
# bone: share of the vein tips
TIPS = {'UpperChest': 13, 'Chest': 12, 'Spine': 7, 'Shoulder_L': 12, 'Shoulder_R': 12, 'UpperArm_L': 9,
        'UpperArm_R': 9, 'LowerArm_L': 4, 'LowerArm_R': 4, 'UpperLeg_L': 3, 'UpperLeg_R': 3, 'Neck': 6}


def grow_veins(co, tri, bone, shell, rng):
    """A tree of shortest paths over the surface, from the breast bone and from between the shoulder blades."""
    edges = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    edges = np.unique(np.sort(edges, 1), axis=0)
    edges = edges[(shell[edges] == 0).all(1)]
    length = np.linalg.norm(co[edges[:, 0]] - co[edges[:, 1]], axis=1)
    bumps = co[rng.choice(np.flatnonzero(shell == 0), 500, replace=False)]
    rough = cKDTree(bumps).query(co)[1]
    cost = length * (0.6 + 1.4 * rng.random(500)[rough[edges[:, 0]]]) * (0.5 + rng.random(len(edges)) ** 2 * 1.8)
    graph = coo_matrix((cost, (edges[:, 0], edges[:, 1])), shape=(len(co),) * 2).tocsr()
    body = np.flatnonzero(shell == 0)
    roots = [body[np.argmin(np.linalg.norm(co[body] - p, axis=1))] for p in ((0, -0.2, 1.70), (0, 0.25, 1.74))]
    _, before, _ = dijkstra(graph, directed=False, indices=roots, min_only=True, return_predecessors=True)
    use = np.zeros(len(co), int)
    for name, count in TIPS.items():
        choice = np.flatnonzero((bone == name) & (shell == 0))
        for tip in rng.choice(choice, count, replace=False):
            while tip >= 0:
                use[tip] += 1
                tip = before[tip]
    return before, use


def vein_points(co, before, use):
    """Dense points along the smoothed tree, with a half width that grows with the number of tips behind them."""
    nodes = np.flatnonzero((use > 0) & (before >= 0))
    smooth = co.copy()
    for _ in range(3):
        kids = np.zeros_like(co)
        number = np.zeros(len(co))
        np.add.at(kids, before[nodes], smooth[nodes])
        np.add.at(number, before[nodes], 1)
        has = nodes[number[nodes] > 0]
        smooth[has] = 0.5 * smooth[has] + 0.25 * smooth[before[has]] + 0.25 * kids[has] / number[has, None]
    steps = np.linspace(0, 1, 9)[:, None, None]
    points = smooth[nodes] * (1 - steps) + smooth[before[nodes]] * steps
    width = np.minimum(TWIG + 0.0011 * np.sqrt(use[nodes] - 1) * 1.6, TRUNK)
    return points.reshape(-1, 3), np.tile(width, len(steps))


def coat_mask(raw):
    data = np.load(f'{raw}/body_map.npz')
    uv, tri, co, bone, shell = (data[k] for k in ('uv', 'tri', 'co', 'bone', 'shell'))
    names = sorted(set(bone))
    label = np.array([names.index(b) for b in bone])
    place, covered = paint(uv, co[tri], SIZE)
    ids, _ = paint(uv, np.repeat(np.stack([label, shell], 1)[tri[:, :1]], 3, 1).astype(np.float32), SIZE)
    ids = np.rint(ids).astype(int)
    on = np.array(names)[ids[..., 0]]
    part = ids[..., 1]

    before, use = grow_veins(co, tri, bone, shell, np.random.default_rng(11))
    points, width = vein_points(co, before, use)
    veins = np.zeros((SIZE, SIZE), np.float32)
    here = covered & (part == 0)
    dist, near = cKDTree(points).query(place[here], distance_upper_bound=0.03)
    hit = np.isfinite(dist)
    value = np.zeros(len(dist))
    value[hit] = np.clip((width[near[hit]] - dist[hit]) / 0.0016 + 0.5, 0, 1)
    veins[here] = value

    image = np.asarray(Image.open(SKIN).convert('RGB'), np.float32) / 255
    red, green, blue = np.moveaxis(image, 2, 0)
    rosy = red - np.maximum(green, blue)
    painted = (rosy > 0.06) & (np.abs(green - blue) < 0.045) & (red > 0.45)
    x, y, z = np.moveaxis(place, 2, 0)
    muzzle = y < -0.29
    face = covered & (part == 1) & ~muzzle & (z > 2.0)
    strokes = ndimage.median_filter((painted & face).astype(np.uint8), 5).astype(np.float32)
    veins = np.maximum(veins, ndimage.gaussian_filter(strokes, 1.0))

    iris = covered & np.char.startswith(on, 'Eye_') & (part >= FUR_SHELLS) & (rosy > 0.12)
    nose = covered & (part == 1) & (np.linalg.norm(place - (0, -0.392, 2.035), axis=2) < 0.034)
    pads = ndimage.gaussian_filter((painted & (np.char.startswith(on, 'Hand_') | np.char.startswith(on, 'Toes_')
                                               | np.char.startswith(on, 'Foot_'))).astype(np.float32), 5) > 0.45
    ears = np.char.startswith(on, 'Ear_')
    fur = covered & ((part < FUR_SHELLS) | ears) & ~nose & ~pads
    # Texels outside the islands take the nearest value first; blurring before that would draw a line on every seam.
    nearest = tuple(ndimage.distance_transform_edt(~covered, return_distances=False, return_indices=True))
    layers = [veins[nearest], ndimage.gaussian_filter(iris[nearest].astype(np.float32), 0.7),
              ndimage.gaussian_filter(fur[nearest].astype(np.float32), 1.0)]
    return Image.fromarray((np.dstack(layers) * 255).astype(np.uint8))


def atlas(mask):
    """Cells of L1 and L2: body, hair (all fur) and outfit (no fur), as in lib.maps.cells."""
    from lib.maps import cells
    return cells([mask, Image.new('RGB', (64, 64), (0, 0, 255)), Image.new('RGB', (64, 64))])


def build(raw):
    mask = coat_mask(raw)
    for name, image in (('wolf_coat', mask.resize((1024, 1024), Image.BOX)), ('wolf_coat_all', atlas(mask))):
        with open(f'{CHARS}/{name}.webp', 'wb') as f:
            f.write(webp(image, 'lossless'))
