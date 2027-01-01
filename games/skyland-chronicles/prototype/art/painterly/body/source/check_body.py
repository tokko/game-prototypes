"""Run in the saved master. Check the continuous suited body at each authored frame."""
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

rig = bpy.data.objects["KyraRig"]
obj = bpy.data.objects["KyraFit"]
faces = [tuple(f.vertices) for f in obj.data.polygons]
groups = [set(f) for f in faces]
scene = bpy.context.scene
for name, end in [(None,0),("Idle",120),("Walk",30),("Raise",60)]:
    rig.animation_data.action = bpy.data.actions[name] if name else None
    worst = 0
    for frame in range(end+1):
        scene.frame_set(frame)
        dg = bpy.context.evaluated_depsgraph_get()
        dg.update()
        mesh = obj.evaluated_get(dg).data
        points = [v.co[:] for v in mesh.vertices]
        bvh = BVHTree.FromPolygons(points,faces)
        hits = [(i,j) for i,j in bvh.overlap(bvh) if i<j and groups[i].isdisjoint(groups[j])]
        if hits:
            print(name,frame,len(hits),hits[:3])
        worst = max(worst,len(hits))
    print("CHECK",name,end+1,"sampled poses. Worst non-neighbor polygon pair count",worst)
