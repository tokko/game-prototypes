"""Skyland dragon and dragonkin: original Blender meshes, deform rigs and GLB.

Run with Blender 5.3 --background --factory-startup --python-exit-code 1.
Author coordinates are metres, Y up, forward -Z; B() converts to Blender Z up.
No imported geometry, image generation, or legacy JavaScript geometry is used.
"""
import bpy
import math
import os
import random
from mathutils import Vector, Matrix

OUT = os.path.dirname(os.path.abspath(__file__))
TEMP = os.path.join(os.environ.get('TEMP', OUT), 'skyland-chronicles-source-1599534')
os.makedirs(TEMP, exist_ok=True)
random.seed(1909)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version = 0


def B(p):
    return Vector((p[0], -p[2], p[1]))


def Y(p):
    return Vector((p.x, p.z, -p.y))


def mat(name, rgb, rough=.7, metal=0, emission=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*rgb, 1)
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal
    if emission:
        bs.inputs['Emission Color'].default_value = (*rgb, 1)
        bs.inputs['Emission Strength'].default_value = emission
    return m


M = {
    'skin': mat('Malachite hide', (.105,.24,.215)),
    'ridge': mat('Sea green scale crests', (.18,.36,.29)),
    'shadow': mat('Deep indigo green shadow', (.045,.10,.13)),
    'throat': mat('Pearl sage ventral shields', (.49,.56,.47)),
    'horn': mat('Amethyst keratin', (.19,.105,.27), .55),
    'horn_tip': mat('Violet horn edges', (.54,.32,.62), .53),
    'ivory': mat('Warm ivory talons', (.82,.73,.53), .57),
    'mouth': mat('Dark warm mouth cavity', (.075,.014,.026)),
    'tongue': mat('Tongue', (.25,.046,.065)),
    'eye': mat('Amber iris', (1,.40,.025), .34, 0, 3.2),
    'pupil': mat('Vertical pupil', (.004,.009,.006), .34),
    'glint': mat('Eye catchlight', (1,.89,.58), .2, 0, 2),
    'wing': mat('Deep jade membrane', (.115,.29,.26), emission=.12),
    'wing_lit': mat('Translucent jade fold', (.27,.46,.39), emission=.14),
    'wing_dark': mat('Indigo membrane folds', (.035,.09,.13)),
    'far_wing': mat('Shadowed far jade membrane', (.025,.055,.075)),
    'far_wing_lit': mat('Shadowed far membrane ridge', (.055,.105,.12)),
    'far_wing_dark': mat('Shadowed far membrane recess', (.012,.026,.045)),
    'gold': mat('Antique gold', (.72,.42,.095), .4, .58),
    'leather': mat('Oxblood harness leather', (.075,.029,.027)),
    'robe': mat('Mage midnight blue velvet', (.045,.025,.13)),
    'robe_lit': mat('Mage violet folds', (.22,.13,.38)),
    'face': mat('Mage warm faces', (.65,.40,.24)),
    'magic': mat('Golden binding magic', (1,.49,.075), .35, 0, 4),
}


def empty(name, parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    return obj


def mesh(name, verts, faces, material, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata([B(v) for v in verts], [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(M[material])
    for poly in data.polygons:
        poly.use_smooth = smooth
    return obj


def ellipsoid(name, center, radii, material, subdivisions=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=1, location=B(center))
    obj=bpy.context.object
    obj.name=name
    obj.scale=(radii[0],radii[2],radii[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(M[material])
    return obj


def catmull(a,b,c,d,t):
    return (b*2+(c-a)*t+(a*2-b*5+c*4-d)*t*t+(-a+b*3-c*3+d)*t*t*t)*.5


def tube(name, points, widths, heights, material, sides=12, steps=3, smooth=False):
    """Elliptical cross sections on a parallel-transported center line."""
    pts=[Vector(p) for p in points]
    sampled=[]
    for i in range(len(pts)-1):
        for j in range(steps):
            t=j/steps
            p=catmull(pts[max(0,i-1)],pts[i],pts[i+1],pts[min(len(pts)-1,i+2)],t)
            sampled.append((p,widths[i]*(1-t)+widths[i+1]*t,heights[i]*(1-t)+heights[i+1]*t))
    sampled.append((pts[-1],widths[-1],heights[-1]))
    verts=[]
    for i,(p,w,h) in enumerate(sampled):
        tangent=(sampled[min(i+1,len(sampled)-1)][0]-sampled[max(0,i-1)][0]).normalized()
        side=Vector((1,0,0))
        if abs(tangent.dot(side))>.92:
            side=Vector((0,0,1))
        normal=tangent.cross(side).normalized()
        side=normal.cross(tangent).normalized()
        for k in range(sides):
            angle=2*math.pi*k/sides
            verts.append(p+side*(math.cos(angle)*w)+normal*(math.sin(angle)*h))
    faces=[]
    for i in range(len(sampled)-1):
        for k in range(sides):
            faces.append((i*sides+k,i*sides+(k+1)%sides,(i+1)*sides+(k+1)%sides,(i+1)*sides+k))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple((len(sampled)-1)*sides+k for k in range(sides)))
    return mesh(name,verts,faces,material,smooth)


def spear(name, points, radii, material='horn', sides=7):
    return tube(name,points,radii,radii,material,sides,3)


def round_edges(obj,width):
    """Small anatomical bevels soften knuckles while retaining broad facets."""
    mod=obj.modifiers.new('Softened anatomical edges','BEVEL')
    mod.width=width;mod.segments=1;mod.limit_method='ANGLE';mod.angle_limit=.5
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def join(objects,name):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects: obj.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.object.join()
    obj=objects[0]
    obj.name=name
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    return obj


def sculpt_union(objects,name,voxel,ratio):
    obj=join(objects,name)
    mod=obj.modifiers.new('Continuous sculpted anatomy','REMESH')
    mod.mode='VOXEL'; mod.voxel_size=voxel; mod.use_smooth_shade=False
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mod=obj.modifiers.new('Sculpt relaxation','SMOOTH'); mod.factor=.72; mod.iterations=4
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mod=obj.modifiers.new('Art directed faceted surface','DECIMATE'); mod.ratio=ratio
    bpy.ops.object.modifier_apply(modifier=mod.name)
    for poly in obj.data.polygons: poly.use_smooth=False
    return obj


class Rig:
    def __init__(self,name,prefix):
        self.root=empty(name)
        self.prefix=prefix
        data=bpy.data.armatures.new(name+' Skeleton')
        self.obj=bpy.data.objects.new(name+' Rig',data)
        bpy.context.collection.objects.link(self.obj)
        self.obj.parent=self.root
        self.obj.show_in_front=True
        self.spec=[]
        self.parts=[]

    def bone(self,name,start,end,parent=None):
        self.spec.append((self.prefix+name,Vector(start),Vector(end),self.prefix+parent if parent else None))

    def build(self):
        bpy.context.view_layer.objects.active=self.obj
        self.obj.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        for name,a,b,parent in self.spec:
            bone=self.obj.data.edit_bones.new(name); bone.head=B(a); bone.tail=B(b)
            if parent: bone.parent=self.obj.data.edit_bones[parent]
        bpy.ops.object.mode_set(mode='OBJECT')
        self.obj.select_set(False)

    def bind(self,obj,weights):
        obj.parent=self.obj
        # All geometry is in creature coordinates; assigning a parent preserves it.
        groups={name:obj.vertex_groups.new(name=name) for name,_,_,_ in self.spec}
        for v in obj.data.vertices:
            world=obj.matrix_world @ v.co
            w=weights(Y(world)) if callable(weights) else {self.prefix+weights:1}
            for name,value in w.items():
                if value>.0001: groups[name].add([v.index],value,'REPLACE')
        mod=obj.modifiers.new('Creature deformation','ARMATURE'); mod.object=self.obj
        self.parts.append(obj)
        return obj


def chain_weights(rig,p,chain):
    values=[]
    for name in chain:
        _,a,b,_=next(s for s in rig.spec if s[0]==rig.prefix+name)
        ab=b-a; t=max(0,min(1,(p-a).dot(ab)/ab.length_squared))
        values.append(((p-(a+ab*t)).length,name))
    values.sort()
    near=values[:2]
    scores=[1/max(.15,d)**4 for d,_ in near]
    total=sum(scores)
    return {rig.prefix+name:score/total for (_,name),score in zip(near,scores)}


def shield(name,center,width,height,depth,material):
    x,y,z=center
    verts=[(x-width,y+height*.4,z),(x+width,y+height*.4,z),
           (x+width*.8,y-height*.1,z),(x,y-height*.75,z-depth*.25),
           (x-width*.8,y-height*.1,z),(x,y+height*.14,z-depth)]
    faces=[(0,1,5),(1,2,5),(2,3,5),(3,4,5),(4,0,5),(4,3,2,1,0)]
    return mesh(name,verts,faces,material)


def eye_and_crown(rig,head,scale=1):
    hx,hy,hz=head
    def at(x,y,z): return (hx+x*scale,hy+y*scale,hz+z*scale)
    for s in [-1,1]:
        rig.bind(ellipsoid('Deep orbital socket',at(s*1.25,.28,-.44),(.32*scale,.28*scale,.63*scale),'shadow'), 'Head')
        rig.bind(ellipsoid('Living amber eye',at(s*1.58,.29,-.58),(.14*scale,.22*scale,.51*scale),'eye',2), 'Head')
        rig.bind(ellipsoid('Slit pupil',at(s*1.704,.29,-.61),(.022*scale,.19*scale,.055*scale),'pupil'), 'Head')
        rig.bind(ellipsoid('Eye catchlight',at(s*1.72,.35,-.78),(.027*scale,.043*scale,.045*scale),'glint',1),'Head')
        rig.bind(tube('Heavy slanted brow',[at(s*1.1,.68,.22),at(s*1.64,.52,-.42),at(s*1.2,.26,-1.13)],
                      [.31*scale,.29*scale,.04*scale],[.23*scale,.17*scale,.03*scale],'ridge',5,1),'Head')
        rig.bind(spear('Swept major horn',[at(s*.86,.74,.5),at(s*1.45,1.08,1.8),at(s*2.15,1.51,3.8),at(s*2.36,1.78,5)],
                       [.59*scale,.40*scale,.19*scale,.005*scale]),'Head')
        rig.bind(spear('Light horn tip',[at(s*2.15,1.51,3.8),at(s*2.36,1.78,5)],[.175*scale,.003*scale],'horn_tip'),'Head')
        rig.bind(spear('Swept cheek horn',[at(s*1.15,-.1,.6),at(s*1.85,.05,1.9),at(s*2.25,.25,2.8)],
                       [.31*scale,.2*scale,.01*scale],'ridge'),'Head')
        rig.bind(ellipsoid('Nostril',at(s*.56,.07,-2.62),(.16*scale,.07*scale,.2*scale),'shadow',2),'Head')
    rig.bind(shield('Nasal ridge',at(0,.63,-1.12),.51*scale,.9*scale,.28*scale,'ridge'),'Head')


def make_wing(rig,side,root,scale=1):
    """Thick scalloped membrane panels with curved finger spars and tension bulge."""
    s=side
    def P(x,y,z):
        v=Vector((s*x*scale,y*scale,z*scale))
        if scale==1:
            angle=-s*.245
            v=Vector((v.x*math.cos(angle)-v.y*math.sin(angle),v.x*math.sin(angle)+v.y*math.cos(angle),v.z))
            # Raise the hanging rim without lifting the already tall leading tip.
            rim_lift=max(0,min(1,(3.7-v.y)/4.3))
            v.y+=(1.55*rim_lift-1.0*(1-rim_lift))*min(1,(abs(v.x)+abs(v.z))/6)
            v.z+=2.2*min(1,abs(v.x)/4)
            if s<0:
                # The far wing is drawn up and back into a quieter folded profile.
                reach=min(1,(abs(v.x)+abs(v.z))/7)
                v.x*=.72
                v.z*=.68
                v.y+=3.0*reach
        else:
            v=Vector((v.x*1.25,v.y*.9,v.z*1.1))
        return Vector(root)+v
    wrist=P(2.9,5.3,-1.1)
    endpoints=[P(10.3,5.7,12.4),P(8.7,3.8 if scale==1 and s>0 else .3,11.3),P(6,1.55 if scale==1 and s>0 else -1.15,9.3),P(2.5,1.3 if scale==1 and s>0 else -1.55,4.6 if scale==1 and s>0 else 5.4)]
    bone='WingL' if s<0 else 'WingR'
    far=scale==1 and s<0
    base_mat='far_wing' if far else 'wing'
    lit_mat='far_wing_lit' if far else 'wing_lit'
    dark_mat='far_wing_dark' if far else 'wing_dark'
    def wing_weights(p):
        if scale!=1:return {rig.prefix+bone:1}
        flex=max(0,min(1,(abs(p.x)-abs(root[0])-2.4)/6))
        return {rig.prefix+bone:1-flex,rig.prefix+'WingFan'+('L' if s<0 else 'R'):flex}
    rig.bind(tube('Muscular wing arm',[P(0,0,0),P(1.3,3.05,-.35),wrist],
                  [.66*scale,.38*scale,.25*scale],[.57*scale,.35*scale,.23*scale],'skin',10,3),wing_weights)
    leading=[wrist,P(6.6,6.6,4.7),endpoints[0]]
    rig.bind(spear('Sculpted leading wing edge',leading,[.32*scale,.24*scale,.009*scale],'horn',8),wing_weights)
    # Close the entire strip between the bowed leading edge and the first finger.
    edge=[]
    for i in range(2):
        for j in range(7):
            edge.append(catmull(leading[max(0,i-1)],leading[i],leading[i+1],leading[min(2,i+2)],j/7))
    edge.append(endpoints[0])
    top_vertices=[]
    for i,p in enumerate(edge):
        top_vertices.extend([p,wrist.lerp(endpoints[0],i/(len(edge)-1))])
    top_faces=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(edge)-1)]
    cap=mesh('Unbroken curved leading membrane',top_vertices,top_faces,base_mat)
    mod=cap.modifiers.new('Leading membrane thickness','SOLIDIFY');mod.thickness=.06*scale;mod.offset=0
    bpy.context.view_layer.objects.active=cap;bpy.ops.object.modifier_apply(modifier=mod.name)
    rig.bind(cap,wing_weights)
    rig.bind(spear('Wing thumb',[wrist,P(3.1,6,-1.7),P(2.8,6.35,-2.1)], [.25*scale,.16*scale,.005*scale],'horn_tip'),wing_weights)
    rays=[]
    for i,end in enumerate(endpoints):
        middle=wrist.lerp(end,.53)+Vector((0,.3*scale,0))
        rays.append([wrist,middle,end])
        if i:
            rig.bind(spear('Tapered membrane finger',rays[-1],[.19*scale,.12*scale,.009*scale],'skin'),wing_weights)
    # Each lobe is a triangular fan whose free edge bows inward like a bat wing.
    for i in range(3):
        a=endpoints[i]; b=endpoints[i+1]
        rim=[]
        for j in range(9):
            t=j/8
            q=a.lerp(b,t)
            q=q.lerp(wrist,math.sin(t*math.pi)*(.18 if i==0 else .16))
            rim.append(q)
        vertices=[]; faces=[]; rings=6
        for row in range(rings+1):
            u=row/rings
            for j,q in enumerate(rim):
                v=wrist.lerp(q,u)
                v.y+=math.sin(u*math.pi)*math.sin(j/8*math.pi)*.32*scale
                vertices.append(v)
        for row in range(rings):
            for j in range(8):
                aidx=row*9+j
                faces.extend([(aidx,aidx+1,aidx+10),(aidx,aidx+10,aidx+9)])
        panel=mesh('Layered scalloped wing membrane',vertices,faces,base_mat)
        panel.data.materials.append(M[lit_mat]);panel.data.materials.append(M[dark_mat])
        for f in panel.data.polygons:
            j=f.index%16
            f.material_index=(2 if j<4 else (1 if j>=8 else 0))
        mod=panel.modifiers.new('Membrane thickness','SOLIDIFY');mod.thickness=.055*scale;mod.offset=0
        bpy.context.view_layer.objects.active=panel
        bpy.ops.object.modifier_apply(modifier=mod.name)
        rig.bind(panel,wing_weights)
        rig.bind(spear('Scallop lip',rim,[.04*scale]*len(rim),'skin',5),wing_weights)
    # The proximal triangular membrane joins the chest without a detached slab.
    panel=mesh('Wing root membrane',[P(0,0,0),wrist,endpoints[-1],P(.85,.45,1.65),P(.1,0,.6)],[(0,1,3),(1,2,3),(0,3,4)],dark_mat)
    mod=panel.modifiers.new('Root membrane thickness','SOLIDIFY');mod.thickness=.06*scale
    bpy.context.view_layer.objects.active=panel;bpy.ops.object.modifier_apply(modifier=mod.name)
    rig.bind(panel,wing_weights)


def make_mage(rig,index,p):
    x,y,z=p
    # Every rider faces the visible +X flank; robe panels, arms and hood stay distinct.
    def P(a,b,c): return (x-c*1.25,y+b*1.75,z+a*1.4)
    bone='Mage'+str(index)
    rings=[(.1,.45),(.55,.35),(1.05,.24),(1.28,.30)]
    verts=[]
    for h,r in rings:
        for i in range(12):
            a=i*math.tau/12
            rr=r*(1.12 if i%2==0 else .94)
            verts.append(P(math.cos(a)*rr,h,math.sin(a)*rr))
    faces=[]
    for k in range(3):
        for i in range(12): faces.append((k*12+i,k*12+(i+1)%12,(k+1)*12+(i+1)%12,(k+1)*12+i))
    robe=mesh('Mage '+str(index+1)+' tailored pleated robe',verts,faces,'robe')
    robe.data.materials.append(M['robe_lit'])
    for f in robe.data.polygons: f.material_index=int(f.index%4==0)
    rig.bind(robe,bone)
    for s in [-1,1]:
        rig.bind(ellipsoid('Mage planted boot',P(s*.17,.07,-.03),(.13,.1,.22),'robe',1),bone)
        rig.bind(spear('Gold robe edge',[P(s*.06,1.15,-.27),P(s*.17,.65,-.31),P(s*.29,.11,-.37)], [.025]*3,'gold',5),bone)
        rig.bind(tube('Mage flowing sleeve',[P(s*.26,1.22,0),P(s*.46,1.05,-.08),P(s*.49,1.32,-.18)],
                      [.16,.13,.08],[.16,.13,.08],'robe',8,2),bone)
        rig.bind(ellipsoid('Mage glove',P(s*.52,1.33,-.18),(.075,.085,.075),'face',1),bone)
        rig.bind(ellipsoid('Mage hand magic',P(s*.54,1.44,-.18),(.075,.095,.075),'magic',1),bone)
    rig.bind(ellipsoid('Mage face',P(0,1.6,-.05),(.21,.29,.21),'face',2),bone)
    # Open hood is a modeled horseshoe shell, rather than a solid helmet sphere.
    hood_verts=[]
    for back in [0,.24]:
        for i in range(9):
            a=math.pi*(.05+.9*i/8)
            hood_verts.append(P(math.cos(a)*.28,1.48+math.sin(a)*.40,back-.08))
    hood_faces=[(i,i+1,i+10,i+9) for i in range(8)]
    hood_faces.append(tuple(range(9,18)))
    rig.bind(mesh('Mage open pointed hood',hood_verts,hood_faces,'robe'),bone)
    rig.bind(spear('Gold hood piping',[P(math.cos(math.pi*(.05+.9*i/8))*.28,1.48+math.sin(math.pi*(.05+.9*i/8))*.4,-.085) for i in range(9)], [.018]*9,'gold',5),bone)
    mantle=[P(-.41,1.3,0),P(.41,1.3,0),P(.3,1.12,-.15),P(0,1.02,-.25),P(-.3,1.12,-.15),P(0,1.25,-.3)]
    rig.bind(mesh('Mage angular shoulder mantle',mantle,[(0,1,5),(1,2,5),(2,3,5),(3,4,5),(4,0,5)],'robe_lit'),bone)
    rig.bind(spear('Mage mantle gold hem',[mantle[i] for i in [0,4,3,2,1]],[.018]*5,'gold',5),bone)


def make_dragon():
    r=Rig('Dragon','D_')
    r.bone('Body',(0,6.5,2),(0,7.6,-2))
    r.bone('Neck',(0,7.6,-2),(0,11.5,-5),'Body')
    r.bone('Head',(0,11.5,-5),(0,14.1,-9),'Neck')
    r.bone('Jaw',(0,13.3,-8.2),(0,12.7,-11.2),'Head')
    r.bone('Tail',(0,6.5,4),(0,3.6,11),'Body')
    r.bone('TailTip',(0,3.6,11),(-1.3,1.5,19),'Tail')
    legs=[]
    for s in [-1,1]:
        side='L' if s<0 else 'R'
        for hind in [False,True]:
            label=('Hind' if hind else 'Front')+side
            hip=(s*2.7,6.75,(5.6 if s>0 else 3.6) if hind else (-2.5 if s>0 else -4.6))
            knee=(s*3.9,4.35,hip[2]+(-1.85 if hind else 1.8))
            ankle=(s*(4.55 if s>0 else 3.8),1.05,hip[2]+((1.55 if s>0 else -.25) if hind else (-.2 if s>0 else -2.05)))
            r.bone(label,hip,knee,'Body');r.bone(label+'Shin',knee,ankle,label)
            r.bone(label+'Foot',ankle,(ankle[0],.35,ankle[2]-1.3),label+'Shin')
            legs.append((label,hip,knee,ankle,hind))
        root=(s*2.5,8.75,2.4 if s<0 else 4.7)
        angle=-s*.245
        dx=s*3*math.cos(angle)-5.3*math.sin(angle)
        dy=s*3*math.sin(angle)+5.3*math.cos(angle)-.9
        r.bone('Wing'+side,root,(root[0]+dx,root[1]+dy,root[2]+1.1),'Body')
        r.bone('WingFan'+side,(root[0]+dx,root[1]+dy,root[2]+1.1),(root[0]+s*10.1,root[1]+4,root[2]+14.6),'Wing'+side)
    for i in range(5):r.bone('Mage'+str(i),(2,10.45+(.85 if i==4 else 0),-4.35+i*2.35),(2,13+(.85 if i==4 else 0),-4.35+i*2.35),'Body')
    r.build()
    # One uninterrupted sculpt surface from pointed tail to broad bridged muzzle.
    points=[(-1.3,1.5,19),(-.8,1.8,16),(.3,3,12),(0,4.8,8),(0,6.2,4.7),
            (0,6.5,1.3),(0,6.9,-1.8),(0,8.25,-3.8),(0,10.8,-4.7),(0,12.7,-5.7),
            (0,13.8,-7.2),(0,14.1,-8.7),(0,13.95,-10.1),(0,13.65,-11.65),(0,13.65,-12.2)]
    widths=[.025,.35,.72,1.35,2.95,3.7,3.65,2.65,1.7,1.3,1.12,1.4,1.3,.96,.72]
    heights=[.025,.32,.7,1.35,2.8,3.05,3.35,2.7,1.9,1.5,1.15,1.1,.85,.58,.42]
    source=[tube('Continuous faceted axial anatomy',points,widths,heights,'skin',10,3)]
    for label,hip,knee,ankle,hind in legs:
        outer=1 if hip[0]>0 else -1
        thigh=tube('Angular loaded haunch' if hind else 'Angular scapula and upper arm',
                   [hip,Vector(hip).lerp(Vector(knee),.32),knee],
                   [1.73 if hind else 1.65,1.9 if hind else 1.7,.93],
                   [1.68,1.78 if hind else 1.55,.88],'skin',6,1)
        round_edges(thigh,.16)
        r.bind(thigh,lambda p,label=label:chain_weights(r,p,[label,label+'Shin','Body']))
        shin=tube('Tapered angular tibia',[knee,Vector(knee).lerp(Vector(ankle),.25),Vector(knee).lerp(Vector(ankle),.75),ankle],
                  [.92,.95,.50,.61],[.92,.88,.48,.61],'skin',6,1)
        round_edges(shin,.12)
        r.bind(shin,lambda p,label=label:chain_weights(r,p,[label+'Shin',label+'Foot']))
        r.bind(ellipsoid('Integrated angular knee knuckle',knee,(.92,.89,.94),'skin',1),label+'Shin')
        # A long outer ridge, embedded into the thigh, replaces the round knee cap.
        hx,hy,hz=hip; kx,ky,kz=knee
        verts=[(hx+outer*.55,hy+1.1,hz-1.1),(hx+outer*.95,hy+.65,hz-1.5),
               (kx+outer*.55,ky+.2,kz-.75),(kx+outer*.58,ky+.1,kz+.6),
               (hx+outer*.95,hy+.6,hz+1.6),(hx+outer*.58,hy+1.1,hz+1.1),
               (hx+outer*1.08,hy+.4,hz+.15)]
        ridge=mesh('Broad faceted haunch crest' if hind else 'Broad faceted scapula crest',verts,
                   [(0,1,6),(1,2,6),(2,3,6),(3,4,6),(4,5,6),(5,0,6)],'ridge')
        ridge.data.materials.append(M['skin']);ridge.data.materials.append(M['shadow'])
        for f in ridge.data.polygons:f.material_index=2 if f.index in [2,3] else (1 if f.index==4 else 0)
        r.bind(ridge,label)
        ax,ay,az=ankle
        # Flat sole and pitched knuckles keep every foot broad and weight bearing.
        footverts=[(ax+x,y,az+z) for x,y,z in
                   [(-.98,.09,.48),(.98,.09,.48),(1.2,.09,-1.45),(-1.2,.09,-1.45),
                    (-.62,1.36,.25),(.62,1.36,.25),(.9,.65,-1.12),(-.9,.65,-1.12),
                    (0,.87,-.85)]]
        footfaces=[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),
                   (4,5,8),(5,6,8),(6,7,8),(7,4,8)]
        footmesh=mesh('Angular weight-bearing metatarsal',footverts,footfaces,'skin')
        footmesh.data.materials.append(M['shadow']);footmesh.data.materials.append(M['ridge'])
        for f in footmesh.data.polygons:f.material_index=1 if f.index<2 else (2 if f.index in [5,8] else 0)
        round_edges(footmesh,.11)
        r.bind(footmesh,label+'Foot')
        r.bind(ellipsoid('Integrated muscular ankle',(ax,ay+.13,az),(.72,.79,.78),'skin',1),label+'Foot')
        for j in range(3):
            x=ax+(j-1)*.86
            toe=[(x-.34,.1,az-1.0),(x+.34,.1,az-1.0),(x+.26,.09,az-1.94),(x-.26,.09,az-1.94),
                 (x-.26,.65,az-1.05),(x+.26,.65,az-1.05),(x+.18,.35,az-1.96),(x-.18,.35,az-1.96)]
            r.bind(mesh('Splayed angular toe',toe,[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6),(4,6,7)],'skin'),label+'Foot')
            r.bind(tube('Heavy ivory claw',[(x,.35,az-1.8),(x+(j-1)*.12,.28,az-2.37),(x+(j-1)*.22,.075,az-2.95+abs(j-1)*.43)],
                       [.28,.19,.003],[.25,.17,.003],'ivory',5,1),label+'Foot')
    body=source[0]
    body.name='Authored continuous angular dragon anatomy'
    def skin_weights(p):
        if p.z>7: return chain_weights(r,p,['Body','Tail','TailTip'])
        if p.z<-5.0 or p.y>9.6: return chain_weights(r,p,['Body','Neck','Head'])
        if abs(p.x)>1.85 and p.y<6.4:
            nearest=min(legs,key=lambda a:(Vector(a[1])-p).length)
            return chain_weights(r,p,[nearest[0],nearest[0]+'Shin',nearest[0]+'Foot','Body'])
        return {'D_Body':1}
    r.bind(body,skin_weights)
    body.data.materials.append(M['ridge']);body.data.materials.append(M['shadow'])
    for f in body.data.polygons:
        c=Y(f.center)
        if c.y<4.4 and abs(c.x)<2.5:f.material_index=2
        elif f.normal.z>.72 and c.y>7.5:f.material_index=1
    # Large articulated ventral plates follow the true throat curve.
    for i,(yy,zz,ww) in enumerate([(7.2,-5.1,1.55),(8.45,-5.85,1.4),(9.75,-6.25,1.13),
                                  (10.95,-6.8,.93),(12.0,-7.5,.76),(12.65,-8.4,.69)]):
        # Wrap each plate around the actual neck, including the visible flanks.
        verts=[]
        for row in [0,1]:
            for col in range(5):
                xx=(col-2)/2*ww*1.14
                y=yy+(.42 if row==0 else -.55)-(.23 if row==1 and col==2 else 0)
                found,co,normal,_=body.closest_point_on_mesh(B((xx,y,zz)))
                verts.append(Y(co+normal*.095) if found else (xx,y,zz))
        obj=mesh('Overlapping wrapped throat shield',verts,[(j,j+1,j+6,j+5) for j in range(4)],'throat')
        mod=obj.modifiers.new('Throat plate thickness','SOLIDIFY');mod.thickness=.065
        bpy.context.view_layer.objects.active=obj;bpy.ops.object.modifier_apply(modifier=mod.name)
        r.bind(obj,lambda p:chain_weights(r,p,['Neck','Head']))
    for i in range(6):
        y=8.15+i*.95; z=-2.6-i*.75
        r.bind(spear('Golden nape crest',[(0,y,z),(0,y+.55,z+1.8),(0,y+.9,z+3.25)], [.58,.36,.008],'gold'),lambda p:chain_weights(r,p,['Neck','Head']))
    for i in range(7):
        z=7+i*1.5;y=5.9-i*.62
        r.bind(spear('Tail sail thorn',[(0,y,z),(0,y+.7,z+.25),(0,y+.95,z+.8)],[.25,.18,.003],'horn'),lambda p:chain_weights(r,p,['Tail','TailTip']))
    # Hollow open jaw and lips are distinct from the uninterrupted upper muzzle.
    jaw=tube('Tapered lower jaw',[(0,13.05,-8.4),(0,12.65,-9.6),(0,12.05,-11.4),(0,12.3,-12.1)],
             [1.02,1.15,.84,.48],[.58,.43,.3,.19],'throat',6,1)
    r.bind(jaw,'Jaw')
    r.bind(tube('Mouth interior',[(0,13.27,-8.7),(0,12.93,-10),(0,12.56,-11.5)], [.91,1.06,.73],[.19,.18,.09],'mouth',10,3),'Jaw')
    r.bind(tube('Tongue',[(0,12.95,-9),(0,12.7,-10.3),(0,12.61,-11.1)],[.32,.37,.11],[.07,.08,.04],'tongue',10,2),'Jaw')
    for s in [-1,1]:
        for i in range(4):
            z=-9.15-i*.65;x=s*(1.24-i*.11)
            r.bind(spear('Upper fang',[(x,13.35,z),(x*.95,12.64-(.26 if i==1 else 0),z-.14)],[.27 if i==1 else .19,.003],'ivory'),'Head')
            r.bind(spear('Lower fang',[(x*.9,12.74-i*.12,z),(x*.85,13.0-i*.12,z-.1)],[.16,.003],'ivory'),'Jaw')
    eye_and_crown(r,(0,14,-9))
    # Angular cranial planes establish a sharp upper lip and wedge-shaped muzzle.
    hull=[]
    for z,y,w,h in [(-8.55,14.05,1.38,.72),(-9.45,14.04,1.43,.58),(-10.7,13.83,1.15,.42),(-12.2,13.65,.64,.27)]:
        hull.extend([(-w,y+.05,z),(-w*.68,y+h,z),(w*.68,y+h,z),(w,y+.05,z),
                     (w*.91,y-.28,z),(-w*.91,y-.28,z)])
    faces=[]
    for row in range(3):
        for j in range(6):faces.append((row*6+j,row*6+(j+1)%6,(row+1)*6+(j+1)%6,(row+1)*6+j))
    faces.append(tuple(range(18,24)))
    r.bind(mesh('Angular cranial armor and upper lip',hull,faces,'skin'),'Head')
    for s in [-1,1]:make_wing(r,s,(s*2.5,8.75,2.4 if s<0 else 4.7))
    # The saddle is a thick raised octagonal deck with an inset velvet carpet.
    deckpoints=[(-1.9,-4.3),(1.9,-4.3),(2.55,-3.3),(2.55,3.3),(1.9,4.4),(-1.9,4.4),(-2.55,3.3),(-2.55,-3.3)]
    def deck(name,y,thick,scale,material):
        v=[(x*scale,y+h,z*scale*1.24+.6) for h in [0,thick] for x,z in deckpoints]
        f=[tuple(reversed(range(8))),tuple(range(8,16))]+[(i,(i+1)%8,(i+1)%8+8,i+8) for i in range(8)]
        return r.bind(mesh(name,v,f,material),'Body')
    deck('Raised gold saddle platform',9.77,.25,1,'gold')
    deck('Deep purple saddle pad',9.49,.31,.98,'robe')
    deck('Inset saddle carpet',10.02,.08,.91,'robe')
    for z in [-3.6,.6,4.8]:
        for s in [-1,1]:
            r.bind(tube('Fitted broad leather cinch',[(s*2.3,9.9,z),(s*3.25,8.5,z),(s*3.55,6.4,z),(s*2.6,4.1,z)],
                       [.16]*4,[.23]*4,'leather',6,3),'Body')
            r.bind(spear('Golden saddle bracket',[(s*2.3,10.13,z),(s*2.9,9.3,z),(s*3.3,8.1,z)], [.13,.12,.1],'gold'),'Body')
    def chest_surface(p,clearance=.07):
        found,co,normal,_=body.closest_point_on_mesh(B(p))
        return Y(co+normal*clearance) if found else Vector(p)
    for s in [-1,1]:
        guides=[Vector((s*2.5,9.5,-3)),Vector((s*3.3,7.6,-4.1)),Vector((s*1.75,5.6,-5)),Vector((0,5.1,-5.3))]
        fitted=[]
        for i in range(3):
            for j in range(5):fitted.append(chest_surface(guides[i].lerp(guides[i+1],j/5)))
        fitted.append(chest_surface(guides[-1]))
        r.bind(tube('Surface fitted chest harness',fitted,[.12]*len(fitted),[.14]*len(fitted),'gold',6,2),'Body')
    clasp=chest_surface((0,5.2,-5.47),.15)
    r.bind(shield('Gold chest clasp',clasp,.43,.65,.13,'gold'),'Body')
    for i in range(5):make_mage(r,i,(2,10.1+(.85 if i==4 else 0),-4.35+i*2.35))
    # The rear mage stands on a saddle bolster, above the wing-root silhouette.
    bolster=[(x,y,z) for y in [10.1,10.95] for x,z in [(1.3,4.35),(2.65,4.35),(2.65,5.75),(1.3,5.75)]]
    r.bind(mesh('Raised rear rider saddle bolster',bolster,[(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],'robe'),'Body')
    r.bind(spear('Rear bolster gold rim',[bolster[j] for j in [4,5,6,7,4]],[.07]*5,'gold',5),'Body')
    for i in range(4):
        z=-4.35+i*2.35
        r.bind(spear('Drooping golden binding',[(2.225,12.62,z+.756),(2.3,12.14+(.3 if i==3 else 0),z+1.175),(2.225,12.62+(.85 if i==3 else 0),z+1.594)],
                     [.048,.035,.048],'magic',6),'Body')
    return r


def make_dragonkin():
    r=Rig('Dragonkin','K_')
    r.bone('Body',(0,.8,.12),(0,1.35,-.12))
    r.bone('Neck',(0,1.35,-.12),(0,1.75,-.53),'Body')
    r.bone('Head',(0,1.75,-.53),(0,1.95,-.87),'Neck')
    r.bone('Jaw',(0,1.75,-.65),(0,1.64,-1.12),'Head')
    r.bone('Tail',(0,.9,.25),(0,.55,1.1),'Body')
    r.bone('TailTip',(0,.55,1.1),(.2,.2,2),'Tail')
    limbs=[]
    for s in [-1,1]:
        side='L' if s<0 else 'R'
        hip=(s*.28,.87,.1 if s<0 else -.05)
        knee=(s*.4,.47,-.02 if s<0 else -.22)
        ankle=(s*.4,.16,.17 if s<0 else -.13)
        r.bone('Hind'+side,hip,knee,'Body');r.bone('Hind'+side+'Shin',knee,ankle,'Hind'+side)
        r.bone('Hind'+side+'Foot',ankle,(ankle[0],.1,ankle[2]-.32),'Hind'+side+'Shin')
        r.bone('Arm'+side,(s*.32,1.42,-.11),(s*.54,.98,-.38),'Body')
        root=(s*.3,1.33,.16)
        r.bone('Wing'+side,root,(s*.9,1.85,.05),'Body')
        limbs.append(('Hind'+side,hip,knee,ankle))
    r.build()
    source=[tube('Dragonkin connected torso neck muzzle',[(.2,.18,2),(.05,.35,1.4),(0,.65,.7),(0,1,.15),(0,1.35,-.08),(0,1.65,-.34),(0,1.85,-.68),(0,1.91,-.9),(0,1.84,-1.22),(0,1.84,-1.44)],
                 [.006,.07,.17,.35,.36,.22,.20,.28,.18,.13],[.008,.07,.17,.38,.38,.24,.21,.23,.12,.08],'skin',12,3)]
    for label,hip,knee,ankle in limbs:
        source.append(tube('Dragonkin digitigrade leg',[hip,knee,ankle],[.21,.16,.08],[.24,.17,.1],'skin',9,3))
        source.append(ellipsoid('Dragonkin broad foot',(ankle[0],.1,ankle[2]-.15),(.18,.1,.3),'skin',2))
        for j in range(3):r.bind(spear('Dragonkin toe claw',[(ankle[0]+(j-1)*.1,.08,ankle[2]-.33),(ankle[0]+(j-1)*.1,.025,ankle[2]-.55)],[.07,.002],'ivory'),label+'Foot')
    body=sculpt_union(source,'Sculpted dragonkin anatomy',.035,.25)
    def weights(p):
        if p.z>.5:return chain_weights(r,p,['Body','Tail','TailTip'])
        if p.y>1.45:return chain_weights(r,p,['Body','Neck','Head'])
        if p.y<.85 and abs(p.x)>.15:
            side='L' if p.x<0 else 'R'
            return chain_weights(r,p,['Hind'+side,'Hind'+side+'Shin','Hind'+side+'Foot'])
        return {'K_Body':1}
    r.bind(body,weights)
    for i in range(4):r.bind(shield('Dragonkin throat shield',(0,1.02+i*.19,-.25-i*.12),.24-i*.03,.25,.08,'throat'),lambda p:chain_weights(r,p,['Body','Neck','Head']))
    eye_and_crown(r,(0,1.9,-.85),.2)
    r.bind(tube('Dragonkin lower jaw',[(0,1.73,-.71),(0,1.64,-1.02),(0,1.68,-1.42)],[.17,.18,.09],[.09,.07,.04],'throat',9,3),'Jaw')
    for s in [-1,1]:
        for z in [-1.12,-1.32]:r.bind(spear('Dragonkin fang',[(s*.13,1.76,z),(s*.12,1.66,z-.025)],[.027,.001],'ivory'),'Head')
    for s in [-1,1]:
        side='L' if s<0 else 'R'
        r.bind(tube('Dragonkin sculpted arm',[(s*.31,1.41,-.12),(s*.48,1.15,-.03),(s*.52,.99,-.35)], [.13,.105,.07],[.15,.11,.08],'skin',9,3),'Arm'+side)
        r.bind(ellipsoid('Grasping palm',(s*.52,.95,-.36),(.1,.12,.09),'skin',2),'Arm'+side)
        for i in range(3):
            x=s*.52+(i-1)*.06
            r.bind(spear('Hooked grasping digit',[(x,.94,-.4),(x,.83,-.44),(x,.83,-.53)],[.035,.026,.004],'ivory'),'Arm'+side)
        make_wing(r,s,(s*.3,1.33,.16),.12)
    return r


dragon=make_dragon()
dragonkin=make_dragonkin()


def reshape(rig,transform):
    """Change the authored silhouette together with its entire deform skeleton."""
    bpy.context.view_layer.update()
    for obj in rig.parts:
        inverse=obj.matrix_world.inverted()
        for vertex in obj.data.vertices:
            vertex.co=inverse @ B(transform(Y(obj.matrix_world @ vertex.co)))
        obj.data.update()
    bpy.ops.object.select_all(action='DESELECT')
    rig.obj.select_set(True)
    bpy.context.view_layer.objects.active=rig.obj
    bpy.ops.object.mode_set(mode='EDIT')
    for bone in rig.obj.data.edit_bones:
        bone.head=B(transform(Y(bone.head)))
        bone.tail=B(transform(Y(bone.tail)))
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.spec=[(name,Vector(transform(a)),Vector(transform(b)),parent) for name,a,b,parent in rig.spec]


def adult_profile(p):
    u=max(0,min(1,(-p.z-3)/9))
    eased=u*u*(3-2*u)
    support=max(0,min(1,(p.y-.3)/6))
    chest_lift=1.18*support*(1-.25*u)*max(.15,min(1,(16-p.z)/8))
    head_width=1+.22*u
    neck_rise=.95*eased*max(0,min(1,(p.y-7)/5))
    return (p.x*(.96+.12*u)*head_width,p.y+chest_lift+neck_rise,p.z*1.08-2.2*eased)


def young_profile(p):
    lean=max(0,min(1,(p.y-1)/.9))
    return (p.x,p.y-.14*lean,p.z-.15*lean)


reshape(dragon,adult_profile)
reshape(dragonkin,young_profile)
dragon.root['head_anchor']=list(adult_profile(Vector((0,14,-9))))
dragon.root['mouth_anchor']=list(adult_profile(Vector((0,13.35,-12.25))))
for rig in [dragon,dragonkin]:
    # Pack by role/material while preserving vertex groups and the shared rig.
    # This leaves editable meshes with meaningful anatomical names in the .blend.
    rig.root['authoring']='Original Blender sculpt and rig; Skyland approved target 09'
    rig.root['forward']='-Z after glTF Y-up conversion'
    rig.root['units']='metres'
    for obj in rig.parts:
        obj.data.validate(verbose=True,clean_customdata=False)
        obj.data.update()
    bpy.context.view_layer.update()
    lowest=min((obj.matrix_world @ v.co).z for obj in rig.parts for v in obj.data.vertices)
    rig.root.location.z-=lowest
    bpy.context.view_layer.update()

scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=12
scene.render.resolution_x=1400
scene.render.resolution_y=900
scene.render.resolution_percentage=100
scene.world.color=(.2,.2,.2)
scene.view_settings.view_transform='Standard'
scene.view_settings.look='Medium High Contrast'

# A saved inspection camera approximates the player's flank view.
bpy.ops.object.camera_add(location=B((36,3,8)))
camera=bpy.context.object;camera.name='Creature inspection camera'
target=B((0,8,1));direction=target-camera.location
camera.rotation_euler=direction.to_track_quat('-Z','Y').to_euler()
camera.data.type='ORTHO';camera.data.ortho_scale=39
scene.camera=camera
for name,p,power,color,size in [('Warm key',(12,26,-13),3300,(1,.79,.6),14),('Cool rim',(-16,20,7),4400,(.46,.65,1),12),('Front fill',(23,12,8),2200,(.7,.88,1),14)]:
    bpy.ops.object.light_add(type='AREA',location=B(p))
    light=bpy.context.object;light.name=name;light.data.energy=power;light.data.color=color;light.data.shape='DISK';light.data.size=size
    light.rotation_euler=(B((0,7,0))-light.location).to_track_quat('-Z','Y').to_euler()

# Source remains editable, at metre scale, with no external image dependencies.
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'dragon.blend'))
# Runtime batching joins the already skinned parts without changing vertices,
# vertex groups or material assignments. The saved source keeps editable parts.
for rig in [dragon,dragonkin]:
    combined=join(rig.parts,rig.root.name+' skinned surface')
    combined.data.validate(verbose=True,clean_customdata=False)
    combined.data.update()
    rig.parts=[combined]
bpy.ops.object.select_all(action='DESELECT')
for rig in [dragon,dragonkin]:
    rig.root.select_set(True);rig.obj.select_set(True)
    for obj in rig.parts:obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'dragon.glb'),export_format='GLB',use_selection=True,
                          export_animations=False,export_skins=True,export_yup=True,export_apply=False,
                          export_materials='EXPORT',export_extras=True)

for rig in [dragon,dragonkin]:
    triangles=sum(len(p.vertices)-2 for obj in rig.parts for p in obj.data.polygons)
    points=[Y(obj.matrix_world @ v.co) for obj in rig.parts for v in obj.data.vertices]
    lo=[min(p[i] for p in points) for i in range(3)];hi=[max(p[i] for p in points) for i in range(3)]
    print('CREATURE_RECEIPT',rig.root.name,'triangles',triangles,'bounds',lo,hi,'bones',len(rig.spec),flush=True)

# Preview only in TEMP; not a runtime dependency or published asset.
dragonkin.root.hide_render=True
for obj in dragonkin.parts:obj.hide_render=True
scene.render.filepath=os.path.join(TEMP,'dragon-blender-preview.png')
bpy.ops.render.render(write_still=True)
for obj in dragon.parts:obj.hide_render=True
dragonkin.root.hide_render=False
for obj in dragonkin.parts:obj.hide_render=False
camera.location=B((4.5,2.7,3.8))
camera.rotation_euler=(B((0,1,.1))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.ortho_scale=5
scene.render.resolution_x=1000
scene.render.resolution_y=800
scene.render.filepath=os.path.join(TEMP,'dragonkin-blender-preview.png')
bpy.ops.render.render(write_still=True)
print('DRAGON_EXPORT_COMPLETE',flush=True)
