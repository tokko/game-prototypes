"""Modelling kit for the gear of the Ashen: grids, lathes, straps, tufts, sleeves. Blender space: +Z up, faces -Y.

Every piece is an object with a face attribute `cls` (index into palette.CLASSES), vertex attributes `glow` and
`sash` (what takes the element's colour) and vertex groups.
"""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from lib.mesh import activate, positions
from palette import CLASSES


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mark(obj, cls=None, glow=0.0, sash=0.0):
    """Sets the material class of all faces and the element masks of all vertices."""
    mesh = obj.data
    if cls is not None:
        if 'cls' not in mesh.attributes:
            mesh.attributes.new('cls', 'INT', 'FACE')
        mesh.attributes['cls'].data.foreach_set('value', np.full(len(mesh.polygons), CLASSES.index(cls), np.int32))
    for name, value in (('glow', glow), ('sash', sash)):
        if name not in mesh.attributes:
            mesh.attributes.new(name, 'FLOAT', 'POINT')
        mesh.attributes[name].data.foreach_set('value', np.broadcast_to(np.asarray(value, np.float32),
                                                                        len(mesh.vertices)).copy())
    return obj


def weigh(obj, weights):
    """weights: a bone name, or {bone name: value per vertex}."""
    if isinstance(weights, str):
        weights = {weights: np.ones(len(obj.data.vertices))}
    for bone, values in weights.items():
        group = obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone)
        for i, w in enumerate(np.broadcast_to(values, len(obj.data.vertices))):
            if w > 0.004:
                group.add([i], float(w), 'REPLACE')
    return obj


def project(obj):
    """Lays the faces out for the atlas by their direction."""
    activate(obj)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.01)
    bpy.ops.object.mode_set(mode='OBJECT')


def new(name, co, faces, uv=None):
    """uv: per vertex, or None for an automatic projection."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(p) for p in co], [], [tuple(int(i) for i in f) for f in faces])
    mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    mesh.uv_layers.new(name='UVMap')
    if uv is not None:
        vertex = np.empty(len(mesh.loops), np.int64)
        mesh.loops.foreach_get('vertex_index', vertex)
        mesh.uv_layers[0].data.foreach_set('uv', np.asarray(uv, np.float32)[vertex].ravel())
    else:
        project(obj)
    return obj


def flat(obj):
    obj.data.shade_flat()
    return obj


def apply(obj, kind, **settings):
    activate(obj)
    mod = obj.modifiers.new(kind, kind)
    for key, value in settings.items():
        setattr(mod, key, value)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def grid(name, co, cls, closed=False, thick=0.0, keep=None):
    """co: rows x columns x 3. `closed` joins the last column to the first; `keep(r, c)` drops faces."""
    rows, cols = co.shape[:2]
    if closed:
        co = np.concatenate([co, co[:, :1]], 1)   # a seam, so that the picture can wrap
        cols += 1
    across = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(co, axis=1), axis=2).mean(0))])
    along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(co, axis=0), axis=2).mean(1))])
    uv = np.stack(np.broadcast_arrays(across[None], -along[:, None]), -1).reshape(-1, 2)
    faces = [(r * cols + c, r * cols + c + 1, (r + 1) * cols + c + 1, (r + 1) * cols + c)
             for r in range(rows - 1) for c in range(cols - 1) if keep is None or keep(r, c)]
    obj = new(name, co.reshape(-1, 3), faces, uv)
    obj.data.shade_smooth()
    if thick:
        apply(obj, 'SOLIDIFY', thickness=thick, offset=-1.0, use_rim=True)
    if closed:
        weld(obj)
    return mark(obj, cls)


def weld(obj, distance=0.0002):
    apply(obj, 'WELD', merge_threshold=distance)


def ring(angle, rx, ry, cy, z):
    """Points around the body. Angle 0 is the front, positive to the character's left."""
    angle, rx, ry, cy, z = np.broadcast_arrays(angle, rx, ry, cy, z)
    return np.stack([rx * np.sin(angle), cy - ry * np.cos(angle), z], -1)


def lathe(name, profile, cls, centre=(0, 0), squash=1.0, count=24, thick=0.0, arc=(-math.pi, math.pi), keep=None,
          shape=None):
    """profile: rows of (radius, z), from top to bottom for an outside; `shape(points, angle)` may push the points."""
    whole = arc[1] - arc[0] > 6.28
    angle = np.linspace(*arc[::-1], count, endpoint=not whole)[None]
    r, z = (np.array(v)[:, None] for v in zip(*profile))
    co = ring(angle, r, r * squash, centre[1], z)
    co[..., 0] += centre[0]
    if shape:
        co = shape(co, np.broadcast_to(angle, co.shape[:2]))
    return grid(name, co, cls, whole, thick, keep)


def tube(name, path, radii, cls, count=8, up=(0, 0, 1), caps=True, flatten=1.0):
    """A round bar along a path."""
    path = np.asarray(path, float)
    ahead = np.gradient(path, axis=0)
    ahead /= np.linalg.norm(ahead, axis=1, keepdims=True)
    side = np.cross(np.asarray(up, float), ahead)
    weak = np.linalg.norm(side, axis=1) < 1e-3
    side[weak] = np.cross((1.0, 0.0, 0.0), ahead[weak])
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    top = np.cross(ahead, side)
    a = np.linspace(0, 2 * math.pi, count, endpoint=False)
    radii = np.broadcast_to(radii, len(path))[:, None, None]
    co = path[:, None] + radii * (np.cos(a)[None, :, None] * side[:, None] + flatten * np.sin(a)[None, :, None] * top[:, None])
    if caps:
        co = np.concatenate([path[:1, None].repeat(count, 1), co, path[-1:, None].repeat(count, 1)])
    return grid(name, co, cls, closed=True)


def chain(name, path, cls='iron', link=0.075, width=0.042, wire=0.008):
    """Links along a path, each turned a quarter against the one before. `link` is the outer length of one."""
    path = np.asarray(path, float)
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    pitch = link - 2.2 * wire
    links = []
    for k in range(max(1, int(far[-1] / pitch))):
        a, b = (np.array([np.interp(k * pitch + d, far, path[:, i]) for i in range(3)]) for d in (0, pitch))
        ahead = (b - a) / max(np.linalg.norm(b - a), 1e-6)
        side = np.cross(ahead, (0.3, 0.2, 1.0) if abs(ahead[2]) < 0.9 else (1.0, 0.2, 0))
        side /= np.linalg.norm(side)
        if k % 2:
            side = np.cross(ahead, side)
        long, wide = link / 2 - wire, width / 2 - wire
        loop = [(a + b) / 2 + ahead * long * u + side * wide * v
                for u, v in ((1, 0), (0.55, 1), (-0.55, 1), (-1, 0), (-0.55, -1), (0.55, -1), (1, 0))]
        links.append(tube(name, loop, wire, cls, 4, up=np.cross(ahead, side), caps=False))
    return join(links, name)


def faced(obj):
    """Lays the picture of a disc that looks to -Y out as a disc instead of a strip around it."""
    at = positions(obj)
    vertex = np.empty(len(obj.data.loops), np.int32)
    obj.data.loops.foreach_get('vertex_index', vertex)
    obj.data.uv_layers[0].data.foreach_set('uv', at[vertex][:, (0, 2)].astype(np.float32).ravel())
    return obj


def ragged(co, depth, rng, rows=2):
    """Tears the lower edge of a hanging grid (rows x columns x 3) into points of uneven length."""
    cols = co.shape[1]
    cut = rng.random(cols) * 0.5
    cut[::2] += 0.5
    for k in range(rows):
        step = co[-1 - k] - co[-2 - k]
        step /= np.linalg.norm(step, axis=1, keepdims=True)
        co[-1 - k] -= step * (cut * depth * (rows - k) / rows)[:, None]
    return co


def drape(arc, top, bottom, rng, rows=9, cols=17, folds=5, fold=0.02, rag=0.12, cy=0.03):
    """Points of a cloth that hangs around the hips. top, bottom: (half width, half depth, height)."""
    angle = np.linspace(*arc[::-1], cols)[None]
    t = np.linspace(0, 1, rows)[:, None]
    rx, ry, z = (top[i] + (bottom[i] - top[i]) * t for i in range(3))
    wave = fold * t * np.sin(angle / (arc[1] - arc[0]) * folds * 2 * math.pi + rng.random() * 6)
    wave = wave + fold * 0.6 * t * np.sin(angle * 11 + rng.random() * 6)
    return ragged(ring(angle, rx + wave, ry + wave, cy, z), rag, rng)


def hanging(name, cls, *shape, thick=0.006, **folds):
    """A cloth that hangs around the hips; see `drape`."""
    return grid(name, drape(*shape, **folds), cls, thick=thick)


def lined(name, co, cls, lining, closed=False, thick=0.008, sash=(0, 0)):
    """A cloth with another one inside. sash: of the cloth and of the lining."""
    obj = grid(name, co, cls, closed, thick)
    mesh = obj.data
    count = (co.shape[0] - 1) * (co.shape[1] - (0 if closed else 1))
    inside = mesh.polygons[count:2 * count]   # the modifier appends them in the order of the outside
    amount = np.full(len(mesh.vertices), sash[0])
    for face in inside:
        mesh.attributes['cls'].data[face.index].value = CLASSES.index(lining)
        amount[list(face.vertices)] = sash[1]
        for loop in face.loop_indices:
            mesh.uv_layers[0].data[loop].uv.x += 10   # beside the outside in the atlas, not on it
    return mark(obj, sash=amount)


def hip_weights(co, waist, knee, share=0.75, middle=0.10, tail=None):
    """Cloth from the waist follows the thighs. `tail`: (chain bone names, heights, share behind the body)."""
    t = smooth(0, 1, (waist - co[:, 2]) / (waist - knee))
    left = smooth(-middle, middle, co[:, 0])
    thigh = share * t
    out = {'thigh_l': thigh * left, 'thigh_r': thigh * (1 - left)}
    rest = 1 - thigh
    if tail:
        names, heights, amount = tail
        back = amount * smooth(0.05, 0.16, co[:, 1]) * t
        for name, w in chain_weights(co[:, 2], names, heights).items():
            out[name] = w * back
        for key in ('thigh_l', 'thigh_r'):
            out[key] = out[key] * (1 - back)
        rest = rest * (1 - back)
    out['pelvis'] = rest
    return out


def chain_weights(z, names, heights):
    """Weights along a hanging chain; heights are the bone heads from top to bottom."""
    centres = np.array(heights) - np.abs(np.gradient(np.array(heights))) / 2
    out = {n: np.zeros(len(z)) for n in names}
    place = np.interp(-z, -centres, np.arange(len(names)))
    for k, n in enumerate(names):
        out[n] = np.clip(1 - np.abs(place - k), 0, 1)
    return out


class Skin:
    """The surface of some parts of the body, to lay straps and sleeves on and to copy weights from."""

    def __init__(self, objects):
        co, faces, self.weights = [], [], []
        for obj in objects:
            start = len(co)
            co += [obj.matrix_world @ v.co for v in obj.data.vertices]
            faces += [[start + i for i in p.vertices] for p in obj.data.polygons]
            names = {g.index: g.name for g in obj.vertex_groups}
            self.weights += [{names[g.group]: g.weight for g in v.groups} for v in obj.data.vertices]
        self.tree = BVHTree.FromPolygons(co, faces)
        self.co = np.array(co)

    def shrink(self, point, axis, fallback):
        """The outermost surface point on the ray from outside through `point` to `axis`."""
        inward = Vector(axis) - Vector(point)
        far = Vector(axis) - inward.normalized() * 0.5
        hit = self.tree.ray_cast(far, inward.normalized(), 0.5)[0]
        return np.array(hit if hit is not None else fallback)

    def weigh(self, obj, blur=6):
        """Copies the weights of the nearest vertices."""
        out = {}
        points = positions(obj)
        for i, p in enumerate(points):
            d = np.linalg.norm(self.co - p, axis=1)
            near = np.argpartition(d, blur)[:blur]
            w = 1 / (d[near] + 0.01)
            for j, share in zip(near, w / w.sum()):
                for bone, value in self.weights[j].items():
                    out.setdefault(bone, np.zeros(len(points)))[i] += value * share
        total = sum(out.values())
        return weigh(obj, {b: v / total for b, v in out.items()})


def strap(name, skin, cls, height, width, lift=0.006, arc=(-math.pi, math.pi), cy=0.03, count=40, thick=0.006,
          radius=(0.17, 0.12)):
    """A band around the torso. height(angle) gives its middle."""
    whole = arc[1] - arc[0] > 6.28
    angle = np.linspace(*arc[::-1], count, endpoint=not whole)
    rows = []
    for k in (0.5, 0.17, -0.17, -0.5):
        z = height(angle) + k * width
        out = ring(angle, *radius, cy, z)
        row = [skin.shrink(p, (0, cy, p[2]), p) for p in out]
        rows.append(np.array(row))
    co = np.array(rows)
    middle = np.array([0, cy, 0]) * [1, 1, 0]
    out = (co - middle) * [1, 1, 0]
    out /= np.linalg.norm(out, axis=2, keepdims=True)
    reach = np.linalg.norm((co - middle)[..., :2], axis=2)
    reach = np.maximum(reach, reach.mean(0))          # a taut band does not follow a crease
    wide = np.concatenate([reach[:, -2:], reach, reach[:, :2]], 1) if whole else np.pad(reach, ((0, 0), (2, 2)), 'edge')
    reach = np.mean([wide[:, i:i + count] for i in range(5)], 0)
    co[..., :2] = middle[:2] + out[..., :2] * (np.maximum(reach, np.linalg.norm((co - middle)[..., :2], axis=2)) + lift)[..., None]
    return grid(name, co, cls, whole, thick)


def sleeve(name, skin, cls, side, along, lift, axis=(0.069, 1.456), count=14, thick=0.005, limit=0.12):
    """A tube around the stretched arm. along: distances from the middle; lift: gap to the skin at each."""
    a = np.linspace(0, 2 * math.pi, count, endpoint=False)
    rows = []
    for x, gap in zip(along, np.broadcast_to(lift, len(along))):
        row = []
        for angle in a:
            out = np.array([0, math.cos(angle), math.sin(angle)])
            middle = np.array([side * x, *axis])
            hit = skin.shrink(middle + out * limit, middle, middle + out * 0.05)
            row.append(middle + out * (min(np.linalg.norm(hit - middle), limit) + gap))
        rows.append(row)
    co = np.array(rows)
    return grid(name, co if side > 0 else co[:, ::-1], cls, True, thick)


def tufts(name, cls, roots, directions, length, width, rng, droop=0.35, thickness=0.35):
    """Clumps of fur: closed spikes with a ridge, bent downwards."""
    co, faces, uv = [], [], []
    for root, direction in zip(roots, directions):
        d = np.asarray(direction, float) / np.linalg.norm(direction)
        side = np.cross(d, (0, 0, 1.0))
        side /= np.linalg.norm(side)
        size, wide = length * rng.uniform(0.75, 1.25), width * rng.uniform(0.8, 1.2)
        start = len(co)
        point = np.asarray(root, float)
        lines = [(0.0, 0.55), (0.35, 0.95), (0.72, 0.60)]
        twist = rng.uniform(-0.25, 0.25)
        for t, w in lines + [(1.0, 0.0)]:
            top = np.cross(side, d)
            here = point + d * t * size + side * twist * t * size * 0.4 - np.array([0, 0, 1.0]) * droop * size * t * t
            if w:
                co += [here - side * wide * w / 2, here + top * wide * w * thickness, here + side * wide * w / 2]
                uv += [(k * wide / 2, -t * size) for k in (-1, 0, 1)]
            else:
                co.append(here)
                uv.append((0, -t * size))
        for r in range(2):
            a, b = start + 3 * r, start + 3 * r + 3
            faces += [(a, a + 1, b + 1, b), (a + 1, a + 2, b + 2, b + 1), (a + 2, a, b, b + 2)]
        a, tip = start + 6, start + 9
        faces += [(a, a + 1, tip), (a + 1, a + 2, tip), (a + 2, a, tip)]
    obj = new(name, co, faces, uv)
    obj.data.shade_smooth()
    obj['tufts'] = True
    return mark(obj, cls)


def prism(name, outline, depth, cls, edge=None):
    """A plate in the Y-Z plane of a weapon (outline: y, z), `depth` thick in x. `edge`: indices ground sharp."""
    n = len(outline)
    sharp = set(edge or ())
    co = [(0.15 * depth * s if i in sharp else depth * s, y, z) for s in (0.5, -0.5) for i, (y, z) in enumerate(outline)]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    faces += [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    obj = new(name, co, faces)
    apply(obj, 'TRIANGULATE')
    return flat(mark(obj, cls))


def move(obj, matrix):
    obj.data.transform(matrix)
    return obj


def stand(obj, at, angle):
    """Stands a small lathe piece upright on a wall that faces `angle` (0 is the front)."""
    out = Vector((math.sin(angle), -math.cos(angle), 0))
    return move(obj, Matrix.Translation(at) @ out.to_track_quat('Z', 'Y').to_matrix().to_4x4())


def join(objects, name):
    activate(objects[0])
    for obj in objects:
        obj.select_set(True)
    bpy.ops.object.join()
    objects[0].name = objects[0].data.name = name
    return objects[0]
