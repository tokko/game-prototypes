"""Conversion of the CC0 sources and our rocks into atlas-painted pieces."""
import json
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

from common import NAMES, Mesh, atlas_uv, box, islands, jitter_field, loft, rod, unwrap


def smooth01(x):
    return min(1.0, max(0.0, x))


def interpolate(points, x):
    if x <= points[0][0]:
        return points[0][1]
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        if x <= bx:
            return ay + (by - ay) * (x - ax) / (bx - ax)
    return points[-1][1]


def verts_of(faces):
    """In a fixed order: a set would follow memory addresses and change the output between runs."""
    return list(dict.fromkeys(v for f in faces for v in f.verts))


def kaykit(folder, name, skip=()):
    """KayKit paints by looking up a small colour strip. That colour decides the surface of each face."""
    bpy.ops.object.select_all(action='DESELECT')
    before = set(bpy.data.objects)
    path = folder / (f'{name}.gltf.glb' if (folder / f'{name}.gltf.glb').exists() else f'{name}.glb')
    bpy.ops.import_scene.gltf(filepath=str(path))
    new = [o for o in bpy.data.objects if o not in before]
    out = Mesh()
    bpy.context.view_layer.update()
    for ob in new:
        if ob.type != 'MESH' or any(s in ob.name for s in skip):
            continue
        image = next(n.image for n in ob.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE')
        pixels = image.pixels[:]
        w, h = image.size
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bm.transform(ob.matrix_world)
        uv = bm.loops.layers.uv.active
        part = Mesh(bm)
        for f in bm.faces:
            u = sum(l[uv].uv.x for l in f.loops) / len(f.loops)
            v = sum(l[uv].uv.y for l in f.loops) / len(f.loops)
            k = (int(v % 1 * h) * w + int(u % 1 * w)) * 4
            r, g, b = pixels[k:k + 3]
            f[part.cell] = NAMES.index(colour_class(r, g, b))
        out.add(part)
        bm.free()
    for ob in new:
        bpy.data.objects.remove(ob)
    bmesh.ops.remove_doubles(out.bm, verts=out.bm.verts, dist=0.0005)
    return out


def colour_class(r, g, b):
    if r > 0.3 and g < r * 0.45 and b < r * 0.45:
        return 'crimson'
    if r > g * 1.15 and r > b * 1.2:
        return 'wood'
    return 'masonry' if (r + g + b) / 3 > 0.27 else 'capstone'


def remap(mesh, table):
    for f in mesh.bm.faces:
        name = NAMES[f[mesh.cell]]
        if name in table:
            f[mesh.cell] = NAMES.index(table[name])


def loose_stones(mesh):
    """KayKit's separate relief bricks become single stones with their own patch of paint."""
    parts = sorted(islands(mesh.bm), key=len, reverse=True)
    for part in parts[1:]:
        if len(part) <= 30:
            for f in part:
                f[mesh.cell] = NAMES.index('stone')


def cut(mesh, axis, values):
    normal = Vector((0, 0, 0))
    normal[axis] = 1
    for value in values:
        geom = list(mesh.bm.verts) + list(mesh.bm.edges) + list(mesh.bm.faces)
        bmesh.ops.bisect_plane(mesh.bm, geom=geom, plane_co=normal * value, plane_no=normal)


# The inner curve of the KayKit doorway and arched window: (distance from the middle, height).
ROUND_ARCH = [(0, 2.86), (0.5, 2.86), (0.72, 2.8), (0.91, 2.65), (1.04, 2.42), (1.09, 2.16)]


def point_arch(mesh):
    """Turns the round opening into a pointed one. Stones further up move less, the top course not at all."""
    half, spring, apex = 1.09, 2.16, 3.17
    for v in mesh.bm.verts:
        c = v.co
        x = abs(c.x)
        if x >= half or not spring - 0.06 < c.z < 3.2:
            continue
        old = interpolate(ROUND_ARCH, x)
        new = spring + (apex - spring) * (1 - (x / half) ** 1.5)
        fade = 1.0 if c.z <= old + 0.06 else smooth01((3.2 - c.z) / (3.2 - old - 0.06))
        c.z = min(3.19, c.z + (new - old) * fade)


def steps(*levels):
    """A ragged wall top as broken courses: (x where the level starts, height), ending at x = 2."""
    points = []
    for (x, z), (nx, _) in zip(levels, levels[1:] + ((2.04, 0),)):
        points += [(x + 0.04, z), (nx - 0.04, z)]
    return points


def ruin_top(mesh, profile):
    """Lowers everything above a ragged line. Stones that lie wholly above it are removed."""
    for part in sorted(islands(mesh.bm), key=len, reverse=True)[1:]:
        verts = verts_of(part)
        centre = sum((v.co for v in verts), Vector()) / len(verts)
        if centre.z > interpolate(profile, centre.x) - 0.2:
            bmesh.ops.delete(mesh.bm, geom=verts, context='VERTS')
    for v in mesh.bm.verts:
        top = interpolate(profile, v.co.x) + noise.noise(Vector((v.co.x * 2.1, v.co.y * 3.0, 4.2))) * 0.16
        if v.co.z > top:
            v.co.z = top
    bmesh.ops.dissolve_degenerate(mesh.bm, edges=mesh.bm.edges, dist=0.002)


def weather(mesh, amount=0.05, seed=3.0):
    """Uneven stone. The two ends and the foot stay flat so that neighbours meet."""
    lo, hi = mesh.bounds()

    def weight(c):
        return smooth01(min(c.x - lo.x, hi.x - c.x) / 0.25) * smooth01(c.z / 0.3)

    jitter_field(mesh, amount, 1.7, weight, seed)


def wall(folder, source, *, skip=(), profile=None, pointed=False, stones=(), seed=3):
    mesh = kaykit(folder, source, skip)
    loose_stones(mesh)
    lo, hi = mesh.bounds()
    cut(mesh, 0, [x for x in (-1.0, 0.0, 1.0) if lo.x + 0.2 < x < hi.x - 0.2])
    if profile:
        cut(mesh, 0, [x for x, _ in profile if lo.x + 0.05 < x < hi.x - 0.05 and x not in (-1.0, 0.0, 1.0)])
    cut(mesh, 2, (1.35, 2.7))
    if pointed:
        cut(mesh, 0, (-0.3, 0.3))
        point_arch(mesh)
    if profile:
        ruin_top(mesh, profile)
    weather(mesh, seed=float(seed))
    rnd = random.Random(seed)
    for x, size in stones:
        z = interpolate(profile, x) + size * 0.3
        box(mesh, (x, rnd.uniform(-0.12, 0.12), z), (size, size * rnd.uniform(0.7, 1.0), size * 0.6), 'stone',
            jitter=size * 0.22, rot=(rnd.uniform(-0.15, 0.15), rnd.uniform(-0.25, 0.25), rnd.uniform(-0.5, 0.5)), rnd=rnd)
    unwrap(mesh, offsets='none', seed=seed)
    return mesh


def centre_on_origin(mesh):
    lo, hi = mesh.bounds()
    mesh.transform(Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, 0)))
    return mesh


# The Tevy and rock dumps (see dump.html and dump() in build.mjs) are in glTF space: y up, +z front.

def dumped(folder, stem, want):
    """Faces of the dumped primitives that want(primitive name) maps to a cell."""
    out = Mesh()
    for p in json.loads((folder / stem / 'prims.json').read_text()):
        cell = want(p['name'])
        if not cell:
            continue
        pos = p['pos']
        verts = [out.bm.verts.new((pos[k], -pos[k + 2], pos[k + 1])) for k in range(0, len(pos), 3)]
        for k in range(0, len(p['index']), 3):
            ids = p['index'][k:k + 3]
            try:
                f = out.bm.faces.new([verts[i] for i in ids])
            except ValueError:
                continue
            f[out.cell] = NAMES.index(cell)
            for loop, i in zip(f.loops, ids):
                loop[out.uv].uv = (p['uvs'][i * 2], p['uvs'][i * 2 + 1])
    bmesh.ops.remove_doubles(out.bm, verts=out.bm.verts, dist=0.0008)
    loose = [v for v in out.bm.verts if not v.link_faces]
    bmesh.ops.delete(out.bm, geom=loose, context='VERTS')
    return out


def decimate(mesh, target):
    bm = mesh.bm
    bmesh.ops.triangulate(bm, faces=bm.faces)
    if len(bm.faces) <= target:
        return mesh
    me = bpy.data.meshes.new('tmp')
    bm.to_mesh(me)
    ob = bpy.data.objects.new('tmp', me)
    bpy.context.scene.collection.objects.link(ob)
    mod = ob.modifiers.new('d', 'DECIMATE')
    mod.ratio = target / len(me.polygons)
    mod.use_collapse_triangulate = True
    out = bmesh.new()
    out.from_object(ob, bpy.context.evaluated_depsgraph_get())
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    bm.free()
    return Mesh(out)


def chisel(mesh, seed):
    """Flattens the pebble against a few planes: large broken faces, as on the concept rocks."""
    rnd = random.Random(seed)
    verts = mesh.bm.verts
    centre = sum((v.co for v in verts), Vector()) / len(verts)
    for i in range(9):
        turn = i * 2.4 + rnd.random()
        normal = Vector((math.cos(turn), math.sin(turn), rnd.uniform(-0.1, 0.9))).normalized()
        limit = max((v.co - centre).dot(normal) for v in verts) * rnd.uniform(0.7, 0.85)
        for v in verts:
            over = (v.co - centre).dot(normal) - limit
            if over > 0:
                v.co -= normal * over


def rock(folder, name, lod, seed):
    mesh = dumped(folder, 'rocks', lambda n: 'rock' if n == f'{name}_LOD0' else None)
    for _ in range(3):
        bmesh.ops.smooth_vert(mesh.bm, verts=mesh.bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    chisel(mesh, seed)
    mesh = decimate(mesh, 130 if lod else 360)
    mesh.bm.normal_update()
    for f in mesh.bm.faces:
        c = f.calc_center_median()
        if f.normal.z > 0.62 and noise.noise(c * 1.1 + Vector((seed, 0, 0))) > 0.02:
            f[mesh.cell] = NAMES.index('moss')
    unwrap(mesh, seed=seed)
    return mesh


def tube_lines(mesh):
    """Every island of a source branch is a tube. Its rings, walked from an open end, give a centre line:
    a list of (point, radius), thick end first."""
    lines = []
    for part in islands(mesh.bm):
        # A branch is open at both ends: only the loop that holds the start is the first ring.
        layer = [next(v for v in verts_of(part) if v.is_boundary)]
        for v in layer:
            layer += [w for e in v.link_edges if e.is_boundary for w in e.verts if w not in layer]
        line, done = [], set()
        while layer:
            done.update(layer)
            centre = sum((v.co for v in layer), Vector()) / len(layer)
            line.append((centre, sum((v.co - centre).length for v in layer) / len(layer)))
            layer = list(dict.fromkeys(w for v in layer for e in v.link_edges for w in e.verts if w not in done))
        if line[0][1] < line[-1][1]:
            line.reverse()
        lines.append(line)
    return lines


def thinned(line, tolerance):
    """Drops the rings that the centre line does not need."""
    if len(line) < 3:
        return line
    (a, _), (b, _) = line[0], line[-1]
    far = [(p - a.lerp(b, i / (len(line) - 1))).length if (b - a).length < 1e-6
           else (p - a).cross(b - a).length / (b - a).length for i, (p, _) in enumerate(line)]
    k = max(range(1, len(line) - 1), key=lambda i: far[i])
    if far[k] <= tolerance:
        return [line[0], line[-1]]
    return thinned(line[:k + 1], tolerance)[:-1] + thinned(line[k:], tolerance)


def anchor_on(ring, wood, limbs):
    """Where a tube that starts with this ring joins the trunk or a kept limb: (gap, point inside the parent)."""
    point, radius = ring
    at, normal, _, distance = wood.find_nearest(point)
    # The side of the nearest face says nothing about a point far from it.
    inside = distance < 0.35 and (point - at).dot(normal) < 0
    best = (0.0 if inside else max(0.0, distance - radius), point if inside else at - normal * 0.03)
    for line in limbs:
        for (a, ra), (b, rb) in zip(line, line[1:]):
            d = b - a
            t = smooth01((point - a).dot(d) / max(d.length_squared, 1e-9))
            axis = a + d * t
            gap = max(0.0, (point - axis).length - (ra + (rb - ra) * t))
            if gap < best[0]:
                best = (gap, axis)
    return best


def grow(lines, wood, limbs, budget, cost):
    """Takes lines, longest first, that start on the trunk or on wood already taken, until the triangle
    budget is used. The base of each is moved inside its parent, so nothing can hang in the air."""
    waiting = sorted(lines, key=lambda line: -sum((b - a).length for (a, _), (b, _) in zip(line, line[1:])))
    taken, spent, more = [], 0, True
    while more:
        more = False
        for line in list(waiting):
            ends = [(anchor_on(end[0], wood, limbs + taken), end) for end in (line, line[::-1])]
            (gap, inside), joined = min(ends, key=lambda e: e[0][0])
            if gap > 0.08 or spent + cost(joined) > budget:
                continue
            if (joined[0][0] - inside).length > 0.02:
                joined = [(inside, joined[0][1])] + joined
            taken.append(joined)
            waiting.remove(line)
            spent += cost(joined)
            more = True
    return taken


def close_ends(mesh):
    """Puts a tapering point on every open end of a limb above the ground."""
    waiting = dict.fromkeys(e for e in mesh.bm.edges if e.is_boundary and min(v.co.z for v in e.verts) > 0.3)
    while waiting:
        ring = [waiting.popitem()[0]]
        for edge in ring:
            for v in edge.verts:
                for other in v.link_edges:
                    if other in waiting:
                        del waiting[other]
                        ring.append(other)
        if len(ring) < 3:
            continue
        verts = list(dict.fromkeys(v for e in ring for v in e.verts))
        centre = sum((v.co for v in verts), Vector()) / len(verts)
        behind = sum((e.link_faces[0].calc_center_median() for e in ring), Vector()) / len(ring)
        radius = sum((v.co - centre).length for v in verts) / len(verts)
        tip = mesh.bm.verts.new(centre + (centre - behind).normalized() * radius * 2.5)
        for e in ring:
            a, b = e.verts
            if e.link_loops[0].vert is a:
                a, b = b, a
            mesh.bm.faces.new((a, b, tip))[mesh.cell] = NAMES.index('bark')


def limb(mesh, points, radii, sides, cell):
    """A tube along a bent line. Each ring is turned like the one before it, or the tube would twist shut."""
    axes = [(points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized() for i in range(len(points))]
    side = axes[0].orthogonal().normalized()
    rings = []
    for point, radius, axis in zip(points, radii, axes):
        side = (side - axis * side.dot(axis)).normalized()
        other = axis.cross(side)
        rings.append([point + (side * math.cos(a) + other * math.sin(a)) * radius
                      for a in (2 * math.pi * i / sides for i in range(sides))])
    loft(mesh, rings, cell)


def dead_tree(folder):
    """The trunk is decimated. Branches and twigs are rebuilt as tapered tubes from their centre lines:
    decimating them flattens them into planks and tears them off."""
    source = 'spooky-tree-lod1'
    trunk = decimate(dumped(folder, source, lambda n: 'bark' if n.startswith('trunk') else None), 800)
    close_ends(trunk)
    trunk.bm.normal_update()
    wood = BVHTree.FromBMesh(trunk.bm)

    def lines(prefix, tolerance):
        mesh = dumped(folder, source, lambda n: 'bark' if n.startswith(prefix) else None)
        out = [thinned(line, tolerance) for line in tube_lines(mesh)]
        mesh.bm.free()
        return out

    limbs = grow(lines('branches', 0.06), wood, [], 1500, lambda line: 8 * len(line) - 8)
    # Twigs are many and short: every fourth of those that start on kept wood.
    twigs = lines('twigs', 0.04)
    twigs = [t for t in twigs if min(anchor_on(t[0], wood, limbs)[0], anchor_on(t[-1], wood, limbs)[0]) <= 0.08]
    twigs = grow(twigs[::4], wood, limbs, 600, lambda line: 6 * len(line) - 6)
    kept = limbs + twigs
    for number, line in enumerate(kept):
        points = [p for p, _ in line]
        radii = [r * 1.15 for _, r in line]
        # A point, unless another branch carries on from this end.
        carried = [other[0][1] for other in kept[number + 1:] if (other[0][0] - points[-1]).length < 0.12]
        radii[-1] = min(radii[-1], max(carried, default=0.004))
        limb(trunk, points, radii, 4 if number < len(limbs) else 3, 'bark')
    unwrap(trunk, seed=5)
    return trunk


def dead_tree_far(folder):
    mesh = dumped(folder, 'spooky-tree-lod2', lambda n: 'bark')
    unwrap(mesh, seed=6)
    return mesh


def brazier(folder):
    metal = dumped(folder, 'bronze-tripod-brazier-lod1', lambda n: 'bronze' if n == 'brazier_bronze' else None)
    metal = decimate(metal, 1300)
    coals = dumped(folder, 'bronze-tripod-brazier-lod1', lambda n: 'ash' if n == 'brazier_ash' else None)
    metal.add(coals)
    coals.bm.free()
    metal.transform(Matrix.Scale(1.15, 4))
    unwrap(metal, seed=8)
    return metal


def crate(folder):
    mesh = kaykit(folder, 'box_large')
    remap(mesh, {'masonry': 'iron', 'capstone': 'iron', 'crimson': 'wood'})
    mesh.transform(Matrix.Scale(0.55, 4))
    unwrap(mesh, seed=10)
    return mesh


def barrel(folder):
    mesh = kaykit(folder, 'barrel_large')
    remap(mesh, {'masonry': 'iron', 'capstone': 'iron', 'crimson': 'wood'})
    mesh.transform(Matrix.Scale(0.55, 4))
    unwrap(mesh, seed=9)
    return mesh


def block(folder, name, seed, amount=0.04):
    """Pillars, columns and stairs: weathered and repainted, shape kept."""
    mesh = kaykit(folder, name)
    centre_on_origin(mesh)
    loose_stones(mesh)
    weather(mesh, amount, float(seed))
    unwrap(mesh, seed=seed)
    return mesh


def rubble(folder, name, seed):
    """A heap reads as separate stones only if neighbouring lumps differ in value."""
    mesh = kaykit(folder, name)
    centre_on_origin(mesh)
    rnd = random.Random(seed)
    mesh.bm.normal_update()
    for number, part in enumerate(sorted(islands(mesh.bm), key=len, reverse=True)):
        cell = ('rock', 'stone', 'rock', 'capstone')[number % 4]
        for f in part:
            f[mesh.cell] = NAMES.index('moss' if f.normal.z > 0.8 and rnd.random() < 0.3 else cell)
    weather(mesh, 0.04, float(seed))
    unwrap(mesh, seed=seed)
    return mesh


def broken_pillar(folder):
    mesh = kaykit(folder, 'pillar')
    cut(mesh, 0, (-0.04, 0.04))
    cut(mesh, 2, (0.7, 1.4, 2.1, 2.8))
    for v in mesh.bm.verts:
        if v.co.z > 2.9:
            # The cap is wider than the shaft and would otherwise be squashed into a shelf.
            v.co.x *= 0.66
            v.co.y *= 0.66
        top = (2.75 if v.co.x < 0 else 2.15) + noise.noise(v.co * 3.0) * 0.3
        if v.co.z > top:
            v.co.z = top
    bmesh.ops.dissolve_degenerate(mesh.bm, edges=mesh.bm.edges, dist=0.002)
    weather(mesh, 0.04, 9.0)
    box(mesh, (-0.22, 0.05, 2.78), (0.34, 0.4, 0.17), 'stone', jitter=0.07, rot=(0.03, -0.05, 0.3))
    box(mesh, (1.05, -0.35, 0.22), (0.34, 0.3, 0.22), 'stone', jitter=0.08, rot=(0.1, 0.2, 0.6))
    box(mesh, (0.75, -0.95, 0.14), (0.2, 0.22, 0.14), 'stone', jitter=0.05, rot=(0, -0.1, 0.2))
    unwrap(mesh, seed=13)
    return mesh


def banner_cloth(folder):
    """The KayKit banner at 6 m, its foot torn, with the Ashen wheel painted on it."""
    mesh = kaykit(folder, 'banner_red')
    parts = sorted(islands(mesh.bm), key=len, reverse=True)
    bmesh.ops.delete(mesh.bm, geom=verts_of([f for p in parts[1:] for f in p]), context='VERTS')
    lo, hi = mesh.bounds()
    scale = 6.0 / (hi.z - lo.z)
    mesh.transform(Matrix.Scale(scale, 4) @ Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)))
    hang = [(-1.45, 0.25), (-1.05, 1.05), (-0.72, 0.35), (-0.3, 0.0), (0.05, 0.85), (0.4, 0.3), (0.72, 1.25),
            (1.05, 0.5), (1.45, 0.95)]
    cut(mesh, 0, [x for x, _ in hang[1:-1]])
    cut(mesh, 2, (1.5, 2.6, 3.7, 4.8))
    for v in mesh.bm.verts:
        foot = interpolate(hang, v.co.x)
        if v.co.z < 1.5:
            v.co.z = foot + (1.5 - foot) * v.co.z / 1.5
        v.co.y += math.sin(v.co.x * 2.6 + v.co.z * 1.1) * 0.09 * (1 - v.co.z / 6.0)
    for f in mesh.bm.faces:
        f[mesh.fixed] = 1
        f[mesh.cell] = NAMES.index('banner')
        for loop in f.loops:
            c = loop.vert.co
            loop[mesh.uv].uv = atlas_uv('banner', min(1, max(0, c.x / 2.9 + 0.5)), min(1, max(0, c.z / 6.0)))
    # The source cloth has one side. Its back is a reversed copy just behind it, so that it shows and casts.
    geom = list(mesh.bm.verts) + list(mesh.bm.edges) + list(mesh.bm.faces)
    back = [g for g in bmesh.ops.duplicate(mesh.bm, geom=geom)['geom'] if isinstance(g, bmesh.types.BMFace)]
    bmesh.ops.reverse_faces(mesh.bm, faces=back)
    bmesh.ops.translate(mesh.bm, verts=verts_of(back), vec=(0, 0.01, 0))
    rod(mesh, [(-1.6, -0.06, 5.9), (1.6, -0.06, 5.9)], [0.07, 0.07], 5, 'wood')
    for x in (-1.66, 1.66):
        box(mesh, (x, -0.06, 5.9), (0.09, 0.11, 0.11), 'rust', jitter=0.02, rot=(0.6, 0, 0))
    unwrap(mesh, seed=14)
    return mesh
