"""Kyra's travelling leathers. Run with the agreed MPFB fitting file open in Blender."""
from pathlib import Path
from math import sin, cos, pi, tau, exp, atan2, sqrt
from collections import defaultdict
import json
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = Path(__file__).resolve().parent
RIG = bpy.data.objects["KyraRig"]
BODY = bpy.data.objects["KyraFit"]
SCENE = bpy.context.scene
SCENE.frame_set(0)
bpy.context.preferences.filepaths.save_version = 0
assert BODY.data.shape_keys.key_blocks[-1].value == 1
assert "+72.5%" in BODY.data.shape_keys.key_blocks[-1].name
P = np.array([v.co[:] for v in BODY.data.shape_keys.key_blocks[-1].data])
F = [list(f.vertices) for f in BODY.data.polygons]
WEIGHTS = [{BODY.vertex_groups[g.group].name:g.weight for g in v.groups} for v in BODY.data.vertices]
ARM = np.array([sum(w for k,w in entry.items() if k.startswith(
    ("mantle_", "upper_", "fore_", "hand_", "finger_", "thumb_"))) for entry in WEIGHTS])
CENTRES = np.array([P[f].mean(axis=0) for f in F])
ARM_F = np.array([ARM[f].mean() for f in F])
LOWER_IDS = [i for i,(p,w) in enumerate(zip(CENTRES,ARM_F)) if w<.04 and .36<p[2]<1.11]
LOWER = BVHTree.FromPolygons(P.tolist(),[F[i] for i in LOWER_IDS])
MASK = set()
OUTFIT = []


def ease(a,b,x):
    t = min(1.,max(0.,(x-a)/(b-a)))
    return t*t*(3-2*t)


def ramp(z, rows):
    return [float(np.interp(z, [r[0] for r in rows], col)) for col in list(zip(*rows))[1:]]


def blend(a,b,t):
    result = defaultdict(float)
    for k,w in a.items():
        result[k] += w*(1-t)
    for k,w in b.items():
        result[k] += w*t
    return dict(result)


def norm(w):
    kept = sorted(((k,v) for k,v in w.items() if v>1e-5), key=lambda x:-x[1])[:4]
    return {k:v/sum(n for _,n in kept) for k,v in kept}


def lower_weights(point):
    p,_,face,_=LOWER.find_nearest(point)
    weights=defaultdict(float)
    for i in F[LOWER_IDS[face]]:
        d=np.linalg.norm(P[i]-p)
        for bone,w in WEIGHTS[i].items():
            weights[bone]+=w/(d*d+1e-6)
    return norm(weights)


def material(name, tint, rough=.65, metal=.0):
    """Paint a tile on the garment UVs. Coarse planes, dashed warp, scumbled accents."""
    mat = bpy.data.materials.new("Kyra | "+name)
    mat.use_nodes = True
    rgb = np.asarray(tint,dtype=float)/255
    linear = ((rgb+.055)/1.055)**2.4
    mat.diffuse_color = (*linear,1)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Base Color"].default_value = (*linear, 1)
    if metal<.3:
        n = 256
        y,x = np.mgrid[0:n,0:n]/n
        rng = np.random.default_rng(len(bpy.data.materials)*271)
        phi = .26*np.sin(tau*(3*x-2*y))
        grain = np.sin(tau*(26*x+43*y)+phi)*np.sin(tau*(32*x-27*y))*.015
        brush = np.zeros_like(y)
        for j in range(260):
            u,v = rng.random(2)
            dx = (x-u+.5)%1-.5
            dy = (y-v+.5)%1-.5
            length = rng.uniform(.026,.11)
            thickness = rng.uniform(.002,.021)
            local = ((dx-.43*dy)/thickness)**2+((dy+.43*dx)/length)**2
            brush += rng.uniform(-.15,.15)*np.exp(-local)
        light = (1+.045*np.cos(tau*(3*x+y))+.030*np.sin(tau*(5*x-2*y))
                 +grain+brush+rng.normal(0,.01,y.shape))
        pixels = np.ones((n,n,4),dtype=np.float32)
        pixels[:,:,:3] = np.clip(linear*light[:,:,None],0,1)
        img = bpy.data.images.new("Clothes_"+name,n,n,alpha=False)
        img.colorspace_settings.name = 'Non-Color'
        # Use a packed sRGB PNG, so the GLB and the source material sample the same pigment.
        pixels[:,:,:3] = 1.055*pixels[:,:,:3]**(1/2.4)-.055
        img.pixels.foreach_set(pixels.ravel())
        img.update()
        img.pack()
        img.colorspace_settings.name = 'sRGB'
        node = mat.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = img
        mat.node_tree.links.new(node.outputs['Color'],bsdf.inputs['Base Color'])
    return mat


INDIGO = material("Iris brocade", (64,46,99))
INK = material("Dusk panels", (47,35,76))
LINING = material("Claret lining", (99,24,64))
CLOTH = material("Raspberry twill", (176,38,92),.78)
WINE = material("Wine silk", (145,29,79),.73)
GLOVE = material("Plum kid", (53,37,63),.56)
BOOT = material("Aubergine boot", (62,43,69),.49)
LEATHER = material("Burnished leather", (105,56,62),.56)
EDGE = material("Russet welt", (145,81,75),.57)
GOLD = material("Polished brass", (230,145,67),.4,.57)
LIT = material("Chased brass", (255,190,95),.39,.48)
BLUE = material("Aether blue", (40,93,191),.29,.34)
HIGHLIGHT = material("Aether facet", (114,175,252),.26,.32)


def create(name, points, faces, materials, weights, uv=None, smooth=True):
    data = bpy.data.meshes.new("Clothes_"+name)
    data.from_pydata(points,[],faces)
    data.update()
    ob = bpy.data.objects.new(data.name,data)
    SCENE.collection.objects.link(ob)
    ob.parent=RIG
    m = ob.modifiers.new("Fit to KyraRig","ARMATURE")
    m.object = RIG
    groups = {}
    for i,pt in enumerate(points):
        assignment = weights(pt) if callable(weights) else weights[i]
        for k,w in norm(assignment).items():
            if k not in groups:
                assert k in RIG.data.bones,k
                groups[k] = ob.vertex_groups.new(name=k)
            groups[k].add([i],w,"REPLACE")
    if not isinstance(materials,list):
        materials = [materials]*len(faces)
    palette = list(dict.fromkeys(materials))
    for mat in palette:
        data.materials.append(mat)
    layer = data.uv_layers.new(name="Tailoring")
    for p,mat in zip(data.polygons,materials):
        p.use_smooth = smooth
        p.material_index = palette.index(mat)
        coords = [uv[i] if uv is not None else (points[i][0]+points[i][1],points[i][2]) for i in p.vertices]
        seam = max(u for u,v in coords)-min(u for u,v in coords)>.70
        for loop,(u,v) in zip(p.loop_indices,coords):
            layer.data[loop].uv = (u+int(seam and u<.35),v)
    OUTFIT.append(ob)
    return ob


def grid(name, rows, materials, weights, closed=True, reverse=False, smooth=True):
    points = [p for row in rows for p in row]
    n,m = len(rows[0]),len(rows)
    faces, assign = [],[]
    uv = [(i/(n if closed else n-1),j/(m-1)) for j in range(m) for i in range(n)]
    for j in range(m-1):
        for i in range(n if closed else n-1):
            a = j*n+i
            b = j*n+(i+1)%n
            poly = (a,a+n,b+n,b)
            faces.append(poly[::-1] if reverse else poly)
            assign.append(materials(j,i) if callable(materials) else materials)
    return create(name,points,faces,assign,weights,uv,smooth)


def tube(name, path, width, mat, weights, sides=5, closed=False):
    rings = []
    for i,p in enumerate(path):
        before = path[i-1] if i or closed else p
        after = path[(i+1)%len(path)] if closed or i<len(path)-1 else p
        tangent = (Vector(after)-Vector(before)).normalized()
        up = Vector((0,0,1)) if abs(tangent.z)<.85 else Vector((0,1,0))
        left = up.cross(tangent).normalized()
        out = tangent.cross(left)
        rings.append([tuple(Vector(p)+width*(sin(tau*j/sides)*left+cos(tau*j/sides)*out)) for j in range(sides)])
    if closed:
        rings.append(rings[0])
    return grid(name,rings,mat,weights)


def hip(_):
    return {"hip":1}


def spine(p):
    t = ease(.95,1.126,p[2])
    return {"hip":1-t,"spine":t}


def torso_centre(z):
    return ramp(z,[(.88,.035),(.964,.034),(1.035,.051),(1.13,.061),(1.2,.055),(1.26,.051),(1.32,.044),(1.37,.025)])[0]


def corset_edge(a):
    front = max(cos(a),0)
    return 1.317-.020*front+.020*exp(-((abs(a)-.47)/.32)**2)-.0295*exp(-(a/.229)**2)-.026*exp(-((abs(a)-1.48)/.44)**2)-.018*exp(-((abs(a)-2.01)/.31)**2)


def fitted_bodice():
    torso = [f for f,c,arm in zip(F,CENTRES,ARM_F) if .87<c[2]<1.393 and arm<.20]
    # The body already includes the measured gather. Trace that exact shell.
    skin_tree = BVHTree.FromPolygons(P.tolist(),torso)
    n = 64
    angles = np.interp(np.arange(-32,32),[-32,-21,-11,-6,-2,0,2,6,11,21,32],
                       [-pi,-2.36,-1.11,-.495,-.134,0,.134,.495,1.11,2.36,pi])
    heights = []
    for a in angles:
        low = .939+.052*abs(sin(a))
        high = corset_edge(a)
        # Closer courses under the cup follow the change in curvature.
        heights.append([low,(low+1.031)/2,1.031,1.073,1.112,1.157,1.196,1.216,1.229,1.239]
                       +[1.239+(high-.008-1.239)*r for r in (.15,.345,.57,.795)]+[high-.008,high])
    radii = np.zeros((n,len(heights[0])))
    for i,a in enumerate(angles):
        for j,z in enumerate(heights[i]):
            c = torso_centre(z)
            axis = Vector((sin(a),cos(a),0))
            base = Vector((0,c,z))
            hit = skin_tree.ray_cast(base+axis*.26,-axis,.26)[0]
            r = (hit-base).length if hit is not None else .106
            if abs(a)>1.30 and z>1.21:
                r=min(r,.133)
            chest=ease(1.13,1.21,z)*ease(1.43,.95,abs(a))
            radii[i,j]=r+.0053-.0024*chest
    # Work the fullness into the length of the panel. Keep the whole shell
    # above the shape, easing the lower and outer roots in both directions.
    raw=radii.copy()
    distances=np.array(heights)

    tension=np.array([ease(1.35,.72,abs(a)) for a in angles])
    # The panels redistribute tension over a broader part of the torso.
    # Account for unequal course heights, so a change of row spacing never
    # creates an apparent crease in the silk.
    for _ in range(5):
        fair=(np.roll(radii,1,0)+np.roll(radii,-1,0)+2*radii)/4
        frac=(distances[:,1:-1]-distances[:,:-2])/(distances[:,2:]-distances[:,:-2])
        vertical=(1-frac)*radii[:,:-2]+frac*radii[:,2:]
        fair[:,1:-1]=.52*fair[:,1:-1]+.48*vertical
        strength=np.array([0,0,0,0,.12,.45,.83,.94,.94,.94,.90,.86,.75,.66,.5,.5])
        pull=strength[None,:]*tension[:,None]
        radii=np.maximum(raw-.0002,(1-pull)*radii+pull*fair)
    for i,a in enumerate(angles):
        if abs(a)<1.25:
            # Ease for the slanted neckline and small pose differences near
            # the center without piping that tracks an individual lower cup.
            inner=exp(-((abs(a)-.232)/.187)**2)
            outer=exp(-((abs(a)-.69)/.215)**2)
            radii[i,9:]+=inner*np.array([.0008,.0016,.0026,.0032,.0032,.0027,.0025])
            radii[i,10:]+=outer*np.array([.0009,.0015,.0021,.0029,.0027,.00215])
            root=exp(-((abs(a)-1.046)/.176)**2)
            radii[i,9:]+=root*np.array([.0008,.0018,.0032,.0045,.0044,.0032,.0027])
        if 1.65<abs(a)<2.33:
            # At the back of the armhole, a sleeve-weighted body face can fall
            # outside the pattern mask. Continue the course from below instead.
            radii[i,14]=max(radii[i,14],radii[i,13]+.002)
            radii[i,15]=max(radii[i,15],radii[i,14]+.0025) + .00175*exp(-((abs(a)-2.01)/.245)**2)
        radii[i,:2]+=.0025*ease(1.35,.64,abs(a))

    def row(j,d=0,h=0):
        points = []
        for i,a in enumerate(angles):
            z = heights[i][j]
            r = radii[i,j]+d
            points.append((sin(a)*r,torso_centre(z)+cos(a)*r,z+h))
        return points
    rows = [row(j) for j in range(radii.shape[1])]
    # Continuous front fabric and two darker side panels. The two main
    # stays move outward as they rise, carrying the volume into the side seam.
    grid("Bodice",rows,lambda j,i:INDIGO if 25<=i<39 or i<5 or i>=59 else INK,spine)
    grid("Sweetheart", [row(-2,.0002,-.0002),row(-2,.0023),row(-1,.002,.001),row(-1,-.001,.001),
                       row(-1,-.011,-.003)],
         lambda j,i:[GOLD,GOLD,LIT,GOLD][j],spine)
    for i in (0,5,21,25,32,39,43,59):
        path=[row(j,.00185)[i] for j in range(15)]
        tube("Dart%02d"%i,path,.0018 if i!=32 else .00205,GOLD,spine,sides=4 if 25<=i<=39 else 3)
    tube("Peplum",row(0,.001)[::2],.0025,GOLD,spine,sides=4,closed=True)
    for i,((x,y,z),arm) in enumerate(zip(CENTRES,ARM_F)):
        angle = atan2(x,y-torso_centre(z))
        if arm<.2 and .96<z<corset_edge(angle)-.016:
            MASK.add(i)


def fitted_layers():
    normals = np.zeros_like(P)
    for f in F:
        a,b,c = P[f[:3]]
        normals[f] += np.cross(b-a,c-a)
    normals /= np.maximum(1e-8,np.linalg.norm(normals,axis=1)[:,None])
    for name in ("Riding breeches","Sleeves","Gloves"):
        ids = []
        for i,((x,y,z),arm) in enumerate(zip(CENTRES,ARM_F)):
            keep = ((name=="Riding breeches" and arm<.05 and .414<z<.995)
                    or (name=="Sleeves" and arm>.12 and .907<z<1.365 and (abs(x)>.135 or z<1.305))
                    or (name=="Gloves" and arm>.6 and z<.971))
            if keep:
                ids.append(i)
                if name!="Sleeves" or (arm>.37 and z<1.345):
                    MASK.add(i)
        used = sorted(set(k for i in ids for k in F[i]))
        index = {k:i for i,k in enumerate(used)}
        verts,uv = [],[]
        for k in used:
            x,y,z = P[k]
            if name=="Riding breeches":
                offset = .0038
            elif name=="Gloves":
                offset = .00135
            else:
                seam = ease(.92,1.04,z)*ease(1.37,1.30,z)
                fold = .0035*sin((z-.012*sin(22*y)+.014*x)*158)*exp(-((z-1.131)/.053)**2)
                offset = .004+seam*(.006+fold)
            verts.append(tuple(P[k]+normals[k]*offset))
            uv.append((.5+atan2(x,y-.025)/tau,2*z))
        obj = create(name,verts,[tuple(index[j] for j in F[i]) for i in ids],
                     {"Riding breeches":GLOVE,"Sleeves":CLOTH,"Gloves":GLOVE}[name],[WEIGHTS[k] for k in used],uv)
        if name=="Gloves":
            bpy.context.view_layer.objects.active = obj
            mod = obj.modifiers.new("Simplify the glove's fine finger loops","DECIMATE")
            mod.ratio=.31
            bpy.ops.object.modifier_move_to_index(modifier=mod.name,index=0)
            bpy.ops.object.modifier_apply(modifier=mod.name)
    for i,((x,y,z),arm) in enumerate(zip(CENTRES,ARM_F)):
        if arm<.1 and z<=.435:
            MASK.add(i)


def circle(cx,cy,z,rx,ry,n=16,slant=0, power=1.):
    def curve(v):
        return np.sign(v)*abs(v)**power
    return [(cx+rx*curve(sin(tau*i/n)),cy+ry*curve(cos(tau*i/n)),z+slant*sin(tau*i/n)) for i in range(n)]


def box(name,center,size,mat,weights,angle=0,bevel=.004):
    """Octagonal beveled block in the belt's local frame."""
    sx,sy,sz = (v*.5 for v in size)
    bevel = min(bevel,.74*sx,.74*sy,.74*sz)
    rows=[]
    for z,b in ((-sz,bevel),(-sz+bevel,0),(sz-bevel,0),(sz,bevel)):
        w,d = sx-b,sy-b
        k = min(bevel,w*.75,d*.75)
        ring=[]
        for x,y in ((w-k,d),(w,d-k),(w,-d+k),(w-k,-d),(-w+k,-d),(-w,-d+k),(-w,d-k),(-w+k,d)):
            ring.append((center[0]+x*cos(angle)-z*sin(angle),center[1]+y,center[2]+x*sin(angle)+z*cos(angle)))
        rows.append(ring)
    verts=[p for row in rows for p in row]
    faces=[(i,i+8,(i//8+1)*8+(i+1)%8,(i//8)*8+(i+1)%8) for i in range(24)]
    faces += [tuple(range(8)),tuple(range(31,23,-1))]
    create(name,verts,faces,mat,weights,smooth=False)


def collar():
    def cut(z,rx,ry,delta):
        return [(rx*sin(a),.002+ry*cos(a),z-delta*max(0,cos(a))**6)
                for a in np.linspace(.10,tau-.10,36)]
    rows = [cut(1.412,.083,.074,.018),cut(1.418,.077,.071,.017),
            cut(1.431,.069,.062,.013),cut(1.458,.055,.057,.006),
            cut(1.467,.052,.059,.006),cut(1.467,.046,.054,.006)]
    grid("Gorget",rows,lambda j,i:[INK,INDIGO,INDIGO,GOLD,LIT][j],spine,closed=False)
    for i in (0,-1):
        tube("Clasp rail "+str(i),[r[i] for r in rows[:5]],.0024,GOLD,spine)
    # The diamond setting leans out with the neck, with a bright inset facet.
    def diamond(size,depth):
        return [(x*size,.084+depth-z*size*.48,1.411+z*size) for x,z in [(0,1.17),(1,0),(0,-1.17),(-1,0)]]
    rim = [diamond(.031,.000),diamond(.031,.006),diamond(.026,.010),diamond(.020,.010),diamond(.020,.007)]
    grid("Diamond bezel",rim,lambda j,i:[GOLD,LIT,GOLD,INK][j],spine,smooth=False,reverse=True)
    jewels=diamond(.0205,.009)+[(0,.102,1.411)]
    create("Cut sapphire",jewels,[(i,(i+1)%4,4) for i in range(4)],
           [BLUE,HIGHLIGHT,BLUE,HIGHLIGHT],spine,smooth=False)


def armor(sign,label):
    def mantle(_):
        return {"mantle_"+label:.91,"spine":.09}
    def fore(_):
        return {"fore_"+label:1}
    def shoulder(z,rx,ry,tilt,front):
        # The lower point extends over the front sleeve. The top plane slopes out.
        return [(sign*(.162+rx*sin(a)), .017+ry*cos(a),
                 z-tilt*sin(a)-front*(max(0.,cos(a))**8+max(0.,-cos(a))**8))
                for a in np.linspace(0,tau,12,endpoint=False)]
    rows = [shoulder(1.317,.069,.075,.016,.018),
            shoulder(1.320,.080,.091,.017,.018),
            shoulder(1.326,.081,.091,.017,.018),
            shoulder(1.343,.077,.089,.016,.017),
            shoulder(1.395,.067,.078,.014,.002),
            shoulder(1.425,.051,.058,.008,.0),
            shoulder(1.430,.019,.022,.003,.0)]
    plate = grid("Aegis "+label,rows,lambda j,i:[LINING,GOLD,LIT,INDIGO,INDIGO,INK][j],mantle,
                 reverse=sign<0,smooth=False)
    cap = rows[-1]
    create("Ridge "+label,cap,[tuple(range(11,-1,-1)) if sign>0 else tuple(range(12))],INK,mantle,smooth=False)
    tube("Aegis bevel "+label,[rows[i][0] for i in range(3,7)],.00125,GOLD,mantle)
    # Wide cuff, tapered armguard and turned wrist welt in one controlled section.
    profile = [(.911,.309,.077,.034,.039),(.918,.308,.074,.037,.042),
               (.925,.304,.072,.036,.042),(.935,.302,.068,.033,.039),
               (.972,.283,.057,.039,.043),(1.016,.263,.045,.049,.044),
               (1.049,.246,.034,.054,.048),(1.052,.246,.034,.060,.055),
               (1.057,.244,.034,.061,.055),(1.091,.228,.027,.063,.056),
               (1.096,.226,.026,.060,.052),(1.096,.226,.026,.050,.042)]
    rows = [circle(sign*x,y,z,rx,ry,16,sign*rx*.355) for z,x,y,rx,ry in profile]
    grid("Vambrace "+label,rows,lambda j,i:[INK,BOOT,INK,BOOT,BOOT,BOOT,INK,GOLD,GOLD,LIT,GOLD][j],fore)
    tube("Vambrace welt "+label,[r[0] for r in rows[2:7]],.0018,LEATHER,fore)


def boot(sign,label):
    def support(p):
        t=ease(.103,.178,p[2])
        return {"foot_"+label:1-t,"shin_"+label:t}

    # Eight stations from the toe down each side of the last. The ball of
    # the foot rests flat, the toe springs up, the waist rises over the heel.
    last = [(0,.207,.0126),(.023,.203,.0114),(.042,.183,.0045),
            (.052,.137,.001),(.050,.092,.001),(.037,.045,.032),
            (.036,.000,.050),(.033,-.047,.051),(0,-.058,.051)]
    def station(i):
        return min(i,16-i)
    def sole_ring(r,z):
        result=[]
        for i in range(16):
            x,y,h=last[station(i)]
            y=.074+(y-.074)*r
            cx=sign*(.151+.070*max(0.,y))
            result.append((cx+(1 if i<=8 else -1)*x*r,y,h+z))
        return result
    sole_rows=[sole_ring(r,h) for r,h in ((.965,0),(1,.003),(1,.015),(.983,.017),(1,.019),(.975,.022))]
    grid("Stacked welt "+label,sole_rows,lambda j,i:[GLOVE,GLOVE,INK,LEATHER,EDGE][j],support,smooth=False)
    # Quads across the tread follow the arch. A flat ngon would fill it.
    tread=[(0,1,15)]+[(i,i+1,15-i,16-i) for i in range(1,7)]+[(7,8,9)]
    create("Leather sole "+label,sole_rows[0],tread,GLOVE,support,smooth=False)
    heel=[circle(sign*.151,cy,z,rx,ry,12,power=.50) for cy,z,rx,ry in
          [(-.016,.001,.030,.037),(-.016,.006,.031,.038),(-.016,.010,.030,.037),
           (-.015,.043,.033,.039),(-.014,.055,.036,.042)]]
    heel[0]=[(x,y,z+.0032*ease(-.017,-.052,y)) for x,y,z in heel[0]]
    grid("Walking heel "+label,heel,lambda j,i:[GLOVE,LEATHER,BOOT,GLOVE][j],support,smooth=False)
    create("Heel lift "+label,heel[0],[tuple(range(12))],GLOVE,support,smooth=False)
    # Patterned toe cap, instep, heel counter and ankle. The cap seam is
    # scalloped over the vamp. The counter rises higher than the toe box.
    def last_ring(profile):
        out=[]
        for i in range(16):
            x,y,z=profile[station(i)]
            cx=sign*(.151+.070*max(0.,y))
            out.append((cx+(1 if i<=8 else -1)*x,y,z))
        return out
    cap=last_ring([(0,.204,.043),(.022,.201,.041),(.039,.185,.037),
                   (.048,.138,.036),(.046,.092,.041),(.038,.044,.063),
                   (.036,-.002,.077),(.032,-.046,.080),(0,-.057,.081)])
    vamp=last_ring([(0,.178,.057),(.022,.174,.055),(.037,.163,.049),
                    (.044,.130,.045),(.043,.085,.054),(.039,.043,.072),
                    (.038,-.003,.087),(.031,-.042,.089),(0,-.055,.090)])
    saddle=last_ring([(0,.135,.066),(.023,.125,.065),(.036,.115,.060),
                      (.042,.093,.057),(.041,.062,.065),(.041,.028,.080),
                      (.039,-.005,.097),(.029,-.039,.098),(0,-.053,.099)])
    instep=last_ring([(0,.080,.110),(.019,.076,.106),(.032,.067,.095),
                      (.039,.051,.092),(.042,.032,.093),(.042,.012,.097),
                      (.038,-.011,.108),(.027,-.036,.112),(0,-.049,.109)])
    def leg(z,x,y,rx,ry,crease=0,tilt=0):
        return [(a,b,c+crease*cos(2*t+.45)+tilt*sin(t)*sign)
                for (a,b,c),t in zip(circle(sign*x,y,z,rx,ry,16),np.linspace(0,tau,16,endpoint=False))]
    rows=[sole_ring(.96,.021),cap,vamp,saddle,instep]
    rows.extend(leg(*profile) for profile in [
        (.122,.151,.006,.040,.055,-.002,.003),(.130,.151,.005,.044,.055,.001,.005),
        (.136,.151,.005,.041,.051,.002,.006),(.142,.151,.004,.040,.049,-.002,-.004),
        (.148,.151,.003,.043,.050,-.002,-.005),(.154,.151,.002,.039,.047,.001,-.002),
        (.163,.150,.001,.039,.046),(.166,.150,.001,.045,.052),
        (.171,.150,.001,.046,.053),(.196,.148,.000,.045,.051),
        (.200,.148,.000,.044,.050),(.200,.148,.000,.037,.044),
        (.217,.146,-.001,.038,.045),(.254,.143,-.004,.042,.049),
        (.316,.138,-.008,.055,.064),(.365,.133,-.006,.064,.073),
        (.398,.129,-.002,.071,.082),(.418,.128,.004,.071,.082),
        (.422,.128,.005,.075,.086),(.427,.127,.006,.076,.087),
        (.459,.125,.012,.075,.086),(.464,.125,.013,.073,.084),
        (.464,.125,.013,.058,.068)])
    def upper(j,i):
        if j in (11,14,22,25):return LIT
        if j in (12,13,23,24):return GOLD
        if j in (15,26):return INK
        if j in (0,1,2) and (i<3 or i>12):return BOOT
        if (j>15 and i in (0,1,14,15)) or (j<4 and i in (6,7,8,9)):return INK
        return GLOVE if j in (0,1) else BOOT
    grid("Boot "+label,rows,upper,support)
    tube("Vamp piping "+label,[saddle[i] for i in (-3,-2,-1,0,1,2,3)],.00175,LEATHER,support,sides=4)
    for k in (2,-2):
        tube("Calf seam "+str(k)+" "+label,[r[k] for r in rows[16:23]],.00155,LEATHER,support,sides=4)
    tube("Instep seam "+label,[r[0] for r in rows[3:12]],.00185,EDGE,support,sides=4)

    # Strap on the thigh below the coat.
    rows=[]
    for z,extra in [(.704,.007),(.708,.0095),(.739,.0095),(.743,.007),(.743,.001)]:
        ring=[]
        for a in np.linspace(0,tau,20,endpoint=False):
            start=Vector((sign*.099,.051,z+sign*.002*sin(a)))
            axis=Vector((sin(a),cos(a),0))
            hit=LOWER.ray_cast(start,axis,.19)[0]
            ring.append(tuple(hit+extra*axis))
        rows.append(ring)
    grid("Thigh strap "+label,rows,lambda j,i:[EDGE,LEATHER,EDGE,INK][j],lower_weights)


def tails(sign,label):
    rows=[]
    weights=[]
    count=20
    # The two split panels follow the hips at their waistband. The outer line,
    # centre-back slit and swept front edge have separate seam lengths.
    for j in range(13):
        t=j/12
        row=[]
        for i in range(count+1):
            u=i/count
            a = (.02+.69*t**.90)*(1-u)+(pi-.016-.035*t)*u
            z0=.991+.017*sin(a)*sign+.032*max(0.,sin(a)*sign)**2
            tip=.470-.125*exp(-((a-1.42)/.55)**2)+.034*sign*cos(a)-.017*sin(3*a)
            z=z0*(1-t)+tip*t
            flare = ease(.0,.42,t)
            wave = (.007*sin(5*a+.6*sign)+.008*sin(8*a+.30))*flare
            rx=.164+.051*ease(.0,.27,t)+.114*t**1.25+wave
            ry=.141+.030*ease(.0,.19,t)+.037*t+wave
            c=.040-.026*t-.061*t*t
            # Open the fronts outward to clear the legs in motion.
            x=sign*rx*sin(a)
            y=c+ry*cos(a)
            if cos(a)>.10 and z>.470:
                # The thigh and strap are the front obstacle, including the
                # advancing leg. Bridge their envelope with the front panel.
                hit=LOWER.ray_cast((x,.31,z),(0,-1,0),.43)[0]
                if hit is not None:
                    y=max(y,hit.y+.021+.011*ease(.955,.780,z))
            row.append((x,y,z))
            w=ease(.02,.24,t)
            slide=4*t
            segment=min(2,int(slide))
            hem={"hem_"+label+"_"+str(segment):1-min(1,slide-segment),
                 "hem_"+label+"_"+str(segment+1):min(1,slide-segment)}
            garment=blend(hip(None),hem,w*.6)
            carry=ease(.15,.55,cos(a))*ease(.015,.25,t)
            weights.append(blend(garment,lower_weights(row[-1]),.96*carry))
        rows.append(row)
    grid("Split coat "+label,rows,lambda j,i: WINE if i in (0,1,7,13,19) else CLOTH,
         weights,closed=False,reverse=sign>0)
    # A returned border gives the bottom and opening a finished folded edge.
    for edge,path,ids in (("Hem",rows[-1],weights[-(count+1):]),
                          ("Facing",[r[0] for r in rows],weights[::count+1])):
        fold=[(x*.975,y-.004,z+.008) for x,y,z in path]
        grid(edge+" "+label,[path,fold],LINING,ids+ids,closed=False,reverse=sign>0)


def belt():
    def section(a, z, pad):
        # Twist up at one hip and fasten over the overlap of the two skirts.
        height=z+.048*sin(a)
        flare=ease(1.023,.897,height)
        x=(.161+.054*flare+pad-.015*max(0.,-sin(a))**4)*sin(a)
        y=.038+(.144+.027*flare+pad)*cos(a)
        return (x,y,height)
    angles = np.linspace(0,tau,40,endpoint=False)
    band=[ [section(a,z,d) for a in angles] for z,d in [
        (.946,-.009),(.946,0),(.950,.001),(.990,.001),(.994,.000),(.994,-.010)] ]
    grid("Sam Browne",band,lambda j,i:[LEATHER,EDGE,LEATHER,EDGE,LEATHER][j],lower_weights)
    # Double tongue buckle, two keepers and a box leather field pouch.
    angle=.29
    def buckle(x,z):
        return (x*cos(angle)-z*sin(angle)-.016,.208,.966+x*sin(angle)+z*cos(angle))
    for sign in (-1,1):
        box("Buckle jaw "+str(sign),buckle(.035*sign,0),(.010,.012,.066),LIT,hip,angle,.002)
        box("Buckle rail "+str(sign),buckle(0,.028*sign),(.070,.012,.010),GOLD,hip,angle,.002)
    box("Tongue",buckle(.022,0),(.038,.013,.006),LIT,hip,angle,.0014)
    for i in range(3):
        box("Eyelet "+str(i),(-.072-.016*i,.179-.008*i,.950-.004*i),(.006,.004,.006),INK,hip,angle,.001)
    box("Pouch harness",(.148,.138,.987),(.033,.104,.049),LEATHER,lower_weights,-.14,.005)
    box("Scabbard hanger",(-.192,.110,.915),(.044,.109,.039),LEATHER,lower_weights,.14,.004)
    box("Field pouch",(.181,.179,.887),(.077,.059,.134),LEATHER,lower_weights,-.16,.007)
    box("Foldover",(.186,.212,.927),(.077,.013,.052),EDGE,lower_weights,-.16,.004)
    box("Pouch clasp",(.181,.221,.901),(.013,.012,.029),LIT,lower_weights,-.16,.002)
    box("Pouch keeper",(.155,.142,.969),(.037,.080,.078),GOLD,lower_weights,-.16,.003)
    box("Scabbard",(-.208,.152,.834),(.043,.047,.185),LEATHER,lower_weights,.15,.005)
    for i in range(2):
        box("Scabbard collar "+str(i),(-.218+.009*i,.152,.921-.055*i),(.049,.054,.025),GOLD,lower_weights,.15,.002)


fitted_bodice()
fitted_layers()
collar()
for sign,label in [(1,"R"),(-1,"L")]:
    armor(sign,label)
    boot(sign,label)
    tails(sign,label)
belt()
print("TRIANGLES",sum(sum(len(f.vertices)-2 for f in o.data.polygons) for o in OUTFIT))
print("OBJECTS",len(OUTFIT),"MASK",len(MASK))
print("PARTS",[(o.name,sum(len(p.vertices)-2 for p in o.data.polygons)) for o in OUTFIT])
(OUT/"occlusion.json").write_text(json.dumps(sorted(MASK))+"\n")
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"Clothes.blend"),compress=True)
