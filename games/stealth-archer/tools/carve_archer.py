"""Blackwater Mill first-person assets. Run through execute_blender_code in a fresh Blender MCP scene.
Pass GAME_DIR as the absolute game path. Coordinates below are camera-space millimetres.
"""
import bpy
import math
import os
from collections import defaultdict
from math import cos, sin, pi
from mathutils import Vector as V
import numpy as np

assert not bpy.data.filepath and bpy.app.background
assert set(bpy.data.objects.keys()) <= {"Camera","Cube","Light"} or bpy.context.scene.get("archer_mcp")
bpy.context.scene["archer_mcp"]=True
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
bpy.data.orphans_purge(do_recursive=True)
TAU = 2*pi
X,Y,Z = V((1,0,0)), V((0,1,0)), V((0,0,1))
def blender(p):
    x,y,z = p
    return (x*.001,-z*.001,y*.001)

def grain(kind):
    n = 256
    rng = np.random.default_rng(945)
    yy,xx=np.mgrid[:n,:n]/n
    def noise(u,v):
        c=rng.normal(size=(v,u))
        x,y=xx*u,yy*v
        i,j=x.astype(int),y.astype(int)
        a,b=x-i,y-j
        a,b=a*a*(3-2*a),b*b*(3-2*b)
        return (c[j,i]*(1-a)+c[j,(i+1)%u]*a)*(1-b)+(c[(j+1)%v,i]*(1-a)+c[(j+1)%v,(i+1)%u]*a)*b
    fine = noise(214,216)
    if kind=='grain':
        wave = xx*TAU*25+1.9*noise(6,2)+.32*sin(pi/5)*noise(15,9)
        return 1+.067*noise(34,3)+.085*noise(100,5)+.035*fine+.053*np.sin(wave)+.038*np.sin(wave*2)
    if kind=='wool':
        return 1+.07*noise(11,10)+.1*fine+.05*np.sin(xx*TAU*82)+.06*np.sin(yy*TAU*82)
    pits = np.minimum(noise(112,110)+.6,0)
    return 1+.061*noise(5,6)+.06*noise(18,18)+.067*noise(56,58)+.125*pits+.046*fine

def material(name,col,rough=.7,metal=0,kind=None):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    c=np.array(list(bytes.fromhex(col)))/255.
    p.inputs['Base Color'].default_value=(*np.power(c,2.2),1)
    if kind:
        im=bpy.data.images.new(name+' grain',256,256,alpha=False)
        pixels=np.ones((256,256,4),dtype='float32')
        pixels[:,:,:3]=np.clip(grain(kind)[:,:,None]*c,0,1)
        im.pixels.foreach_set(pixels.reshape(-1))
        im.pack()
        tex=m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image=im
        m.node_tree.links.new(tex.outputs['Color'],p.inputs['Base Color'])
    return m

heart=material('Yew heartwood','95502e',.43,0,'grain')
sap=material('Sapwood','d6a764',.51,0,'grain')
horn=material('Polished horn','332627',.35)
brass=material('Old brass','b48848',.43,.58)
gold=material('Engraved brass','e3bb76',.36,.52)
pad=material('Suede finger guards','673e30',.86,0,'leather')
hide=material('Oxblood deerskin','894431',.65,0,'leather')
welt=material('Raised welts','a95b3a',.6)
dark=material('Oiled leather','452a25',.55,0,'leather')
strap=material('Chestnut straps','75422e',.58,0,'leather')
cord=material('Flax cord','c6a579',.84)
thread=material('Sinew','cf935a',.73)
cloth=material('Slate wool','42515a',.88,0,'wool')
fold=material('Wool edging','25363d',.87)

offsets={}
batches=defaultdict(lambda: [[],[],[],[]])
def node(name, parent=None, pos=(0,0,0)):
    ob=bpy.data.objects.new(name,None)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent=parent
    offsets[ob]=V(pos)
    ob.location=blender(V(pos)-offsets.get(parent,V((0,0,0))))
    return ob

def basis(t,d):
    t=t.normalized()
    u=(d-t*t.dot(d)).normalized()
    return u,t.cross(u)

def tube(m,points,n=12,d=X,expo=1,scale=80,arc=None):
    """Sweep rounded elliptical sections with a consistent frame along the centreline."""
    verts,faces,uvs,mats=batches[root]
    path=[V(k[0]) for k in points]
    rings=[]
    v=0
    for i,(p,k) in enumerate(zip(path,points)):
        t=path[min(i+1,len(path)-1)]-path[max(i-1,0)]
        if abs(t.normalized().dot(d))>.965:
            d=min((X,Y,Z),key=lambda q: abs(q.dot(t)))
        u,w=basis(t,d)
        d=u
        if i: v+=(path[i]-path[i-1]).length/scale
        ring=[]
        for j in range(n):
            angle=TAU*j/n
            a,b=cos(angle),sin(angle)
            a=math.copysign(abs(a)**expo,a)
            b=math.copysign(abs(b)**expo,b)
            q=p+u*(k[1]*a)+w*(k[-1]*b)
            ring.append(len(verts))
            verts.append(blender(q-offsets[root]))
        if i:
            for j in range(n):
                h=(j+1)%n
                faces.append((rings[-1][j],rings[-1][h],ring[h],ring[j]))
                uvs.append(((j/n,last),( (j+1)/n,last),((j+1)/n,v),(j/n,v)))
                mats.append(arc(j,n) if arc else m)
        rings.append(ring)
        last=v
    faces.extend([tuple(reversed(rings[0])),tuple(rings[-1])])
    uvs.extend([[(.5+.45*cos(j*TAU/n),.5+.45*sin(j*TAU/n)) for j in range(n)]]*2)
    mats.extend([m,m])

def line(m,path,r,n=6,d=X):
    tube(m,[(p,r,r) for p in path],n,d)

def stud(m,c,t,r,h=1.5):
    t=t.normalized()
    tube(m,[(c+t*z,r*a,r*a) for z,a in [(-.6,.9),(0,1),(.67*h,.8),(h,.43)]],10)

def build(label,roots):
    for ob,(verts,faces,uvs,mats) in batches.items():
        me=bpy.data.meshes.new(ob.name+' carving')
        me.from_pydata(verts,[],faces)
        me.update()
        lut=list(dict.fromkeys(mats))
        for m in lut: me.materials.append(m)
        me.polygons.foreach_set('material_index',np.array([lut.index(m) for m in mats],dtype=np.int32))
        me.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
        uv=me.uv_layers.new(name='Surface')
        uv.data.foreach_set('uv',np.asarray([uv for face in uvs for uv in face],dtype='float32').reshape(-1))
        obj=bpy.data.objects.new(ob.name+' surface',me)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent=ob
    bpy.ops.object.select_all(action='DESELECT')
    for ob in roots:
        for child in [ob,*ob.children_recursive]: child.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(GAME_DIR,'assets',label+'.glb'),
        export_format='GLB',use_selection=True,export_yup=True,export_animations=False,
        export_cameras=False,export_lights=False,export_image_format='JPEG',export_jpeg_quality=92)
    batches.clear()

def axial(m,rings,n=16,expo=.82):
    tube(m,[((0,y,z),rx,rz) for y,z,rx,rz in rings],n,X,expo,460)

def bezel(m,c,r,s,h):
    axial(m,[(c+h*k,0,r+a,s+a) for k,a in [(-.5,-.5),(-.32,0),(.32,0),(.5,-.5)]])

bow=root=node('BowRoot')
node('Rest',bow,(36,70,0))
node('Nock',bow,(36,70,170))
axial(heart,[(-108,0,17,14),(-89,0,18,16),(-59,0,16,15),(-44,0,13,14),(0,0,12,14),
    (48,0,14,15),(60,0,17,15),(72,0,16,14),(91,0,19,15),(108,0,17,14)])
bezel(horn,0,15,16,104)
for i in range(-9,10):
    line(strap if i%4 else dark,[(15.4*cos(t),i*5.25+t/TAU*5.25,16.3*sin(t)) for t in (j*TAU/24 for j in range(25))],2.65,6,Y)
for s in (-1,1):
    for c,r,h,m in [(53,18,7,brass),(58,17.4,2,gold),(93,20,11,horn),(86,19.5,2.4,gold),(100,19,2.4,brass)]:
        bezel(m,s*c,r,r-.9,h)
    stud(gold,V((0,s*93,18.3)),Z,2.8)
tube(horn,[((12,60,0),5,12),((23,59,0),6.4,10),((33,60,0),5.1,8),((40,61,0),4,7),((43,62,0),3,5)],12,Y,.55)
line(brass,[(15,55,9),(24,55,8.5),(33,57,7),(41,60,5)],1.1,7)
stud(gold,V((25,60,9.1)),Z,2.1,1.3)
for s,label in [(1,'Upper'),(-1,'Lower')]:
    root=node('Limb'+label,bow,(0,s*96,0))
    node('Tip'+label,root,(0,s*740,170))
    shape=[(94,0,17,14),(106,0,18.5,14),(127,1,19.5,13),(162,4,19,12),(222,12,18.5,11),
        (306,28,17,10),(403,51,15.2,9.3),(506,84,13,8.5),(602,119,10.5,7.5),(672,148,8.5,6.8),
        (708,164,7.5,6),(736,169,6,5),(753,168,4,4)]
    def section(j,n):
        side=sin((j+.5)*TAU/n)*s
        return sap if side>-.18 else heart
    tube(heart,[((0,s*y,z),r,w) for y,z,r,w in shape],20,X,.7,690,section)
    for side in (-1,1):
        for f,mat,rad in [(.845,horn,1.3),(.79,sap,.68)]:
            line(mat,[(side*r*f,s*y,z+.645*w) for y,z,r,w in shape[:11]],rad,7)
    for y,z,r,w,h,mat in [(111,.3,19.3,14.4,10,horn),(117,.6,19.6,14,2,gold),(136,1.8,20.1,13.3,2,brass),
                           (270,21,18.4,11.3,3,brass),(276,22.2,18.2,11.3,2,horn),(282,23.5,18.3,11.2,3,brass)]:
        axial(mat,[(s*(y+t*h),z+.16*t*h,r+dr,w+dr) for t,dr in [(-.5,-.4),(-.36,.1),(.36,.1),(.5,-.4)]])
    # Boxwood and brass lozenge inlay on the belly, echoed on both limbs.
    def belly(x,y):
        for (a,z,r,w),(b,k,v,l) in zip(shape,shape[1:]):
            if a<=y<=b:
                f=(y-a)/(b-a)
                r+=(v-r)*f
                return V((x,s*y,z+(k-z)*f+(w+(l-w)*f)*(1-abs(x/r)**(2/.7))**.35+.25))
    for sign in (-1,1):
        for seq,r,mat in [
                ([(0,141),(6,151),(11,169),(10,184),(4,207),(0,228)],.93,brass),
                ([(0,159),(5,175),(0,198)],1.2,sap),
                ([(0,198),(6,219),(6,232),(0,259)],.9,brass),
                ([(0,244),(2.3,232),(0,222)],.55,gold),
                ([(0,297),(6,325),(0,366)],.7,sap)]:
            line(mat,[belly(sign*x,y) for x,y in seq],r,6)
    for y in (126,149,181,212,265,321):
        stud(gold,belly(0,y),Z,2 if y!=181 else 3.3,1)
    axial(horn,[(s*y,z,r,w) for y,z,r,w in [(692,157,9.3,8.3),(701,161,9,8),(722,168,8,7.7),
        (741,170,7,7),(754,166,6.5,6.5),(769,158,4.4,5),(776,151,1.6,2)]])
    for y,z,r,mat in [(698,160,9.8,brass),(705,162.5,9.5,gold),(735,169,8,cord),(742,170,8,cord)]:
        axial(mat,[(s*(y-1.6),z,r,r),(s*(y+1.6),z,r,r)])
build('bow',[bow])

def digit(path,width,side=1,thumb=False):
    # A glove finger follows the phalanges around the grip, with a folded leather fingertip.
    points=[V(p) for p in path]
    sections=[]
    sizes=(.86,1.08,1.02,.92,.99,.9,.84,.69,.34)
    for p,r in zip(points,sizes): sections.append((p,width*r,width*r*(1.12 if thumb else 1.03)))
    if side<0:
        tube(hide,sections[:6],16,Y,.83,75)
        tube(pad,sections[5:],16,Y,.83,60)
    else:
        tube(hide,sections,16,Y,.83,90)
    for i in [3,5]:
        p=points[i]
        t=(points[i+1]-points[i-1]).normalized()
        r=width*sizes[i]
        tube(welt if side<0 and i==5 else strap,[(p+t*a,r*b,r*b*(1.13 if thumb else 1.04)) for a,b in [(-1.6,.98),(-.65,1.055),(.4,1.04),(1.2,.98)]],12,Y,.84)
    weltpath=[]
    for i,(p,r) in enumerate(zip(points,sizes)):
        t=points[min(i+1,8)]-points[max(0,i-1)]
        up,cross=basis(t,Y)
        weltpath.append(p+up*(r*width*.8*side)+cross*(r*width*.70))
    line(welt,weltpath[:8],.57,6,Y)
    if side<0:
        rim=[]
        for i in [5,6,7,8]:
            t=points[min(i+1,8)]-points[i-1]
            up,cross=basis(t,Y)
            rim.append(points[i]+(up*.70-cross*.83)*width*sizes[i])
        line(strap,rim,.52,6,Y)
        for a,b in zip(rim,rim[1:]):
            line(thread,[a.lerp(b,.17)+Y*.4,a.lerp(b,.59)+Y*.4],.34,6,Y)
    for i in [1,2,4,6]:
        a,b=weltpath[i:i+2]
        line(thread,[a.lerp(b,.25),a.lerp(b,.68)],.48,5,Y)

def sleeve(start,end):
    axis=(end-start).normalized()
    length=(end-start).length
    up,side=basis(axis,Y)
    def at(k): return start+axis*k
    def shell(m,profile,n=20):
        tube(m,[(at(k),a,b) for k,a,b in profile],n,up,.92,136)
    def radius(k): return 35+.069*k,27+.095*k
    def point(k,a,extra=0):
        r,w=radius(k)
        return at(k)+up*((r+extra)*cos(a))+side*((w+extra)*sin(a))
    def band(m,k,width,extra):
        profile=[]
        for f,e in [(-.5,-1.2),(-.4,.15),(.4,.15),(.5,-1.2)]:
            j=k+f*width
            a,b=radius(j)
            profile.append((j,a+extra+e,b+extra+e))
        shell(m,profile)
    shell(hide,[(-27,18,11),(-13,28,19),(-3,32,23),(5,32,25),(15,34,25),(21,33,24),(25,35,27),(34,36,29),(47,40,32),(51,39,31)])
    band(dark,12,12,1)
    band(welt,18,3,1.1)
    shell(dark,[(39,38,31),(49,39,32),(64,40,33),(104,42.4,37),(155,45.6,42),(190,48,45),(201,49,46),(205,47,45)])
    for k in (47,194):
        band(strap,k,19,3)
        band(welt,k-8,2,3.8)
        band(welt,k+8,2,3.8)
        for a in (-1.92,-.72,.45,1.68):
            stud(brass,point(k,a,3),up*cos(a)+side*sin(a),3.7,2.1)
    # The unbroken arch of the vambrace is stitched along two rolled edges.
    for a in (-1.55,.13):
        line(strap,[point(k,a,1.25) for k in (55,108,155,185)],1.9,7)
        for k in range(60,179,9):
            b=a+.10
            line(thread,[point(k,b,1.7),point(k+5,b+.014,1.7)],.6,5)
    for k in (62,67,72,168,173,178):
        line(cord,[point(k+3*i/24,i*TAU/24,2.8) for i in range(25)],2.3,6,axis)
    for a in (-.96,-.55):
        for k in (85,106,127,148):
            stud(brass,point(k,a,1.3),up*cos(a)+side*sin(a),3.2,1.8)
    for k in (85,106,127):
        for a,b in [(-.96,-.55),(-.55,-.96)]:
            line(strap,[point(k,a,3.5),point(k+10.5,(a+b)*.5,4.7),point(k+21,b,3.5)],1.7,7)
    shell(cloth,[(178,43,41),(201,47,45),(209,54,51),(218,57,54),(227,51,50),
        (236,54,53),(243,59,56),(254,62,54),(270,57,51),(284,62,57),
        (length*.8+63,66,61),(length,73,66)])
    shell(fold,[(216,56,52),(222,57,54),(227,56,53),(230,52,51)])

left=root=node('LeftArm')
# The thumb passes over the grip towards the upper curled fingers.
tube(hide,[(p,r,w) for p,r,w in [
    ((-43,-13,64),30,22),((-38,-9,45),35,23),((-31,-4,30),41,23),
    ((-29,-3,15),44,19),((-28,-3,0),44,16),((-25,-3,-12),42,14),
    ((-18,-3,-19),37,10),((-11,-3,-21),34,6)]],20,Y,.78,125)
for i,(y,w) in enumerate([(30,10.4),(9,10.8),(-12,10.1),(-31,8.85)]):
    x=2 if i==0 else -max(0,i-1)*3
    digit([(-30,y,-4),(-26,y,-15),(-14,y,-23),(1,y,-25),(15+x,y,-22),
        (23+x,y,-12),(25+x,y-1,2),(22+x,y-1,12),(17+x,y-1,18)],w)
digit([(-32,2,40),(-24,17,36),(-12,26,32),(0,32,29),(11,34,26),
    (20,32,24),(26,26,21),(29,21,17),(29,17,14)],13,1,True)
for x,z in [(-38,37),(-30,33),(-23,31)]:
    line(strap,[(x-1,-31,z-3),(x+1,-16,z+4),(x+4,0,z+4)],1.3,6,X)
sleeve(V((-44,-14,54)),V((-310,-158,700)))

right=root=node('RightArm')
tube(hide,[(p,r,w) for p,r,w in [
    ((70,-18,89),27,21),((61,-15,78),33,24),((53,-12,60),38,23),
    ((44,-11,43),42,19),((37,-12,24),43,15),((33,-12,11),40,13),((31,-12,5),33,9)]],20,Y,.77,135)
for i,(y,w) in enumerate([(16,10.2),(-14.8,10.6),(-34,9.7),(-49,8.25)]):
    x=0 if i<2 else (4 if i==2 else 13)
    z=0 if i<3 else 13
    digit([(39,y*.71,28+z*.5),(33+x*.8,y*.91,14+z),(28+x,y,2+z),(20+x,y,-9+z),
        (8+x,y,-14+z),(-4+x,y,-12+z),(-12+x,y,-4+z),(-13+x,y,5+z),(-8+x,y,11+z)],w,-1)
digit([(53,3,58),(43,11,51),(33,16,45),(23,19,39),(14,19,33),
    (8,18,29),(2,16,25),(-3,14,22),(-6,12,18)],11.7,1,True)
# Curved reinforced seam where the palm meets the heel of the glove.
seam=[V(p) for p in [(40,17,58),(34,11,57),(31,3,57),(30,-7,57),(31,-18,57),(32,-28,55),(36,-39,52)]]
line(strap,seam,1.3,7,X)
for a,b in zip(seam,seam[1:]):
    line(thread,[a.lerp(b,.13)-X*1.1,a.lerp(b,.68)-X*1.1],.57,6,X)
for i in range(3):
    y=12-i*21
    line(welt,[(49,y,19),(57,y*.83-3,42),(66,y*.63-4,64)],1.2,6)
sleeve(V((65,-17,82)),V((280,-180,320)))
build('hands',[left,right])

