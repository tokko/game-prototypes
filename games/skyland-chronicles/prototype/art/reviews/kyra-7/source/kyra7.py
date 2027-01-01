"""Apply the revision-seven mesh edits to the locked revision-six scene. Native Blender coordinates, in metres."""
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
# Proportion fit. Every garment shares a seam on the fitted waist loft.
from math import atan2,hypot
assert len(normal.data.vertices)==3738 and len(hair.data.vertices)==256
m=normal.data
def waist(at,row):
    dx=sin(at);dy=cos(at)
    r,p=[(.161,.120),(.150,.109),(.136,.100),(.129,.099)][row]
    easement=step(.16,-.95,dx)
    r-=[.004,.012,.005,0][row]*easement
    p-=[.003,.009,.004,0][row]*easement
    k=1/sqrt((dx/r)**2+(dy/p)**2)
    x,y=k*dx,k*dy
    z=[.999-.267*x,1.050-.267*x,(1.050-.267*x)*.48+1.106*.52,1.106][row]
    return Vector((x,y,z))
def waistweights(row,x=0):
    t=[.125,.125,.430,.765,1][row]
    if row==2 or row==3:t-=(.16 if row==3 else .09)*step(.02,-.125,x)
    return {'hip':1-t,'spine':t}
for k in range(56):
    for row in range(5):
        a,b=[m.vertices[k*11+row+offset] for offset in [0,616]]
        old=(a.co+b.co)/2
        if row==4:
            new=old.copy();new.z=1.133
            new.x*=.987;new.y*=.990
        else:new=waist((k/28-1)*pi,row)
        for v in [a,b]:
            delta=v.co-old
            v.co=new+delta
            fit(normal,v.index,waistweights(row,new.x))
# Blend the waist into the boning without a circumferential hard break.
for e in m.edges:
    a,b=e.vertices
    if max(a,b)<1232 and (a%616)%11==(b%616)%11==3:e.use_edge_sharp=False
# Run the two front darts from the facing exactly along those same panels, below the cups.
for start,col in [(1822,23),(1932,33)]:
    for row in range(5):
        group=[m.vertices[start+row*10+i] for i in range(10)]
        old=sum((v.co.copy() for v in group),Vector())/10
        new=m.vertices[col*11+row].co.copy()
        ray=Vector((new.x,new.y,0)).normalized();new+=.0013*ray
        for v in group:
            v.co+=new-old
            fit(normal,v.index,waistweights(row,new.x))
# Existing 32-section belt mount. Give both edges the same rest profile as the bodice.
for i in range(64):
    v=m.vertices[2938+i];a=2*pi*(i%32)/32;row=i//32
    p=waist(a,row)
    v.co=p+.008*Vector((sin(a),cos(a),0))
    fit(normal,v.index,waistweights(row))
for v in m.vertices:
    i=v.index
    if 3002<=i<3142:
        # Keep each buckle rigid across its own frame.
        v.co.z+=.066
        v.co.y+=-.018 if v.co.y>0 else .018
        fit(normal,i,waistweights(0))
    elif 3142<=i<3526:
        v.co+=Vector((.023,-.010,.061))
        fit(normal,i,waistweights(0))
sheath=bpy.data.objects['Sheath']
for v in sheath.data.vertices:
    # Let the scabbard rake a little away from the rising flank.
    v.co+=Vector((-.012-.087*(v.co.z-.893),-.017,.062))
    fit(sheath,v.index,waistweights(0))
# Link the upper edge to the new belt. The thigh-following region and hem keys remain intact.
for (s,label),o in zip(sides,coats):
    for v in o.data.vertices:
        i,j=divmod(v.index%180,12)
        x,y,h=v.co
        if i<=3:
            at=s*(pi-j*2.965/11)
            root=waist(at,0)
            root.z+=.011
            if i==0:
                v.co=root+Vector((sin(at),cos(at),0))*(.0018 if v.index<180 else -.0022)
                fit(o,v.index,waistweights(0))
            else:
                d=[0,.78,.42,.12][i]
                v.co.z+=d*(.059+.05*root.x)
                # Pull the first exposed return under the keeper on the left hip.
                if i==1:
                    v.co.x= .57*root.x+.43*x
                    v.co.y= .61*root.y+.39*y
                    fit(o,v.index,{'hip':.942,'spine':.058})
                if i==2:
                    v.co.x= .19*root.x+.81*x
                    v.co.y= .23*root.y+.77*y
        if 1<=i<=8:
            ease=step(0,3,i)*step(9,6,i)*step(5,9,j)
            v.co.x+=s*.014*ease
            v.co.y+=.004*ease
            if i>=2 and j>=7:
                w=weight(o,v.index)
                target='thigh_'+label
                old=w.get(target,0)
                contact=step(1,4,i)*step(9,5,i)*step(6,10,j)
                gain=.235*contact
                w={k:v*(1-gain) for k,v in w.items()}
                w[target]=old*(1-gain)+gain
                fit(o,v.index,w)
        if i>=9:
            t=step(8,14,i)
            # Two hard angled edges from the rear vent to the side point and forward facing.
            v.co.x+=s*t*ramp(j,[(0,.017),(2,.012),(4,.004),(7,.001),(8,.002),(9,.004),(11,.016)])
            v.co.y+=t*ramp(j,[(0,.004),(3,-.001),(5,.004),(8,.010),(11,.004)])
            cut=ramp(j,[(0,.528),(3,.495),(5,.466),(7,.431),(8,.406),(9,.389),(11,.465)])
            v.co.z+=t*(cut-(o.data.vertices[168+j].co.z if i<14 else h)+.007*s)
    o.data.update()
# Calf proportion rises through the shaft, leaving the ankle and toe fixed.
for v in props.data.vertices:
    if (1194<=v.index<1290 or 1460<=v.index<1556) and v.co.z>.108:
        v.co.z+=.048*step(.106,.322,v.co.z)
for v in normal.data.vertices:
    if (2164<=v.index<2184 or 2354<=v.index<2374):v.co.z+=.048
    if (2184<=v.index<2204 or 2374<=v.index<2394):v.co.z+=.013
# Trim only the lateral overhang. Its socket and anterior clearance stay intact.
for v in m.vertices:
    i=v.index
    if 2042<=i<2074 or 2232<=i<2264 or (i>=3526 and any(k.startswith('mantle_') and w>.999 for k,w in weight(normal,i).items())):
        v.co.x-=.0175*step(.174,.250,abs(v.co.x))*(1 if v.co.x>0 else -1)
        v.co.z-=.004*step(.17,.24,abs(v.co.x))
    elif i>=3526 and abs(v.co.x)>.194:
        v.co.x-=.007*step(.195,.238,abs(v.co.x))*(1 if v.co.x>0 else -1)
# The rear yoke reads as one surface. Remove the two small rear darts below it.
bm=bmesh.new();bm.from_mesh(m);bm.verts.ensure_lookup_table()
original=list(bm.verts)
dm=bm.verts.layers.deform.verify()
# The original belt ran through the torso with inward normals. Roll the two edges in
# against the matching bodice contours. No capping polygon crosses the open waist.
rim=[]
for i in range(64):
    v=original[2938+i]
    a=(i%32)*2*pi/32
    q=v.co-.008*Vector((sin(a),cos(a),0))
    q.z+=(.0025 if i<32 else -.0025)
    inside=bm.verts.new(q)
    for k,w in waistweights(0).items():inside[dm][normal.vertex_groups[k].index]=w
    rim.append(inside)
for f in list(bm.faces):
    if all(2938<=v.index<3002 for v in f.verts):
        if len(f.verts)==32:bm.faces.remove(f)
        else:f.normal_flip()
for row in [0,32]:
    for j in range(32):
        a=row+j;b=row+(j+1)%32
        f=bm.faces.new(([original[2938+a],original[2938+b],rim[b],rim[a]])[::1 if row==0 else -1])
        f.material_index=5
# A fitted dark facing from the belt seat to the trouser rise closes the side cutout in twist.
prev=[]
for t in range(3):
    verts=[]
    for i in range(32):
        a=i*pi/16
        p=waist(a,0)
        q=Vector((.138*sin(a),.080*cos(a),.878-.016*cos(a)))
        v=bm.verts.new(p.lerp(q,[0,.33,1][t])+Vector((0,0,.005)))
        for k,w in {'hip':.875+.0625*t,'spine':.125-.0625*t}.items():v[dm][normal.vertex_groups[k].index]=w
        verts.append(v)
    if prev:
        for i in range(32):
            j=(i+1)%32
            f=bm.faces.new([prev[i],prev[j],verts[j],verts[i]]);f.material_index=4
    prev=verts
bmesh.ops.delete(bm,geom=original[1602:1822],context='VERTS')
bm.normal_update();bm.to_mesh(m);bm.free();m.update()
props.data.update()
# A broader sweep, a continuous turned hairline, and a fuller first pair of plait lobes.
for v in hair.data.vertices:
    x,y,z=v.co
    v.co.x*=1+.117*step(1.539,1.628,z)
    if 140<=v.index<196:
        row,col=divmod((v.index-140)%28,7)
        if col<=4:
            v.co.y+=.001*[[1,4,4,3,1],[4,2,4,3,2],[9,7,5,4,2],[11,7,4,4,2]][row][col]
            v.co.z+=.001*[[0,0,0,2,1],[-4,3,5,3,1],[-4,6,6,4,1],[-8,-9,-9,-2,0]][row][col]
    elif v.index<140:
        row,col=divmod(v.index%35,7)
        if row==0 and col==0:v.co.z-=.011
        if row<2 and col==0:v.co.y-=.004
hair.data.update()
for v in props.data.vertices:
    if v.index>=1726:
        v.co.x*=1+.07*step(1.55,1.61,v.co.z)
        v.co.y+=.004*step(1.56,1.62,v.co.z)
braid=bpy.data.objects['Braid']
for v in braid.data.vertices:
    x,y,h=v.co
    f=step(1.572,1.492,h)
    if v.index<408:
        factor=.154*f+.067*ga(h-1.42,.09)
        v.co.x+=(x+.021)*factor
        v.co.y+=(y+.149)*factor*.53
        v.co.z+=.018*step(1.455,1.225,h)
    elif v.index<448:
        t=step(1.222,1.18,h)
        v.co.x+=(x+.027)*(.19+.11*t)
        v.co.y+=(y+.173)*.18
        v.co.z+=.018-.016*t
    else:
        v.co.x+=(x+.022)*.15
        v.co.y+=(y+.174)*.12
        v.co.z+=.018
braid.data.update()
# Scalp-side waves remain under the wrap in the alternate costume.
bon=bpy.data.objects['Bonnet'];bm=bmesh.new();bm.from_mesh(bon.data)
dm=bm.verts.layers.deform.verify()
for s,label in sides:
    before=None
    for row in [
        [(34,83,1652),(67,38,1651),(82,8,1633),(83,-18,1611),(74,-43,1598)],
        [(47,81,1625),(74,45,1615),(85,15,1604),(86,-18,1586),(76,-48,1571)],
        [(53,76,1594),(76,37,1586),(83,17,1580),(80,-12,1572),(72,-40,1556)],
        [(60,63,1572),(73,31,1567),(76,16,1558),(73,3,1558),(63,-29,1542)],
        [(65,49,1548),(68,31,1549),(70,23,1549),(68,16,1545),(60,-6,1540)]]:
        r=[]
        for x,y,z in row:
            v=bm.verts.new(Vector((s*x,y,z))*.001);v[dm][bon.vertex_groups['head'].index]=1;r.append(v)
        if before:
            for j in range(4):
                face=bm.faces.new(([before[j],before[j+1],r[j+1],r[j]])[::s]);face.material_index=1
        before=r
bm.normal_update();bm.to_mesh(bon.data);bm.free();bon.data.update()
# Sculpt through both key layers. Preserve their differential and all chest vertices.
layers=body.data.shape_keys.key_blocks
tint=body.data.color_attributes['Complexion']
for v in body.data.vertices:
    x,y,h=layers[1].data[v.index].co*1000
    a=abs(x);s=1 if x>0 else -1
    dx=dy=dh=0.
    if 1472<h<1575 and y>6 and a<74:
        mask=step(10,41,y)
        cheek=mask*ga(a-45,17)*ga(h-1533,17)
        chin=step(52,70,y)*ga(a,24)*ga(h-1498,13)
        shelf=step(59,73,y)*ga(a,22)*ga(h-1511,6)
        dx+=.9*cheek-1.25*ga(a-21,12)*ga(h-1498,12)*mask
        dy+=4.2*cheek-3.6*chin+2.55*shelf
        dh+=1.85*chin
        mouth=step(49,77,y)*ga(a,26)*ga(h-1524,11)
        dx-=.134*a*mouth
        seam=1523.55+1.15*(a/20)**1.72
        dh-=.245*(h-seam)*mouth
        dy-=1.5*mouth
        c=tint.data[v.index].color
        tint.data[v.index].color=(*[min(1,x*(1+.098*cheek)) for x in c[:3]],1)
    if 1.21<h*.001<1.352 and a>198:
        dx-=6.2*step(196,235,a)*step(1.22,1.312,h*.001)
    d=Vector((dx*s,dy,dh))*.001
    if d.length:
        for key in layers:key.data[v.index].co+=d
        v.co=layers[0].data[v.index].co
# Fair the transition from zygoma through cheek to mandible across adjacent rings.
links=[[] for v in body.data.vertices]
for e in body.data.edges:
    u,v=e.vertices;links[u].append(v);links[v].append(u)
mixes={}
for v in body.data.vertices:
    x,y,z=v.co*1000
    k=step(11,39,abs(x))*step(74,54,abs(x))*step(8,28,y)*step(1484,1518,z)*step(1566,1547,z)
    if k>.0001:mixes[v.index]=k
for _ in range(4):
    shifts={}
    for i,k in mixes.items():
        p=layers[1].data[i].co
        shift=sum((layers[1].data[j].co-p for j in links[i]),Vector())/len(links[i])
        shifts[i]=shift*k*.55
    for i,d in shifts.items():
        for key in layers:key.data[i].co+=d
        body.data.vertices[i].co=layers[0].data[i].co
body.data.update()
for name,rgb in [('Upper lip',(.436,.136,.117)),('Lip crease',(.403,.117,.103)),('Lower lip',(.558,.178,.148))]:
    ma=bpy.data.materials[name]
    ma.diffuse_color=(*rgb,1);ma.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*rgb,1)
rig.animation_data.action=bpy.data.actions['Idle']
scene.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'kyra.blend'))
print('MASTER SAVED',flush=True)

