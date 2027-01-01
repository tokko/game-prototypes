"""Rebuild the Skyway from painterly target 01 in route-local metres."""
from math import cos, pi, sin, sqrt
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector


OUT = Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)


def pigment(hex_code):
    channels = [((hex_code >> bits) & 255) / 255 for bits in (16, 8, 0)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in channels)


def material(name, color, roughness, metal=0, glow=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*pigment(color), 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Emission Color'].default_value = mat.diffuse_color
    shader.inputs['Emission Strength'].default_value = glow
    return mat


MAT = {
    'stone': material('Indigo enamel and cut stone', 0x392952, .79),
    'edge': material('Lavender facet edge', 0x645086, .68),
    'dark': material('Black-violet structural shadows', 0x20182f, .82),
    'trim': material('Warm burnished brass', 0xb87943, .45, .35, .065),
    'seat': material('Damson upholstery', 0x622b52, .87),
    'amber': material('Warm lit glazing', 0xf6a950, .42, .04, 1.64),
    'cream': material('Lamp kernel', 0xffdfa6, .31, .06, 1.42),
    'blue': material('Sapphire windshield', 0x39517c, .25, .16, .055),
    'cyan': material('Skyway flux conduits', 0x78edff, .43, .02, 1.48),
    'garden': material('Weathered amethyst moss', 0x465b62, .96),
    'rock': material('Violet basalt outcrop', 0x65508a, .92),
    'ridge': material('Amethyst ridge facets', 0x8c639d, .87),
}


class Kit:
    """Indexed surfaces grouped by actual material instead of one draw per fitting."""

    def __init__(self, name):
        self.name = name
        self.groups = {}

    def piece(self, vertices, faces, mat):
        points, polygons = self.groups.setdefault(mat, ([], []))
        offset = len(points)
        points.extend((x, -z, y) for x, y, z in vertices)
        polygons.extend(tuple(offset + i for i in f) for f in faces)

    def loft(self, rings, mat, caps=True):
        n = len(rings[0])
        faces = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
                 for j in range(len(rings) - 1) for i in range(n)]
        if caps:
            faces.extend((tuple(reversed(range(n))), tuple(range((len(rings)-1) * n, len(rings) * n))))
        self.piece([v for ring in rings for v in ring], faces, mat)

    def extrude(self, outline, start, end, mat, axis='z'):
        def ring(depth):
            return [(a, b, depth) if axis == 'z' else (depth, b, a) for a, b in outline]
        self.loft([ring(start), ring(end)], mat)

    def block(self, x, y, z, w, h, d, mat, bevel=.065):
        r = min(bevel, w * .22, h * .22, d * .22)
        u, v = w * .5, d * .5
        rings = []
        for dy, inset in [(-h*.5, r*.65), (-h*.5+r, 0), (h*.5-r, 0), (h*.5, r*.65)]:
            a, b = u-inset, v-inset
            c = r * .35
            outline = [(-a+c,-b), (a-c,-b), (a,-b+c), (a,b-c),
                       (a-c,b), (-a+c,b), (-a,b-c), (-a,-b+c)]
            rings.append([(x+dx,y+dy,z+dz) for dx,dz in outline])
        self.loft(rings, mat)

    def radial(self, x, z, profile, mat, sides=8, phase=pi/8, variance=0):
        self.loft([[(x+cos(t)*(r+variance*sin(i*3.1)),y,z+sin(t)*(r+variance*sin(i*3.1)))
                    for i,t in enumerate(phase+2*pi*k/sides for k in range(sides))]
                   for y,r in profile], mat)

    def beam(self, a, b, r, mat, sides=6):
        start, end = Vector(a), Vector(b)
        direction = (end - start).normalized()
        basis = direction.cross(Vector((0, 0, 1)))
        if basis.length_squared < .000001:
            basis = direction.cross(Vector((0, 1, 0)))
        basis.normalize()
        second = direction.cross(basis).normalized()
        self.loft([[tuple(origin+basis*(r*cos(2*pi*i/sides))+second*(r*sin(2*pi*i/sides)))
                    for i in range(sides)] for origin in [start,end]], mat)

    def molding(self, path, width, face_z, depth, mat):
        # A continuous rectangular section gives highlights a stable tangent at corners.
        rings = []
        for i, current in enumerate(path):
            prior, later = path[max(0, i-1)], path[min(len(path)-1, i+1)]
            normal = Vector((later[1]-prior[1], prior[0]-later[0])).normalized()
            x,y = current
            points = [(x+normal.x*q*width*.5, y+normal.y*q*width*.5, face_z+d)
                      for q,d in [(-1,0),(1,0),(1,depth),(-1,depth)]]
            rings.append(points)
        self.loft(rings, mat)

    def finish(self):
        root = bpy.data.objects.new(self.name, None)
        bpy.context.scene.collection.objects.link(root)
        for mat, (points, faces) in self.groups.items():
            mesh = bpy.data.meshes.new(self.name + ' ' + mat)
            mesh.from_pydata(points, [], faces)
            bm = bmesh.new()
            bm.from_mesh(mesh)
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
            bm.to_mesh(mesh)
            bm.free()
            mesh.update()
            obj = bpy.data.objects.new(MAT[mat].name, mesh)
            bpy.context.scene.collection.objects.link(obj)
            obj.parent = root
            mesh.materials.append(MAT[mat])
        return root


def pendant(k, x, y, z):
    k.beam((x,y+.16,z),(x,y+.81,z),.015,'trim',8)
    for cy,r in [(y+.18,.115),(y-.188,.09)]:
        k.radial(x,z,[(cy-.023,r*.73),(cy+.002,r),(cy+.043,r*.56)],'trim')
    k.radial(x,z,[(y-.166,.058),(y-.12,.105),(y+.035,.135),(y+.15,.085)],'amber')
    k.radial(x,z,[(y-.093,.031),(y+.06,.061),(y+.118,.014)],'cream',6)
    for i in range(8):
        t = i*pi/4+pi/8
        edge = [(x+r*cos(t),y+h,z+r*sin(t)) for r,h in [(.062,-.164),(.138,.033),(.09,.15)]]
        for a,b in zip(edge, edge[1:]):
            k.beam(a,b,.009,'trim')


def observation():
    k = Kit('SkywayObservation')
    k.block(1,-.143,3.075,6.6,.286,7.19,'stone')
    k.block(.96,-.012,3.08,5.83,.028,6.52,'dark')
    arc = [(-.82,.53),(-.86,1.14),(-.82,1.61),(-.66,2.025),(-.42,2.38),(-.07,2.69),
           (.37,2.90),(1.05,2.95),(1.80,2.87),(2.57,2.71),(3.32,2.51),(4.14,2.28),(4.15,.42)]
    # Deep carved purple stone outside, a gold lip on the aperture on the inside.
    k.molding(arc,.38,-.544,.61,'stone')
    k.molding(arc,.18,-.42,.51,'edge')
    k.molding(arc,.038,.101,.041,'trim')
    for i in [3,5,7,9,10]:
        p,q = arc[i],arc[i+1]
        k.molding([p,(p[0]+(q[0]-p[0])*.13,p[1]+(q[1]-p[1])*.13)],.19,.062,.047,'dark')
    roof = [(-2.20,2.39),(-.94,2.69),(.35,3.05),(1.66,3.04),(3.13,2.71),(4.25,2.39),
            (4.25,2.30),(3.13,2.62),(1.66,2.95),(.35,2.96),(-.94,2.60),(-2.20,2.31)]
    k.extrude(roof,-.45,6.70,'stone')
    for x1,x2,y1,y2 in [(-2.20,-.94,2.37,2.67),(-.94,.35,2.67,3.02),(.35,1.66,3.02,3.01),
                           (1.66,3.13,3.01,2.68),(3.13,4.25,2.68,2.37)]:
        k.extrude([(x1,y1),(x2,y2),(x2,y2-.102),(x1,y1-.102)],.988,1.155,'dark')
        k.extrude([(x1,y1-.08),(x2,y2-.08),(x2,y2-.102),(x1,y1-.102)],1.151,1.165,'trim')
    xs = [-2.30,-1.45,-.58,.35,.80,1.99,3.17,4.40]
    top = lambda x: .82-.12*(x-max(.35,min(x,.80)))
    k.extrude([(xs[0],0),(xs[-1],0)]+[(x,top(x)-.038) for x in reversed(xs)],-.588,-.291,'stone')
    for a,b in zip(xs,xs[1:]):
        scale = .012
        if a != xs[0]:
            a += scale
        if b != xs[-1]:
            b -= scale
        k.extrude([(a,top(a)-.036),(b,top(b)-.036),(b,top(b)),(a,top(a))],-.552,-.277,'edge')
        k.beam((a,top(a)-.023,-.273),(b,top(b)-.023,-.273),.009,'trim')
        mid = (a+b)*.5
        k.extrude([(a+.045,.18),(mid,.12),(b-.045,.18),(b-.045,top(b)-.15),
                   (mid,top(mid)-.10),(a+.045,top(a)-.15)],-.294,-.252,'dark')
        k.beam((a+.15,.25,-.247),(b-.15,top(b)-.24,-.247),.012,'stone')
    k.block(4.21,.19,-.145,.32,.38,.55,'edge')
    for s,x in [(-1,-2.16),(1,4.24)]:
        k.block(x,.36,3.45,.18,.72,6.98,'stone')
        k.block(x,.72,3.45,.19,.04,6.92,'trim')
        for z in [2.78,4.79]:
            k.block(s*1.52,.245,z,.86,.27,1.25,'dark')
            k.block(s*1.52,.43,z,.88,.26,1.22,'seat',.10)
            k.block(s*1.95,.79,z,.17,.81,1.26,'seat',.10)
            k.block(s*1.52,.195,z,.94,.055,1.29,'trim')
        for z in [4.79,6.58]:
            k.beam((x,.68,z),(x,2.46,z),.089,'edge',8)
        k.block(s*1.4,-.37,3.1,.11,.08,7.03,'cyan')
    pendant(k,-.078,1.95,-.31)
    k.block(0,1.2,6.63,3.9,2.50,.19,'stone')
    for x in [-.45,.45]:
        k.block(x,1.53,6.53,.61,1.31,.10,'trim')
        k.block(x,1.55,6.46,.52,1.18,.042,'amber',.08)
    return k.finish()


def oblong(x, y, w, h, corner):
    a,b=w*.5,h*.5
    return [(x-a+corner,y-b),(x+a-corner,y-b),(x+a,y-b+corner),(x+a,y+b-corner),
            (x+a-corner,y+b),(x-a+corner,y+b),(x-a,y+b-corner),(x-a,y-b+corner)]


def car(name, scenic=False, rear=False):
    k = Kit(name)
    length = 12.1 if scenic else 7.60
    start = 0 if scenic else -.56
    end = start+length
    w = 1.86 if scenic else 2.05
    roof = 2.7 if scenic else 2.9
    section = [(-w+.4,-.38),(w-.4,-.38),(w,.14),(w,2.19),(w-.28,roof),
               (-w+.28,roof),(-w,2.19),(-w,.14)]
    k.extrude(section,start,end,'stone')
    k.block(0,roof+.011,start+length*.5,w*1.69,.13,length-.15,'edge',.085)
    k.block(0,-.415,start+length*.5,w*1.48,.21,length-.22,'dark')
    for s in [-1,1]:
        k.block(s*w,.685,start+length*.5,.062,.077,length-.16,'trim')
        k.block(s*(w+.026),2.15,start+length*.5,.076,.073,length-.07,'edge')
        k.block(s*(w-.61),-.465,start+length*.5,.11,.09,length-.20,'cyan')
        n=5 if scenic else 4
        cell=(length-.56)/n
        for i in range(n):
            z=start+.29+(i+.5)*cell
            a,b=sorted((s*(w-.013),s*(w+.064)))
            k.extrude(oblong(z,1.40,cell-.115,1.34,.14),a,b,'dark',axis='x')
            a,b=sorted((s*(w+.047),s*(w+.095)))
            k.extrude(oblong(z,1.41,cell-.192,1.23,.135),a,b,'trim',axis='x')
            a,b=sorted((s*(w+.093),s*(w+.101)))
            k.extrude(oblong(z,1.42,cell-.292,1.12,.122),a,b,'amber',axis='x')
            k.block(s*(w+.104),1.411,z,.021,1.115,.037,'dark',.005)
            k.block(s*(w+.106),1.72,z,.027,.05,cell-.302,'trim',.009)
            k.block(s*(w+.03),.36,z,.052,.23,cell-.28,'edge')
        for z in [start+.57,end-.57]:
            k.block(s*(w-.43),-.27,z,.51,.28,.84,'dark')
    for head_z, direction in [(start,-1),(end,1)]:
        slope = (1.95 if scenic else .43) if direction==-1 or rear else .18
        tip = head_z+direction*slope
        nose = [(-w+.34,.02,head_z), (w-.34,.02,head_z),
                (w-.32,.46,head_z), (-w+.32,.46,head_z)]
        k.loft([nose,[(x*.85,y*.74,tip) for x,y,z in nose]],'edge')
        # Separate raked glazing from the stone nose so the lit window reads at a distance.
        upper = [(-w+.18,2.41,head_z-direction*.07),(w-.18,2.41,head_z-direction*.07)]
        lower = [(w-.34,.40,tip),(-w+.34,.40,tip)]
        glass = [*upper,*lower]
        k.piece(glass,[(0,1,2,3)],'blue')
        for a,b in zip(glass,glass[1:]+glass[:1]):
            k.beam(a,b,.046,'trim',8)
        k.beam((0,.4,tip),(0,2.41,head_z-direction*.07),.038,'dark')
        for x in [-.69,.69]:
            k.block(x,.23,tip+direction*.019,.49,.107,.079,'cream',.035)
    return k.finish()


def arch_path(cx, base, width, height):
    a = width*.5
    spring = height*.59
    return [(cx-a,base),(cx-a,base+spring)] + [
        (cx-a*cos(pi*i/8),base+spring+(height-spring)*sin(pi*i/8))
        for i in range(1,8)
    ] + [(cx+a,base+spring),(cx+a,base)]


def station():
    k=Kit('SkywayStationFacade')
    k.block(0,4,.34,120,7.99,.70,'stone')
    k.block(0,7.93,-1.98,120,.35,5.1,'dark')
    k.block(0,7.66,-.13,120,.20,.27,'edge')
    k.block(0,7.58,-.275,120,.052,.12,'trim')
    for x in range(-54,55,9):
        k.block(x,.48,-.04,8.94,.87,.19,'dark')
        k.block(x,5.69,-.023,8.83,.12,.19,'edge')
        k.block(x-4.30,3.31,-.142,.41,5.85,.54,'edge')
        arch=arch_path(x,1.6,6.4,5.13)
        inset=arch_path(x,1.6,5.32,4.6)
        k.extrude(arch,-.095,-.07,'dark')
        k.molding(arch,.42,-.29,.21,'edge')
        k.molding(inset,.14,-.34,.27,'trim')
        for s in [-1,1]:
            pane=arch_path(x+s*1.26,1.71,2.28,3.43)
            k.extrude(pane,-.281,-.071,'amber')
            k.block(x+s*1.26,2.82,-.305,.047,2.25,.04,'trim')
        k.block(x,1.57,-.39,5.63,.18,.58,'edge')
        k.block(x,2.79,-.345,5.15,.066,.059,'trim')
    k.block(58.30,3.31,-.142,.42,5.85,.54,'edge')
    return k.finish()


def village():
    k=Kit('SkywayVillage')
    k.radial(0,0,[(-73,.8),(-55,18),(-36,29),(-13,40),(0,48)],'rock',13,0,1.9)
    k.radial(0,0,[(-3,47),(.25,48.6),(.75,43.2)],'edge',13,0,1.9)
    k.radial(0,0,[(.72,43),(.91,42)],'garden',13,0,1.2)
    for i in range(11):
        t=2*pi*i/11
        x,z=36*cos(t),36*sin(t)
        k.radial(x,z,[(-38-i%4*3,.48),(-20-i%3*3,4.6),(-4,8.7)],'ridge',5,t)
        k.beam((x*1.22,-7,z*1.22),(x*.95,-35,z*.95),.38,'rock',4)
    for i in range(18):
        t=i*2.39996323
        r=9+sqrt(i)*6.8
        x,z=cos(t)*r,sin(t)*r
        h=6.9+i%3*1.52
        width,depth=6.55+i%2*.6,5.75+i%3*.65
        k.block(x,.95+h*.5,z,width,h,depth,'edge',.29)
        k.radial(x,z,[(h+.65,max(width,depth)*.77),(h+1.11,max(width,depth)*.79),
                      (h+5.61,.3)],'stone',4,pi*.25)
        for s in [-1,1]:
            for dx in [-width*.25,width*.23]:
                pane=arch_path(x+dx,2.5,1.74,2.7)
                k.extrude(pane,z+s*(depth*.5+.02),z+s*(depth*.5+.075),'amber')
                k.block(x+dx,3.3,z+s*(depth*.5+.089),.083,1.62,.10,'dark')
            for dz in [-depth*.27,depth*.23]:
                pane=arch_path(z+dz,2.46,1.81,2.61)
                k.extrude(pane,x+s*(width*.5+.021),x+s*(width*.5+.105),'amber',axis='x')
            k.block(x,6.34,z+s*(depth*.5+.017),width*.91,.15,.075,'trim')
        k.block(x,.79,z,width+.72,.54,depth+.72,'dark',.19)
    for x,z,h,r in [(1,0,36,5),(-22,9,25,3.7),(19,14,22,3.2)]:
        k.radial(x,z,[(.9,r),(h-.65,r),(h,r*.85)],'edge',6)
        k.radial(x,z,[(h-1,r*.97),(h,r*1.41),(h+.85,r*1.34),(h*1.70,.20)],'stone',6)
        for cy in [h*.48,h*.70,h*.89]:
            for j in range(6):
                a = j*pi/3
                xx,zz=x+r*.88*cos(a),z+r*.88*sin(a)
                k.radial(xx,zz,[(cy-.5,.36),(cy+1.02,.36),(cy+1.45,.12)],'amber',5)
        k.radial(x,z,[(h*1.67,.24),(h*1.76,.24),(h*1.82,.095)],'trim',6)
    return k.finish()


observation()
car('SkywayService')
car('SkywayScenic',scenic=True)
car('SkywayScenicRear',scenic=True,rear=True)
station()
village()
for obj in bpy.context.scene.objects:
    obj.select_set(True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'Skyway.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(OUT / 'skyway.glb'),export_format='GLB',export_normals=True)
