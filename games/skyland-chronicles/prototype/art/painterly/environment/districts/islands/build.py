"""Rebuild the satellite architecture and capital mantle in Blender 5.3."""
from math import atan, cos, hypot, pi, sin
from pathlib import Path

import bpy
from mathutils import Vector


ROOT = Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = "METRIC"


def linear(s):
    return s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4


def material(name, hex_code, rough=0.81, metal=0, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    c = tuple(linear(int(hex_code[i:i+2],16)/255) for i in [0,2,4]) + (1,)
    m.diffuse_color = c
    m.roughness = rough
    shader = m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = c
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Emission Color'].default_value = c
    shader.inputs['Emission Strength'].default_value = glow
    return m


STONES = [material(n,c,glow=.065) for n,c in [
    ('Black amethyst','302746'),('Violet basalt','56416c'),('Slate mauve','705780'),
    ('Cut cobalt amethyst','503f7a'),('Violet quartz','9262bb'),('Lavender quartz','ab7ccb'),
    ('Rose quartz glint','cb93c1'),('Worn blue stone','555981')]]
DARK,STONE,MID,BLUE,VIOLET,JEWEL,ROSE,SLATE = STONES
GOLD = material('Soft antique brass','b27b46',.55,.45,.04)
GOLD_EDGE = material('Sunlit hammered brass','e3b477',.43,.44,.07)
GLASS = material('Amber lantern glass','ffb85d',.54,.12,1.3)
PALE_GLASS = material('Lamp core','ffdc9a',.65,0,1.85)
CYAN = material('Observatory lens','8cc8df',.26,.24,.52)
CLOTH = material('Raspberry embroidered cloth','6d346e',.98)
LEAF = material('Dusk olive','545141',.94)
WOOD = material('Black cherry timber','574050',.85)
CANVAS = material('Dusty mulberry canvas','a7829c',.97)


def painted_material(name,roughness,metal=0):
    p=material(name,'ffffff',roughness,metal)
    paint=p.node_tree.nodes.new('ShaderNodeVertexColor')
    paint.layer_name='Paint'
    p.node_tree.links.new(paint.outputs['Color'],p.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    return p


PAINTED=painted_material('Baked mineral and cloth pigments',.81)
BRASS=painted_material('Baked brass patina',.5,.44)


class Mesh:
    # Author in the browser's coordinates and convert to Blender Z-up once.
    def __init__(self):
        self.verts, self.faces, self.slot, self.materials = [], [], [], []

    def polygon(self, points, mat):
        self.indexed(points,[tuple(range(len(points)))],mat)

    def indexed(self, points, faces, mat):
        first = len(self.verts)
        self.verts.extend((x,-z,y) for x,y,z in points)
        self.faces.extend(tuple(first+i for i in f) for f in faces)
        if mat not in self.materials:
            self.materials.append(mat)
        self.slot += [self.materials.index(mat)]*len(faces)

    def rings(self, profiles, n, mats, phase=pi/8, center=(0,0)):
        cx,cz = center
        rings = [[(cx+cos(phase+i*2*pi/n)*rx,y,cz+sin(phase+i*2*pi/n)*rz)
                  for i in range(n)] for y,rx,rz in profiles]
        self.polygon(rings[0],mats[0])
        for layer,(a,b) in enumerate(zip(rings,rings[1:])):
            for i in range(n):
                j=(i+1)%n
                self.polygon((a[i],b[i],b[j],a[j]),mats[min(layer,len(mats)-1)])
        self.polygon(rings[-1][::-1],mats[-1])

    def box(self,x,y,z,w,h,d,m,bevel=.035):
        # Octagonal footprint, inset caps and a narrow highlight bevel.
        e=min(bevel,w*.23,h*.32,d*.23)
        def cross(inset,yy):
            u,v=w*.5-inset,d*.5-inset
            k=max(e*.15,e-inset*.4)
            return [(x+dx,yy,z+dz) for dx,dz in [
                (-u+k,-v),(u-k,-v),(u,-v+k),(u,v-k),
                (u-k,v),(-u+k,v),(-u,v-k),(-u,-v+k)]]
        levels=[cross(e*.7,y-h/2),cross(0,y-h/2+e),cross(0,y+h/2-e),cross(e*.7,y+h/2)]
        self.polygon(levels[0],m)
        for a,b in zip(levels,levels[1:]):
            for i in range(8):
                j=(i+1)%8
                self.polygon((a[i],b[i],b[j],a[j]),m)
        self.polygon(levels[-1][::-1],m)

    def rod(self,a,b,r,mat,n=6,nose=None):
        v,u=Vector(a),Vector(b)
        axis=(u-v).normalized()
        side=axis.cross(Vector((0,1,0)))
        if side.length<.05:
            side=axis.cross(Vector((1,0,0)))
        side.normalize()
        across=axis.cross(side).normalized()
        ends=[[tuple(o+(side*cos(t*2*pi/n)+across*sin(t*2*pi/n))*rr) for t in range(n)]
              for o,rr in [(v,r),(u,nose or r)]]
        self.polygon(ends[0][::-1],mat)
        for i in range(n):
            j=(i+1)%n
            self.polygon((ends[0][i],ends[0][j],ends[1][j],ends[1][i]),mat)
        self.polygon(ends[1],mat)

    def crystal(self,x,y,z,w,h,d,phase=0):
        lower = [(x+cos(phase+i*pi/3)*w,y-h*.28,z+sin(phase+i*pi/3)*d) for i in range(6)]
        shoulder = [(x+cos(phase+i*pi/3)*w*.77,y+h*.13,z+sin(phase+i*pi/3)*d*.77) for i in range(6)]
        top=(x-w*.25,y+h*.5,z+d*.12)
        bottom=(x+w*.12,y-h*.5,z)
        for i in range(6):
            j=(i+1)%6
            mats=[VIOLET,JEWEL,ROSE,MID]
            self.polygon((lower[i],bottom,lower[j]),mats[i%4])
            self.polygon((lower[i],lower[j],shoulder[j],shoulder[i]),mats[(i+2)%4])
            self.polygon((shoulder[i],shoulder[j],top),mats[(i+1)%4])

    def finish(self,name):
        data=bpy.data.meshes.new(name)
        data.from_pydata(self.verts,[],self.faces)
        def finish(m):
            if m in [GLASS,PALE_GLASS,CYAN]:
                return m
            return BRASS if m in [GOLD,GOLD_EDGE] else PAINTED
        slots=list(dict.fromkeys(finish(m) for m in self.materials))
        for m in slots:
            data.materials.append(m)
        paint=data.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='CORNER')
        data.color_attributes.active_color=paint
        for poly,index in zip(data.polygons,self.slot):
            mat=self.materials[index]
            poly.material_index=slots.index(finish(mat))
            c=mat.diffuse_color if finish(mat)!=mat else (1,1,1,1)
            for corner in poly.loop_indices:
                paint.data[corner].color=c
        obj=bpy.data.objects.new(name,data)
        bpy.context.collection.objects.link(obj)
        return obj


def lantern(m,x,y,z,size=1):
    layers=[(-.36,.055),(-.28,.14),(-.25,.182),(-.21,.175),(.13,.25),
            (.2,.25),(.23,.18),(.28,.155),(.35,.07)]
    m.rings([(y+h*size,r*size,r*size) for h,r in layers],6,
            [GOLD,GOLD_EDGE,GOLD,GLASS,GOLD_EDGE,GOLD,GOLD,GOLD_EDGE],center=(x,z))
    for i in range(6):
        a=i*pi/3+pi/8
        m.rod((x+cos(a)*.177*size,y-.22*size,z+sin(a)*.177*size),
              (x+cos(a)*.251*size,y+.135*size,z+sin(a)*.251*size),.024*size,GOLD_EDGE,4)
    m.rod((x,y+.32*size,z),(x,y+.57*size,z),.028*size,GOLD,5)


def pier(m,x,y,z,size=1):
    prof=[(0,.40),(.11,.43),(.23,.34),(.44,.30),(.55,.245),(1.91,.197),
          (2.62,.222),(2.68,.275),(2.79,.312),(2.9,.314),(2.96,.233),
          (4.38,.215),(4.5,.30),(4.63,.406),(4.80,.46),(4.97,.45)]
    m.rings([(y+h*size,w*size,w*size)for h,w in prof],8,
            [DARK,STONE,DARK,GOLD,STONE,BLUE,STONE,MID,GOLD_EDGE,GOLD,STONE,MID,BLUE,VIOLET,JEWEL],
            center=(x,z))


def arched_band(m,length=8.36):
    half=length*.5
    # Two intersecting value arcs create an ogive and preserve the original headroom.
    points=[]
    for i in range(13):
        t=i/12
        h=2.9+1.52*(1-(abs(t-.5)*2)**1.4)
        points.append((-half+t*length,h))
    for i,((x,y),(xx,yy)) in enumerate(zip(points,points[1:])):
        for depth,finish in [(-.28,BLUE),(.28,STONE)]:
            m.polygon(((x,y,depth),(xx,yy,depth),(xx,yy+.42,depth),(x,y+.42,depth)),finish)
        m.polygon(((x,y,-.28),(x,y,.28),(xx,yy,.28),(xx,yy,-.28)),MID)
        m.polygon(((x,y+.42,-.28),(xx,yy+.42,-.28),(xx,yy+.42,.28),(x,y+.42,.28)),DARK)
        for depth in [-.29,.29]:
            m.rod((x,y+.09,depth),(xx,yy+.09,depth),.039,GOLD_EDGE,4)
        if i%2==0:
            # Shallow block seams keep the curve from reading as a tube.
            m.rod((x,y+.14,.29),(x+.025,y+.39,.29),.014,DARK,4)
    for sign in [-1,1]:
        for i in range(3):
            a=sign*(-half+i*.82)
            b=sign*(-half+(i+1)*.82)
            base=[(a,4.9,-1.34),(b,4.79,-1.27),(b,5.08,.22),(a,5.03,.22)]
            rib=((a+b)*.5,4.34-i*.07,-.86)
            for k,face in enumerate([BLUE,VIOLET,JEWEL,STONE]):
                m.polygon((base[k],base[(k+1)%4],rib),face)
        m.box(sign*(half-.36),4.87,-.57,.82,.16,1.46,BLUE,.045)
    m.rod((0,4.7,0),(0,3.8,0),.026,GOLD,6)
    lantern(m,0,3.48,0,1.04)


def baluster(m,x,y,z):
    m.rings([(y, .28,.25),(y+.12,.37,.31),(y+.2,.36,.30),(y+.55,.18,.17),
             (y+.85,.29,.26),(y+.98,.37,.3),(y+1.069,.38,.31),(y+1.25,.015,.015)],
             4,[DARK,STONE,BLUE,MID,GOLD,GOLD_EDGE,JEWEL],0,(x,z))


def railing():
    m=Mesh()
    m.box(0,.14,0,3.37,.28,.32,STONE)
    m.box(0,1.041,0,3.4,.16,.34,GOLD)
    m.box(0,1.128,0,3.4,.034,.34,GOLD_EDGE,.015)
    m.box(0,.287,0,3.38,.045,.36,MID,.008)
    for sign in [-1,1]:
        low=sign*.14
        pts=[(-1.69,.29,low),(1.69,.29,low),(1.69,.96,low),(-1.69,.96,low)]
        ridge=(.11,.57,sign*.275)
        for i,mat in enumerate([BLUE,JEWEL,VIOLET,MID]):
            m.polygon((pts[i],pts[(i+1)%4],ridge),mat)
        m.polygon(((-.48,.57,low+sign*.116),(.11,.31,low+sign*.078),
                   (.69,.57,low+sign*.105),(.11,.87,low+sign*.081)),VIOLET)
    baluster(m,-1.7,0,0)
    return m


m=Mesh()
pier(m,0,0,0)
m.finish('OverlookPier')

m=Mesh()
arched_band(m)
m.finish('OverlookArch')

m=Mesh()
for i in range(3):
    a,b=.8*i,.8*(i+1)
    shell=[(a,4.38,-1.04),(b,4.74,-.87),(b,5.20,.72),(a,5.03,.86)]
    crown=((a+b)*.5,4.63-i*.05,-.03)
    for k,mat in enumerate([BLUE,VIOLET,MID,STONE]):
        m.polygon((shell[k],shell[(k+1)%4],crown),mat)
    m.rod((a,4.37,-1.04),(b,4.73,-.87),.075,GOLD_EDGE,5)
m.rod((1.78,4.75,-.76),(1.78,3.94,-.76),.027,GOLD,6)
lantern(m,1.78,3.59,-.76,1.22)
m.rod((.22,3.66,.25),(1.45,3.66,.25),.049,GOLD_EDGE)
fl=[(.37,3.59,.23),(1.31,3.59,.23),(1.31,2.50,.34),(.37,2.12,.31)]
m.polygon(fl,CLOTH)
m.polygon((fl[3],fl[2],(1.31,2.57,.342),(.37,2.19,.312)),GOLD_EDGE)
for a,b in [(fl[0],fl[3]),(fl[1],fl[2])]:
    m.rod(a,b,.023,GOLD,4)
m.finish('OverlookPavilion')

railing().finish('OverlookBalustrade')
m=Mesh()
baluster(m,0,0,0)
m.finish('OverlookRailPost')

m=Mesh()
m.rings([(0,.60,.59),(.08,.67,.67),(.19,.62,.62),(.56,.82,.82),(.61,.85,.85),(.69,.85,.85),
         (.714,.78,.78)],8,[DARK,STONE,BLUE,GOLD,GOLD_EDGE,STONE])
m.rings([(.704,.71,.71),(.75,.74,.74)],8,[DARK])
for i in range(7):
    a=i*2.399963
    x,z=cos(a)*(.52 if i else 0),sin(a)*(.52 if i else 0)
    tip=.96+(i%3)*.14
    m.rod((0,.72,0),(x,tip,z),.031,LEAF,4)
    m.crystal(x,tip+.16,z,.17+(i%2)*.018,.48,.15,a)
    m.polygon(((0,.72,0),(x*.8-.14,tip-.03,z*.92),(x,tip+.024,z),
               (x*.75+.13,tip+.04,z*.89)),LEAF)
m.finish('OverlookBowl')

m=Mesh()
m.rings([(0,.38,.38),(.09,.42,.42),(.18,.33,.33),(.52,.20,.20),(.75,.1,.1),
         (3.17,.085,.085),(3.25,.13,.13),(3.4,.094,.094)],8,
        [DARK,STONE,BLUE,GOLD,BLUE,GOLD_EDGE,STONE])
arm=[(0,3.35,0),(.19,3.66,0),(.46,3.77,0),(.78,3.69,0),(.92,3.48,0)]
for a,b in zip(arm,arm[1:]):
    m.rod(a,b,.06,GOLD,6)
m.rod((.08,3.31,0),(.45,3.64,0),.029,GOLD_EDGE,5)
lantern(m,.92,3.04,0,1)
m.finish('SatelliteLamp')

m=Mesh()
paving=[material(f'Cut terrace slab {i}',c,.8) for i,c in enumerate(
        ['6e5679','766082','7b6788','654f77','705479','715c82','705578'])]
for row in range(8):
    z=-46.85+1.45*row
    for col in range(11):
        x=-19.2+2.55*col+(.77 if row%2 else 0)
        m.box(x,.003,z,2.53,.022,1.43,paving[(row*5+col*3+row*col)%len(paving)],.013)
m.finish('OverlookPaving')


def approach(m,start,end,width,warm=False):
    """Low inlaid paving sits above the unchanged deck collision plane."""
    dx,dz=end[0]-start[0],end[1]-start[1]
    distance=hypot(dx,dz)
    nx,nz=dx/distance,dz/distance
    tones=([WOOD,MID,BLUE,STONE] if warm else [STONE,MID,SLATE,BLUE])
    def at(a,b,y=.019):
        return (start[0]+a*nx-b*nz,y,start[1]+a*nz+b*nx)
    rows=max(1,round(distance/1.82))
    for row in range(rows):
        a,b=row*distance/rows,(row+1)*distance/rows
        splits=[-width/2,-width*.30+(.14 if row%2 else -.14),-.34,.34,
                width*.30+(.14 if row%2 else -.14),width/2]
        for col,(c,d) in enumerate(zip(splits,splits[1:])):
            tile=[at(a+.018,c+.018),at(b-.018,c+.018),at(b-.018,d-.018),at(a+.018,d-.018)]
            m.polygon(tile,tones[(row*7+col*3+row*col)%len(tones)])
        if row%3==0:
            p=.5*(a+b)
            for sign in [-1,1]:
                off=sign*(width*.5-.16)
                m.polygon((at(p-.18,off,.024),at(p,off-.075,.024),at(p+.18,off,.024),
                           at(p,off+.075,.024)),GOLD_EDGE)
    for sign in [-1,1]:
        outer,inner=sign*width/2,sign*(width/2-.055)
        m.polygon((at(0,outer,.023),at(distance,outer,.023),at(distance,inner,.023),
                   at(0,inner,.023)),GOLD)


m=Mesh()
approach(m,(40,-2.5),(13.8,-8),5.65,True)
m.finish('DockApproach')

m=Mesh()
approach(m,(-42,-5.7),(-14.9,-5.7),5.75)
for radius in [1.32,1.52]:
    for k in range(32):
        a,b=k*pi/16,(k+1)*pi/16
        c=lambda r,t:(-35+cos(t)*r,.025,-5.7+sin(t)*r)
        m.polygon((c(radius,a),c(radius,b),c(radius-.028,b),c(radius-.028,a)),GOLD_EDGE)
for k in range(8):
    a=k*pi/4
    direction=lambda t,r:(-35+cos(t)*r,.026,-5.7+sin(t)*r)
    m.polygon((direction(a,1.25),direction(a+.36,.28),direction(a,.12),
               direction(a-.36,.28)),GOLD if k%2 else GOLD_EDGE)
m.finish('ObservatoryApproach')

m=Mesh()
# Mooring barge: layered dark cherry planking, brass rub rail, enclosed wheelhouse.
out=[(-3.9,-9),(3.9,-9),(4.2,-4),(5,7),(0,11.8),(-5,7),(-4.2,-4)]
profiles=[(2,1),(1.88,.988),(1.53,.948),(.7,.91),(-.12,.8),(-.91,.61),(-1.8,.18)]
for ((top,scale),(bottom,lower)),mat in zip(zip(profiles,profiles[1:]),[GOLD_EDGE,WOOD,WOOD,MID,BLUE,DARK]):
    for i,(x,z) in enumerate(out):
        xx,zz=out[(i+1)%len(out)]
        m.polygon(((x*scale,top,z*scale),(xx*scale,top,zz*scale),
                   (xx*lower,bottom,zz*lower),(x*lower,bottom,z*lower)),mat)
        if mat in [MID,BLUE]:
            m.rod((x*scale,top,z*scale),(xx*scale,top,zz*scale),.032,GOLD if mat==MID else DARK,4)
m.box(0,1.88,0,8,.24,19,WOOD,.07)
for x in [-3.6,-2.4,-1.2,0,1.2,2.4,3.6]:
    m.box(x,2.002,0,.024,.02,17.8,DARK,.005)
m.box(0,4.39,-5,3.8,4.8,4.8,SLATE,.14)
m.box(0,6.99,-5,4.55,.46,5.5,BLUE,.19)
m.box(0,7.25,-5,4.31,.1,5.31,GOLD,.035)
for x in [-.96,0,.96]:
    m.box(x,5.04,-2.585,.64,1.87,.08,GLASS,.025)
    m.box(x,4.37,-2.51,.79,.08,.14,GOLD,.016)
for x in [-1.93,1.93]:
    for z in [-6,-4]:
        m.box(x,5.04,z,.062,1.62,.86,GLASS,.014)
m.rod((0,2,1),(0,15,1),.18,WOOD,8,.10)
m.rod((-5.7,13,1),(5.7,13,1),.13,GOLD_EDGE,6)
for x in range(-5,6):
    m.box(x,12.58,1,.97,.62+.08*sin(x*1.1),.55,CANVAS,.12)
for s in [-1,1]:
    m.rod((0,14.8,1),(s*3.7,2.34,7),.033,GOLD,4)
    for z in [-6,-2,2,6]:
        x=s*(4.17+(z+2)*.063)
        m.box(x,1.37,z,.196,.38,.38,GOLD,.035)
        m.box(x+s*.092,1.37,z,.04,.16,.17,BLUE,.008)
m.finish('DockVessel')

m=Mesh()
m.rings([(0,10.45,10.45),(.34,11.1,11.1),(.72,10.92,10.92),(1.15,10.67,10.67),
         (8.88,10.35,10.35),(9.05,10.72,10.72),(9.42,11.1,11.1),(9.67,11.10,11.10),
         (10.91,9.52,9.52),(12.48,7.21,7.21),(13.71,4.91,4.91),
         (14.62,2.28,2.28),(14.89,.68,.68),(16.05,.08,.08)],8,
        [DARK,STONE,GOLD,SLATE,BLUE,STONE,GOLD_EDGE,BLUE,STONE,VIOLET,MID,GOLD,GOLD_EDGE],0)
for i in range(8):
    a=i*pi*.25
    x,z=cos(a),sin(a)
    for (r,y),(rr,yy) in zip([(10.99,9.69),(9.52,10.91),(7.22,12.48),(4.92,13.71),(2.29,14.62)],
                              [(9.52,10.91),(7.22,12.48),(4.92,13.71),(2.29,14.62),(.67,14.9)]):
        m.rod((x*r,y,z*r),(x*rr,yy,z*rr),.11,GOLD_EDGE,4)
    m.rod((x*10.45,1.11,z*10.45),(x*10.4,9.15,z*10.4),.25,MID,5)
    # Recessed paired amber windows across every side of the observatory drum.
    mid=a+pi/8;nx,nz=cos(mid),sin(mid)
    for u in [-1.52,1.52]:
        def p(dx,y,depth=0):
            return ((9.83+depth)*nx+(u+dx)*-nz,y,(9.83+depth)*nz+(u+dx)*nx)
        face=[p(-.52,3.91),p(.52,3.91),p(.52,6.57),p(0,7.25),p(-.52,6.57)]
        m.polygon(face,GLASS)
        for k in range(5):
            m.rod(face[k],face[(k+1)%5],.082,GOLD,4)
        m.rod(p(0,3.93,.03),p(0,7.04,.03),.058,DARK,4)
        m.rod(p(-.52,5.03,.045),p(.52,5.03,.045),.065,DARK,4)
m.box(0,1.48,10.47,2.45,2.96,.2,DARK,.085)
m.rod((-5,12,0),(-12,16,-3),.82,BLUE,10,.63)
m.rod((-11.58,15.77,-2.83),(-12.72,16.42,-3.3),1.01,GOLD_EDGE,12)
m.rod((-12.63,16.38,-3.26),(-12.76,16.45,-3.33),.75,CYAN,16)
m.finish('ObservatoryDrum')


def shell_radius(y,a):
    rings=[(0,210),(-8,203),(-10,201),(-29,184),(-32,177),(-44,157),
           (-65,117),(-88,66),(-113,25),(-130,8),(-137,2.4)]
    for j,((h,r),(hh,rr)) in enumerate(zip(rings,rings[1:])):
        if hh<=y<=h:
            t=(h-y)/(h-hh)
            shape=sin(a*3+.4)*.045+cos(a*9)*.027
            return r*(1-t)*(1+shape*(j>3))+rr*t*(1+shape*(j+1>3))
    return 2.4


m=Mesh()
portal=atan(78/174)
def polar(r,y,a):
    return (cos(a)*r,y,sin(a)*r)

for layer,count in enumerate([12,10,7]):
    for i in range(count):
        a=i*2*pi/count+layer*.22+sin(i*3.3)*.082
        if layer==0 and min(abs(a-portal),abs(a-(pi-portal)))<.24:
            continue
        y=[-14,-46,-76][layer]+sin(i*1.7+layer)*4.7
        r=shell_radius(y,a)+[14,10,9][layer]
        spread=[.12,.15,.19][layer]*(.87+(i%3)*.15)
        height=[65,61,55][layer]+(i%4)*4
        tip_y=max(-134,y-height)
        tip=polar(shell_radius(tip_y,a)+5,tip_y,a+.025)
        middle_y=max(-123,y-height*.54)
        left=polar(r+1,y+2,a-spread)
        right=polar(r-3,y+6,a+spread)
        crown=polar(r+9,y-7,a-.015)
        shoulder=polar(shell_radius(middle_y,a)+20,middle_y,a+.032)
        inset=polar(shell_radius(middle_y,a)+3,middle_y-8,a+spread*.55)
        root=polar(r-22,y-5,a)
        for face,mat in [((left,crown,shoulder),VIOLET),((left,shoulder,tip),MID),
                         ((right,shoulder,crown),BLUE),((right,inset,shoulder),DARK),
                         ((inset,tip,shoulder),STONE),((left,right,crown),JEWEL),
                         ((right,root,inset),BLUE),((root,left,tip),DARK)]:
            m.polygon(face,mat)

for level in range(5):
    for cluster in range(8):
        center=cluster*pi/4+level*.19+.05*sin(cluster*2.1)
        base_y=[-24,-44,-64,-84,-104][level]+sin(cluster*2.4+level)*3
        count=(5 if level<2 else 4 if level<4 else 2)+cluster%3
        width=8.5-level*.52+(cluster%3)*1.3
        h=9-level*.8+(cluster%3)*.6
        r=shell_radius(base_y+h+1,center)+12
        for i in range(count):
            a=center+(i-(count-1)*.5)*width/r*1.06
            if level==0 and min(abs(a-portal),abs(a-(pi-portal)))<.075:
                continue
            y=base_y+i*.22
            cx,cy,cz=polar(r,y,a)
            nx,nz=cos(a),sin(a)
            def pt(u,v,d):
                return (cx-u*nz+d*nx,cy+v,cz+u*nx+d*nz)
            steps=8
            arch=[(-width*.435,0)]+[(width*.435*cos(k*pi/steps),h*.57+h*.43*sin(k*pi/steps)) for k in reversed(range(steps+1))]+[(width*.435,0)]
            for k,((u,v),(uu,vv)) in enumerate(zip(arch,arch[1:])):
                outer=lambda x,y:(x*1.15,y+(1.04 if y>1 else -.25))
                o, p=outer(u,v),outer(uu,vv)
                m.polygon((pt(u,v,-.72),pt(uu,vv,-.72),pt(uu,vv,2.47),pt(u,v,2.47)),DARK if k>0 else STONE)
                m.polygon((pt(u,v,2.47),pt(uu,vv,2.47),pt(*p,2.38),pt(*o,2.38)),MID if k%4==0 else BLUE)
                m.polygon((pt(*o,2.38),pt(*p,2.38),pt(*p,-2.41),pt(*o,-2.41)),STONE)
            m.polygon([pt(u,v,-.8) for u,v in arch],DARK)
            for k in range(3):
                u=(k-1)*width*.23
                w=width*.095
                hwin=2.9+k*.24+(i%3)*.45
                m.polygon([pt(x,y,.10) for x,y in [(u-w,.32),(u+w,.32),(u+w,hwin*.78),
                           (u,hwin),(u-w,hwin*.78)]],PALE_GLASS if (i+k)%5==0 else GLASS)
            for v,depth,finish in [(.02,3.25,GOLD_EDGE),(-.6,3.1,VIOLET),(h+1.13,3.04,STONE)]:
                m.polygon((pt(-width*.55,v,depth),pt(width*.55,v,depth),
                           pt(width*.55,v-1.08,-4.2),pt(-width*.55,v-1.08,-4.2)),finish)
m.finish('CapitalMantle')

# Continuous roofline and old tunnel mouths live in the consumer. These
# exported meshes replace the open architectural rims only.
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Islands.blend'))
bpy.ops.export_scene.gltf(filepath=str(ROOT/'islands.glb'),export_format='GLB',export_apply=True,
                         export_vertex_color='ACTIVE')
print('Exported',*[f'{o.name}:{len(o.data.polygons)}' for o in bpy.context.scene.objects])
