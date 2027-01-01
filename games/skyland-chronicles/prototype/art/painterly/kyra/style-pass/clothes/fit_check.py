import bpy, json
from pathlib import Path
from mathutils.bvhtree import BVHTree
D=bpy.data.objects
rig=D["KyraRig"]
scene=bpy.context.scene
mask=set(json.loads(Path(bpy.data.filepath).with_name("occlusion.json").read_text()))
def verts(n):
    ob=D[n].evaluated_get(bpy.context.evaluated_depsgraph_get())
    return [ob.matrix_world @ v.co for v in ob.data.vertices]
def overlaps():
    body=verts("KyraFit")
    faces=[list(f.vertices) for f in D["KyraFit"].data.polygons if f.index not in mask and 1.18<max(body[i].z for i in f.vertices)<1.405]
    for part in ["Bodice","Sweetheart"]:
        n="Clothes_"+part
        points=verts(n)
        cloth=[list(f.vertices) for f in D[n].data.polygons if part=="Bodice" or f.index<128]
        hits=BVHTree.FromPolygons(points,cloth).overlap(BVHTree.FromPolygons(body,faces))
        if hits: print("OVERLAP",part,"pairs",len(hits),sorted(set(i for i,j in hits))[:90])
for act in ("Idle","Walk","Raise"):
    rig.animation_data.action=bpy.data.actions[act]
    if act=="Walk":
        start,end=map(int,rig.animation_data.action.frame_range)
        print("Walk frames",start,end)
        seq=range(start,end+1)
    else:
        seq=[15] if act=="Idle" else [52]
    for f in seq:
        scene.frame_set(f)
        deps=bpy.context.evaluated_depsgraph_get()
        minz=[round(min(p.z*1000 for p in verts("Clothes_"+part+" "+leg)),1) for leg in ("R","L") for part in ("Leather sole","Heel lift")]
        print(act,f,minz)
        overlaps()


