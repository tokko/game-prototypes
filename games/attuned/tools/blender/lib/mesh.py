"""Mesh helpers for Blender scripts: counting, collapsing, hair cards, atlas and merge."""
import math

import bmesh
import bpy
import numpy as np


def triangles(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def positions(obj):
    co = np.empty(len(obj.data.vertices) * 3, np.float64)
    obj.data.vertices.foreach_get('co', co)
    return co.reshape(-1, 3)


def activate(obj):
    for other in bpy.context.selected_objects:
        other.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def apply_first(obj, modifier):
    """Applies a modifier before the armature, so it works on the rest pose."""
    activate(obj)
    bpy.ops.object.modifier_move_to_index(modifier=modifier.name, index=0)
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def islands(bm):
    seen, out = set(), []
    for start in bm.verts:
        if start in seen:
            continue
        stack, island = [start], []
        seen.add(start)
        while stack:
            v = stack.pop()
            island.append(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w not in seen:
                    seen.add(w)
                    stack.append(w)
        out.append(island)
    return out


def dominant_bones(obj):
    names = {g.index: g.name for g in obj.vertex_groups}
    return [names[max(v.groups, key=lambda g: g.weight).group] if v.groups else '' for v in obj.data.vertices]


def collapse(obj, target, only=None):
    """Collapse decimation to a number of triangles; `only` limits it to a set of vertices."""
    count = triangles(obj)
    if count <= target:
        return
    mod = obj.modifiers.new('collapse', 'DECIMATE')
    mod.use_collapse_triangulate = True
    mod.ratio = target / count
    if only is not None:
        group = obj.vertex_groups.new(name='lod_region')
        group.add(only, 1.0, 'REPLACE')
        mod.vertex_group = group.name   # vertices without weight stay as they are
    apply_first(obj, mod)
    if only is not None:
        obj.vertex_groups.remove(obj.vertex_groups['lod_region'])


def collapse_regions(obj, regions, targets):
    """Each region of the body gets its own number of triangles, or hands and feet would take them all.

    regions: {name: bone name prefixes}; targets: {name: triangles}; bones in no region belong to 'rest'.
    """
    def region_of(bone):
        return next((name for name, prefixes in regions.items() if bone.startswith(tuple(prefixes))), 'rest')

    for name, target in targets.items():
        bones = [region_of(b) for b in dominant_bones(obj)]
        have = sum(len(p.vertices) - 2 for p in obj.data.polygons if bones[p.vertices[0]] == name)
        collapse(obj, triangles(obj) - max(0, have - target), [i for i, b in enumerate(bones) if b == name])


def card_rows(island, uv):
    """The vertices of a hair card, grouped into rows from root to tip."""
    rows = {}
    for v in island:
        rows.setdefault(round(uv[v].y, 3), []).append(v)
    return [rows[key] for key in sorted(rows)]


def vertex_uv(bm):
    layer = bm.loops.layers.uv.active
    return {v: v.link_loops[0][layer].uv.copy() for v in bm.verts if v.link_loops}


def pair_cards(cards):
    """A lock is two shells a few millimetres apart; they are kept or dropped together."""
    from mathutils import Vector
    from mathutils.kdtree import KDTree
    centres = [sum((v.co for v in c), Vector()) / len(c) for c in cards]
    tree = KDTree(len(cards))
    for i, c in enumerate(centres):
        tree.insert(c, i)
    tree.balance()
    used, pairs = set(), []
    for i, card in enumerate(cards):
        if i in used:
            continue
        used.add(i)
        pair = [card]
        for _, j, dist in tree.find_n(centres[i], 4):
            if j not in used and dist < 0.006 and len(cards[j]) == len(card):
                used.add(j)
                pair.append(cards[j])
                break
        pairs.append((centres[i], pair))
    return pairs


def rebuild_card(bm, lines, uv, uv_layer):
    """Replaces the faces of a card by quads between the given rows."""
    facing = sum((f.normal for f in {f for v in lines[0] for f in v.link_faces}), lines[0][0].normal * 0)
    bmesh.ops.delete(bm, geom=list({f for line in lines for v in line for f in v.link_faces}), context='FACES_ONLY')
    lines = [sorted(line, key=lambda v: uv[v].x) for line in lines]
    across, along = lines[0][-1].co - lines[0][0].co, lines[1][0].co - lines[0][0].co
    if across.cross(along).dot(facing) < 0:
        lines = [line[::-1] for line in lines]
    for low, high in zip(lines, lines[1:]):
        for corners in zip(low, low[1:], high[1:], high):
            face = bm.faces.new(corners)
            face.smooth = True
            for loop in face.loops:
                loop[uv_layer].uv = uv[loop.vert]


def average_corner_normals(mesh):
    """The cards carry nearly equal normals on all corners of a vertex; exactly equal ones do not split it."""
    corner = np.array([c.vector[:] for c in mesh.corner_normals])
    vertex = np.empty(len(mesh.loops), np.int64)
    mesh.loops.foreach_get('vertex_index', vertex)
    total = np.zeros((len(mesh.vertices), 3))
    np.add.at(total, vertex, corner)
    return total / np.linalg.norm(total, axis=1, keepdims=True)


def keep_card_normals(obj):
    normals = average_corner_normals(obj.data)
    obj.data.attributes.new('card_normal', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', normals.ravel())


def restore_card_normals(obj):
    mesh = obj.data
    normals = np.empty(len(mesh.vertices) * 3)
    mesh.attributes['card_normal'].data.foreach_get('vector', normals)
    mesh.attributes.remove(mesh.attributes['card_normal'])
    for name in ('custom_normal', 'sharp_edge', 'sharp_face'):
        if name in mesh.attributes:
            mesh.attributes.remove(mesh.attributes[name])
    mesh.normals_split_custom_set_from_vertices(normals.reshape(-1, 3))


def crease(obj, degrees=50):
    """Hard edges where the surface turns sharply, or the shading of a hem runs over its cloth."""
    for name in ('custom_normal', 'sharp_edge', 'sharp_face'):
        if name in obj.data.attributes:
            obj.data.attributes.remove(obj.data.attributes[name])
    obj.data.set_sharp_from_angle(angle=math.radians(degrees))


def limit_weights(obj):
    activate(obj)
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)


def thin_cards(obj, share, rows=1):
    """Keeps a share of the hair locks, large and well spread ones first, and widens them.

    rows=2 also keeps only every second row of vertices along a lock.
    """
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv = vertex_uv(bm)
    uv_layer = bm.loops.layers.uv.active
    pairs = pair_cards(islands(bm))
    area = [sum(f.calc_area() for f in {f for v in p[0] for f in v.link_faces}) for _, p in pairs]
    count = max(1, round(len(pairs) * share))
    centres = np.array([c for c, _ in pairs])
    score = np.array(area)
    kept = set()
    for _ in range(count):
        best = int(np.argmax(score))
        kept.add(best)
        near = np.linalg.norm(centres - centres[best], axis=1)
        score = score * (1 - 0.45 * np.exp(-(near / 0.05) ** 2))
        score[best] = -1
    widen = min(1.8, math.sqrt(len(pairs) / count))
    drop = []
    for i, (_, pair) in enumerate(pairs):
        for card in pair:
            if i not in kept:
                drop += card
                continue
            lines = card_rows(card, uv)
            for line in lines:
                centre = sum((v.co for v in line), line[0].co * 0) / len(line)
                for v in line:
                    v.co = centre + (v.co - centre) * widen
            if rows == 2 and len(lines) > 3:
                stay = [line for r, line in enumerate(lines) if r % 2 == 0 or r == len(lines) - 1]
                drop += [v for line in lines if line not in stay for v in line]
                rebuild_card(bm, stay, uv, uv_layer)
    bmesh.ops.delete(bm, geom=drop, context='VERTS')
    bm.to_mesh(obj.data)
    bm.free()


def to_cell(obj, cell, cells=2, size=1024, margin=4):
    """Moves the UVs of a part into its cell of the merged atlas. Cell 0 is the lower left in UV space."""
    inner = 1.0 / cells - 2.0 * margin / size
    ox, oy = (cell % cells) / cells + margin / size, (cell // cells) / cells + margin / size
    layer = obj.data.uv_layers.active.data
    uv = np.empty(len(layer) * 2, np.float32)
    layer.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2) * inner + (ox, oy)
    layer.foreach_set('uv', uv.ravel())


def merge(objects, name, material):
    """One mesh with one material out of several parts with the same rig."""
    for obj in objects:
        obj.data.materials.clear()
        obj.data.materials.append(material)
        obj.data.uv_layers.active.name = 'UVMap'
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    objects[0].name = objects[0].data.name = name
    return objects[0]
