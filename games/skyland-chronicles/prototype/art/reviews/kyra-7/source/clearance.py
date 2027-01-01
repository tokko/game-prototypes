import bpy,sys,numpy as np
from mathutils.bvhtree import BVHTree
rig=bpy.data.objects['KyraRig'];body=bpy.data.objects['Kyra'];normal=bpy.data.objects['Normal']
coats=[bpy.data.objects['Coat_'+s] for s in ['R','L']]
def coords(o):
    v=np.empty(len(o.data.vertices)*3,'f');o.data.vertices.foreach_get("co",v)
    return v.reshape(-1,3)
def triangles(o,ids):
    o.data.calc_loop_triangles()
    return [list(t.vertices) for t in o.data.loop_triangles if t.polygon_index in ids]
trousers=triangles(body,{f.index for f in body.data.polygons if f.material_index==3 and abs(f.center.x)<.17 and .30<f.center.z<.89 and min(body.data.vertices[v].co.z for v in f.vertices)<.875 and any(any(body.vertex_groups[b.group].name.startswith(('fold_','patella_','thigh_','shin_','hip')) for b in body.data.vertices[i].groups) for i in f.vertices)})
belts=triangles(normal,{f.index for f in normal.data.polygons if f.material_index==5 and .60<f.center.z<.66})
def bvh(data,faces):return BVHTree.FromPolygons(data.tolist(),faces,all_triangles=True)
scene=bpy.context.scene
panels=[]
for obj in coats:panels.append(triangles(obj,set(range(len(obj.data.polygons)))))
n=0;bad=0
for action in bpy.data.actions:
    name=action.name
    if name=='Sit':continue
    rig.animation_data.action=action
    for frame in range(1,int(action.frame_range[1])+1):
        scene.frame_set(frame)
        deps=bpy.context.evaluated_depsgraph_get()
        legs=bvh(coords(body.evaluated_get(deps)),trousers)
        straps=bvh(coords(normal.evaluated_get(deps)),belts)
        for obj,tris in zip(coats,panels):
            n+=1
            xy=coords(obj.evaluated_get(deps))
            tree=bvh(xy,tris)
            info=[]
            for tag,coll in [('leg',legs),('belt',straps)]:
                faces=tree.overlap(coll);idx=set(i for i,j in faces)
                if not idx:continue
                vertices=set(j%180 for i in idx for j in tris[i])
                regions=[(j//12,j%12) for j in vertices]
                info.append(f'{tag} {len(idx)} | rows {min(regions)[0]}-{max(regions)[0]} cols {min(j%12 for j in vertices)}-{max(j%12 for j in vertices)}')
            if info:
                bad+=1
                print(name,frame,obj.name,' '.join(info),flush=True)
print('Panels tested',n,'panels with possible contact',bad,flush=True)

