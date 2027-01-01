"""Blender: one atlas for several meshes, and everything the painter needs to know about each triangle."""
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from lib.mesh import positions
from palette import CLASSES


def keep_places(obj):
    """Remembers where the vertices are now: the painter works in this space, whatever happens to the mesh later."""
    mesh = obj.data
    mesh.attributes.new('place', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', positions(obj).astype(np.float32).ravel())


def spread(objects, offset=40):
    """Moves the pictures of the pieces apart: `pack` keeps overlapping islands together, which is only wanted for
    the mirrored halves and linings inside one piece."""
    for k, obj in enumerate(objects):
        layer = obj.data.uv_layers['UVMap'].data
        uv = np.empty(len(layer) * 2, np.float32)
        layer.foreach_get('uv', uv)
        layer.foreach_set('uv', (uv.reshape(-1, 2) + (offset * (k + 1), 0)).ravel())


def occlusion(objects, reach=0.35, rays=40):
    """Vertex attribute `open`: the share of the sky each vertex sees, and `edge`: how convex the surface is there."""
    co, faces = [], []
    for obj in objects:
        start = len(co)
        co += [v.co.copy() for v in obj.data.vertices]
        faces += [[start + i for i in p.vertices] for p in obj.data.polygons]
    tree = BVHTree.FromPolygons(co, faces)
    k = np.arange(rays) + 0.5
    polar, turn = np.arccos(1 - k / rays), np.pi * (1 + 5 ** 0.5) * k
    ball = [Vector((np.cos(t) * np.sin(p), np.sin(t) * np.sin(p), np.cos(p))) for p, t in zip(polar, turn)]
    for obj in objects:
        mesh = obj.data
        open_sky = np.zeros(len(mesh.vertices))
        for i, v in enumerate(mesh.vertices):
            basis = v.normal.to_track_quat('Z', 'Y')
            start, seen, total = v.co + v.normal * 0.004, 0.0, 0.0
            for ray in ball:
                weight = ray.z + 0.2
                total += weight
                distance = tree.ray_cast(start, basis @ ray, reach)[3]
                seen += weight * (1.0 if distance is None else distance / reach)
            open_sky[i] = seen / total
        bend, number = np.zeros(len(mesh.vertices)), np.zeros(len(mesh.vertices))
        for e in mesh.edges:
            a, b = (mesh.vertices[i] for i in e.vertices)
            step = b.co - a.co
            if step.length > 1e-6:
                bend[a.index] -= a.normal.dot(step) / step.length
                bend[b.index] += b.normal.dot(step) / step.length
                number[[a.index, b.index]] += 1
        for name, value in (('open', open_sky), ('edge', bend / np.maximum(number, 1))):
            mesh.attributes.new(name, 'FLOAT', 'POINT').data.foreach_set('value', value.astype(np.float32))


def pack(objects, margin=0.0035, scales=None):
    """Packs the UVMap of all objects into one square with an even density. scales: {class: factor}."""
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.data.uv_layers.active = obj.data.uv_layers['UVMap']
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    if scales:
        for obj in objects:
            mesh = obj.data
            cls = np.empty(len(mesh.polygons), np.int32)
            mesh.attributes['cls'].data.foreach_get('value', cls)
            loops = np.repeat(cls, [len(p.loop_indices) for p in mesh.polygons])
            uv = np.empty(len(mesh.loops) * 2, np.float32)
            mesh.uv_layers['UVMap'].data.foreach_get('uv', uv)
            uv = uv.reshape(-1, 2)
            factor = np.array([scales.get(c, 1.0) for c in CLASSES])[loops]
            corner = uv.min(0)          # about the piece's own corner, or it lands on another piece
            mesh.uv_layers['UVMap'].data.foreach_set('uv', (corner + (uv - corner) * factor[:, None]).ravel())
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, scale=True, merge_overlap=True, margin_method='FRACTION',
                            margin=margin, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')


def triangle_data(objects):
    """Arrays over all triangles: atlas UV, source UV and picture, class, place, sky, edge, normal, object number."""
    out = {k: [] for k in ('uv', 'source_uv', 'source', 'cls', 'place', 'open', 'edge', 'normal', 'part')}
    for number, obj in enumerate(objects):
        mesh = obj.data
        mesh.calc_loop_triangles()
        loops = np.array([t.loops[:] for t in mesh.loop_triangles])
        verts = np.array([t.vertices[:] for t in mesh.loop_triangles])
        polygon = np.array([t.polygon_index for t in mesh.loop_triangles])

        def layer(name):
            data = np.zeros(len(mesh.loops) * 2, np.float32)
            if name in mesh.uv_layers:
                mesh.uv_layers[name].data.foreach_get('uv', data)
            return data.reshape(-1, 2)[loops]

        def values(name, count, size=1, field='value', kind=np.float32):
            data = np.zeros(count * size, kind)
            if name in mesh.attributes:
                mesh.attributes[name].data.foreach_get(field, data)
            return data.reshape(-1, size) if size > 1 else data

        normals = np.empty(len(mesh.vertices) * 3, np.float32)
        mesh.vertices.foreach_get('normal', normals)
        out['uv'].append(layer('UVMap'))
        out['source_uv'].append(layer('source_uv'))
        out['source'].append(values('source', len(mesh.polygons), kind=np.int32)[polygon])
        out['cls'].append(values('cls', len(mesh.polygons), kind=np.int32)[polygon])
        out['place'].append(values('place', len(mesh.vertices), 3, 'vector')[verts])
        out['open'].append(values('open', len(mesh.vertices))[verts])
        out['edge'].append(values('edge', len(mesh.vertices))[verts])
        out['normal'].append(normals.reshape(-1, 3)[verts])
        out['part'].append(np.full(len(loops), number))
    return {k: np.concatenate(v) for k, v in out.items()}


def clean(obj):
    """Drops the working data before export and gives the element masks their contract names."""
    mesh = obj.data
    if 'source_uv' in mesh.uv_layers:
        mesh.uv_layers.remove(mesh.uv_layers['source_uv'])
    for name in ('cls', 'source', 'place', 'open', 'edge'):
        if name in mesh.attributes:
            mesh.attributes.remove(mesh.attributes[name])
    for name in ('glow', 'sash', 'chest'):
        if name in mesh.attributes:
            mesh.attributes[name].name = f'_{name.upper()}'
