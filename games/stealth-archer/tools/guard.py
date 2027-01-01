"""Blackwater Mill. Run in a fresh untitled Blender scene via Blender MCP."""
import bpy
import math
from math import sin, cos, pi
from mathutils import Vector
from pathlib import Path
from functools import lru_cache

assert not bpy.data.filepath and (not bpy.data.is_dirty or bpy.context.scene.get('mill_guard'))
scene = bpy.context.scene
scene['mill_guard'] = True
for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)
for library in [bpy.data.meshes, bpy.data.materials]:
    for item in list(library):
        if not item.users:
            library.remove(item)

# Author in engine coordinates. The glTF exporter inverts this basis.
def basis(p):
    x, y, z = p
    return Vector((x, -z, y))

@lru_cache(None)
def rgb(code):
    return tuple((int(code[i:i+2],16) / 255.0) ** 2.2 for i in [0,2,4])

def paint(name, tint='ffffff', metal=0.08, rough=.71):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    bs = tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*rgb(tint),1.)
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal
    return m

cloth = paint('MillWatch')
wool = paint('Mantle', '466479')
iron = paint('BurnishedIron',metal=.52,rough=.39)
nodes, origins, buckets = {}, {}, {}

def pivot(name,parent,pos):
    ob = bpy.data.objects.new(name, None)
    scene.collection.objects.link(ob)
    if parent:
        ob.parent = nodes[parent]
    origins[name] = Vector(pos)
    ob.location = basis(origins[name] - origins.get(parent,Vector()))
    nodes[name] = ob

def part(name, parent=None, mat=cloth):
    global bucket
    if name not in buckets:
        buckets[name] = (parent or name, mat, [], [], [], [])
    bucket = buckets[name]

def mesh(pts, polys, shade, smooth=False):
    _, _, verts, faces, tints, normals = bucket
    base = len(verts)
    verts.extend(pts)
    for i, ids in enumerate(polys):
        faces.append(tuple(base+j for j in ids))
        color, gain = (shade(i) if callable(shade) else (shade,1))
        tints.append((*[min(1,x*gain) for x in rgb(color)],1.))
        normals.append(smooth)

def surface(rows, shade, smooth=False, closed=True, cap=True):
    n = len(rows[0])
    faces = []
    cols = n if closed else n-1
    for j in range(len(rows)-1):
        for i in range(cols):
            k = (i+1)%n
            a, b = j*n+i, j*n+k
            faces.append((a,b,b+n,a+n))
    if cap and closed:
        faces.extend([tuple(reversed(range(n))),tuple(range((len(rows)-1)*n,len(rows)*n))])
    mesh([p for row in rows for p in row],faces,shade,smooth)

def cut(profile, c, n=12, wrinkle=None, smooth=False, seam=0):
    rows = []
    for j, spec in enumerate(profile):
        y, w, d, x, z = (*spec,0,0)[:5]
        ring = []
        for i in range(n):
            t = (i+seam)*2*pi/n
            p = [x+w*sin(t), y, z+d*cos(t)]
            ring.append(wrinkle(p,t,j) if wrinkle else p)
        rows.append(ring)
    def shade(k):
        j, i = divmod(k,n)
        col = c if isinstance(c,str) else c[min(j,len(c)-1)]
        return col, .98+.045*cos(3*i+2*j)+.025*cos(i*4-j*5)
    surface(rows, shade, smooth)
    return rows

def oval(x,y,z,w,h,d,c,n=10,smooth=True,tilt=0):
    def tilt_at(p,t,j):
        p[1] += (p[0]-x)*tilt
        return p
    return cut([(y+h*sin(a), w*cos(a), d*cos(a),x,z) for a in [-1.46,-.85,-.37,.18,.76,1.46]],c,n,tilt_at,smooth)

def cord(pts,r,c,n=6,smooth=False):
    pts = list(map(Vector,pts))
    rows = []
    e = None
    for j,p in enumerate(pts):
        tangent = (pts[min(j+1,len(pts)-1)]-pts[max(j-1,0)]).normalized()
        if e is None:
            e = tangent.orthogonal().normalized()
        else:
            e = (e-tangent*e.dot(tangent)).normalized()
        f = tangent.cross(e)
        rad = r[j] if isinstance(r,list) else r
        rows.append([p+rad*(cos(2*pi*i/n)*e+sin(2*pi*i/n)*f) for i in range(n)])
    surface(rows,c,smooth)

def strap(x,y,z,w,h,d,c,slope=0):
    def bevel(p,t,j):
        p[1] += (p[0]-x)*slope
        return p
    return cut([(y-h,w*.97,d*.97,x,z),(y-h*.8,w,d,x,z),(y+h*.8,w,d,x,z),(y+h,w*.97,d*.97,x,z)],c,12,bevel)

def stud(x,y,z,r,c='dac17b'):
    cord([(x,y,z-r*.6),(x,y,z+r*.4),(x,y,z+r*.8)],[r,r,r*.65],c,8)

def buckle(x,y,z,w,h,r,c):
    cord([(x-w,y-h,z),(x+w,y-h,z),(x+w,y+h,z),(x-w,y+h,z),(x-w,y-h,z)],r,c,6)
    cord([(x,y,z+.004),(x+w*1.25,y,z+.004)],r*.65,c)

hide, dark, tan, seam = '674030','332521','926342','ae7751'
gold, brass, shadow = 'd8b260','ab7436','18202a'
coat, blue, trim = '35465a','273544','638595'
steel, edge = '546270','94a7ae'
skin, ruddy, warm, light = 'b87859','9e5742','d08a62','e09d75'
hair, brow, beard = '392821','261c1c','503730'

pivot('Guard',None,(0,0,0))
pivot('Hips','Guard',(0,.93,0))
pivot('Torso','Hips',(0,1.05,0))
pivot('Head','Torso',(0,1.53,0))
for s,side in [(-1,'R'),(1,'L')]:
    pivot('UpperArm'+side,'Torso',(s*.235,1.42,0))
    pivot('Forearm'+side,'UpperArm'+side,(s*.275,1.11,0))
    pivot('Hand'+side,'Forearm'+side,(s*.275,.85,.065))
    pivot('Thigh'+side,'Hips',(s*.104,.915,0))
    pivot('Shin'+side,'Thigh'+side,(s*.105,.51,.015))
    pivot('Foot'+side,'Shin'+side,(s*.105,.12,0))
pivot('LanternSocket','HandR',( -.275,.805,.120))


# Folded coat, rolled boot cuffs, welted soles, wrapped gloves.
for s,side in [(-1,'R'),(1,'L')]:
    x = s*.105
    part('Thigh'+side)
    cut([(.465,.063,.071,x,.018),(.525,.08,.08,x,.015),
         (.55,.08,.094,x,.012),(.574,.072,.088,x,.012),
         (.615,.081,.099,x,.009),(.655,.077,.095,x,.005),
         (.77,.094,.116,x),(.87,.098,.127,x),(.95,.09,.115,x)],
        ['26232a','3a3536','4e4442','403937','524744','453e3f','373134','2e292c'])
    def hem(p,t,j):
        p[1] += .029*s*sin(2*t+.45) + .038*cos(t) if j<3 else 0
        p[0] += .006*sin(6*t+j*.1)
        p[2] += .005*cos(6*t-j*.08)
        return p
    cut([(.665,.101,.148,x,-.005),(.673,.104,.15,x,-.005),(.684,.105,.15,x,-.005),
         (.839,.106,.145,x),(.94,.094,.129,x)],[blue,trim,coat,blue],16,hem)
    part('Shin'+side)
    cut([(.075,.054,.072,x,.006),(.145,.065,.078,x),
         (.177,.056,.073,x),(.195,.058,.068,x),
         (.221,.055,.067,x),(.313,.07,.084,x,-.011),(.369,.073,.082,x,-.008),
         (.425,.067,.078,x,.001),(.47,.062,.07,x,.009),(.533,.06,.065,x,.018)],
        [dark,'57392e','764934','573327','603c31','58382c',dark,'382d2c','473836'])
    strap(x,.172,0,.065,.014,.078,dark,s*.17)
    strap(x,.372,-.007,.08,.038,.09,[dark,'79503b','9e704c'],s*.26)
    strap(x,.334,-.009,.078,.008,.088,dark,s*.26)
    cord([(x+s*.031,.192,.054),(x+s*.046,.3,.054),(x+s*.047,.333,.053)],.0035,seam)
    stud(x+s*.045,.345,.068,.009,brass)
    part('Foot'+side)
    cut([(0,.069,.138,x,.055),(.015,.074,.144,x,.055),(.03,.074,.144,x,.055),
         (.036,.075,.142,x,.055),(.056,.072,.139,x,.054),(.08,.069,.126,x,.045),
         (.103,.063,.099,x,.021),(.145,.057,.077,x),(.162,.057,.066,x)],
        ['251c1e','352827','966543','543528','78513c','603d30','58372a',dark])
    for y,z in [(.084,.126),(.095,.105),(.109,.084)]:
        cord([(x-.04,y-.004,z-.017),(x,y+.006,z),(x+.04,y-.004,z-.017)],.004,dark)
    part('UpperArm'+side)
    cut([(1.067,.056,.058,s*.275),(1.134,.073,.084,s*.276),
         (1.155,.076,.085,s*.273),(1.18,.069,.082,s*.269),
         (1.218,.08,.093,s*.264),(1.252,.075,.082,s*.259),
         (1.325,.091,.102,s*.245),(1.406,.09,.105,s*.228),(1.459,.063,.075,s*.218)],
        [blue,'4a5c70',coat,'536777',blue,'435972',coat,blue])
    # The outer storm flaps move with the arms, including the lantern carry.
    part('StormFlap'+side,'UpperArm'+side,wool)
    def flap(p,t,j):
        p[1] -= .025*s*sin(t) if j<=2 else 0
        p[2] += .003*cos(5*t+j*.3)
        return p
    cut([(1.214,.092,.102,s*.264),(1.222,.095,.105,s*.264),
         (1.233,.096,.106,s*.263),(1.318,.107,.116,s*.25),
         (1.397,.103,.119,s*.237),(1.442,.09,.102,s*.225),
         (1.473,.054,.062,s*.217)],
        ['757575','ffffff','bcbcbc','cdcdcd','e0e0e0','ededed'],16,flap)
    part('Forearm'+side)
    x = s*.275
    cut([(.822,.044,.052,x,.07),(.875,.049,.051,x,.061),
         (.922,.056,.06,x,.046),(1.026,.071,.077,x,.018),
         (1.058,.075,.08,x,.009),(1.078,.069,.077,x,.007),
         (1.11,.073,.074,x,.001),(1.154,.06,.067,x)],
        [hide,dark,'74412c',tan,blue,coat,'455a70'])
    for y,z,w in [(.922,.047,.061),(1.015,.022,.073)]:
        strap(x,y,z,w,.012,w+.005,[hide,dark,tan],.15*s)
        stud(x+s*.018,y,z+w+.001,.006,brass)
    for k in [-1,0,1]:
        cord([(x+k*.021,.938,.102-abs(k)*.004),(x+k*.024,1.001,.094-abs(k)*.004)],.0024,tan)
    strap(x,.868,.064,.056,.02,.061,[dark,hide,tan],s*.18)
    part('Hand'+side)
    cut([(.748,.031,.034,x,.085),(.766,.042,.044,x,.087),
         (.809,.044,.052,x,.08),(.846,.039,.043,x,.069),(.861,.035,.038,x,.061)],
        [dark,'6b3f2a','835237',hide],10)
    for j in range(4):
        y = .832-j*.021
        offset = -.002*(j-1)**2
        cord([(x+s*.028,y,.089+offset),(x+s*.02,y,.126+offset),
              (x-s*.004,y-.003,.137+offset),(x-s*.031,y-.005,.12+offset),
              (x-s*.031,y-.006,.101+offset)],[.014,.014,.012,.011,.009],
             ['885839','77472e','72412c','633622'][j],7)
    cord([(x-s*.031,.835,.082),(x-s*.044,.829,.111),(x-s*.033,.811,.136),
          (x-s*.022,.805,.138)],[.023,.022,.019,.012],'975c39',8,True)

part('Hips')
cut([(.797,.187,.134),(.853,.205,.152),(.907,.202,.149),(.99,.165,.133),(1.053,.156,.121)],
    [blue,coat,'3e5362',blue],18)
strap(0,.981,0,.183,.035,.147,[tan,dark,tan])
buckle(-.008,.98,.15,.046,.026,.007,brass)
for k in [-1,1]:
    stud(k*.068,.979,.14,.006,gold)
    strap(k*.131,.98,.098,.012,.044,.019,hide)
part('Torso')
cut([(.95,.155,.119),(1.012,.179,.137),(1.065,.16,.122),(1.098,.166,.133),
     (1.134,.165,.131),(1.24,.201,.151),(1.341,.224,.15),(1.41,.238,.124),
     (1.46,.201,.108),(1.494,.096,.082)],
    [blue,coat,blue,'40576a',coat,'455a6b',coat,blue,shadow],20)
cut([(1.407,.091,.076),(1.485,.078,.078),(1.559,.064,.07,0,.012),(1.595,.072,.072,0,.012)],
    [shadow,'764333',skin])
for s in [-1,1]:
    for k in [1,2,3]:
        a = k*.199*s
        cord([(sin(a)*.166,1.075,cos(a)*.131),(sin(a)*.176,1.146,cos(a)*.138),
              (sin(a)*.207,1.245,cos(a)*.151),(sin(a)*.225,1.346,cos(a)*.15)],.0032,'29394b',5)
# Sweeping, lined shoulder cape. The short front leaves the sash visible.
def drape(p,t,j):
    flow = (1-j/8)**2
    armhole = abs(sin(2*t))**4
    p[1] += flow*(.104*cos(t)+.019*sin(3*t-.18)+.009*sin(t*5)+.082*armhole)
    p[0] += .013*sin(6*t+j*.23)*flow
    p[2] += .022*cos(8*t-j*.19)*flow
    return p
part('Mantle','Torso',wool)
cut([(1.176,.371,.195),(1.186,.372,.197),(1.201,.37,.196),
     (1.355,.362,.195),(1.415,.34,.18),(1.462,.3,.155),
     (1.493,.177,.127),(1.509,.121,.11),(1.53,.1,.097)],
    ['707070','ffffff','bcbcbc','d4d4d4','e7e7e7','ffffff','c7c7c7','e6e6e6'],40,drape)
part('Torso')
def scarf(p,t,j):
    p[1] += .023*sin(t+.6*j)-.048*max(0,cos(t))**4
    return p
cut([(1.444,.17,.14),(1.463,.171,.144),(1.489,.154,.124),
     (1.51,.144,.123),(1.524,.134,.116),(1.55,.133,.116),(1.555,.119,.1)],
    ['241f23','4f3130','744139','452628','633333','875044'],24,scarf)
# Shoulder-to-hip baldric, cut to follow both front and back contours.
for s in [1,-1]:
    rows = []
    for x,y,z in [(-.14,.988,.095),(-.096,1.088,.118),(-.044,1.207,.155),
                  (-.019,1.252,.209),(.014,1.307,.224),(.061,1.384,.203),
                  (.085,1.42,.19),(.113,1.461,.159),(.139,1.484,.117),(.17,1.498,0)]:
        depth = z if s==1 else max(z,.206) if 1.05<y<1.38 else z
        rows.append([(x+k*.028,y-k*.012,s*(depth-k*x*.061+.004)) for k in [-1,-.82,.82,1][::s]])
    surface(rows,lambda k: (['926347','442a24','734736'][k%3],1),closed=False)
buckle(-.05,1.194,.164,.029,.022,.005,brass)
stud(.067,1.392,.208,.025,brass)
stud(.067,1.392,.218,.018,gold)
stud(.067,1.392,.234,.009,'30535a')


# Courier's oilskin field bag and the stamped mill wheel on its chain.
part('Satchel','Hips')
cut([(.766,.093,.037,-.115,.143),(.777,.113,.046,-.115,.145),(.89,.118,.053,-.115,.145),
     (.943,.112,.048,-.115,.141),(.951,.096,.043,-.115,.14)],
    [dark,hide,tan,dark],12)
cut([(.835,.105,.051,-.115,.151),(.844,.114,.054,-.115,.151),(.94,.114,.053,-.115,.148),
     (.955,.09,.04,-.115,.14)],['af774b','805333','a06b44'])
strap(-.115,.865,.201,.02,.061,.012,dark)
buckle(-.115,.834,.213,.023,.014,.004,brass)
for k in [-1,1]:
    cord([(-.114+k*.05,.962,.146),(-.114+k*.051,.936,.159),(-.114+k*.054,.917,.188)],.011,hide)
    stud(-.114+k*.054,.917,.195,.006,gold)
part('Seal','Hips',iron)
for k in [-1,1]:
    cord([(.108+k*.025,1.008,.123),(.108+k*.011,.955,.153),(.108,.933,.16)],.005,gold)
stud(.108,.895,.164,.052,brass)
stud(.108,.895,.183,.043,gold)
stud(.108,.895,.197,.035,'684120')
for k in range(8):
    a=k*pi/4
    cord([(.108,.895,.225),(.108+.037*sin(a),.895+.037*cos(a),.225)],.003,gold,5)
stud(.108,.895,.23,.012,gold)

# Planes of the cheek, orbital rim and jaw. The small inset eyes are under a broken brow.
part('Head')
cut([(1.505,.03,.044,0,.053),(1.524,.06,.076,0,.035),(1.555,.074,.09,0,.026),
     (1.588,.083,.101,0,.016),(1.612,.09,.104,0,.013),(1.633,.087,.1,0,.01),
     (1.647,.089,.104,0,.012),(1.671,.096,.108,0,.009),(1.708,.094,.1,0,.005),
     (1.741,.076,.085),(1.759,.044,.058)], [beard,skin,skin,warm,skin,skin,light,warm,skin,hair],20,smooth=True)
for s in [-1,1]:
    oval(s*.089,1.603,.006,.015,.029,.017,skin,8,True,.25*s)
    oval(s*.094,1.602,.015,.008,.018,.009,ruddy,8)
    oval(s*.039,1.623,.10,.026,.012,.009,'a46146',10,True,.08*s)
    oval(s*.037,1.625,.106,.019,.007,.008,'e3c3a1',10,True,.08*s)
    oval(s*.034,1.626,.113,.006,.0065,.003,'362921',8)
    oval(s*.034-.002,1.628,.116,.0017,.0017,.001,'f4dfbf',6)
    cord([(s*.015,1.624,.112),(s*.03,1.632,.116),(s*.043,1.633,.112),
          (s*.058,1.628,.099)],[.001,.002,.002,.001],brow,5)
    cord([(s*.012,1.639,.117),(s*.034,1.646,.114),(s*.052,1.65,.102),
          (s*.07,1.644,.083)],[.005,.007,.006,.0015],brow,6)
    cord([(s*.078,1.642,.048),(s*.078,1.588,.055),(s*.061,1.552,.083),
          (s*.035,1.531,.108)],[.011,.013,.016,.018],beard,8)
    oval(s*.014,1.589,.126,.01,.008,.011,skin,8)
    oval(s*.012,1.585,.133,.005,.002,.004,'682f22',6)
    cord([(s*.003,1.574,.123),(s*.016,1.573,.122),(s*.031,1.565,.117),
          (s*.041,1.553,.105)],[.006,.008,.008,.003],hair,7)
    cord([(s*.008,1.571,.13),(s*.025,1.567,.126),(s*.039,1.555,.107)],
         [.001,.002,.0008],'86563b',5)
cut([(1.581,.007,.009,0,.13),(1.59,.015,.017,0,.131),
     (1.599,.013,.015,0,.13),(1.629,.009,.013,0,.111),(1.649,.013,.01,0,.11)],
    [ruddy,'cc7955',warm,light],10,smooth=True)
oval(0,1.558,.114,.027,.005,.008,'8e4736')
cord([(-.028,1.561,.117),(-.006,1.562,.123),(.011,1.56,.123),(.029,1.558,.115)],.0018,'542924',5)
cut([(1.486,.022,.028,0,.085),(1.494,.043,.049,0,.071),(1.51,.062,.07,0,.054),
     (1.531,.069,.083,0,.04),(1.55,.074,.084,0,.03)],[hair,beard,'55382c',beard],14)
for k in [-2,-1,0,1,2]:
    cord([(k*.018,1.538,.124-.004*k*k),(k*.017,1.512,.126-.004*k*k),
          (k*.013,1.486+.003*k*k,.11-.004*k*k)],[.006,.008,.001],['704a32',beard,hair,'65432d',beard][k],6)
cut([(1.537,.072,.062,0,-.042),(1.594,.092,.078,0,-.034),(1.662,.1,.087,0,-.028),
     (1.71,.092,.093,0,-.02),(1.753,.059,.069)],[hair,beard,hair,brow],16)
for s in [-1,1]:
    cord([(s*.084,1.691,.043),(s*.088,1.65,.04),(s*.082,1.611,.042)],
         [.018,.015,.006],hair,7)
    cord([(s*.071,1.646,-.067),(s*.08,1.567,-.062),(s*.077,1.526,-.05)],
         [.026,.02,.003],beard,7)

part('Helmet','Head',iron)
def ridge(p,t,j):
    p[1] += .017*cos(t)-.016*abs(sin(t)) if j < 5 else .006*cos(2*t)
    return p
cut([(1.638,.145,.164,0,.004),(1.645,.15,.167,0,.004),(1.651,.15,.166,0,.004),
     (1.692,.109,.123),(1.7,.108,.122),(1.718,.105,.119),(1.758,.088,.103),
     (1.786,.056,.079),(1.809,.015,.052),(1.814,.006,.027)],
    ['323639',edge,steel,'2e3439',brass,steel,'687785','788b97',edge],24,ridge)
cord([(0,1.702,.121),(0,1.759,.106),(0,1.795,.075),(0,1.817,.034),
      (0,1.817,-.027),(0,1.793,-.08),(0,1.74,-.111),(0,1.695,-.122)],
      [.006,.007,.007,.006,.006,.007,.007,.006],edge,6)
for i in range(12):
    a=i*2*pi/12
    oval(.108*sin(a),1.71+.006*cos(2*a),.122*cos(a),.005,.005,.005,gold,6,False)
stud(0,1.717,.125,.015,brass)
stud(0,1.717,.134,.009,gold)

part('CourierCap','Head')
def soft(p,t,j):
    p[1] += sin(t)*.011+.004*cos(3*t)
    return p
cut([(1.653,.101,.118),(1.663,.106,.122),(1.682,.106,.122),(1.689,.104,.121),
     (1.692,.115,.129,-.006,-.007),(1.719,.126,.126,-.015,-.018),
     (1.753,.114,.108,-.023,-.023),(1.776,.077,.081,-.033,-.027),
     (1.784,.036,.05,-.036,-.02)],[dark,'773f31',tan,'5f3024','804332','984730','a75637','b16042'],20,soft)
stud(.052,1.681,.106,.016,brass)
stud(.052,1.681,.118,.009,gold)


# Each rigid section is a single draw. Cloth shading is baked into the vertex colors.
for name, (parent, mat, verts, faces, tints, normals) in buckets.items():
    label = name+'Surface' if name == parent else name
    data = bpy.data.meshes.new(label)
    data.from_pydata([basis(Vector(p)-origins[parent]) for p in verts],[],faces)
    data.materials.append(mat)
    layer = data.color_attributes.new(name='COLOR_0',type='BYTE_COLOR',domain='CORNER')
    for poly, color, smooth in zip(data.polygons,tints,normals):
        poly.use_smooth = smooth
        for loop_index in poly.loop_indices:
            layer.data[loop_index].color = color
    data.update()
    ob = bpy.data.objects.new(label,data)
    scene.collection.objects.link(ob)
    ob.parent = nodes[parent]
bpy.context.view_layer.update()
path = Path(__file__).resolve().parents[1] / 'assets' / 'guard.glb'
bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,
                          export_vertex_color='ACTIVE',export_animations=False,
                          export_cameras=False,export_lights=False)
print('Exported',path, path.stat().st_size, 'bytes;',len(buckets),'draws;',
      sum(len(p.vertices)-2 for ob in scene.objects if ob.type=='MESH' for p in ob.data.polygons),'triangles')

