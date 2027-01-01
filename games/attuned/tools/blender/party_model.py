"""Blender: one party character to three raw GLB levels without pictures, plus the data for the coat mask.

blender -b --factory-startup --disable-autoexec -P party_model.py -- <kind> <output folder>
"""
import os
import sys

import bmesh
import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib.attributes import MANE_TIP, ChestField, mane_attributes, write  # noqa: E402
from lib.export import export_level, plain_material  # noqa: E402
from lib.mesh import (collapse, collapse_regions, dominant_bones, islands, keep_card_normals,  # noqa: E402
                      limit_weights, merge, positions, restore_card_normals, thin_cards, to_cell, triangles)
from party_kinds import PARTY, REGIONS  # noqa: E402
from paths import SORCERERS  # noqa: E402

kind, out = sys.argv[sys.argv.index('--') + 1:][:2]
row = PARTY[kind]


def load():
    bpy.ops.wm.open_mainfile(filepath=f'{SORCERERS}/{row["blend"]}', load_ui=False)
    rig = bpy.data.objects[row['rig']]
    rig.name = rig.data.name = f'{kind}_rig'
    parts = {}
    for part, name in row['parts'].items():
        obj = bpy.data.objects[name]
        obj.name = obj.data.name = f'{kind}_{part}'
        parts[part] = obj
    for part in row['cards']:
        keep_card_normals(parts[part])
    add_sockets(rig, row.get('sockets', {}))
    return rig, parts


def add_sockets(rig, sockets):
    """Bones without weights that lie along their parents, for what the game hangs there."""
    if not sockets:
        return
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (parent, along) in sockets.items():
        above, bone = rig.data.edit_bones[parent], rig.data.edit_bones.new(name)
        bone.head = above.head.lerp(above.tail, along)
        bone.tail = bone.head + above.vector.normalized() * 0.05
        bone.roll, bone.parent, bone.use_deform = above.roll, above, False
    bpy.ops.object.mode_set(mode='OBJECT')


def add_attributes(parts, field):
    if field is None:
        return
    for part, obj in parts.items():
        points = positions(obj)
        if part in row['cards']:
            tip, tier, root = mane_attributes(obj, row['mane'])
            chest = np.where(tip > 0, 0, field.sample(points))
            start = field.sample(root)
            chest = np.where(tip > 0, start + (np.maximum(start, MANE_TIP) - start) * tip, chest)
        else:
            tip, tier, chest = np.zeros(len(points)), np.zeros(len(points)), field.sample(points)
        write(obj, '_CHEST', chest)
        write(obj, '_MANET', tip)
        write(obj, '_MANEH', tier)


def save_body_map(body, field):
    """Triangles in UV and rest space with their bones: the coat mask is made from them outside Blender."""
    mesh = body.data
    mesh.calc_loop_triangles()
    loops = np.array([t.loops[:] for t in mesh.loop_triangles])
    verts = np.array([t.vertices[:] for t in mesh.loop_triangles])
    uv = np.array([d.uv[:] for d in mesh.uv_layers.active.data])
    bm = bmesh.new()
    bm.from_mesh(mesh)
    shell = np.zeros(len(mesh.vertices), np.int32)
    for n, island in enumerate(sorted(islands(bm), key=len, reverse=True)):
        shell[[v.index for v in island]] = n
    bm.free()
    np.savez(f'{out}/body_map.npz', uv=uv[loops], tri=verts, co=positions(body), bone=np.array(dominant_bones(body)),
             shell=shell, chest=field.values)


rig, parts = load()
field = ChestField(parts['body'], rig) if row['chest'] else None
if row['coat']:
    save_body_map(parts['body'], field)
add_attributes(parts, field)
for part in row['cards']:
    restore_card_normals(parts[part])
for part, obj in parts.items():
    obj.data.materials.clear()
    obj.data.materials.append(plain_material(f'{kind}_{part}'))
counts = {'L0': {p: triangles(o) for p, o in parts.items()}}
export_level(f'{out}/{kind}.L0.raw.glb', [rig, *parts.values()])

for level, targets in row['levels'].items():
    rig, parts = load()
    for part, target in targets.items():
        obj = parts[part]
        if part in row['cards']:
            thin_cards(obj, target['share'], target.get('rows', 1))
            restore_card_normals(obj)
        elif isinstance(target, dict):
            collapse_regions(obj, REGIONS, target)
        else:
            collapse(obj, target)
    counts[level] = {p: triangles(o) for p, o in parts.items()}
    add_attributes(parts, field)
    for cell, obj in enumerate(parts.values()):
        to_cell(obj, cell)
    whole = merge(list(parts.values()), f'{kind}_all', plain_material(f'{kind}_all'))
    limit_weights(whole)
    whole.data.validate()
    export_level(f'{out}/{kind}.{level}.raw.glb', [rig, whole])

for level, count in counts.items():
    print('LEVEL', kind, level, sum(count.values()), count)
