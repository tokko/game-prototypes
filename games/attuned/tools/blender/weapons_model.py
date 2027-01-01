"""Blender: all weapons with one atlas to a raw GLB, plus the data for the painter.

blender -b --factory-startup --disable-autoexec -P weapons_model.py -- <output folder>
"""
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ashen_kinds import DENSITY  # noqa: E402
from lib.export import export_level, plain_material  # noqa: E402
from lib.forge import join  # noqa: E402
from lib.mesh import triangles  # noqa: E402
from lib.unwrap import clean, keep_places, occlusion, pack, spread, triangle_data  # noqa: E402
from weapon_shapes import WEAPONS, nodes  # noqa: E402

out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
made, frames, parents = {}, {}, {}
for weapon in WEAPONS:
    for name, (pieces, matrix) in nodes(weapon).items():
        for piece in pieces:
            keep_places(piece)
        occlusion(pieces)
        spread(pieces)
        made[name], frames[name], parents[name] = join(pieces, name), matrix, weapon
spread(made.values())
pack(list(made.values()), scales=DENSITY)
np.savez(f'{out}/paint.npz', **triangle_data(list(made.values())))
material = plain_material('weapons')
for name, obj in made.items():
    clean(obj)
    obj.data.materials.clear()
    obj.data.materials.append(material)
    if parents[name] != name:
        obj.parent = made[parents[name]]
    obj.matrix_local = frames[name]
    print('LEVEL', name, triangles(obj))
export_level(f'{out}/weapons.raw.glb', list(made.values()))
