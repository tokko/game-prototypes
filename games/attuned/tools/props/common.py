"""Mesh helpers. Blender space: z up, the front of a prop faces -y (glTF +z)."""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

from layout import CELLS, PAD, SIZE

NAMES = list(CELLS)


class Mesh:
    """A bmesh whose faces carry the atlas cell they are painted from."""

    def __init__(self, bm=None):
        self.bm = bm or bmesh.new()
        self.cell = self.bm.faces.layers.int.get('cell') or self.bm.faces.layers.int.new('cell')
        self.uv = self.bm.loops.layers.uv.verify()
        # Faces that keep the UVs given to them.
        self.fixed = self.bm.faces.layers.int.get('fixed') or self.bm.faces.layers.int.new('fixed')

    def face(self, points, cell):
        verts = [self.bm.verts.new(p) for p in points]
        f = self.bm.faces.new(verts)
        f[self.cell] = NAMES.index(cell)
        return f

    def add(self, other):
        lookup = {}
        other.bm.verts.ensure_lookup_table()
        for f in other.bm.faces:
            verts = []
            for v in f.verts:
                if v not in lookup:
                    lookup[v] = self.bm.verts.new(v.co)
                verts.append(lookup[v])
            g = self.bm.faces.new(verts)
            g[self.cell], g[self.fixed] = f[other.cell], f[other.fixed]
            for a, b in zip(g.loops, f.loops):
                a[self.uv].uv = b[other.uv].uv
        return self

    def paint(self, cell, faces=None):
        for f in faces if faces is not None else self.bm.faces:
            f[self.cell] = NAMES.index(cell)

    def transform(self, matrix):
        self.bm.transform(matrix)
        return self

    def bounds(self):
        cos = [v.co for v in self.bm.verts]
        return (Vector([min(c[i] for c in cos) for i in range(3)]), Vector([max(c[i] for c in cos) for i in range(3)]))


def atlas_uv(cell, u, v):
    x, y, w, h = CELLS[cell][:4]
    return ((x + PAD + u * (w - 2 * PAD)) / SIZE, 1 - (y + PAD + (1 - v) * (h - 2 * PAD)) / SIZE)


def fit(values):
    """Shift or, if it cannot fit, scale swatch coordinates into 0..1. A swatch cannot repeat."""
    lo, hi = min(values), max(values)
    shift = math.floor(lo + 1e-4)
    values, lo, hi = [x - shift for x in values], lo - shift, hi - shift
    if hi <= 1 + 1e-4:
        return values
    if hi - lo <= 1:
        return [x - (hi - 1) for x in values]
    return [(x - lo) / (hi - lo) for x in values]


def islands(bm):
    seen, out = set(), []
    for f in bm.faces:
        if f in seen:
            continue
        seen.add(f)
        stack, island = [f], []
        while stack:
            g = stack.pop()
            island.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h not in seen:
                        seen.add(h)
                        stack.append(h)
        out.append(island)
    return out


def unwrap(mesh, offsets='island', seed=1):
    """Box projection in metres. offsets: 'island' shifts each loose part on its swatch, 'none' keeps
    masonry courses aligned across faces."""
    bm = mesh.bm
    bm.normal_update()
    rnd = random.Random(seed)
    for island in islands(bm):
        off = (rnd.random() * 0.5, rnd.random() * 0.5) if offsets == 'island' else (0.0, 0.0)
        for f in island:
            if f[mesh.fixed]:
                continue
            cell = NAMES[f[mesh.cell]]
            sw, sh = CELLS[cell][4:]
            n = f.normal
            axis = max(range(3), key=lambda i: abs(n[i]))
            coords = []
            for loop in f.loops:
                c = loop.vert.co
                if axis == 1:
                    coords.append((c.x if n.y < 0 else -c.x, c.z))
                elif axis == 0:
                    coords.append((c.y if n.x > 0 else -c.y, c.z))
                else:
                    coords.append((c.x, c.y))
            us = fit([a / sw + 0.5 + off[0] for a, _ in coords])
            vs = fit([b / sh + off[1] for _, b in coords])
            for loop, u, v in zip(f.loops, us, vs):
                loop[mesh.uv].uv = atlas_uv(cell, u, v)


def planar(mesh, faces, cell, u_of, v_of):
    """Fixed front projection, for pictures that must land on one spot."""
    for f in faces:
        f[mesh.cell] = NAMES.index(cell)
        f[mesh.fixed] = 1
        for loop in f.loops:
            c = loop.vert.co
            loop[mesh.uv].uv = atlas_uv(cell, min(1, max(0, u_of(c))), min(1, max(0, v_of(c))))


def loft(mesh, rings, cell, cap_bottom=False, cap_top=False, closed=True):
    """Quads between successive rings of points."""
    verts = [[mesh.bm.verts.new(p) for p in ring] for ring in rings]
    index = NAMES.index(cell)
    n = len(verts[0])
    faces = []
    for a, b in zip(verts, verts[1:]):
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            faces.append(mesh.bm.faces.new((a[i], a[j], b[j], b[i])))
    if cap_bottom:
        faces.append(mesh.bm.faces.new(list(reversed(verts[0]))))
    if cap_top:
        faces.append(mesh.bm.faces.new(verts[-1]))
    for f in faces:
        f[mesh.cell] = index
    return faces


def ring(centre, radius, sides, axis=Vector((0, 0, 1)), squash=1.0, phase=0.0):
    axis = axis.normalized()
    side = axis.orthogonal().normalized() if abs(axis.z) < 0.999 else Vector((1, 0, 0))
    other = axis.cross(side).normalized()
    return [Vector(centre) + side * (radius * math.cos(phase + 2 * math.pi * i / sides))
            + other * (radius * squash * math.sin(phase + 2 * math.pi * i / sides)) for i in range(sides)]


def rod(mesh, points, radii, sides, cell, caps=True):
    """A tapered tube along a polyline."""
    points = [Vector(p) for p in points]
    rings = []
    for i, p in enumerate(points):
        axis = points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]
        rings.append(ring(p, radii[i], sides, axis, phase=math.pi / sides))
    return loft(mesh, rings, cell, cap_bottom=caps, cap_top=caps)


def box(mesh, centre, half, cell, jitter=0.0, rot=(0, 0, 0), rnd=None):
    rnd = rnd or random.Random(int(abs(centre[0] * 977 + centre[2] * 131 + centre[1] * 53)))
    m = (Matrix.Translation(centre) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y')
         @ Matrix.Rotation(rot[0], 4, 'X'))
    pts = []
    for z in (-1, 1):
        for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            j = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * jitter
            pts.append(m @ (Vector((x * half[0], y * half[1], z * half[2])) + j))
    v = [mesh.bm.verts.new(p) for p in pts]
    index = NAMES.index(cell)
    for ids in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        f = mesh.bm.faces.new([v[i] for i in ids])
        f[mesh.cell] = index


def lumpy(mesh, centre, radii, cell, subdivisions=1, rough=0.25, seed=0):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=1.0)
    rnd = random.Random(seed)
    for v in bm.verts:
        k = 1 + rnd.uniform(-rough, rough)
        v.co = Vector(centre) + Vector((v.co.x * radii[0], v.co.y * radii[1], v.co.z * radii[2])) * k
    part = Mesh(bm)
    part.paint(cell)
    mesh.add(part)
    bm.free()


def jitter_field(mesh, amount, scale, weight=lambda c: 1.0, seed=0.0):
    """Displacement that depends only on position, so split vertices and tiles stay together."""
    offset = Vector((seed, seed * 1.7, seed * 2.3))
    for v in mesh.bm.verts:
        w = weight(v.co)
        if w > 0:
            v.co += noise.noise_vector(v.co * scale + offset) * (amount * w)


def material(name, atlas, emission=None):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.9
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(atlas, check_existing=True)
    mat.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    mat.node_tree.nodes.active = tex
    if emission:
        bsdf.inputs['Emission Color'].default_value = (*emission, 1.0)
        bsdf.inputs['Emission Strength'].default_value = 1.0
    mat.use_backface_culling = True
    return mat


def to_object(mesh, name, mat, parent=None):
    me = bpy.data.meshes.new(name)
    mesh.bm.normal_update()
    mesh.bm.to_mesh(me)
    for layer in ('cell', 'fixed'):
        me.attributes.remove(me.attributes[layer])
    for p in me.polygons:
        p.use_smooth = False
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if parent:
        ob.parent = parent
    mesh.bm.free()
    return ob
