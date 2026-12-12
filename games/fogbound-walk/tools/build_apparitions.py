"""Procedural apparition meshes. Blender -Y faces camera, +Z is up.

Run with Blender 5.2 --background --factory-startup --python this-file --
    [--actors comma,separated] [--render] [--revision r1]
Pose roots are identity transforms, centred on the replaced runtime plane.
Canonical RGB projection is enabled by default; --projection none gives geometry-only materials.
All source references remain untouched. Editable parts and packed textures stay in the working blend;
runtime meshes are merged by material into the eight per-family GLBs.
"""
import argparse
import json
import math
from pathlib import Path
import random
import sys
import numpy as np

import bpy
from mathutils import Matrix, Vector

GAME = Path(__file__).resolve().parents[1]
WORK = GAME / '.codex/work/apparitions'
OUT = GAME / 'assets/procedural'
ROOTS = []
ACTIVE = None
RNG = random.Random(6719)
PROJECTED_MATERIALS = {}


def material(name, color, roughness=.8, alpha=1):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, alpha)
    b.inputs['Roughness'].default_value = roughness
    b.inputs['Alpha'].default_value = alpha
    m.diffuse_color = (*color, alpha)
    m.use_backface_culling = False
    return m


def pose(name):
    global ACTIVE
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    root['apparition_pose'] = name
    ROOTS.append(root)
    ACTIVE = root
    return root


def mesh(name, verts, faces, mat, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    o = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(o)
    o.parent = ACTIVE
    if mat:
        data.materials.append(mat)
    for p in data.polygons:
        p.use_smooth = smooth
    return o


def ellipsoid(name, loc, scale, mat, rotation=None, rings=20, segments=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    if rotation:
        o.rotation_euler = rotation
    o.parent = ACTIVE
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def tube(name, points, radii, mat, sides=10, aspect=1, cap=True):
    """Connected rings along explicit anatomical/strand centre-lines."""
    verts, faces = [], []
    points = [Vector(p) for p in points]
    if len(points)>=3:
        # Smooth anatomical sections along the whole curve, rather than straight elbow struts.
        controls=points; rs=list(radii); points=[]; radii=[]
        for i in range(len(controls)-1):
            a,b,c,d=controls[max(0,i-1)],controls[i],controls[i+1],controls[min(i+2,len(controls)-1)]
            for step in range(5):
                t=step/5
                points.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t))
                radii.append(rs[i]*(1-t)+rs[i+1]*t)
        points.append(controls[-1]); radii.append(rs[-1])
    for i, p in enumerate(points):
        tangent = (points[min(i + 1, len(points) - 1)] - points[max(0, i - 1)]).normalized()
        axis = tangent.cross(Vector((0, 1, 0)))
        if axis.length < .01:
            axis = tangent.cross(Vector((1, 0, 0)))
        axis.normalize()
        other = tangent.cross(axis).normalized()
        for j in range(sides):
            a = j * math.tau / sides
            v = p + radii[i] * (math.cos(a) * axis + math.sin(a) * aspect * other)
            verts.append(tuple(v))
    for i in range(len(points) - 1):
        for j in range(sides):
            faces.append((i*sides+j, i*sides+(j+1)%sides, (i+1)*sides+(j+1)%sides, (i+1)*sides+j))
    if cap:
        faces.extend([tuple(reversed(range(sides))), tuple((len(points)-1)*sides+j for j in range(sides))])
    return mesh(name, verts, faces, mat)


def surface(name, sections, mat, sides=48, folds=0, phase=0):
    """Closed section shell: each section is (x,y,z,halfwidth,halfdepth)."""
    verts, faces = [], []
    if len(sections)>2:
        controls=sections; sections=[]
        for i in range(len(controls)-1):
            a,b,c,d=controls[max(0,i-1)],controls[i],controls[i+1],controls[min(i+2,len(controls)-1)]
            for step in range(4):
                t=step/4
                row=[.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t) for k in range(5)]
                row[3]=max(.001,row[3]); row[4]=max(.001,row[4])
                sections.append(row)
        sections.append(controls[-1])
    for i, (x, y, z, w, d) in enumerate(sections):
        for j in range(sides):
            a = j * math.tau / sides
            f = 1 + folds * (math.cos(a*11+phase) + .36*math.cos(a*19-i*.18))
            verts.append((x+w*math.cos(a)*f, y+d*math.sin(a)*f, z))
    for i in range(len(sections)-1):
        for j in range(sides):
            faces.append((i*sides+j, i*sides+(j+1)%sides, (i+1)*sides+(j+1)%sides, (i+1)*sides+j))
    faces.extend([tuple(reversed(range(sides))), tuple((len(sections)-1)*sides+j for j in range(sides))])
    return mesh(name, verts, faces, mat)


def anchor(name, loc, rotation=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.parent = ACTIVE
    o.location = loc
    o.rotation_euler = rotation
    return o


def face(name, center, size, skin, hair=None, tilt=0, eyes=True, mouth='closed', bald=False):
    """An oval skull with sculpted cheeks, brow, eye cavities, nose and jaw."""
    x,y,z = center
    w,d,h = size
    before = set(bpy.data.objects)
    verts, faces = [], []
    ns, nr = 48, 36
    for i in range(nr+1):
        lat = math.pi*i/nr
        zz = math.cos(lat)
        for j in range(ns):
            a = math.tau*j/ns
            xx = math.sin(lat)*math.cos(a)
            yy = math.sin(lat)*math.sin(a)
            jaw = 1 - .24*max(0,-zz) - .055*max(0,zz-.5)
            if yy < 0:
                # Depth relief gives actual recessed eye sockets, angular cheeks and a narrow nose.
                eye = sum(math.exp(-((xx-s*.38)/.23)**2-((zz-.12)/.17)**2) for s in (-1,1))
                nose = math.exp(-(xx/.15)**2-((zz+.02)/.30)**2)
                brow = sum(math.exp(-((xx-s*.38)/.3)**2-((zz-.32)/.10)**2) for s in (-1,1))
                cheek = sum(math.exp(-((xx-s*.56)/.24)**2-((zz+.16)/.18)**2) for s in (-1,1))
                tip=math.exp(-(xx/.19)**2-((zz+.20)/.105)**2)
                lips=math.exp(-(xx/.34)**4-((zz+.43)/.08)**2)
                yy += .29*eye - .40*nose - .16*tip - .12*brow - .12*cheek - .055*lips
            verts.append((x+w*xx*jaw,y+d*yy,z+h*zz))
    for i in range(nr):
        for j in range(ns):
            faces.append((i*ns+j,i*ns+(j+1)%ns,(i+1)*ns+(j+1)%ns,(i+1)*ns+j))
    skull=mesh(name+' sculpted skull',verts,[tuple(reversed(f)) for f in faces],skin)
    skull['face_center']=list(center); skull['face_size']=list(size)
    if eyes:
        for s in (-1,1):
            ellipsoid(name+' socket', (x+s*w*.37,y-d*.92,z+h*.11),(w*.25,d*.035,h*.13),DARK)
            ellipsoid(name+' eye', (x+s*w*.37,y-d*.945,z+h*.11),(w*.105,d*.020,h*.045),EYE)
            ellipsoid(name+' pupil', (x+s*w*.37,y-d*.970,z+h*.11),(w*.065,d*.009,h*.041),DARK)
            ellipsoid(name+' eye glint', (x+s*w*.34,y-d*.986,z+h*.135),(w*.014,d*.004,h*.015),GLINT, rings=8,segments=12)
    width = .30 if mouth=='closed' else .48
    ellipsoid(name+' mouth cleft',(x,y-d*1.013,z-h*.425),(w*width,d*.009,h*(.015 if mouth=='closed' else .060)),DARK)
    for s in (-1,1):
        ellipsoid(name+' nostril',(x+s*w*.13,y-d*1.205,z-h*.205),(w*.019,d*.008,h*.008),DARK,rings=8,segments=12)
    tube(name+' lower lip',[(x-w*.25,y-d*.996,z-h*.451),(x,y-d*1.01,z-h*.465),(x+w*.25,y-d*.996,z-h*.451)], [h*.006,h*.008,h*.006],skin,sides=8)
    for s in (-1,1):
        tube(name+' lower eyelid',[(x+s*w*.60,y-d*.86,z+h*.12),(x+s*w*.37,y-d*.98,z+h*.025),(x+s*w*.16,y-d*.95,z+h*.10)], [h*.009]*3,skin,sides=8)
    if hair:
        # Open scalp cap and many individually tapered locks, never a solid face-obscuring shell.
        scalp=[]; sf=[]
        for i in range(13):
            for j in range(41):
                a=math.tau*j/40
                lat=(.76 if math.sin(a)<-.25 else 1.65)*i/12
                scalp.append((x+w*1.04*math.sin(lat)*math.cos(a),y+d*1.05*math.sin(lat)*math.sin(a),z+h*1.04*math.cos(lat)))
        for i in range(12):
            for j in range(40):
                sf.append((i*41+j,i*41+j+1,(i+1)*41+j+1,(i+1)*41+j))
        mesh(name+' scalp',scalp,[tuple(reversed(f)) for f in sf],hair)
        for j in range(10):
            a=math.tau*j/10+.14
            side=math.cos(a)
            front=math.sin(a)
            # Centre part, with face opening slightly right of centre.
            endx = side*w*(1.15+RNG.random()*.15)
            if front < -.25:
                endx = (1 if side>0 else -1)*max(w*.86,abs(endx))
            length=h*(2.3+RNG.random()*.6)
            open_face=any(label in name for label in ('corner woman','jamb peeking face'))
            midx=endx*1.08 if open_face and front<-.25 else side*w*.92
            width_factor=.5 if 'jamb peeking face' in name and front<-.25 else 1
            tube(name+' wet lock',[(x+side*w*.32,y+front*d*.45,z+h*.96),
                (x+midx,y+front*d*1.06,z+h*.45),
                (x+endx,y+front*d*1.04,z-h*.4),
                (x+endx*.92+RNG.uniform(-w*.1,w*.1),y+front*d*.86,z-length)],
                [w*.16*width_factor,w*.28*width_factor,w*.21*width_factor,w*.007],hair,sides=12,aspect=.23)
        for j in range(25):
            side=-1 if j<17 else 1
            offset=RNG.uniform(.71,1.18)*side
            # Breakaway strands irregularly cross the image-left eye only; right socket remains open.
            endx=offset*w
            if j<3 and 'turned' not in name:
                crossing_x=RNG.uniform(-.45,-.08)*w
                if 'jamb peeking face' not in name:
                    endx=crossing_x
            tube(name+' fine irregular strand',[(x+side*w*RNG.uniform(.05,.4),y-d*.48,z+h*.97),
                (x+endx*.7,y-d*1.03,z+h*.48),(x+endx,y-d*1.05,z-h*.35),
                (x+endx+RNG.uniform(-.025,.025),y-d*.85,z-h*RNG.uniform(1.7,2.8))],
                [w*.012,w*.025,w*.018,w*.001],hair,sides=5)
    group = anchor(name+' head pivot',center)
    bpy.context.view_layer.update()
    for o in set(bpy.data.objects)-before:
        if o is not group:
            o.parent=group
            o.matrix_parent_inverse=group.matrix_world.inverted()
    group.rotation_euler.y=tilt
    # Hair roots follow head tilt but all free ends retain gravity in world Z.
    if hair and abs(tilt)>.25:
        bpy.context.view_layer.update()
        for o in group.children:
            if o.type=='MESH' and ('wet lock' in o.name or 'fine irregular strand' in o.name):
                for v in o.data.vertices:
                    world=o.matrix_world@v.co
                    start=z-h if 'jamb peeking face' in name else z
                    below=max(0,(start-world.z)/(h*2.7))
                    world.x=(world.x*(1-below*.70)+(x+(v.co.x-x)*.35)*below*.70)
                    v.co=o.matrix_world.inverted()@world
    return group


def hand(name, wrist, palm, size, skin, direction=(0,0,1), spread=.65, curl=0):
    wrist,palm=Vector(wrist),Vector(palm)
    forward=Vector(direction).normalized()
    side=Vector((1,0,0))
    if abs(forward.dot(side))>.8:
        side=Vector((0,0,1))
    thickness=forward.cross(side).normalized()
    palm_end=palm+forward*size*.30
    tube(name+' palm',[wrist,palm,palm_end],[size*.18,size*.39,size*.34],skin,sides=18,aspect=.38)
    for i in range(4):
        lateral=(i-1.5)*size*.18
        p=palm_end+side*lateral-forward*size*.13
        length=size*(.87 if i in (0,3) else 1.03)
        fan=(i-1.5)*spread*.18
        q=p+forward*length*.45+side*fan*size
        r=p+forward*length*.78+side*fan*size*1.4+thickness*curl*size*.16
        t=p+forward*length*.94+side*fan*size*1.5+thickness*curl*size*.45
        tube(name+' finger '+str(i),[p,q,r,t],[size*.088,size*.074,size*.064,size*.036],skin,sides=10)
        ellipsoid(name+' fingertip pad',t,(size*.040,)*3,skin,rings=8,segments=12)
        ellipsoid(name+' knuckle',q,(size*.073,)*3,skin,rings=8,segments=12)
    p=palm-side*size*.27
    tube(name+' thumb',[p,p-side*size*.35+forward*size*.12,p-side*size*.55+forward*size*.42], [size*.12,size*.10,size*.045],skin,sides=9)


def fuse(name, objects, voxel=.009):
    objects=sorted(objects,key=lambda o:o.name)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.object.join()
    o=bpy.context.object
    o.name=name
    # Remesh voxel size is local. Joining with a scaled foot as active object otherwise
    # makes millimetre voxels and millions of unintended faces.
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    mod=o.modifiers.new('Organic continuous surface','REMESH')
    mod.mode='VOXEL'; mod.voxel_size=voxel; mod.use_smooth_shade=True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mod=o.modifiers.new('Surface relaxation','SMOOTH'); mod.factor=.7; mod.iterations=3
    bpy.ops.object.modifier_apply(modifier=mod.name)
    tris=sum(len(p.vertices)-2 for p in o.data.polygons)
    if tris>18000:
        mod=o.modifiers.new('Game mesh budget','DECIMATE'); mod.ratio=18000/tris
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return o


def woman():
    for near in (False,True):
        pose('woman_near' if near else 'woman_far')
        surface('wet black dress',[(-.01,.04,-.53,.32,.13),(0,.03,-.20,.26,.12),(0,.02,-.05,.17,.08),(0,.01,.03,.075,.07)],HAIR,folds=.045)
        tube('woman neck',[(0,0,-.12),(0,0,.03)],[.065,.055],SKIN,sides=18)
        face('woman',(0,-.02,.16 if not near else .13),(.145,.115,.22),SKIN,HAIR,tilt=.03 if not near else -.12)
        if near:
            tube('forearm to glass',[(-.19,.01,-.43),(-.21,-.19,-.30),(-.20,-.26,-.22)],[.045,.033,.027],SKIN,sides=16)
            hand('raised left palm',(-.20,-.26,-.22),(-.20,-.30,-.13),.150,SKIN,spread=.43)


def forest():
    pose('beast_body')
    before=set(bpy.data.objects)
    tube('concealed curved back',[(-.53,.17,-1.23),(-.48,.18,-.78),(-.48,.17,-.20),(-.52,.15,.25),(-.50,.12,.43),(-.36,.07,.45),(-.29,.05,.40)], [.008,.045,.080,.14,.19,.15,.085],SHADOW,sides=22,aspect=.8)
    tube('long forelimb',[(-.45,.02,.32),(-.36,-.02,.04),(-.25,-.08,-.28),(-.13,-.14,-.38),(-.21,-.19,-.22),(-.34,-.20,-.12)],[.068,.060,.043,.039,.037,.032],SHADOW,sides=18)
    fuse('shadow body',list(set(bpy.data.objects)-before),.012)
    skull=face('long downward skull',(-.29,-.05,.40),(.15,.115,.265),SHADOW,None,tilt=-.10,eyes=False,mouth='grin')
    skull.rotation_euler.x=.16
    # Small white broken grin sits below the animated procedural eyes.
    for j in range(12):
        u=(j-5.5)/5.5
        ellipsoid('grin tooth',(-.29+u*.094,-.169,.285-.025*(1-u*u)),(.005,.002,.004+RNG.random()*.004),TOOTH,rings=8,segments=10)
    anchor('eye_anchor',(-.29,-.172,.40),(.0,.12,0))
    pose('beast_hand')
    hand('stone gripping fingers',(.18,.03,-.13),(.10,-.005,-.05),.19,SHADOW,direction=(-1,0,.22),spread=.6,curl=1)


def figure():
    pose('figure_stand')
    before=set(bpy.data.objects)
    surface('emaciated torso',[(0,.02,-.40,.115,.082),(0,.02,-.30,.175,.105),(0,.02,-.20,.18,.105),(0,.02,-.05,.125,.075),(0,.025,.10,.125,.07),(0,.02,.28,.17,.11),(0,.025,.48,.215,.13),(0,.02,.65,.235,.12),(0,.02,.73,.225,.10),(0,.01,.80,.14,.075),(0,.01,.89,.065,.052)],FLESH,folds=.012)
    for s in (-1,1):
        tube('long leg',[(s*.10,.02,-.28),(s*.115,.02,-.42),(s*.14,.02,-.58),(s*.14,-.015,-.74),(s*.13,-.025,-.80),(s*.12,.02,-.92),(s*.13,.035,-1.08),(s*.13,.02,-1.31)],[.10,.10,.083,.05,.049,.061,.052,.027],FLESH,sides=20)
        ellipsoid('bare foot',(s*.13,-.055,-1.34),(.06,.13,.035),FLESH)
        tube('long arm',[(s*.205,.01,.70),(s*.245,.01,.61),(s*.27,.01,.47),(s*.29,.0,.27),(s*.30,-.015,.19),(s*.32,-.025,.04),(s*.33,-.03,-.22),(s*.33,-.04,-.38)],[.078,.076,.061,.043,.042,.051,.030,.023],FLESH,sides=20)
    fuse('continuous emaciated body',list(set(bpy.data.objects)-before),.009)
    tube('taut neck',[(0,.01,.80),(0,.01,1.00)],[.065,.052],FLESH,sides=16)
    face('bald skull',(0,-.005,1.11),(.116,.10,.205),FLESH,eyes=False,mouth='closed')
    for s in (-1,1):
        for j in range(8):
            z=.65-j*.056
            width=.205-j*.010
            tube('exposed curved rib',[(s*.014,-.105,z-.013),(s*width*.32,-.120,z-.025),(s*width*.68,-.103,z-.012),(s*width*.94,-.048,z+.015),(s*width,.01,z+.025)],[.002,.006,.007,.005,.002],RIB,sides=9)
        tube('clavicle ridge',[(s*.012,-.072,.79),(s*.11,-.086,.735),(s*.20,-.025,.72)],[.010,.018,.006],RIB,sides=9)
        hand('long skeletal hand',(s*.33,-.04,-.38),(s*.33,-.07,-.47),.16,FLESH,direction=(s*.12,0,-1),spread=.22,curl=.6)
    tube('sternum',[(0,-.101,.70),(0,-.112,.41),(0,-.087,.17)],[.012,.013,.008],RIB,sides=8)
    pose('figure_lean')
    surface('concealed shroud',[(-.48,.10,-1.38,.13,.09),(-.46,.1,-.3,.16,.08),(-.43,.08,.51,.15,.09),(-.34,.04,.86,.12,.08)],HAIR,folds=.055)
    leanhead=face('jamb peeking face',(-.40,-.04,.95),(.138,.10,.21),SKIN,HAIR,tilt=.62)
    bpy.context.view_layer.update()
    for o in leanhead.children:
        if o.type=='MESH' and any(t in o.name for t in ('wet lock','fine irregular strand')):
            for v in o.data.vertices:
                world=o.matrix_world@v.co
                world.z-=.45*min(1,max(0,(.80-world.z)/.5))
                v.co=o.matrix_world.inverted()@world
    tube('hanging concealed arm',[(-.38,.10,.65),(-.32,.08,.18),(-.29,.06,-.46),(-.28,.06,-.71)],[.047,.042,.027,.02],FLESH,sides=14)
    hand('hanging long hand',(-.28,.06,-.71),(-.28,.04,-.78),.12,FLESH,direction=(0,0,-1),spread=.35)
    pose('figure_hand')
    hand('jamb gripping hand',(.18,.02,-.10),(.10,-.02,-.02),.15,SKIN,direction=(-1,0,.1),spread=.5,curl=1.5)


def stone_material():
    m=material('weathered carved limestone',(.30,.33,.36),.94)
    nt=m.node_tree; b=nt.nodes.get('Principled BSDF')
    color=nt.nodes.new('ShaderNodeVertexColor'); color.layer_name='Color'
    nt.links.new(color.outputs['Color'],b.inputs['Base Color'])
    return m


def angel():
    stone=stone_material()
    crack=material('limestone recessed fissures',(.052,.060,.068),.95)
    carved_hair=material('darker carved hair',(.19,.21,.23),.95)
    for k in range(4):
        root=pose('angel_'+str(k))
        anatomy=[]
        offset=.08 if k==1 else 0
        surface('heavy bell skirt',[(0,0,-.87,.37,.22),(0,0,-.78,.37,.22),(0,0,-.63,.32,.20),
            (0,0,-.57,.32,.20),(0,0,-.54,.30,.19),(0,0,-.25,.25,.16),(0,0,.01,.17,.12),(0,0,.08,.135,.105)],stone,folds=.065)
        for z,w,d in [(-.60,.317,.196),(-.78,.365,.219)]:
            surface('skirt tier seam',[(0,0,z-.006,w,d),(0,0,z+.006,w*.995,d*.995)],stone,folds=.05)
        body=surface('fitted short sleeve bodice',[(0,0,.04,.14,.105),(0,0,.12,.15,.115),(0,-.005,.22,.185,.135),(0,-.005,.30,.205,.135),(0,0,.36,.225,.115),(0,0,.40,.19,.09),(0,0,.46,.075,.065)],stone,folds=.018)
        anatomy.append(body)
        surface('waist sash',[(0,0,.025,.147,.112),(0,0,.08,.147,.112)],stone)
        for s in (-1,1):
            stride=-.18 if s==1 else .12
            ellipsoid('bare stone foot',(s*.11,-.05+(stride if k==1 else 0),-.955),(.067,.135,.04),stone)
            tube('stone ankle',[(s*.11,stride if k==1 else 0,-.78),(s*.11,stride if k==1 else 0,-.91),(s*.11,-.04+(stride if k==1 else 0),-.95)],[.044,.035,.041],stone,sides=16)
        head=(offset,-.075 if k!=3 else -.14,.65 if k==0 else .69 if k!=3 else .53)
        anatomy.append(tube('carved neck',[(0,0,.42 if k!=3 else .38),(0,-.02,.52 if k!=3 else .46),head],[.065,.055,.060],stone,sides=18))
        hp=face('statue face',head,(.115,.098,.165),stone,None,tilt=(-.12 if k==3 else .05),eyes=False,mouth='open' if k==3 else 'closed')
        hp.rotation_euler.x=.30 if k==0 else .16 if k==3 else .12
        # Carved curls are flattened looping cords rooted to the scalp, not detached balls.
        for j in range(33):
            a=math.tau*j/13
            layer=j//13
            radius=.075 if layer<2 else .035
            cx=head[0]+math.cos(a)*radius; cy=head[1]+math.sin(a)*radius*.85
            z=head[2]+(.075 if layer==0 else .115 if layer==1 else .145)+RNG.uniform(-.01,.012)
            pts=[(cx+.022*math.cos(t),cy+.019*math.sin(t),z+.009*math.sin(t*2)) for t in [i*math.tau/12 for i in range(14)]]
            tube('carved hair curl',pts,[.012]*len(pts),carved_hair,sides=7)
        if k==0:
            arms=[([(-.20,0,.36),(-.25,-.13,.25),(-.20,-.20,.38),(-.045,-.22,.58)],(-.040,-.22,.62)),
                  ([(.20,0,.36),(.25,-.13,.25),(.20,-.20,.38),(.045,-.22,.58)],(.040,-.22,.62))]
        elif k==1:
            arms=[([(-.18,0,.36),(-.22,-.02,.08),(-.18,-.08,-.10)],(-.18,-.08,-.14)),
                  ([(.18,0,.36),(.26,-.12,.12),(.13,-.23,.27)],(.10,-.25,.30))]
        elif k==2:
            arms=[([(-.20,0,.36),(-.24,-.03,.06),(-.25,-.06,-.18)],(-.25,-.06,-.22)),
                  ([(.20,0,.36),(.40,-.01,.36),(.63,-.03,.37)],(.67,-.03,.37))]
        else:
            arms=[([(s*.20,-.02,.34),(s*.21,-.16,.10),(s*.14,-.27,-.12)],(s*.13,-.28,-.17)) for s in (-1,1)]
        for j,(pts,palm) in enumerate(arms):
            rs=[.068,.052,.043,.031] if len(pts)==4 else [.068,.050,.031]
            anatomy.append(tube('stone arm',pts,rs,stone,sides=20))
            direction=(0,0,1) if k==0 else ((1,0,0) if k==2 and j==1 else (0,0,-1))
            hand('stone hand',pts[-1],palm,.095,stone,direction=direction,spread=.25)
            if k==2 and j==1:
                # Fold the non-pointing fingers back into the palm.
                for o in root.children:
                    if o.type=='MESH' and o.name.startswith('stone hand finger') and any('finger '+str(n) in o.name for n in (1,2,3)):
                        for v in o.data.vertices:
                            if v.co.x>.70:
                                v.co.z-=max(0,v.co.x-.70)*1.8
                                v.co.x=.70+(v.co.x-.70)*.2
        joined=fuse('continuous statue shoulders and arms',anatomy,.006)
        if k==3:
            for v in joined.data.vertices:
                world=joined.matrix_world@v.co
                if .20<world.z<.42:
                    world.z-=.04*min(1,(world.z-.20)/.1)
                    v.co=joined.matrix_world.inverted()@world
        # Irregular sparse actual fissure grooves provide durable engine detail.
        for j in range(23):
            z=RNG.uniform(-.72,.35); x=RNG.uniform(-.13,.13)
            depth=.12 if z>.05 else .18
            pts=[(x,-depth-.004,z),(x+.025,-depth-.006,z-.022),(x+.016,-depth-.008,z-.046),(x+.041,-depth-.005,z-.065)]
            tube('carved dark crack',pts,[.0015]*4,crack,sides=4)
        bpy.context.view_layer.update()
        if k in (1,2):
            yaw=Matrix.Rotation(math.radians(70 if k==1 else 25),4,'Z')
            for o in root.children:
                o.matrix_local=yaw@o.matrix_local
        if k==3:
            # Hinge only the upper statue at the waist, retaining the full weighted skirt.
            for o in root.children_recursive:
                if o.type!='MESH':
                    continue
                for v in o.data.vertices:
                    world=o.matrix_world@v.co
                    if world.z>.07:
                        world.y-=math.sin(math.radians(25))*(world.z-.07)
                        world.z=.07+(world.z-.07)*math.cos(math.radians(25))
                        v.co=o.matrix_world.inverted()@world
        if k==1:
            for o in root.children_recursive:
                if o.type=='MESH' and 'skirt' in o.name:
                    for v in o.data.vertices:
                        f=min(1,max(0,(-v.co.z-.30)/.55))
                        v.co.y-=.06*f
                        v.co.z+=.07*f*min(1,max(0,-v.co.y/.22))


def ceiling():
    pose('ceiling_woman')
    before=set(bpy.data.objects)
    surface('folded torso',[(0,.08,.00,.16,.11),(0,.03,.20,.23,.13),(0,.05,.36,.20,.11),(0,.04,.42,.08,.06),(0,.04,.46,.025,.025)],SKIN,folds=.02)
    for s in (-1,1):
        tube('folded thigh and shin',[(s*.13,.13,.07),(s*.32,.16,.25),(s*.47,.14,.30),(s*.49,.10,.24),(s*.46,.05,.04),(s*.40,-.03,-.35),(s*.34,-.07,-.63)], [.095,.096,.088,.075,.070,.06,.04],SKIN,sides=22)
        tube('long bent arm',[(s*.19,-.04,.38),(s*.37,-.10,.32),(s*.55,-.13,.21),(s*.52,-.17,.11),(s*.43,-.21,-.13),(s*.36,-.23,-.46),(s*.34,-.24,-.60)], [.068,.065,.052,.05,.047,.036,.03],SKIN,sides=20)
        ellipsoid('braced foot',(s*.35,-.10,-.66),(.065,.13,.045),SKIN)
    fuse('continuous corner body',list(set(bpy.data.objects)-before),.010)
    face('corner woman',(0,-.11,.26),(.13,.105,.205),SKIN,HAIR,eyes=True)
    # Long hair stays vertical, independent of crouched back and knees.
    for j in range(16):
        x=RNG.uniform(.10,.15)*(-1 if j%2 else 1)
        tube('long hanging hair',[(x,-.15,.42),(x*1.1,-.23,.0),(x*.9,-.21,-.40),(x*.7,-.19,-.70-RNG.random()*.12)], [.010,.017,.010,.001],HAIR,sides=8,aspect=.28)
    for s in (-1,1):
        hand('dangling corner hand',(s*.34,-.24,-.60),(s*.34,-.25,-.65),.115,SKIN,direction=(0,0,-1),spread=.35)


def sob():
    slip=material('grey gathered slip',(.18,.20,.215),.94)
    for turned in (False,True):
        pose('sob_turn' if turned else 'sob_back')
        # The back and seated lower body are exactly the same geometry in both stages.
        surface('pooled slip skirt',[(0,.04,-.48,.38,.24),(0,.03,-.44,.37,.22),(0,.02,-.39,.33,.20),(0,.02,-.30,.29,.16),(0,.015,-.17,.23,.115),(0,.015,-.06,.165,.10)],slip,folds=.075)
        surface('hunched gathered back',[(0,.01,-.30,.21,.115),(0,0,-.08,.19,.10),(0,-.02,.15,.19,.10),(0,-.01,.22,.16,.09)],slip,folds=.035)
        for s in (-1,1):
            ellipsoid('folded knee under slip',(s*.25,.06,-.39),(.125,.10,.065),slip)
            tube('seated bent arm',[(s*.17,-.035,.13),(s*.215,-.04,-.06),(s*.22,-.02,-.19),(s*.22,.02,-.24),(s*.18,.04,-.25)],[.046,.043,.034,.029,.024],SKIN,sides=18)
            hand('hand hidden around knee',(s*.18,.04,-.25),(s*.21,.07,-.29),.062,SKIN,direction=(0,.7,-.3),spread=.18,curl=.8)
            tube('shoulder strap',[(s*.13,-.105,.12),(s*.14,-.07,.23),(s*.14,.06,.15)],[.018,.018,.018],slip,sides=8)
        center=(.11 if turned else .04,-.04,.28)
        if turned:
            face('turned grinning face',center,(.105,.085,.145),SKIN,None,mouth='grin')
            cap=[]; fs=[]
            for i in range(10):
                for j in range(33):
                    a=math.tau*j/32
                    lat=(.65 if math.sin(a)<-.3 else 1.9)*i/9
                    cap.append((center[0]+.108*math.sin(lat)*math.cos(a),center[1]+.088*math.sin(lat)*math.sin(a),center[2]+.148*math.cos(lat)))
            for i in range(9):
                for j in range(32):
                    fs.append((i*33+j,(i+1)*33+j,(i+1)*33+j+1,i*33+j+1))
            mesh('turned head dark scalp',cap,fs,HAIR)
            for side in (-1,1):
                for j in range(7):
                    x=center[0]+side*(.10+j*.004)
                    tube('turned head side hair',[(center[0]+side*.035,.015,.42),(x,.005,.34),(x+side*.01,.01,.17),(x+side*.02,.015,.02-RNG.random()*.06)], [.008,.015,.012,.001],HAIR,sides=7,aspect=.4)
            # Larger whites and rings than a natural human eye, with a thin upward grin.
            for s in (-1,1):
                ellipsoid('wide eye white',(.11+s*.040,-.125,.302),(.028,.009,.027),GLINT)
                ellipsoid('wide eye pupil',(.11+s*.040,-.136,.302),(.010,.002,.015),DARK)
            tube('unnatural wide grin',[(.058,-.118,.226),(.075,-.128,.219),(.11,-.131,.215),(.145,-.128,.219),(.162,-.118,.226)], [.0028]*5,DARK,sides=8)
            tube('thin grin teeth',[(.064,-.127,.224),(.110,-.133,.220),(.156,-.127,.224)],[.0015]*3,TOOTH,sides=6)
            eye=anchor('eye_anchor',(.11,-.141,.302))
            eye.scale=(.55,.55,.55)
        else:
            head=face('back of bowed head',center,(.105,.085,.145),SKIN,HAIR,eyes=False)
            head.rotation_euler.z=math.pi
        for j in range(14):
            x=RNG.uniform(-.12,.12)
            # Back hair remains behind the turned face, exposing both eyes and grin.
            tube('wet hair over back',[(x,.03,.38),(x*1.1,-.025 if turned else -.12,.18),(x*1.2,-.03 if turned else -.12,-.06),(x*1.1,-.02 if turned else -.10,-.14-RNG.random()*.04)], [.008,.011,.007,.001],HAIR,sides=6)


def wraith():
    pose('wraith')
    haze=material('translucent pale blue haze',(.36,.43,.49),.98,.30)
    color=haze.node_tree.nodes.new('ShaderNodeVertexColor'); color.layer_name='Color'
    haze.node_tree.links.new(color.outputs['Color'],haze.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    inner=material('hood interior shadow',(.015,.025,.04),1,.55)
    # Hood is an actual open cowl whose opening faces the player.
    verts=[]; faces=[]
    hood=[(.48,.25),(.64,.22),(.84,.17),(1.02,.14),(1.13,.095),(1.19,.02)]
    for i,(z,width) in enumerate(hood):
        for j in range(33):
            a=-.35+(math.pi+.70)*j/32
            verts.append((math.cos(a)*width+.015*math.sin(z*12),math.sin(a)*width*.9,z+.015*math.sin(a*3)))
    for i in range(len(hood)-1):
        for j in range(32):
            faces.append((i*33+j,i*33+j+1,(i+1)*33+j+1,(i+1)*33+j))
    mesh('open spectral hood',verts,faces,haze)
    ellipsoid('rounded cowl crown',(.015*math.sin(1.19*12),.04,1.175),(.045,.055,.045),haze,rings=12,segments=20)
    ellipsoid('hollow shadow face',(0,.015,.90),(.085,.027,.16),inner)
    # Each free ribbon twists in depth, with negative gaps and a pointed irregular hem.
    for j in range(17):
        a=math.tau*j/17
        x=.24*math.cos(a); y=.13*math.sin(a)
        end=-1.24+RNG.uniform(0,.65)
        start=.60+RNG.uniform(-.15,.24)
        pts=[]
        for i in range(14):
            t=i/13
            z=start*(1-t)+end*t
            cx=x*(1-.25*t)+math.sin(t*6+j)*.15*t + (.10*t if j%4==0 else -.10*t if j%5==0 else 0)
            cy=y+math.sin(t*6+j)*.09
            w=(.060+RNG.random()*.022)*(1-t)**.7
            pts.extend([(cx-w,cy,z),(cx+w,cy+.025*math.sin(t*4),z)])
        fs=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(13)]
        mesh('tapering spectral ribbon',pts,fs,haze)
    for s in (-1,1):
        tube('unravelling shoulder wisp',[(s*.15,.02,.64),(s*.31,.02,.43),(s*(.44 if s<0 else .40),.04,.18),(s*.43,.04,.03)],[.075,.050,.02,.001],haze,sides=8)


def crossers():
    pose('crosser_run')
    before=set(bpy.data.objects)
    tube('pitched spine',[(-.21,.02,-.07),(-.06,.02,.27),(.17,.02,.53),(.33,.0,.62)],[.11,.12,.13,.06],SKIN,sides=18)
    ellipsoid('runner narrow ribcage',(.06,.02,.32),(.12,.10,.245),SKIN,rotation=(0,.50,0))
    ellipsoid('runner pelvis',(-.19,.02,-.035),(.13,.10,.11),SKIN)
    for pts in [
        [(-.20,.02,-.02),(-.46,.01,-.26),(-.50,-.01,-.35),(-.60,-.02,-.72)],
        [(-.16,.06,-.04),(.07,.03,-.28),(.16,.01,-.38),(.38,-.04,-.78)],
        [(.13,0,.46),(.37,-.01,.22),(.64,-.03,.26)],
        [(.06,.08,.40),(-.23,.10,.23),(-.43,.08,.36)]]:
        tube('runner limb',pts,[.075,.052,.045,.025] if len(pts)==4 else [.067,.046,.023],SKIN,sides=18)
    ellipsoid('trailing runner foot',(-.64,-.02,-.75),(.13,.052,.035),SKIN)
    ellipsoid('leading runner foot',(.42,-.04,-.79),(.13,.052,.035),SKIN)
    fuse('continuous loping runner',list(set(bpy.data.objects)-before),.011)
    h=face('runner head',(.35,-.01,.62),(.10,.09,.15),SKIN,None,eyes=False)
    h.rotation_euler.z=math.pi/2
    hand('reaching runner hand',(.64,-.03,.26),(.69,-.03,.27),.08,SKIN,direction=(1,0,0),spread=.3)
    hand('rear runner hand',(-.43,.08,.36),(-.47,.08,.38),.075,SKIN,direction=(-1,0,.3),spread=.25)
    for j in range(13):
        offset=RNG.uniform(-.075,.075)
        tube('swept runner hair',[(.39,offset,.71),(.28,offset*.9,.77),(.07,offset*1.1,.71),(-.14-RNG.random()*.1,offset*1.2,.62+RNG.random()*.08)],[.012,.025,.018,.001],HAIR,sides=8,aspect=.35)
    pose('crosser_low')
    before=set(bpy.data.objects)
    tube('low horizontal spine',[(-.60,.02,.06),(-.35,.02,.07),(-.20,.02,.09),(.04,.02,.07),(.22,.02,.06),(.50,-.01,-.02)],[.075,.10,.105,.10,.105,.045],SKIN,sides=20,aspect=1.15)
    ellipsoid('low crouched hip',(-.40,.035,.075),(.17,.11,.09),SKIN)
    ellipsoid('low hunched shoulder',(.20,.025,.085),(.18,.12,.12),SKIN)
    for pts in [
        [(-.50,.02,.06),(-.63,.0,.20),(-.75,-.02,-.17)],
        [(-.42,.09,.07),(-.48,.12,-.07),(-.68,.09,-.17)],
        [(.24,.00,.05),(.39,-.06,.18),(.63,-.08,-.15)],
        [(.31,.09,.04),(.49,.12,-.06),(.73,.09,-.17)]]:
        tube('quadruped bent limb',pts,[.045,.037,.018],SKIN,sides=14)
    fuse('continuous low crosser',list(set(bpy.data.objects)-before),.007)
    h=face('elongated low head',(.60,-.04,-.005),(.12,.07,.085),SKIN,None,eyes=False)
    h.rotation_euler.y=-.6
    for s in (-1,1):
        hand('low reaching fingers',(.63,s*.06,-.15),(.70,s*.06,-.16),.075,SKIN,direction=(1,0,.1),spread=.25)
        ellipsoid('low hind foot',(-.73,s*.07,-.18),(.12,.045,.025),SKIN)
    pose('crosser_window')
    surface('narrow passing shoulders',[(0,.045,-.49,.22,.065),(0,.035,-.16,.22,.06),(0,.02,.04,.15,.055),(0,.01,.10,.055,.045)],SKIN)
    face('passing pale face',(0,-.015,.255),(.107,.075,.17),SKIN,None,eyes=False,mouth='open')
    for s in (-1,1):
        ellipsoid('deep eye slit',(s*.042,-.075,.28),(.033,.014,.014),DARK)
    # Short swept-back scalp locks, scalp-rooted and tapered.
    cap=[]; fs=[]
    for i in range(10):
        for j in range(33):
            a=math.tau*j/32
            lat=(.90 if math.sin(a)<-.3 else 1.65)*i/9
            cap.append((.109*math.sin(lat)*math.cos(a),-.015+.078*math.sin(lat)*math.sin(a),.30+.13*math.cos(lat)))
    for i in range(9):
        for j in range(32):
            fs.append((i*33+j,(i+1)*33+j,(i+1)*33+j+1,i*33+j+1))
    mesh('short swept scalp',cap,fs,HAIR)
    for j in range(24):
        a=math.tau*j/24
        tube('swept short hair',[(.095*math.cos(a),.068*math.sin(a),.385),(.082*math.cos(a),.04+.06*math.sin(a),.43),(.035*math.cos(a),.10,.35)],[.010,.014,.001],HAIR,sides=6)


def aim(o, at):
    o.rotation_euler = (Vector(at)-o.location).to_track_quat('-Z', 'Y').to_euler()


def project_likeness(root, run):
    """Region-specific opaque RGB detail. Real mesh silhouettes, neutral backs, canonical pose sources."""
    dims={'woman_far':(.62,.99),'woman_near':(.62,.99),'angel_0':(.9,2),'angel_1':(.9,2),'angel_2':(.9,2),'angel_3':(.9,2),
        'figure_stand':(1.4,2.8),'figure_lean':(1.4,2.8),'beast_body':(1.3,2.6),'ceiling_woman':(2,2),
        'sob_back':(1,1),'sob_turn':(1,1),'crosser_window':(.5,1)}
    name=root.name
    if name not in dims:
        return
    run.mkdir(parents=True,exist_ok=True)
    bpy.context.view_layer.update()
    landmarks={'woman_far':(.008,.110,-.049,.041),'woman_near':(.025,.091,-.071,.060),
        'angel_3':(0,.555,.472,.031),'sob_turn':(.048,.22,.145,.030),
        'ceiling_woman':(0,.49,.34,.078),'crosser_window':(.055,.165,.075,.037),'figure_stand':(0,.97,.87,.043)}
    removable=(' socket',' eye',' pupil',' glint','nostril','lower lip','lower eyelid','mouth cleft','wide eye','grin tooth','grin teeth','unnatural wide grin')
    for o in list(root.children_recursive):
        if o.type=='MESH' and any(t in o.name for t in removable):
            bpy.data.objects.remove(o,do_unlink=True)
    for o in list(root.children_recursive):
        if o.type!='MESH':
            continue
        data=o.data; face_data=o.get('face_center')
        hair=any(m and 'hair' in m.name for m in data.materials)
        hand=any(t in o.name for t in ('hand','palm','finger','forearm'))
        palm=name=='woman_near' and o.name.split('.')[0].endswith(' palm')
        if hair or 'hair curl' in o.name or 'crack' in o.name or o.name.startswith('taut neck'):
            continue
        if hand and not palm:
            continue
        if not face_data and name in ('beast_body','figure_lean','crosser_window'):
            continue
        if name.startswith('woman_') and not (face_data or palm):
            continue
        if name=='sob_back' and face_data:
            continue
        skirt=name.startswith('angel_') and any(t in o.name for t in ('skirt','waist sash'))
        patch=name=='ceiling_woman' and not face_data
        source_name='angel_0' if skirt else 'angel_3' if name.startswith('angel_') else 'sob_back' if name.startswith('sob_') and not face_data else name
        first=source_name.startswith(('woman_','figure_','beast_'))
        folder='apparitions' if first else 'round2'
        version='refmatch' if source_name in ('figure_stand','crosser_window') else 'refmatch2'
        source=bpy.data.images.load(str(GAME/f'assets/{version}/{folder}/{source_name}.png'),check_existing=True)
        sw,sh=source.size
        sample=np.array(source.pixels[:],dtype=np.float32).reshape((sh,sw,4))
        if patch:
            sample=sample[int(sh*.40):int(sh*.49),int(sw*.21):int(sw*.29),:].copy()
            sh,sw=sample.shape[:2]
        width,height=dims[name]
        uv=data.uv_layers.new(name='ReferenceProjection')
        for poly in data.polygons:
            front=(poly.normal.y if face_data or name.startswith('angel_') else (o.matrix_world.to_3x3()@poly.normal).normalized().y)<-.12
            for li in poly.loop_indices:
                co=data.vertices[data.loops[li].vertex_index].co; world=o.matrix_world@co
                xx,zz=world.x,world.z
                if face_data and source_name in landmarks:
                    cx,cy,cz=face_data; fw,fd,fh=o['face_size']; ex,ez,mz,eh=landmarks[source_name]
                    xx=ex+(co.x-cx)*eh/(fw*.37)
                    zz=ez+(co.z-(cz+fh*.11))*(mz-ez)/(-.535*fh)
                elif face_data and name=='figure_lean':
                    cx,cy,cz=face_data; fw,fd,fh=o['face_size']; dx=co.x-cx; dz=co.z-(cz+fh*.11)
                    xx=-.388+1.39*dx+.732*dz; zz=.968-1.08*dx+1.679*dz
                elif palm:
                    xx=width*(.32+.10*max(-1,min(1,(world.x+.20)/.12))-.5)
                    zz=height*(.13+.05*max(-1,min(1,(world.z+.13)/.20))-.5)
                elif name.startswith('angel_'):
                    xx,zz=co.x,co.z
                    if skirt:
                        zz=.10+(co.z-.04)*.945
                    elif abs(co.x)<.18 and .04<co.z<.40:
                        zz=.085+.875*co.z
                    else:
                        # Continuous stone/skin region, no photographed limb silhouettes.
                        xx=width*(.24+.025*math.sin(co.x*5+co.z*3)-.5)
                        zz=height*(.61+.045*math.sin(co.z*6)-.5)
                if patch:
                    u=(.5+.4*math.sin(world.x*3+world.z*2))*sw/(sw+16)
                    v=.5+.4*math.sin(world.z*7)
                elif front:
                    u=min(1,max(0,xx/width+.5))*sw/(sw+16); v=min(1,max(0,zz/height+.5))
                else:
                    u=(sw+8)/(sw+16); v=.5
                uv.data[li].uv=(u,v)
        for slot in o.material_slots:
            original=slot.material
            if not original:
                continue
            shared='ceiling_skin_patch' if patch else 'angel_shared_skirt' if skirt else 'angel_canonical' if name.startswith('angel_') else 'sob_shared_body' if name.startswith('sob_') and not face_data else name
            key=shared+' '+original.name
            if key not in PROJECTED_MATERIALS:
                neutral=np.array(original.diffuse_color[:3],dtype=np.float32)
                neutral=np.where(neutral<=.0031308,12.92*neutral,1.055*np.power(neutral,1/2.4)-.055)
                cover=np.clip((sample[:,:,3:4]-.70)/.25,0,1)
                rgb=np.power(np.clip(sample[:,:,:3],0,1),.85)
                if name.startswith('woman_') or (name in ('sob_turn','ceiling_woman') and face_data):
                    # Pale cheek/forehead slivers must survive the actual dark window lighting;
                    # retain near-black sockets, mouth and photographic hair.
                    lift=np.clip((rgb.mean(axis=2,keepdims=True)-.06)/.12,0,1)
                    lifted=np.clip(.14+.8*np.power(rgb,.55),0,.90)
                    rgb=rgb*(1-lift)+lifted*lift
                if patch:
                    rgb=np.clip(neutral+.55*(rgb-rgb.mean(axis=(0,1))),0,1); cover=np.ones_like(cover)
                elif source_name=='angel_3':
                    ax=(np.arange(sw)+.5)/sw; ay=(np.arange(sh)+.5)/sh
                    weight=np.clip(1-((ax[None,:]-.50)/.13)**2-((ay[:,None]-.76)/.12)**2,0,1)[:,:,None]
                    rgb=np.clip(rgb*(1+.8*weight*(rgb.mean(axis=2,keepdims=True)>.055)),0,1)
                pixels=np.ones((sh,sw+16,4),dtype=np.float32); pixels[:,:,:3]=neutral; pixels[:,:sw,:3]=rgb*cover+neutral*(1-cover)
                img=bpy.data.images.new(key+' RGB',width=sw+16,height=sh,alpha=False)
                img.colorspace_settings.name='sRGB'; img.pixels.foreach_set(pixels.reshape(-1)); img.update()
                img.filepath_raw=str(run/(key.replace(' ','-')+'.png')); img.file_format='PNG'; img.save(); img.pack()
                m=material('projected '+key,(1,1,1),original.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value)
                tex=m.node_tree.nodes.new('ShaderNodeTexImage'); tex.image=img
                coord=m.node_tree.nodes.new('ShaderNodeUVMap'); coord.uv_map=uv.name
                m.node_tree.links.new(coord.outputs['UV'],tex.inputs['Vector']); m.node_tree.links.new(tex.outputs['Color'],m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
                PROJECTED_MATERIALS[key]=m
            slot.material=PROJECTED_MATERIALS[key]


def export_meshes(roots):
    """Join runtime geometry by material; preserve all editable source parts in the .blend."""
    temporary=[]
    for root in roots:
        groups={}
        for o in root.children_recursive:
            if o.type!='MESH':
                continue
            for p in o.data.polygons:
                mat=o.data.materials[p.material_index]
                groups.setdefault(mat,[]).append((o,p))
        for mat,polys in groups.items():
            verts=[]; faces=[]; colors=[]; texcoords=[]; vertexmap={}
            for o,p in polys:
                uv=o.data.uv_layers.active
                attr=o.data.color_attributes.get('Color')
                indices=[]
                for li in p.loop_indices:
                    vi=o.data.loops[li].vertex_index
                    key=(o.name,vi)
                    if key not in vertexmap:
                        vertexmap[key]=len(verts)
                        verts.append(tuple(o.matrix_world@o.data.vertices[vi].co))
                    indices.append(vertexmap[key])
                    colors.append(tuple(attr.data[li].color) if attr and attr.domain=='CORNER' else (1,1,1,1))
                    texcoords.append(tuple(uv.data[li].uv) if uv else (0,0))
                faces.append(tuple(indices))
            obj=mesh(root.name+'__'+mat.name,verts,faces,mat)
            obj.parent=root
            col=obj.data.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
            uv=obj.data.uv_layers.new(name='ReferenceProjection')
            for i,loop in enumerate(obj.data.loops):
                col.data[i].color=colors[i]
                uv.data[i].uv=texcoords[i]
            temporary.append(obj)
    return temporary


def stage():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 12
    sc.cycles.use_denoising = True
    sc.render.resolution_x = 480
    sc.render.resolution_y = 600
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.world.color = (.055, .065, .085)
    sc.view_settings.view_transform = 'AgX'
    for name, pos, energy, size, color in [
        ('NeutralKey', (-3,-4,5), 650, 5, (.74,.83,1)),
        ('NeutralFill', (3,1,3), 280, 4, (.55,.67,1)),
    ]:
        d = bpy.data.lights.new(name, 'AREA')
        d.energy, d.shape, d.size, d.color = energy, 'DISK', size, color
        o = bpy.data.objects.new(name, d)
        sc.collection.objects.link(o)
        o.location = pos
        aim(o, (0,0,0))
    d = bpy.data.cameras.new('ReviewCamera')
    d.type = 'ORTHO'
    cam = bpy.data.objects.new('ReviewCamera', d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    return sc, cam


def export_and_render(args):
    OUT.mkdir(parents=True, exist_ok=True)
    run = WORK / args.revision
    run.mkdir(parents=True, exist_ok=True)
    # Exportable per-corner stone stains, rather than unsupported Blender procedural shader nodes.
    for root in ROOTS:
        for o in root.children_recursive:
            if o.type!='MESH' or not any(m and m.name.startswith('weathered carved') for m in o.data.materials):
                continue
            colors=o.data.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
            for loop in o.data.loops:
                v=o.matrix_world@o.data.vertices[loop.vertex_index].co
                noise=.5+.24*math.sin(v.x*42+math.sin(v.z*35))*math.sin(v.z*47+v.y*17)+.13*math.sin(v.x*119+v.y*103+v.z*79)
                value=.19+.20*noise
                colors.data[loop.index].color=(value*.91,value*.96,value,1)
    bpy.context.view_layer.update()
    temporary=export_meshes(ROOTS)
    bpy.ops.object.select_all(action='DESELECT')
    for root in ROOTS:
        root.select_set(True)
    for o in temporary:
        o.select_set(True)
    for root in ROOTS:
        for o in root.children_recursive:
            if o.type=='EMPTY' and o.name.startswith('eye_anchor'):
                o.select_set(True)
    filename = run / 'apparitions.glb'
    bpy.ops.export_scene.gltf(filepath=str(filename), export_format='GLB', use_selection=True,
        export_yup=True, export_apply=True, export_extras=True, export_animations=False)
    families = {'window-woman':['woman_far','woman_near'], 'forest-shadow':['beast_body','beast_hand'],
        'distant-figure':['figure_lean','figure_stand','figure_hand'], 'angel':['angel_0','angel_1','angel_2','angel_3'],
        'ceiling':['ceiling_woman'], 'sob':['sob_back','sob_turn'], 'wraith':['wraith'],
        'crosser':['crosser_run','crosser_low','crosser_window']}
    for family, names in families.items():
        selected=[r for r in ROOTS if r.name in names]
        if not selected:
            continue
        # Blender object names are scene-unique; each separate game pack needs the exact anchor name.
        eye_anchors=[o for r in ROOTS for o in r.children_recursive if o.type=='EMPTY' and o.name.startswith('eye_anchor')]
        for o in eye_anchors:
            o.name='eye_anchor_unused'
        for r in selected:
            for o in r.children_recursive:
                if o in eye_anchors:
                    o.name='eye_anchor'
        bpy.ops.object.select_all(action='DESELECT')
        for root in selected:
            root.select_set(True)
            for o in root.children_recursive:
                if o in temporary or (o.type=='EMPTY' and o.name.startswith('eye_anchor')):
                    o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=str(OUT/f'{family}.glb'),export_format='GLB',use_selection=True,
            export_yup=True,export_apply=True,export_extras=True,export_animations=False)
    for o in temporary:
        data=o.data
        bpy.data.objects.remove(o,do_unlink=True)
        bpy.data.meshes.remove(data)
    sc, cam = stage()
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(run / 'apparitions.blend'))
    report = {}
    for root in ROOTS:
        meshes = [o for o in root.children_recursive if o.type == 'MESH']
        pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
        report[root.name] = {'meshes': len(meshes), 'triangles': sum(len(p.vertices)-2 for o in meshes for p in o.data.polygons),
            'bounds_blender': [[min(v[k] for v in pts) for k in range(3)], [max(v[k] for v in pts) for k in range(3)]]}
        if not args.render:
            continue
        if args.render_poses and root.name not in args.render_poses.split(','):
            continue
        for other in ROOTS:
            for o in other.children_recursive:
                o.hide_render = other is not root
        lo, hi = report[root.name]['bounds_blender']
        mid = Vector([(a+b)/2 for a,b in zip(lo,hi)])
        size = max(hi[2]-lo[2], (hi[0]-lo[0])*1.25) * 1.18
        cam.data.ortho_scale = size
        for label, direction in [('front',(0,-6,0)), ('threequarter',(3,-6,.8))]:
            cam.location = mid + Vector(direction)
            aim(cam, mid)
            sc.render.filepath = str(run / f'{root.name}-{label}.png')
            bpy.ops.render.render(write_still=True)
    (run / 'geometry.json').write_text(json.dumps(report, indent=2))
    print('APPARITIONS_DELIVERED', filename, json.dumps(report))


def main():
    global SKIN, HAIR, DARK, EYE, GLINT, SHADOW, TOOTH, FLESH, RIB
    p = argparse.ArgumentParser()
    p.add_argument('--actors', default='')
    p.add_argument('--render', action='store_true')
    p.add_argument('--revision', default='r1')
    p.add_argument('--projection', default='all')
    p.add_argument('--render-poses', default='')
    args = p.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    SKIN=material('cold pale skin',(.36,.39,.43),.67)
    HAIR=material('wet near-black hair',(.018,.024,.030),.47)
    DARK=material('recess shadow',(.004,.006,.008),.8)
    EYE=material('cold grey iris',(.28,.35,.40),.28)
    GLINT=material('small cold eye reflection',(.68,.77,.82),.2)
    SHADOW=material('charcoal shadow flesh',(.038,.048,.057),.57)
    TOOTH=material('restrained broken teeth',(.15,.18,.20),.72)
    FLESH=material('charcoal emaciated flesh',(.045,.056,.065),.62)
    RIB=material('rib plane highlights',(.065,.078,.088),.62)
    builders={'woman':woman,'forest':forest,'figure':figure,'angel':angel,'ceiling':ceiling,'sob':sob,'wraith':wraith,'crossers':crossers}
    wanted=args.actors.split(',') if args.actors else builders.keys()
    for name in wanted:
        builders[name]()
    for root in ROOTS:
        if root.name!='wraith':
            continue
        for o in root.children_recursive:
            if o.type!='MESH' or not any(m and m.name.startswith('translucent') for m in o.data.materials):
                continue
            colors=o.data.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
            minz=min(v.co.z for v in o.data.vertices)
            for loop in o.data.loops:
                z=o.data.vertices[loop.vertex_index].co.z
                alpha=min(1,max(.02,(z-minz)/.36)) if 'ribbon' in o.name or 'wisp' in o.name else 1
                colors.data[loop.index].color=(.36,.43,.49,alpha)
    # Window recesses need shallow real volumes. Preserve projected X/Z silhouettes and identity pose roots.
    bpy.context.view_layer.update()
    for root in ROOTS:
        factor=.46 if root.name.startswith('woman_') else .58 if root.name.startswith('sob_') else .65 if root.name=='crosser_window' else 1
        if factor!=1:
            squeeze=Matrix.Diagonal((1,factor,1,1))
            for child in root.children:
                child.matrix_local=squeeze@child.matrix_local
    bpy.context.view_layer.update()
    for root in ROOTS:
        if args.projection=='all' or root.name in args.projection.split(','):
            project_likeness(root,WORK/args.revision/'textures')
    if not ROOTS:
        print('Plumbing ready; no actor spec implemented.')
        return
    export_and_render(args)


if __name__ == '__main__':
    main()
