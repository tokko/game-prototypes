"""Apply the revision-six mesh edits to the locked revision-five scene. Native Blender coordinates, in metres."""
import bpy,bmesh,numpy as np,sys
from mathutils import Vector, Matrix, Euler,Quaternion
from mathutils.bvhtree import BVHTree
from math import sin,cos,pi,exp,sqrt
from pathlib import Path
out=Path(sys.argv[-1])
rig=bpy.data.objects['KyraRig'];body=bpy.data.objects['Kyra'];normal=bpy.data.objects['Normal']
props=bpy.data.objects['Common'];hair=bpy.data.objects['Hair']
scene=bpy.context.scene
def step(a,b,t):
    t=min(1,max(0,(t-a)/(b-a)))
    return t*t*(3-2*t)
def ga(t,d):return exp(-(t/d)**2)
def ramp(t,pairs):return float(np.interp(t,*zip(*pairs)))
def fit(obj,i,weights):
    for g in obj.vertex_groups:
        if g.name in weights:g.add([i],weights[g.name],'REPLACE')
        elif any(k.group==g.index for k in obj.data.vertices[i].groups):g.remove([i])
    for name,value in weights.items():
        if not obj.vertex_groups.get(name):obj.vertex_groups.new(name=name).add([i],value,'REPLACE')
def weight(obj,i):
    return {obj.vertex_groups[g.group].name:g.weight for g in obj.data.vertices[i].groups}
def coords(o):
    v=np.empty(len(o.data.vertices)*3,'f');o.data.vertices.foreach_get("co",v)
    return v.reshape(-1,3)
def triangles(o,ids):
    o.data.calc_loop_triangles()
    return [list(t.vertices) for t in o.data.loop_triangles if t.polygon_index in ids]
def bvh(data,faces):return BVHTree.FromPolygons(data.tolist(),faces,all_triangles=True)
sides=[(1,'R'),(-1,'L')]
coats=[bpy.data.objects['Coat_'+s] for s in ['R','L']]
assert len(normal.data.vertices)>3526 and len(coats[0].data.vertices)==360
# Fit a short riding return. The forward strip follows the thigh, the train the original hem chain.
for (s,label),o in zip(sides,coats):
    for v in o.data.vertices:
        i,j=divmod(v.index%180,12);t=i/14
        turn=step(2,10,j)
        h=v.co.z
        seat=step(0,3,i)*step(14,7,i)
        v.co.x+=.001*s*seat*ramp(j,[(0,0),(3,3),(5,12),(7,28),(9,41),(11,53)])
        v.co.y+=.036*step(.934,.847,h)*step(.698,.812,h)*step(5,10,j)
        v.co.x+=s*.019*step(.929,.858,h)*step(.733,.82,h)*step(5,10,j)
        v.co.y+=.001*seat*ramp(j,[(0,0),(5,1),(8,12),(11,11)])
        # Two hard, slightly offset diagonal tips, and one crisp facing.
        flare=step(7,14,i)
        v.co.x+=.001*s*flare*ramp(j,[(0,0),(3,-5),(5,0),(7,13),(9,6),(11,-9)])
        v.co.y+=.001*flare*ramp(j,[(0,18),(3,6),(5,0),(7,-4),(9,-19),(11,-42)])
        v.co.z+=.001*flare*ramp(j,[(0,16),(3,13),(5,4),(7,-15),(9,-39),(10,-8),(11,19)])
        v.co.z+=.001*flare*(11 if s>0 else -6)
        wt=step(.932,.817,h)*(.246+.754*step(.331,.585,h))*ramp(j,[(0,0),(3,0),(5,.12),(7,.39),(9,.66),(11,.845)])
        pin=step(.758,.892,h)
        a=min(3,max(0,(.872-h)/.155))
        n=min(2,int(a));f=a-n
        weights={'hip':pin,'thigh_'+label:wt*(1-pin),f'hem_{label}_{n}':(1-wt)*(1-pin)*(1-f),f'hem_{label}_{n+1}':(1-wt)*(1-pin)*f}
        fit(o,v.index,{k:w for k,w in weights.items() if w>1e-6})
    for e in o.data.edges:
        u,v=e.vertices;u%=180;v%=180
        if u%12==v%12 and u%12 in [4,7,9,10]:e.use_edge_sharp=True
    o.data.update()
# Correct the remaining sweep against actual posed trouser and strap triangles.
# Any change to hem_0 acts equally on its descendants. Trial transforms are applied
# only to that part of the linear blend; the thigh contribution stays fixed.
legs=triangles(body,{f.index for f in body.data.polygons if f.material_index==3 and .295<f.center.z<.899 and any(any(body.vertex_groups[b.group].name.startswith(('fold_','patella_','thigh_','shin_','hip')) for b in body.data.vertices[i].groups) for i in f.vertices)})
belts=triangles(normal,{f.index for f in normal.data.polygons if f.material_index==5 and .60<f.center.z<.66})
tri=triangles(coats[0],set(range(154)))
def release_coat():
    for name in ['Idle','Cast','Walk','Run','Strike','Ward','Ride','Aim','Shot','Chute','Jump','Hurt']:
        action=bpy.data.actions[name];rig.animation_data.action=action
        for s,label in sides:rig.pose.bones['hem_'+label+'_0'].location=Vector()
        timeline=list(range(1,int(action.frame_range[1])+1,2))
        storage={label:[] for s,label in sides}
        for frame in timeline:
            scene.frame_set(frame)
            deps=bpy.context.evaluated_depsgraph_get()
            surfaces=[bvh(coords(body.evaluated_get(deps)),legs),bvh(coords(normal.evaluated_get(deps)),belts)]
            for (s,label),o in zip(sides,coats):
                hem=rig.pose.bones['hem_'+label+'_0']
                basis=hem.bone.matrix_local.to_quaternion()
                hip=rig.pose.bones['hip'].matrix@rig.pose.bones['hip'].bone.matrix_local.inverted()
                rot=hip.to_quaternion()
                xy=coords(o.evaluated_get(deps))[:180].astype(float)
                fixed=np.zeros_like(xy)
                retained=np.zeros((len(xy),1))
                rest=coords(o)[:180]
                for n in ('hip','thigh_'+label):
                    b=rig.pose.bones[n];mat=np.array(b.matrix@b.bone.matrix_local.inverted())
                    weights=np.array([weight(o,i).get(n,0.) for i in range(len(xy))])[:,None]
                    fixed+=(rest@mat[:3,:3].T+mat[:3,3])*weights
                    retained+=weights
                movable=1-retained
                pivot=np.array(hem.head)
                def collisions(angle):
                    trial=rot@Quaternion((0,1,0),-s*angle)@rot.inverted()
                    delta=np.array(rot@Vector((s*.062*min(1,angle/.32),.004*min(1,angle/.32),.002*min(1,angle/.32))))
                    test=fixed+(xy-fixed-pivot*movable)@np.array(trial.to_matrix()).T+(pivot+delta)*movable
                    panel=bvh(test,tri)
                    return sum(len(panel.overlap(c)) for c in surfaces)
                scores=[]
                for angle in [0,.025,.05,.075,.11,.15,.20,.25,.32,.4,.5,.61,.72,.84]:
                    score=collisions(angle);scores.append((score,angle))
                    if score==0:break
                residual,angle=min(scores)
                if residual and name=='Run':angle=min(.14,angle)
                storage[label].append([hem.rotation_quaternion.copy(),basis,angle])
                if angle>.01:print('release',name,frame,label,angle,residual,flush=True)
        for s,label in sides:
            hem=rig.pose.bones['hem_'+label+'_0']
            keys=storage[label]
            vals=[k[2] for k in keys]
            for i,(frame,(q,basis,a)) in enumerate(zip(timeline,keys)):
                # Extend a peak gently through adjacent frames. Cyclic actions meet periodically.
                prev=vals[i-1] if i>0 else vals[-2] if name in ['Walk','Run','Idle'] else a
                nxt=vals[i+1] if i<len(vals)-1 else vals[1] if name in ['Walk','Run','Idle'] else a
                a=max(a,.60*prev,.60*nxt)
                hemi=Quaternion((0,1,0),-s*a)
                hem.rotation_quaternion=basis.inverted()@hemi@basis@q
                hem.location=basis.inverted()@Vector((s*.062,.004,.002))*min(1,a/.32)
                hem.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=hem.name)
                hem.keyframe_insert(data_path='location',frame=frame,group=hem.name)
release_coat()
# Eye opening, subtler temple width, cheek taper and elbow fold.
layers=body.data.shape_keys.key_blocks
def lid(a,y,h):
    return step(.010,.026,a)*step(.050,.043,a)*step(.057,.068,y)*step(1.581,1.589,h)*step(1.600,1.592,h)*(.00083+.00072*step(.024,.043,a))
for v in body.data.vertices:
    x,y,h=layers[1].data[v.index].co;a=abs(x);s=1 if x>0 else -1
    dx=dy=dh=0.
    if 1.461<h<1.644 and a<.076:
        mask=step(.004,.042,y)*step(.009,.027,a)
        dx-=mask*(.0028*ga(h-1.534,.029)*ga(a-.055,.019)+.0018*ga(h-1.506,.020)*ga(a-.032,.016))
        dy+=mask*.0018*ga(a-.043,.018)*ga(h-1.534,.013)
        dh+=lid(a,y,h)-.0027*ga(h-1.495,.017)*step(.016,.054,y)
    if .841<h<1.326 and a>.112:
        label='R' if s>0 else 'L'
        upper='upper_'+label;fore='fore_'+label
        w=weight(body,v.index);share=w.get(upper,0)+w.get(fore,0)
        if share>.85:
            if 1.022<h<1.155:
                # The outer elbow has a pronounced olecranon. The compressing side folds locally.
                outer=step(.005,-.032,y)
                t=step(1.067-outer*.015,1.113+outer*.010,h)
                fit(body,v.index,{upper:t,fore:1-t})
                dy-=.004*outer*ga(h-1.089,.021)
                dy+=y*.095*ga(h-1.041,.039)
                dx+=(a-.178)*.113*ga(h-1.027,.049)
            if .86<h<1.04:
                dx+=(a-.178)*.085*ga(h-.997,.05)
                dy+=y*.072*ga(h-.997,.05)
            if h>1.241:
                # Tuck the anatomical deltoid inside the sleeve's shared upper turn.
                t=step(1.238,1.311,h)
                dx-=.093*(a-.178)*t
                dy-=.122*y*t
    delta=Vector((dx*s,dy,dh))
    if delta.length:
        for key in layers:key.data[v.index].co+=delta
        v.co=layers[0].data[v.index].co
body.data.update()
skin=BVHTree.FromPolygons([v.co for v in body.data.vertices],[tuple(f.vertices) for f in body.data.polygons if f.center.z>1.55])
for v in props.data.vertices:
    if v.index>=1194:break
    j=v.index%597
    x,y,h=v.co;a=abs(x)
    if j<573:v.co.z+=lid(a,y,h)
    else:
        v.co.z+=ramp(a,[(.012,-.00024),(.019,-.0001),(.032,.0012),(.041,.0022),(.047,.0013),(.055,-.00044)])
        hit=skin.ray_cast((x,.2,v.co.z),(0,-1,0),.18)[0]
        if hit:v.co.y=hit.y+(.0015 if j<585 else .00216)
uv=props.data.uv_layers.active
for f in props.data.polygons:
    if f.material_index==0:
        for k in f.loop_indices:
            x,y,h=props.data.vertices[props.data.loops[k].vertex_index].co
            uv.data[k].uv=((x-(.0303 if x>0 else -.0303))/.042+.5,(h-1.5838)/.042+.5)
props.data.update()
# Refine the wide clip contacts through the existing mantle track.
for action in bpy.data.actions:
    rig.animation_data.action=action
    for frame in range(1,int(action.frame_range[1])+1,2):
        scene.frame_set(frame)
        for s,label in sides:
            upper=rig.pose.bones['upper_'+label];plate=rig.pose.bones['mantle_'+label]
            basis=upper.bone.matrix_local.to_quaternion()
            axis=basis@upper.rotation_quaternion@basis.inverted()@Vector((0,0,-1))
            lift=max(0,1+axis.z)
            plate.rotation_quaternion=Quaternion().slerp(upper.rotation_quaternion,.44)
            plate.location=upper.location+basis.inverted()@Vector((0,0,.012*lift))
            plate.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=plate.name)
            plate.keyframe_insert(data_path='location',frame=frame,group=plate.name)
            if action.name in ['Idle','Walk','Run']:
                wrist=rig.pose.bones['hand_'+label]
                wrist.rotation_quaternion=Quaternion().slerp(wrist.rotation_quaternion,.86)
                wrist.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=wrist.name)
                for k in range(4):
                    for suffix,amount in [('',.89),('_2',.69),('_3',.52)]:
                        digit=rig.pose.bones['finger_'+label+'_'+str(k)+suffix]
                        digit.rotation_quaternion=Quaternion().slerp(digit.rotation_quaternion,amount)
                        digit.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=digit.name)
# Bed the gilt welt higher across the anterior deltoid.
for v in normal.data.vertices:
    x,y,h=v.co;a=abs(x);s=1 if x>0 else -1;label='R' if s>0 else 'L'
    cap='mantle_'+label
    if 2042<=v.index<2074 or 2232<=v.index<2264 or (v.index>=3526 and weight(normal,v.index).get(cap,0)>.999):
        rise=step(1.403,1.317,h)*step(-.032,.073,y)
        v.co.z+=.016*rise
        v.co.y+=.007*rise
        v.co.x+=.006*s*step(.180,.232,a)*step(1.397,1.311,h)
    if v.index>=3526 and weight(normal,v.index).get('upper_'+label,0)>.01:
        w=weight(normal,v.index);upper='upper_'+label
        a1=w.get(upper,0)
        hold=step(1.251,1.340,h)*.33
        w[upper]=a1*(1-hold)
        w[cap]=w.get(cap,0)+a1*hold
        fit(normal,v.index,w)
        v.co.y*=1-.09*step(1.268,1.343,h)
        v.co.x-=(x-.177*s)*.095*step(1.269,1.338,h)
# Give the seated costume a fuller velvet cap with an uninterrupted lower edge.
gown=bpy.data.objects['Dress']
for v in gown.data.vertices:
    x,y,h=v.co;label='R' if x>0 else 'L';s=1 if x>0 else -1
    if weight(gown,v.index).get('mantle_'+label,0)>.999:
        t=step(1.402,1.328,h)
        v.co.y*=1+.215*t
        v.co.x+=(x-s*.178)*.245*t
        v.co.z+=.008*step(1.302,1.357,h)
gown.data.update()
# Cut the two back darts into the point of the yoke with fitted, recessed ends.
m=normal.data
back=BVHTree.FromPolygons([v.co for v in m.vertices],[tuple(f.vertices) for f in m.polygons[:560]])
for s,start in [(1,1712),(-1,1602)]:
    for ring,(x,h) in enumerate([(.0473,1.208),(.0479,1.238),(.0485,1.259),(.0488,1.267)],7):
        x*=s
        first=start+ring*10
        centre=sum((m.vertices[j].co.copy() for j in range(first,first+10)),Vector())/10
        p=back.ray_cast((x,-.4,h),(0,1,0),.4)[0]
        aim=Vector((x,p.y-(.0016 if ring<10 else .0004),h))
        for j in range(first,first+10):m.vertices[j].co+=aim-centre
m.update()
def additions(obj):
    m=obj.data;bm=bmesh.new();bm.from_mesh(m)
    layer=bm.verts.layers.deform.verify()
    def add(p,weights):
        v=bm.verts.new(Vector(p)*.001)
        for k,w in weights.items():
            group=obj.vertex_groups.get(k) or obj.vertex_groups.new(name=k)
            v[layer][group.index]=w
        return v
    def face(ring,material):
        idx=m.materials.find(material)
        if idx<0:
            idx=len(m.materials);m.materials.append(bpy.data.materials[material])
        f=bm.faces.new(ring);f.material_index=idx;f.smooth=False
    def finish():bm.normal_update();bm.to_mesh(m);bm.free();m.update()
    return add,face,finish
# A new hand-cut underlayer curves round each ear and gathers into the braid socket.
for v in hair.data.vertices:
    if v.index>=140:continue
    index=v.index%35;row,col=divmod(index,7)
    if col>=4:
        v.co.y+=.001*[0,1,4,5,8][row]*[.1,.42,1][col-4]
        v.co.z+=.001*[0,1,2,2,4][row]*[.04,.21,1][col-4]
add,face,finish=additions(hair)
for s,label in sides:
    prev=None
    for j,row in enumerate([
        [(72,-13,1581),(81,-43,1590),(75,-83,1585),(62,-103,1575),(34,-124,1579),(0,-129,1571)],
        [(69,-8,1554),(76,-34,1553),(70,-61,1556),(55,-91,1549),(26,-113,1544),(0,-121,1538)],
        [(61,-12,1537),(66,-34,1533),(61,-54,1521),(46,-78,1510),(22,-103,1509),(0,-113,1502)],
        [(47,-21,1510),(48,-42,1504),(42,-60,1497),(34,-78,1490),(14,-97,1490),(0,-103,1482)],
        [(37,-26,1503),(36,-45,1494),(27,-64,1487),(19,-84,1480),(10,-99,1479),(0,-104,1477)]]):
        r=[add((s*x-6*step(0,5,i)*step(0,3,j),y,h),{'head':1}) for i,(x,y,h) in enumerate(row)]
        if prev:
            for i in range(5):face(([prev[i],r[i],r[i+1],prev[i+1]])[::-s],'deep violet hair')
        prev=r
finish()
# A short wrapped grip, raked guard and pommel share the stowed scabbard's hip binding.
sheath=bpy.data.objects['Sheath']
add,face,finish=additions(sheath)
def solid(rows,ma,n=8):
    prev=None
    for x,y,z,rx,ry in rows:
        ring=[add((x+rx*cos((j+.5)*2*pi/n),y+ry*sin((j+.5)*2*pi/n),z),{'hip':1}) for j in range(n)]
        if prev:
            for j in range(n):
                k=(j+1)%n
                face([prev[j],prev[k],ring[k],ring[j]],ma)
        else:face(ring[::-1],ma)
        prev=ring
    face(prev,ma)
gold='warm brushed gold'
solid([(173,86,914,31,23),(179,87,922,44,28),(180,87,935,49,26),(181,87,939,35,22)],gold)
solid([(178,87,933,16,15),(199,91,1005,13,13),(201,92,1018,16,15)],'aubergine leather')
for i in [0,1,2]:
    x=183+6*i;h=951+19*i
    solid([(x,89+i,h,15,14),(x+1,89+i,h+4,15,14)],'oxblood straps')
solid([(197,91,1002,14,14),(201,92,1013,22,19),(204,93,1025,17,14),(205,93,1030,10,9)],gold)
finish()
rig.animation_data.action=bpy.data.actions['Idle']
scene.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'kyra.blend'))
print('MASTER SAVED',flush=True)

