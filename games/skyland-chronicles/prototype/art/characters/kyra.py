"""Kyra Zorantis. Build with Blender 5.3 in background with MPFB installed.
The semantic authoring frame is X right, Y up, forward -Z. Export is glTF Y-up.
"""
import bpy, math, os, json, sys
from mathutils import Vector
from math import sin, cos, pi

SOURCE=os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode=True
sys.path.insert(0,SOURCE)

# The game master is edited in Blender. Generate a fresh foundation in a
# separate directory so this historical builder cannot replace sculpted work.
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if len(args)!=1:
    raise SystemExit('Pass an empty output directory after -- to generate a Kyra foundation.')
OUT=os.path.realpath(args[0])
if OUT==os.path.realpath(SOURCE) or any(os.path.exists(os.path.join(OUT,name)) for name in ('kyra.blend','kyra.glb')):
    raise SystemExit('Choose a staging directory without Kyra assets.')
os.makedirs(OUT,exist_ok=True)
from kyra_anatomy import retarget, skin_and_tailoring
from kyra_motion import coat_bones, riding_coat, animate
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.unit_settings.system='METRIC'
def xyz(p): return (p[0],-p[2],p[1])
def semantic(p): return (p[0],p[2],-p[1])
def material(name,color,metal=0,rough=.6):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*color,1)
    b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough
    return m
skin=material('Sunlit skin',(.76,.42,.26),0,.76)
rose=material('Upper lip',(.405,.082,.068),0,.63)
pupil=material('pupil and lashes',(.018,.012,.027),0,.4)
navy=material('midnight indigo enamel',(.056,.035,.19),.075,.72)
navy_hi=material('violet blue bevel',(.075,.052,.21),.11,.64)
gold=material('warm brushed gold',(.91,.42,.072),.34,.40)
wine=material('mulberry sleeves',(.232,.02,.119),0,.64)
leather=material('aubergine leather',(.061,.030,.091),.03,.55)
strap=material('oxblood straps',(.179,.067,.058),0,.55)
plum=material('raspberry coat',(.145,.012,.065),0,.65)
lining=material('silk coat lining',(.48,.025,.20),0,.48)
gown=material('plum velvet',(.16,.040,.095),0,.88)
gown_hi=material('plum satin piping',(.245,.071,.15),0,.6)
binding_gold=material('fine brushed corset gold',(.67,.34,.075),.55,.48)
neckline_satin=material('plum neckline satin',(.245,.071,.15),0,.38)
hair=material('deep violet hair',(.077,.006,.109),0,.52)
hair_hi=material('mulberry hair sheen',(.176,.01,.147),0,.45)
hair_edge=material('raspberry hair ribbons',(.359,.028,.228),0,.49)
steel=material('pale enchanted steel',(.34,.14,.67),.4,.4)
steel.node_tree.nodes.get('Principled BSDF').inputs['Emission Color'].default_value=(.24,.05,.55,1)
steel.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=.5
crystal=material('violet crystal',(.36,.03,.77),.25,.25)
crystal.node_tree.nodes.get('Principled BSDF').inputs['Emission Color'].default_value=(.24,.015,.7,1)
crystal.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=.6

# Named anatomical joints share the measured gameplay rig's rest frame.
joints={'hip':((0,.927,0),None),'spine':((0,.927,0),'hip'),'head':((0,1.467,0),'spine')}
for s,label in [(1,'R'),(-1,'L')]:
    joints.update({f'thigh_{label}':((s*.087,.835,0),'hip'),f'shin_{label}':((s*.087,.44,0),f'thigh_{label}'),f'foot_{label}':((s*.087,.085,-.005),f'shin_{label}'),f'upper_{label}':((s*.178,1.341,0),'spine'),f'fore_{label}':((s*.178,1.089,0),f'upper_{label}'),f'hand_{label}':((s*.178,.852,0),f'fore_{label}')})
    joints['mantle_'+label]=((s*.178,1.341,0),'spine')
fit=retarget(joints)
joints['braidRoot']=((-.022,1.528,.124),'head')
for i in range(6):joints[f'braid_{i}']=((-.022,1.528-i*.065,.135+i*.008),'braidRoot' if i==0 else f'braid_{i-1}')
coat_bones(joints)
arm_data=bpy.data.armatures.new('Kyra anatomical rig');rig=bpy.data.objects.new('KyraRig',arm_data);bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
for name,(p,parent) in joints.items():
    b=arm_data.edit_bones.new(name);b.head=xyz(p);b.tail=Vector(xyz(p))+Vector((0,0,.065))
    if parent:b.parent=arm_data.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT');rig.select_set(False)

def skin_to(obj,weights):
    for v in obj.data.vertices:
        w=weights(semantic(v.co)) if callable(weights) else {weights:1}
        for bone,value in w.items():
            if value>.0001:
                g=obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone);g.add([v.index],value,'REPLACE')
    mod=obj.modifiers.new('Anatomical deformation','ARMATURE');mod.object=rig;obj.parent=rig
    return obj
def blend(y,high,low,at,span=.075):
    t=max(0,min(1,(y-at)/span+.5));return {high:t,low:1-t}
def mesh(name,verts,faces,mat,bone=None,sub=0,solid=0):
    data=bpy.data.meshes.new(name);data.from_pydata([xyz(v) for v in verts],[],faces);data.update()
    o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);o.data.materials.append(mat)
    for p in data.polygons:p.use_smooth=True
    bpy.context.view_layer.objects.active=o;o.select_set(True)
    if sub:
        m=o.modifiers.new('Sculpted surface','SUBSURF');m.levels=sub;m.render_levels=sub;bpy.ops.object.modifier_apply(modifier=m.name)
    if solid:
        m=o.modifiers.new('Tailored thickness','SOLIDIFY');m.thickness=solid;m.offset=0;bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False)
    if bone:skin_to(o,bone)
    return o
def ellipsoid(name,p,scale,mat,bone=None,seg=24,rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=rings,location=xyz(p))
    o=bpy.context.object;o.name=name;o.scale=(scale[0],scale[2],scale[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    # Bake coordinates into mesh so all skinning is authored in the same frame.
    o.data.transform(o.matrix_world);o.matrix_world.identity();o.data.materials.append(mat)
    for f in o.data.polygons:f.use_smooth=True
    o.select_set(False)
    if bone:skin_to(o,bone)
    return o
def loft(name,rings,mat,bone=None,n=28,sub=1,closed=True):
    verts=[];faces=[]
    for y,rx,rz,cx,cz in rings:
        for i in range(n):a=2*pi*i/n;verts.append((cx+rx*sin(a),y,cz-rz*cos(a)))
    for r in range(len(rings)-1):
        for i in range(n):a=r*n+i;b=r*n+(i+1)%n;faces.append((a,b,b+n,a+n))
    if closed:faces.extend([tuple(reversed(range(n))),tuple((len(rings)-1)*n+i for i in range(n))])
    return mesh(name,verts,faces,mat,bone,sub)
def curve(name,points,radius,mat,bone=None,radii=None,res=3):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.resolution_u=res;cu.bevel_depth=radius;cu.bevel_resolution=3
    sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(points)-1)
    for i,(p,b) in enumerate(zip(points,sp.bezier_points)):
        b.co=xyz(p);b.handle_left_type='AUTO';b.handle_right_type='AUTO';b.radius=radii[i] if radii else 1
    o=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(o);o.data.materials.append(mat)
    bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o=bpy.context.object;o.select_set(False)
    if bone:skin_to(o,bone)
    return o
def box(name,p,scale,mat,bone=None,bevel=.008):
    bpy.ops.mesh.primitive_cube_add(size=1,location=xyz(p));o=bpy.context.object;o.name=name;o.scale=(scale[0],scale[2],scale[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        m=o.modifiers.new('Polished edge','BEVEL');m.width=bevel;m.segments=3;bpy.ops.object.modifier_apply(modifier=m.name)
    o.data.transform(o.matrix_world);o.matrix_world.identity();o.data.materials.append(mat)
    for p in o.data.polygons:p.use_smooth=True
    o.select_set(False)
    if bone:skin_to(o,bone)
    return o

body,anatomy=skin_and_tailoring(fit,rig,mesh,material,curve,blend,
    (skin,wine,leather,navy,binding_gold,gown,plum,gown_hi,rose,pupil,hair))
# Armor curves are directed by a few large planes. Each pauldron overlaps
# the anatomical sleeve and the thick welt is part of the same rigid shell.
for s,label in [(1,'R'),(-1,'L')]:
    x=s*.178
    mantle='mantle_'+label
    rim=[(.109,-.073),(.168,-.09),(.229,-.072),(.248,0),(.229,.072),(.168,.09),(.109,.073),(.102,0)]
    plate_v=[];plate_f=[]
    for layer in range(4):
        t=[0,.151,.93,1][layer]
        for j,(xx,zz) in enumerate(rim):
            u=.18+(xx-.18)*(1-t*.27)-.011*t
            top=[1.421,1.413,1.407,1.409,1.407,1.413,1.421,1.429][j]
            low=[1.334,1.30,1.306,1.307,1.306,1.3,1.334,1.335][j]
            plate_v.append((s*u,low+(top-low)*t,zz*(1-.38*t)))
    for i in range(3):
        for j in range(8):
            a=i*8+j;b=i*8+(j+1)%8
            plate_f.append((a,a+8,b+8,b))
    plate_f.extend([(24,25,26,27,28,29,30,31)[::-1],tuple(range(8))])
    if s<0:plate_f=[p[::-1] for p in plate_f]
    p=mesh('Normal_Spaulder',plate_v,plate_f,navy,mantle)
    p.data.materials.append(gold);p.data.materials.append(navy_hi)
    for face in p.data.polygons:
        face.use_smooth=False
        face.material_index=1 if face.index<8 else 2 if 16<=face.index<=24 else 0
    def band(name,rings,mat,bone,n=10):
        o=loft(name,rings,mat,bone,n,0)
        for f in o.data.polygons:f.use_smooth=False
    band('Normal_Vambrace',[(.845,.034,.032,x,0),(.91,.037,.036,x,0),(1.008,.052,.054,x,.002),(1.042,.057,.058,x,.003)],leather,'fore_'+label)
    band('Normal_Gilt_welt',[(1.033,.056,.058,x,.003),(1.059,.061,.061,x,.004)],gold,'fore_'+label)
    band('Normal_Wrist',[(.825,.032,.031,x,0),(.851,.03,.032,x,0),(.863,.03,.029,x,0)],navy_hi,'hand_'+label)
    xx=s*.087
    def bootweight(p,label=label):return blend(p[1],f'shin_{label}',f'foot_{label}',.115,.07)
    band('Common_Boot',[(.018,.053,.111,xx,-.052),(.043,.052,.11,xx,-.052),(.062,.047,.085,xx,-.04),(.093,.037,.047,xx,-.007),(.15,.037,.041,xx,.002),(.25,.054,.056,xx,.011),(.32,.063,.065,xx,.013),(.357,.061,.059,xx,.009)],leather,bootweight,12)
    band('Normal_Boot_cuff',[(.331,.068,.071,xx,.011),(.364,.067,.067,xx,.01)],strap,'shin_'+label)
    band('Normal_Boot_buckle',[(.122,.044,.047,xx,.001),(.147,.044,.047,xx,.001)],strap,'shin_'+label)
    band('Normal_Thigh_strap',[(.614,.079,.084,s*.082,-.022),(.648,.08,.086,s*.082,-.022)],strap,'thigh_'+label,14)
    band('Common_Sole',[(.002,.055,.064,xx,-.10),(.022,.055,.067,xx,-.10)],leather,'foot_'+label,12)
    box('Common_Heel',(xx,.023,.027),(.072,.046,.054),leather,'foot_'+label,.004)
    # A stud and articulated diamond drop sit behind the cheek.
    curve('Common_Earring',[(s*.079,1.542,-.006),(s*.084,1.528,-.006),(s*.079,1.52,-.006),(s*.074,1.528,-.006),(s*.079,1.542,-.006)],.0019,gold,'head',res=1)

# A stiff back yoke runs out beneath the pauldron. It bridges the shoulder
# blades without taking the moving upper-arm weights into the spine.
for side,label in [(1,'R'),(-1,'L')]:
    rows=[
        [(0,1.29,.129),(.058,1.29,.124),(.107,1.29,.089),(.145,1.29,.065),(.164,1.291,.021)],
        [(0,1.345,.12),(.061,1.345,.111),(.105,1.342,.091),(.143,1.337,.076),(.165,1.337,.043)],
        [(0,1.394,.082),(.054,1.393,.082),(.091,1.392,.075),(.128,1.386,.067),(.16,1.379,.049)],
        [(0,1.435,.056),(.045,1.429,.043),(.079,1.42,.03),(.125,1.411,.012),(.162,1.398,.01)],
        [(.045,1.427,.007),(.059,1.424,-.012),(.09,1.416,-.037),(.119,1.402,-.054),(.158,1.39,-.051)],
        [(.091,1.371,-.074),(.105,1.37,-.079),(.121,1.362,-.083),(.139,1.357,-.083),(.151,1.352,-.071)],
        [(.112,1.325,-.121),(.121,1.321,-.116),(.131,1.317,-.109),(.146,1.315,-.096),(.158,1.305,-.076)],
        [(.119,1.272,-.143),(.13,1.274,-.13),(.143,1.277,-.112),(.156,1.278,-.092),(.159,1.28,-.056)]]
    # Set the open edge to the actual clothed chest section. A short
    # turned facing connects its gold topstitch to the skin under the lapel.
    # The upper cup turns sharply at the side. Insert shaping rows at that
    # turn so the bias-bound edge follows the sewn arc through a twist.
    rows.insert(7,[(.115,1.303,-.136),(.126,1.301,-.128),(.137,1.30,-.113),(.15,1.299,-.101),(.16,1.298,-.076)])
    seated=[]
    for i,row in enumerate(rows):
        for j,(x,h,z) in enumerate(row):
            if i>=5:
                hit=anatomy.ray_cast((side*x,h,-.25),(0,0,1),.26)[0]
                if hit and hit.z<-.023:
                    t=(1-j/5)**1.45
                    z=z*(1-t)+(hit.z-.006)*t
                if i>=6:
                    z=min(z,rows[i][j][2]-.004)
            seated.append((side*x,h,z))
    v=seated
    f=[(n,n+1,n+6,n+5) for n in range(40) if n%5<4]
    def yoke_weights(p):
        return blend(p[1],'head','spine',1.45,.065) if p[1]>1.417 else {'spine':1}
    path=[v[i*5] for i in [4,5,6,7,8]]
    for prefix,fabric in [('Normal',navy),('Dress',gown)]:
        fold=path+[(a-side*.006,b-.003,d+.033) for a,b,d in path]
        mesh(prefix+'_Lapel_facing',fold,[(j,j+1,j+6,j+5) for j in range(4)],fabric,yoke_weights,0,.002)
    curve('Normal_Lapel_binding',[(a,b,d-.0023) for a,b,d in path],.0025,binding_gold,yoke_weights,res=2)
    for prefix,fabric in [('Normal',navy),('Dress',gown)]:
        o=mesh(prefix+'_Shoulder_yoke',v,f if side>0 else [t[::-1] for t in f],fabric,yoke_weights,0,.004)
        for p in o.data.polygons:p.use_smooth=False
        if prefix=='Dress':
            # Velvet cap covers the sleeve head in the seated disguise.
            band('Dress_Cap',[(1.279,.055,.061,side*.178,0),(1.335,.062,.069,side*.178,0),(1.379,.05,.058,side*.166,0),(1.399,.025,.029,side*.15,0)],gown,'mantle_'+label,12)

# Narrow separate gorget. The back rises into the nape, the front clears the chin.
def gorget(name,mat):
    n=24;v=[];f=[]
    for layer in range(4):
        upper=layer in [1,2];inner=layer>=2
        for i in range(n):
            a=i/n*2*pi;y=(1.464-.016*cos(a)-.018*max(0,cos(a))**34) if upper else 1.410
            rx=(.056 if upper else .069)-(.006 if inner else 0)
            rz=(.055 if upper else .066)-(.006 if inner else 0)
            v.append((rx*sin(a),y,.012-rz*cos(a)))
    for r in range(4):
        nxt=(r+1)%4
        for i in range(n):f.append((r*n+i,r*n+(i+1)%n,nxt*n+(i+1)%n,nxt*n+i))
    o=mesh(name,v,f,mat,lambda p:blend(p[1],'head','spine',1.44,.10))
    for face in o.data.polygons:face.use_smooth=False
    return o
gorget('Normal_Collar',navy);gorget('Dress_Collar',gown)
def claspweight(p):return blend(p[1],'head','spine',1.44,.10)
for w,h,d,mat in [(.023,.026,-.053,gold),(.015,.017,-.058,navy_hi)]:
    v=[(0,1.424+h,d),(w,1.424,d),(0,1.424-h,d),(-w,1.424,d),(0,1.424,d-.005)]
    o=mesh('Normal_Throat_diamond',v,[(i,(i+1)%4,4) for i in range(4)],mat,claspweight,0,.002)
    for p in o.data.polygons:p.use_smooth=False
belt=loft('Normal_Belt',[(.929,.182,.143,0,0),(.979,.171,.13,0,0)],strap,'hip',32,0)
for v in belt.data.vertices:v.co.z-=v.co.x*.318
for f in belt.data.polygons:f.use_smooth=False
for side in [-1,1]:
    z=side*.141;cx=-.025;cy=.968
    points=[(-.034,-.025),(.034,-.025),(.034,.025),(-.034,.025),(-.034,-.025)]
    curve('Normal_Buckle',[(cx+x,cy+y-x*.22,z) for x,y in points],.0065,gold,'hip',res=1)
    curve('Normal_Buckle_pin',[(cx-.02,cy+.004,z+side*.003),(cx+.023,cy-.005,z+side*.003)],.003,gold,'hip',res=1)
box('Normal_Pouch',(-.189,.872,.083),(.089,.138,.070),strap,'hip',.014)
box('Normal_Pouch_flap',(-.189,.905,.118),(.082,.040,.012),leather,'hip',.008)
box('Normal_Pouch_latch',(-.189,.889,.126),(.012,.024,.008),gold,'hip',.003)

def sculpt_lock(name,points,widths,depths,mat,bone,sub=1,faceted=False):
    v=[];f=[];n=8
    for i,p in enumerate(points):
        centre=Vector(p);tangent=Vector(points[min(i+1,len(points)-1)])-Vector(points[max(0,i-1)])
        tangent.normalize();across=Vector((1,0,0));across-=tangent*across.dot(tangent)
        if across.length<.05:across=Vector((0,0,1));across-=tangent*across.dot(tangent)
        across.normalize();normal=tangent.cross(across).normalized()
        for j in range(n):
            a=j/n*2*pi;q=centre+across*cos(a)*widths[i]+normal*sin(a)*depths[i];v.append(tuple(q))
    for i in range(len(points)-1):
        for j in range(n):a=i*n+j;b=i*n+(j+1)%n;f.append((a,b,b+n,a+n))
    f.extend([tuple(reversed(range(n))),tuple((len(points)-1)*n+j for j in range(n))])
    o=mesh(name,v,f,mat,bone,sub)
    if faceted:
        for face in o.data.polygons:face.use_smooth=False
    return o
# A diagonal part flows into a fan of broad, planar locks.
# These hand-set guides share the crown ridge and terminate inside the nape.
def sweep(name,path,width,depth,mat,axis=(1,0,0)):
    v=[];f=[]
    for i,p in enumerate(path):
        tangent=Vector(path[min(len(path)-1,i+1)])-Vector(path[max(0,i-1)])
        tangent.normalize()
        cross=Vector(axis)
        cross=(cross-tangent*cross.dot(tangent)).normalized()
        normal=tangent.cross(cross).normalized()
        for u,w in [(1,0),(.55,.78),(-.28,1),(-1,0),(-.46,-.81),(.35,-.84)]:
            v.append(tuple(Vector(p)+cross*(width[i]*u)+normal*(depth[i]*w)))
    for i in range(1,len(path)):
        for j in range(6):
            a=(i-1)*6+j;b=(i-1)*6+(j+1)%6;f.append((a,b,b+6,a+6))
    f.extend([tuple(reversed(range(6))),tuple(range(len(v)-6,len(v)))])
    o=mesh(name,v,f,mat,'head')
    for p in o.data.polygons:p.use_smooth=False
    return o
# Locks share the part, temple and occipital edges. Their outer ridges
# fan across the skull and converge at the plait instead of crossing it.
def fan(name,rows,mat):
    v=[p for row in rows for p in row]
    n=len(rows[0]);f=[]
    for i in range(len(rows)-1):
        for j in range(n-1):
            a=i*n+j
            if (i+j)%2==0:
                f.extend([(a,a+n,a+1),(a+n,a+n+1,a+1)])
            else:
                f.extend([(a,a+n,a+n+1),(a,a+n+1,a+1)])
    lock=mesh(name,v,f,mat,'head',0,.004)
    for p in lock.data.polygons:p.use_smooth=False
# From the sculpted part over the crown, sweeping downwards behind each ear.
part=[(-.035,1.661,-.080),(-.043,1.698,-.049),(-.02,1.722,.013),(-.012,1.689,.089),(-.006,1.616,.14),(-.012,1.55,.137),(-.021,1.514,.116)]
for s in [-1,1]:
    def mirrored(row):return [(s*a,b,c) for a,b,c in row]
    crown=mirrored([(.046,1.65,-.073),(.055,1.689,-.052),(.056,1.707,.023),(.063,1.676,.087),(.056,1.61,.126),(.031,1.557,.126),(.004,1.514,.12)])
    outer=mirrored([(.067,1.627,-.063),(.087,1.656,-.035),(.095,1.665,.012),(.104,1.625,.064),(.085,1.584,.098),(.048,1.547,.112),(.007,1.507,.117)])
    edge=mirrored([(.068,1.598,-.042),(.085,1.606,-.023),(.091,1.594,.005),(.089,1.57,.041),(.071,1.544,.073),(.044,1.524,.093),(.011,1.50,.114)])
    root=mirrored([(.06,1.602,-.041),(.072,1.593,-.022),(.08,1.58,.004),(.072,1.55,.041),(.053,1.526,.066),(.033,1.509,.091),(-.01,1.501,.098)])
    fan('Hair_Crown',[part,crown,outer,edge,root],hair)
# One broad diagonal wave rolls out of the side part. Its edge turns into
# a tapering, free cheek lock. The smaller opposing lock exposes the ear.
fan('Hair_Quiff',[
    [(-.042,1.655,-.067),(-.046,1.692,-.054),(-.014,1.719,-.019),(.039,1.713,.003),(.079,1.672,.018),(.09,1.631,.047),(.073,1.582,.073)],
    [(-.041,1.658,-.086),(-.038,1.697,-.087),(-.005,1.719,-.068),(.056,1.696,-.048),(.088,1.657,-.022),(.102,1.615,.018),(.087,1.584,.05)],
    [(-.033,1.658,-.089),(-.015,1.69,-.102),(.021,1.694,-.105),(.065,1.663,-.085),(.094,1.628,-.055),(.1,1.593,-.016),(.084,1.579,.015)],
    [(-.026,1.649,-.081),(-.011,1.658,-.092),(.013,1.653,-.098),(.048,1.629,-.086),(.072,1.6,-.066),(.082,1.581,-.036),(.074,1.572,-.007)]
],hair_hi)
sweep('Common_Long_curl',[(.026,1.67,-.089),(.052,1.63,-.092),(.061,1.601,-.084),(.079,1.58,-.073),(.074,1.553,-.069),(.094,1.515,-.061),(.084,1.489,-.058),(.083,1.463,-.07)],[.016,.02,.018,.014,.011,.008,.005,.0008],[.008,.012,.013,.012,.009,.006,.003,.0009],hair_hi)
sweep('Common_Short_curl',[(-.035,1.658,-.065),(-.067,1.636,-.067),(-.082,1.607,-.056),(-.069,1.574,-.055),(-.083,1.548,-.058),(-.092,1.522,-.053),(-.08,1.49,-.051),(-.081,1.468,-.06)],[.022,.025,.02,.012,.01,.008,.004,.001],[.016,.016,.013,.009,.009,.006,.004,.001],hair_hi)

def braidweight(p):
    t=max(0,min(5,(1.528-p[1])/.065));a=int(t);b=min(5,a+1);f=t-a
    return {f'braid_{a}':1-f,**({f'braid_{b}':f} if b!=a else {})}
sculpt_lock('Braid_Root',[(-.012,1.552,.124),(-.019,1.515,.131),(-.022,1.462,.145),(-.022,1.356,.155),(-.022,1.251,.163)],[.04,.055,.052,.044,.031],[.03,.04,.038,.034,.024],hair,braidweight,0,True)
# Alternating broad locks cross at the centreline. The whole plait shares
# deform weights, including at the crossings and the free, pointed tip.
for i in range(4):
    sign=1 if i%2==0 else -1
    y=1.547-i*.080
    z=.136+i*.010
    w=1-i*.11
    path=[(-.022-sign*.032*w,y+.011,z-.014),(-.022-sign*.021*w,y-.025,z+.014),
          (-.022+sign*.003*w,y-.064,z+.018),(-.022+sign*.021*w,y-.095,z+.011),(-.022+sign*.027*w,y-.13,z-.006)]
    sculpt_lock('Braid_Chevron',path,[a*w for a in [.023,.047,.051,.041,.018]],
                [a*w for a in [.022,.038,.043,.033,.016]],hair_hi if i<3 else hair_edge,braidweight,0,True)
    path=[(-.022+sign*.033*w,y+.012,z-.008),(-.022+sign*.029*w,y-.032,z-.012),
          (-.022+sign*.016*w,y-.066,z-.003),(-.022-sign*.022*w,y-.093,z)]
    sculpt_lock('Braid_Return',path,[a*w for a in [.018,.041,.047,.027]],
                [a*w for a in [.026,.036,.041,.018]],hair if i==0 else hair_hi,braidweight,0,True)
sculpt_lock('Braid_Pointed_end',[(-.022,1.235,.169),(-.025,1.193,.17),(-.032,1.113,.171)],[.018,.034,.002],[.017,.026,.002],hair_edge,'braid_5',0,True)
loft('Braid_Clasp',[(1.203,.029,.026,-.022,.171),(1.218,.031,.028,-.022,.171)],binding_gold,'braid_5',10,0)

# A cloth bonnet with a generous open face line and a softly folded bow.
verts=[];faces=[];n=40
for r in range(8):
    t=r/7
    for i in range(n):
        a=i/n*2*pi;front=max(0,cos(a));bottom=1.532+.119*front**.75+.008*sin(3*a)
        y=bottom+(1.768-bottom)*sin(t*pi/2)-.018*sin(a)*sin(pi*t);radius=(.104+.029*sin(pi*t)+.014*sin(a*6+t*3)*sin(t*pi))*cos(t*pi/2)
        verts.append((sin(a)*radius-.025*t,y,.044-cos(a)*radius*(1.15-.13*cos(a))))
for r in range(7):
    for i in range(n):a=r*n+i;b=r*n+(i+1)%n;faces.append((a,b,b+n,a+n))
bonnet=mesh('Bonnet_Wrap',verts,faces,gown,'head',0,.003)
for polygon in bonnet.data.polygons:polygon.use_smooth=False
ellipsoid('Bonnet_Tucked_hair',(-.005,1.553,.064),(.085,.069,.077),hair,'head',20,10)
curve('Bonnet_Bound_edge',[verts[i] for i in range(n)]+[verts[0]],.004,gown_hi,'head')
# The gathered scarf cloth continues physically into the bow knot.
sculpt_lock('Bonnet_Tied_fold',[(-.018,1.547,.136),(.003,1.535,.159),(.015,1.519,.171)],[.047,.039,.027],[.017,.021,.018],gown,'head')
for side in [-1,1]:
    v=[];f=[]
    for r in range(9):
        u=r/8
        for c in range(7):
            q=c/6*2-1
            v.append((.014+side*(.012+.085*u),1.521+q*(.019+.039*sin(pi*u*.85))+.014*sin(pi*u),.176+.039*sin(pi*u)-.020*q*q*sin(pi*u)-.054*u*side))
            if r and c:a=r*7+c;f.append((a-8,a-7,a,a-1))
    mesh('Bonnet_Bow_fold',v,f,gown,'head',1,.003)
    sculpt_lock('Bonnet_Ribbon',[(.014+side*.012,1.518,.168),(.014+side*.043,1.448,.175-side*.032),(.008+side*.058,1.371,.172-side*.033)],[.025,.035,.021],[.013,.018,.012],gown,'head')
ellipsoid('Bonnet_Knot',(.014,1.521,.171),(.032,.032,.032),gown_hi,'head')

riding_coat(mesh, material, lining)

def skirt_mesh(name,seated):
    rings=[(.015,.145,.10,0),(-.10,.19,.15,0),(-.35,.26,.21,0),(-.65,.32,.26,0),(-.85,.36,.29,0)] if not seated else [(.015,.145,.105,0),(-.015,.235,.30,-.155),(-.17,.275,.32,-.15),(-.36,.29,.31,-.14),(-.58,.31,.30,-.13)]
    v=[];f=[];n=64
    for r,(y,rx,rz,cz) in enumerate(rings):
        for i in range(n):
            a=i/n*2*pi;pleat=sin(a*16)*.009*r/4;v.append((sin(a)*(rx+pleat),.927+y,cz-cos(a)*(rz+pleat)))
    for r in range(len(rings)-1):
        for i in range(n):a=r*n+i;b=r*n+(i+1)%n;f.append((a,b,b+n,a+n))
    return mesh(name,v,f,gown,None,2,.003)
skirt_mesh('GownStanding',False);skirt_mesh('GownSeated',True)

# Small rigid accessories are also authored here; JS only places and animates them.
loft('Sword_Grip',[(.0,.014,.014,0,0),(.01,.014,.014,0,0),(.155,.014,.014,0,0),(.170,.014,.014,0,0)],leather,None,16,1)
curve('Sword_Guard',[(-.086,.145,.004),(0,.16,0),(.086,.145,.004)],.012,gold)
mesh('Sword_Blade',[(-.022,.168,0),(0,.168,-.009),(.022,.168,0),(-.024,.74,0),(0,.74,-.010),(.024,.74,0),(0,1.066,0),(0,.168,.009),(0,.74,.010)],[(0,1,4,3),(1,2,5,4),(3,4,6),(4,5,6),(0,3,8,7),(7,8,5,2),(8,6,5),(3,6,8)],steel)
box('Sidearm_Frame',(0,.048,-.072),(.066,.06,.20),navy,None,.012)
box('Sidearm_Grip',(0,-.02,.009),(.034,.094,.035),leather,None,.012)
ellipsoid('Sidearm_Crystal',(0,.073,-.079),(.020,.016,.06),crystal)
box('Sidearm_Muzzle',(0,.048,-.18),(.052,.045,.012),gold,None,.005)

# Hip scabbard hangs just clear of the front split.
box('Sheath_Leather',(.171,.807,-.086),(.055,.218,.048),strap,'hip',.005)
box('Sheath_Top',(.171,.911,-.086),(.062,.025,.054),gold,'hip',.003)
box('Sheath_Slide',(.171,.853,-.086),(.061,.019,.053),gold,'hip',.003)
box('Normal_Bag_keeper',(-.181,.937,.094),(.079,.024,.044),binding_gold,'hip',.004)

# Join material batches by functional visibility while preserving bone weights.
prefixes=['Common','Normal','Dress','Hair','Braid','Bonnet','Sword','Sidearm','Sheath']
for prefix in prefixes:
    objects=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith(prefix+'_')]
    if not objects:continue
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();o=bpy.context.object;o.name=prefix
    o.select_set(False)
# The sword origin is the centre of its grip, matching the .102-.77 blade API.
o=bpy.data.objects['Sword']
for v in o.data.vertices:v.co.z-=.066
bpy.ops.object.select_all(action='DESELECT')
bpy.context.scene.world.color=(.12,.12,.12)
actions=animate(rig)
rig.animation_data.action=actions[0]
# The editable scene opens in traveling clothes with held props stowed.
hidden=['Dress','Bonnet','Sword','Sidearm','GownStanding','GownSeated']
for n in hidden:bpy.data.objects[n].hide_set(True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'kyra.blend'))
for n in hidden:bpy.data.objects[n].hide_set(False)
# Bake only the game copy. The editable file keeps its supported-rest key.
bpy.context.view_layer.objects.active=body
body.select_set(True)
bpy.ops.object.shape_key_remove(all=True,apply_mix=True)
body.select_set(False)
rig.animation_data.action=None
for bone in rig.pose.bones:bone.matrix_basis.identity()
bpy.context.scene.frame_set(1)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'kyra.glb'),export_format='GLB',export_apply=False,export_animations=True,export_animation_mode="ACTIONS",export_force_sampling=True,export_frame_range=False,export_yup=True,export_skins=True,export_all_influences=False,export_extras=True)
tris=sum(len(p.vertices)-2 for o in bpy.context.scene.objects if o.type=='MESH' for p in o.data.polygons)
print('KYRA_EXPORT_OK '+json.dumps({'triangles':tris,'bones':len(arm_data.bones),'meshes':sum(o.type=='MESH' for o in bpy.context.scene.objects),'metres':True,'skin':'continuous weighted limbs','output':OUT}))
