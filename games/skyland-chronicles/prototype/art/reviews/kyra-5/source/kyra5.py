"""Kyra v5. Run in Blender 5.3 with the unmodified v4 kyra.blend open.
    blender -b --factory-startup <revision-4.blend> -P kyra5.py -- <stage directory>
All hand-set mesh landmarks use millimetres and Blender's native +Y forward, Z up.
"""
from pathlib import Path
import math,sys
from math import sin,cos,pi,sqrt,exp
import bpy,bmesh
import numpy as np
from mathutils import Vector,Quaternion,Matrix,Euler
out=Path(sys.argv[-1])
rig=bpy.data.objects['KyraRig']
body=bpy.data.objects['Kyra']
dress=bpy.data.objects['Normal']
props=bpy.data.objects['Common']
assert [len(o.data.vertices) for o in (body,dress,props)]==[10504,3526,1822], 'Requires Kyra 4 master'
def mix(a,b,x):return a+(b-a)*x
def sat(x):return min(1,max(0,x))
def step(a,b,t):
    t=sat((t-a)/(b-a))
    return t*t*(3-2*t)
def ga(x,d):return exp(-(x/d)**2)
def ramp(x,*pairs):
    return float(np.interp(x,*zip(*pairs)))
def mat(name,rgb=None,rough=None):
    m=bpy.data.materials[name]
    bs=m.node_tree.nodes.get('Principled BSDF')
    if rgb:
        bs.inputs['Base Color'].default_value=(*rgb,1)
        m.diffuse_color=(*rgb,1)
    if rough:bs.inputs['Roughness'].default_value=rough
    return m
def paint(obj,i,weights):
    for k,w in weights.items():
        g=obj.vertex_groups.get(k) or obj.vertex_groups.new(name=k)
        if w>0.00001:g.add([i],w,'REPLACE')
        else:g.remove([i])
def rebuild(obj,coords,faces,indices,weights):
    old=obj.data; m=bpy.data.meshes.new(obj.name+' | cut 5')
    m.from_pydata([Vector(p)*.001 for p in coords],[],faces)
    for ma in old.materials:m.materials.append(ma)
    for f,idx in zip(m.polygons,indices):
        f.use_smooth=False;f.material_index=idx
    obj.data=m
    if not old.users:bpy.data.meshes.remove(old)
    for i,w in enumerate(weights):paint(obj,i,w)
    m.update()
def eyelid(a,y,h):
    win=step(11,25,a)*step(51,39,a)*step(57,68,y)
    upper=step(1582,1589,h)*step(1602,1591,h)
    lower=step(1584,1578,h)*step(1566,1577,h)
    return win*(-1.42*upper+.20*lower)
# Two sculpt layers move in register. The differential support key remains untouched.
complexion=body.data.color_attributes['Complexion']
layers=body.data.shape_keys.key_blocks
for v in body.data.vertices:
    x,y,h=layers[1].data[v.index].co*1000
    a=abs(x);s=1 if x>0 else -1
    dx=dy=dh=0.
    if h>1428 and a<82:
        # Draw the jaw hinge out past the hollow, plane the cheek and undercut the chin.
        face=step(6,47,y)
        cheek=ga(h-1552,19)*ga(a-59,17)*step(4,36,y)
        jaw=ga(h-1517,23)*ga(a-40,20)*step(-8,26,y)
        chin=ga(h-1496,14)*ga(a,23)*step(52,71,y)
        dx+=(-3.3*cheek+4.1*jaw+2.6*ga(a-21,12)*ga(h-1499,13)*face)*step(0,19,a)
        dy+=3.1*ga(h-1537,22)*ga(a-39,22)*face+2.85*chin
        dy+=.9*ga(a-43,17)*ga(h-1561,10)*face-.4*cheek
        dh+=2.8*chin+4.4*ga(h-1497,15)*ga(y-41,25)
        # Throat slopes away from the jaw to meet the collar. Keep nape clearance.
        throat=ga(h-1476,23)*step(1442,1468,h)*step(1500,1488,h)
        dy-=5.9*throat*step(-10,30,y)*step(58,36,y)
        dx-=2.0*throat*step(12,40,a)
        # Refine the bridge and ease the corner of the mouth.
        dx-=1.1*ga(a-10,5.2)*ga(h-1550,10)*step(76,88,y)
        dy+=1.2*ga(a,6.1)*ga(h-1567,21)*step(78,89,y)
        dh+=1.36*ga(a-18,8)*ga(h-1523,7)*face+.55*ga(a,19)*ga(h-1523,8)*face
        dy-=1.85*ga(a,16)*ga(h-1529,5)*face
        dh+=eyelid(a,y,h)
        # Warm cheekbone and a cool lower plane. The dark line sits in the lid fold.
        if face and h>1480:
            plane=step(1555,1548,h-.36*(a-46))*ga(h-1542,19)*ga(a-48,12)*face
            high=ga(a-44,13)*ga(h-1559,8)*face
            orbit=ga(h-1592-.18*(a-30),6)*ga(a-31,20)*face
            nose=ga(h-1556,15)*ga(a-8,3)*face
            shade=plane*.08+orbit*.19+nose*.1
            base=complexion.data[v.index].color
            complexion.data[v.index].color=(base[0]*(1-shade*.83+.085*high),base[1]*(1-shade+.058*high),base[2]*(1-shade*.55+.07*high),1)
    if 830<h<1335 and a>115:
        # Define the projecting elbow and extensors. Rebalance the deepest bend loops.
        label='R' if s>0 else 'L'
        groups={body.vertex_groups[w.group].name:w.weight for w in v.groups}
        upper,fore,hand=['%s_%s'%(p,label) for p in ['upper','fore','hand']]
        limb=groups.get(upper,0)+groups.get(fore,0)
        if limb>.7:
            point=ga(h-1092,28)*step(0,-29,y)
            bulge=ga(h-1092,37)*step(-.01,.8,limb)
            dx+=(a-178)*(.17*bulge+.095*ga(h-1059,25))
            dy+=.125*y*bulge-9.7*point+.065*y*ga(h-1055,23)
            dh-=3.9*point
            if 1041<h<1138:
                t=step(1052,1128,h+(2 if y<0 else -2))
                paint(body,v.index,{upper:limb*t,fore:limb*(1-t)})
            # The palm runs under the cuff. Move its rotation gradually across the wrist.
            if 831<h<883:
                total=groups.get(fore,0)+groups.get(hand,0)
                t=step(831,877,h)
                paint(body,v.index,{fore:t*total,hand:(1-t)*total})
        if 1255<h<1335 and groups.get(upper,0)>.36:
            dx+=(a-178)*.065*ga(h-1280,48)
            dy+=.055*y*ga(h-1280,48)
    delta=Vector((dx*s,dy,dh))*.001
    if delta.length:
        for key in layers:key.data[v.index].co+=delta
        v.co=layers[0].data[v.index].co
for f in body.data.polygons:
    if f.material_index!=0:continue
    x,y,h=f.center*1000
    if 1195<h<1382 and ((abs(x)>105 and y<76) or (abs(x)>119 and y<119) or (abs(x)>139 and y<135)):
        f.material_index=4;f.use_smooth=False
# Relax uneven rings locally, without averaging across the eyelids, lips or nostrils.
neighbours=[[] for v in body.data.vertices]
for e in body.data.edges:
    u,v=e.vertices;neighbours[u].append(v);neighbours[v].append(u)
cheekmask={}
for v in body.data.vertices:
    x,y,h=v.co*1000
    f=step(19,38,abs(x))*step(72,54,abs(x))*step(8,42,y)*step(1488,1515,h)*step(1573,1558,h)
    if f>.005:cheekmask[v.index]=f
for _ in range(4):
    shifts={}
    for i,mask in cheekmask.items():
        p=layers[1].data[i].co
        shift=sum((layers[1].data[j].co-p for j in neighbours[i]),Vector())/len(neighbours[i])
        shifts[i]=shift*mask*.53
    for i,shift in shifts.items():
        for key in layers:key.data[i].co+=shift
        body.data.vertices[i].co=layers[0].data[i].co
body.data.update()
mat('Upper lip',(.393,.099,.085),.72)
mat('Lower lip',(.55,.142,.118),.72)
mat('Aubergine brow',(.073,.013,.055),.83)
mat('deep violet hair',(.081,.005,.108),.79)
mat('mulberry hair sheen',(.152,.008,.130),.75)
mat('raspberry hair ribbons',(.325,.014,.152),.76)
# Fit brow ribbon to new ridge. The lids, eyeliner and corneal boundary move as one.
for v in props.data.vertices:
    if v.index>=1194:break
    j=v.index%597
    x,y,h=v.co*1000;a=abs(x)
    if j<573:
        v.co.z+=eyelid(a,y,h)*.001
    else:
        d=1.2 if x>0 else 0
        b=ramp(a,(12,1597.5),(19,1598.5),(32,1601),(41,1603),(47,1602),(55,1597))+d*min(5/6,(a-12)/51.6)
        height=ramp(a,(12,1600.4),(19,1601.2),(32,1603.7),(41,1604.7),(47,1603.6),(55,1598.5))
        v.co.z=.001*(height+.55*d+(h-b)*ramp(a,(12,.62),(20,.86),(32,.87),(41,.77),(47,.71),(55,.35)))
        v.co.y+=.001*ramp(a,(12,-.72),(19,.4),(30,.84),(41,.04),(47,-1.4),(55,-2.5))
from mathutils.bvhtree import BVHTree
skin=BVHTree.FromPolygons([v.co for v in body.data.vertices],[tuple(f.vertices) for f in body.data.polygons if f.center.z>1.55])
for start in [573,1170]:
    for j in range(24):
        v=props.data.vertices[start+j];x,y,h=v.co
        hit=skin.ray_cast((x,.2,h),(0,-1,0),.18)[0]
        if hit:v.co.y=hit.y+(.00145 if j<12 else .00214)
uv=props.data.uv_layers.active
for f in props.data.polygons:
    if f.material_index==0:
        for loop_index in f.loop_indices:
            i=props.data.loops[loop_index].vertex_index
            x,y,h=props.data.vertices[i].co*1000
            uv.data[loop_index].uv=((x-(30.1 if x>0 else -30.1))/42+.5,(h-1583.65)/42+.5)
props.data.update()
# Repaint the packed amethyst irises. Cooler sclera and upper occlusion for game lighting.
eye=mat('Amethyst iris')
tex=next(n for n in eye.node_tree.nodes if n.type=='TEX_IMAGE').image
w,t=tex.size
y,x=np.mgrid[:t,:w]
x=(x+.5)/w*42-21;y=(y+.5)/t*42-21
r=np.hypot(x,y)/7.6
light=np.clip(.5-y*.087,0,1)*(.93+.07*np.cos(23*np.arctan2(y,x)+4*r))
rgba=np.ones((t,w,4))
for k in range(3):
    channel=rgba[:,:,k]
    channel[:]=(.815,.797,.829)[k]*(1-.33*np.clip(y/5,0,1))
    channel[r<1]=(.08,.047,.142)[k]
    channel[r<.84]=(.175,.097,.281)[k]+(.29,.297,.41)[k]*light[r<.84]
    channel[r<.48]=(.036,.021,.063)[k]
    channel[np.hypot(x+2.2,y-1.8)<1.17]=1
    channel[np.hypot(x-2.25,y+3.75)<.56]=(.73,.71,.95)[k]
tex.pixels.foreach_set(rgba.astype('f').ravel())
tex.update();tex.pack()
# Braid cross-section is a figure eight. Offset each strand by 1/3 cycle.
# Width of each bundle swells on the turn and collapses where the three tie off.
braid=bpy.data.objects['Braid']
V=[];F=[];I=[];W=[]
def braidpoint(p):
    u=min(5,max(0,(1528-p[2])/65));i=min(4,int(u));a=u-i
    V.append(p);W.append({f'braid_{i}':1-a,f'braid_{i+1}':a})
def band(rings,roles):
    start=len(V);n=len(rings[0])
    for i,ring in enumerate(rings):
        for p in ring:braidpoint(p)
        if i:
            for j in range(n):
                u=start+(i-1)*n+j;v=start+(i-1)*n+(j+1)%n
                F.append((u,u+n,v+n,v))
                I.append(roles(i,j))
    # Rings run clockwise as seen from below, with the root at the top.
    F.append(tuple(range(start,start+n)));I.append(roles(1,1))
    F.append(tuple(range(len(V)-1,len(V)-n-1,-1)));I.append(roles(len(rings)-1,1))
for k in range(3):
    rings=[]
    for i in range(17):
        t=i/16
        a=t*1.83*pi+2*pi*k/3+.21
        width=ramp(t,(0,.77),(.09,1),(.42,.944),(.78,.801),(.92,.693),(1,.399))
        h=mix(1565,1215,t)
        cx=-19-3*t+34*width*sin(a)
        cy=-ramp(t,(0,109),(.15,133),(.37,148),(.68,159),(1,174))-20.7*width*sin(2*a)
        rx=width*(30.1+4.4*cos(a)**2)
        ry=width*(24.9+2.9*cos(2*a)**2)
        # A rolling facet crest breaks the glint into alternating diagonal planes.
        phi=.23+.38*sin(2*a+.58)
        rings.append([(cx+rx*cos(u*pi/4+phi),cy+ry*sin(u*pi/4+phi),h) for u in range(8)])
    band(rings,lambda i,j:0 if i<=3 or (i<8 and j in [0,1,2,3]) else 1 if i<=8 or j in [0,1,2,3] else 2)
def tassel(rows,idx):
    band([[(x+w*cos(j*pi/4+.19),y+d*sin(j*pi/4+.19),h) for j in range(8)] for x,y,h,w,d in rows],lambda i,j:idx)
tassel([(-22,-174,1226,18,16),(-22,-174,1213,21,19),(-24,-176,1179,36,29),(-31,-179,1156,28,21),(-39,-177,1105,1.8,1.8)],2)
tassel([(-22,-174,1227,25,24),(-22,-174,1224,26,25),(-22,-174,1215,24,22),(-22,-174,1212,22,21)],3)
rebuild(braid,V,F,I,W)
# The outer leading edge turns back towards the vent, leaving a broad, angled outside hem.
# Pairs specify the back pleat, side seam and front facing as viewed from above.
for s,label in [(1,'R'),(-1,'L')]:
    coat=bpy.data.objects['Coat_'+label]
    V=[];F=[];I=[];W=[]
    top=[(1,-121),(56,-111),(104,-90),(140,-63),(160,-26),(164,15),(151,51),(125,83),(90,102),(59,116),(32,120),(14,122)]
    seat=[(1,-153),(65,-149),(127,-124),(165,-88),(190,-38),(195,23),(183,76),(165,103),(144,121),(120,130),(96,139),(79,141)]
    mid=[(19,-198),(74,-199),(139,-172),(187,-143),(216,-114),(241,-57),(241,7),(226,53),(209,82),(185,114),(164,137),(144,146)]
    hem=[(53,-242),(104,-243),(185,-228),(237,-207),(281,-179),(301,-134),(309,-63),(304,-4),(291,39),(273,78),(256,98),(239,108)]
    cuts=[479,476,460,441,425,409,397,389,378,370,381,394]
    for i in range(15):
        t=i/14
        for j in range(12):
            def pattern(k):
                return ramp(t,(0,top[j][k]),(.211,seat[j][k]),(.51,mid[j][k]),(1,hem[j][k]))
            x=pattern(0)
            y=pattern(1)
            h=mix(959-s*.318*top[j][0],cuts[j]+s*8*sin(pi*j/11),t)
            if j<3:y-=6*sin(j*pi/3)*sin(pi*t)
            if j>=9:y+=6*sin((j-9)*pi/3)*sin(pi*t)
            V.append((s*x,y,h))
            pin=step(750,877,h)
            n=min(3,max(0,(872-h)/155));a=min(2,int(n));r=n-a
            W.append({'hip':pin,f'hem_{label}_{a}':(1-pin)*(1-r),f'hem_{label}_{a+1}':(1-pin)*r})
            if i and j:
                v=i*12+j
                face=(v-13,v-1,v,v-12)
                F.append(face if s>0 else face[::-1]); I.append(2 if j in [4,5] else 1 if j in [1,2,9,10] else 0)
    rebuild(coat,V,F,I,W)
    # Share shading only within pattern pieces. Fold ridges keep their flat breaks.
    for f in coat.data.polygons:f.use_smooth=True
    for e in coat.data.edges:
        u,v=e.vertices
        if u%12==v%12 and u%12 in [2,3,5,7,8,10]:e.use_edge_sharp=True
    mod=coat.modifiers.new('Turned satin facing','SOLIDIFY')
    mod.thickness=.004;mod.offset=-.3;mod.material_offset=3;mod.material_offset_rim=4
    bpy.context.view_layer.objects.active=coat
    bpy.ops.object.modifier_move_up(modifier=mod.name)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    for f in coat.data.polygons:
        if f.index>=154 and f.index<308:f.material_index=3
        if f.index>=308:f.material_index=4;f.use_smooth=False
mat('Garnet twill',(.236,.009,.089),.74)
mat('Raised raspberry fold',(.294,.012,.124),.68)
mat('Mulberry fold',(.19,.006,.064),.75)
mat('silk coat lining',(.348,.018,.131),.68)
# Corset highlights flow in continuous vertical panels interrupted at the boning only.
m=dress.data
for f in m.polygons:
    if f.index<1120:f.use_smooth=True
for e in m.edges:
    u,v=e.vertices
    if max(u,v)>=1232:continue
    u%=616;v%=616
    if u//11==v//11 and u//11 in [0,3,10,14,19,23,28,33,37,42,46,53]:e.use_edge_sharp=True
    if u%11==v%11 and u%11 in [0,3,10]:e.use_edge_sharp=True
# Each lapel now joins the exact end of a princess seam within the rolled neckline.
back_surface=BVHTree.FromPolygons([v.co for v in m.vertices],[tuple(f.vertices) for f in m.polygons[:560]])
for sign,origin,dart,base in [(1,2442,1932,2532),(-1,2642,1822,2732)]:
    def avg(i):return sum((m.vertices[j].co.copy() for j in range(i,i+10)),Vector())/10
    end=avg(dart+100)
    delta=end-avg(origin+80)
    for i in range(90):
        v=m.vertices[origin+i]
        f=step(2,8,i//10)
        v.co+=delta*f
        v.co.x-=.001*sign*ramp(i//10,(0,0),(2,5),(4,6),(6,2),(8,0))
    for i in range(20):
        v=m.vertices[origin-20+i]
        v.co+=delta*step(1,4,i%5)
        v.co.x-=.001*sign*[0,5,6,2,0][i%5]
    for i in range(90):
        v=m.vertices[base+i]
        row,col=divmod(i%45,5)
        v.co+=delta*step(5,8,row)*[1,.74,.46,.21,0][col]
        if row>=4:
            v.co.x-=.001*sign*[0,5,6,2,0][row-4]*[1,.74,.46,.21,0][col]
        if row<2:
            v.co.z+=[-.039,-.021,.001,.012,.02][col]*(1 if row==0 else .30)
            v.co.y-=[.010,.0006,.008,.003,0][col]*(1 if row==0 else .24)
    # Back darts end under the swept lower edge of the yoke.
    start=1712 if sign>0 else 1602
    for ring in range(7,11):
        ctr=avg(start+10*ring)
        h=[1.210,1.237,1.254,1.279][ring-7]
        hit=back_surface.ray_cast((ctr.x,-.4,h),(0,1,0),.4)[0]
        offset=Vector((ctr.x,hit.y-.0011,h))-ctr
        for i in range(10):m.vertices[start+10*ring+i].co+=offset
# Replace both armour underfaces with a rolled internal rim, and build the deltoid saddle.
wine=mat('mulberry sleeves',(.196,.012,.095),.75)
m.materials.append(wine)
bm=bmesh.new();bm.from_mesh(m);bm.verts.ensure_lookup_table();bm.faces.ensure_lookup_table()
deform=bm.verts.layers.deform.verify()
groups={k:(dress.vertex_groups.get(k) or dress.vertex_groups.new(name=k)).index for k in ('mantle_R','mantle_L','upper_R','upper_L','spine')}
original=list(bm.verts)
bottoms=[bm.faces[i] for i in [2017,2149]]
for f in bottoms:bm.faces.remove(f)
def newvert(p,weights):
    v=bm.verts.new(Vector(p)*.001)
    for k,w in weights.items():
        if w>0:v[deform][groups[k]]=w
    return v
def polygon(loop,ma,rev=False,smooth=False):
    f=bm.faces.new(loop[::-1] if rev else loop);f.material_index=ma;f.smooth=smooth
for s,label,origin in [(1,'R',2042),(-1,'L',2232)]:
    cap='mantle_'+label;arm='upper_'+label
    # Close the interval between front and back yoke beneath the lifted arm.
    lower=[(144,-66,1294),(161,-42,1292),(166,-16,1281),(166,17,1275),(160,44,1269),(154,71,1266),(144,95,1261)]
    higher=[(142,-65,1354),(152,-49,1364),(155,-18,1378),(153,14,1374),(151,40,1361),(147,67,1346),(136,97,1326)]
    bottom=[newvert((s*x,y,h),{'spine':1}) for x,y,h in lower]
    crest=[newvert((s*x,y,h),{'spine':.86,cap:.14}) for x,y,h in higher]
    for j in range(6):
        polygon([bottom[j],bottom[j+1],crest[j+1],crest[j]],0,s<0)
    outer=original[origin:origin+8]
    for i in range(32):
        v=original[origin+i];row,col=divmod(i,8)
        # Raise the outer edge of the gilt band and seat its inner point at the yoke.
        v.co.z+=.001*[1,.6,.18,.1][row]*[0,-6,9,13,9,-6,0,0][col]
        v.co.x+=.001*s*[1,1,.28,0][row]*[-3,1,6,6,6,1,-3,-3][col]
    inset=[]
    for i,v in enumerate(outer):
        x,y,h=v.co*1000
        inset.append(newvert((x*.902+178*s*.098,y*.91,h+4),{cap:1}))
    for j in range(8):
        k=(j+1)%8
        polygon([outer[j],outer[k],inset[k],inset[j]],2,s<0)
    # Upper ring sits inside the pauldron. An asymmetric, pliable underarm bridges
    # to the sleeve. The outer turn is carried by the arm, the inner edge by the spine.
    rings=[]
    for row,(h,cx,rx,ry,share) in enumerate([(1219,177,34,36,1),(1253,177,46,48,.99),(1288,176,57,58,.92),(1314,176,65,68,.76),(1342,172,66,72,.52),(1372,167,54,55,.24),(1390,164,33,32,.08)]):
        ring=[]
        for j in range(12):
            a=2*pi*j/12
            x=cx+rx*cos(a)
            y=ry*sin(a)
            inner=step(163,115,x)
            spine=inner*step(1253,1320,h)*.70
            lift=inner*[0,1,-6,-10,-4,1,5][row]
            w=(1-spine)*share
            ring.append(newvert((s*x,y,h+lift),{arm:w,cap:1-spine-w,'spine':spine}))
        if rings:
            prev=rings[-1]
            for j in range(12):
                k=(j+1)%12
                polygon([prev[j],prev[k],ring[k],ring[j]],6,s<0,True)
        rings.append(ring)
    polygon(rings[-1],6,s<0)
    polygon(rings[0],6,s>0)
bm.normal_update();bm.to_mesh(m);bm.free();m.update()
# Match plate articulation in authored actions to the positive lift of the arm.
scene=bpy.context.scene
for action in bpy.data.actions:
    rig.animation_data.action=action
    for label,sign in [('R',1),('L',-1)]:
        hand=rig.pose.bones['hand_'+label];plate=rig.pose.bones['mantle_'+label];upper=rig.pose.bones['upper_'+label]
        space=upper.bone.matrix_local.to_quaternion().inverted()@Matrix.Rotation(pi/2,3,'X').to_quaternion()
        for frame in range(1,int(action.frame_range[1])+1,2):
            scene.frame_set(frame)
            q=space.inverted()@upper.rotation_quaternion@space
            axis=q@Vector((0,-1,0));lift=1+axis.y
            turn=Euler((-.235*axis.z,-sign*.135*axis.z,sign*.205*lift),'ZYX').to_quaternion()
            plate.rotation_quaternion=space@turn@space.inverted()
            plate.location=upper.location+space@Vector((0,.004*lift,.009*axis.z))
            for path in ('rotation_quaternion','location'):plate.keyframe_insert(data_path=path,frame=frame,group=plate.name)
            if action.name in ('Shot','Aim') and sign>0:
                for digit in [1,2,3]:
                    name=f'finger_R_{digit}'
                    for part,angle in [('',.95),('_2',1.33),('_3',.96)]:
                        bone=rig.pose.bones[name+part]
                        turn=Euler((-angle,0,-.015*(digit-1)),'ZYX').to_quaternion()
                        bone.rotation_quaternion=space@turn@space.inverted()
                        bone.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=bone.name)
rig.animation_data.action=bpy.data.actions['Idle']
scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=rig
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'kyra.blend'))
print('KYRA 5 MASTER READY')

