"""Measures the naga's tail for the game, which lays its 26 bones on curves (TECH.md 10): naga_tail.py -- <out.json>

The mesh is made of rings of 27 vertices, seam first; vertex 13 of a ring lies opposite the seam, in the middle of the
belly plates. That gives the belly direction exactly for every bone, the tip included, whatever the roll of the bone.
"""
import json
import math
import sys

import bpy
import numpy as np

sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0])
from paths import SORCERERS

RING, BELLY, BONES = 27, 13, 26

bpy.ops.wm.open_mainfile(filepath=f'{SORCERERS}/naga/Naga.blend', load_ui=False)
rings = np.array([v.co[:] for v in bpy.data.objects['Naga_Tail'].data.vertices]).reshape(-1, RING, 3)
assert np.allclose(rings[:, 0], rings[:, -1]), 'the tail is no longer made of closed rings'
centres = rings[:, :-1].mean(1)
radii = np.linalg.norm(rings[:, :-1] - centres[:, None], axis=2).mean(1)

out = []
for i in range(1, BONES + 1):
    bone = bpy.data.objects['Naga_Rig'].data.bones[f'Tail_{i}']
    head, tail = np.array(bone.head_local), np.array(bone.tail_local)
    ring = np.linalg.norm(centres - (head + tail) / 2, axis=1).argmin()
    x, _, z = (rings[ring, BELLY] - centres[ring]) @ np.array(bone.matrix_local)[:3, :3]
    out.append({'name': bone.name, 'length': round(bone.length, 4), 'radius': round(float(radii[ring]), 4),
                'bellyAngle': round(math.degrees(math.atan2(z, x)), 1)})

with open(sys.argv[-1], 'w', encoding='utf8') as file:
    json.dump({'kind': 'naga', 'length': round(sum(b['length'] for b in out), 3), 'bones': out}, file, separators=(',', ':'))
