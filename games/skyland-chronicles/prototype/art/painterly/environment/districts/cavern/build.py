"""Rebuild the farms and the two crossings in their existing gameplay coordinates."""

import math
import random
from pathlib import Path

import bpy


ROOT = Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = 'METRIC'


def linear(channel):
    return channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4


def color(hex_rgb):
    return tuple(linear(((hex_rgb >> n) & 255) / 255.0) for n in (16, 8, 0))


def material(name, roughness, metallic=0, glow=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    attr = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Paint'
    mat.node_tree.links.new(attr.outputs['Color'], shader.inputs['Base Color'])
    if glow:
        shader.inputs['Emission Color'].default_value = (*color(glow), 1)
        shader.inputs['Emission Strength'].default_value = 1.65
    return mat


STONE = material('Basalt, brushed violet', 0.85)
WOOD = material('Stained wood and copper panels', 0.72)
BRASS = material('Worn brass', 0.46, 0.51)
AMBER = material('Amber lamp and signage', 0.46, glow=0xff9949)
STONE_TONES = [0x37264f, 0x423058, 0x57366c, 0x513a70, 0x684484, 0x312542]


class Mesh:
    def __init__(self):
        self.verts = []
        self.faces = []
        self.paints = []
        self.indices = {}
        self.polygons = set()
        self.mats = []

    def face(self, points, paint, mat=STONE):
        if mat not in self.mats:
            self.mats.append(mat)
        ids = []
        for point in points:
            coord = tuple(round(v, 6) for v in point)
            if coord not in self.indices:
                self.indices[coord] = len(self.verts)
                self.verts.append((coord[0], -coord[2], coord[1]))
            ids.append(self.indices[coord])
        if len(set(ids)) != len(ids):
            return
        signature = tuple(sorted(ids))
        if signature in self.polygons:
            return
        self.polygons.add(signature)
        self.faces.append(ids)
        self.paints.append((color(paint), self.mats.index(mat)))

    def solid(self, section, near, far, paint, mat=STONE, bevel=0.0):
        """A closed wall piece with a narrow chamfer, open space is modeled between pieces."""
        cx = sum(p[0] for p in section) / len(section)
        cy = sum(p[1] for p in section) / len(section)
        if bevel:
            inset = [(px + (cx - px) * bevel, py + (cy - py) * bevel) for px, py in section]
            depth = min((near - far) / 3, 0.09)
            rings = [(inset, near), (section, near - depth), (section, far + depth), (inset, far)]
        else:
            rings = [(section, near), (section, far)]
        loops = [[(x, y, z) for x, y in path] for path, z in rings]
        self.face(loops[0], paint, mat)
        self.face(list(reversed(loops[-1])), paint, mat)
        for first, last in zip(loops, loops[1:]):
            for i, a in enumerate(first):
                j = (i + 1) % len(first)
                self.face([a, last[i], last[j], first[j]], paint, mat)

    def box(self, x, y, z, width, height, depth, paint, mat=STONE, bevel=0.0):
        u, v = width / 2, height / 2
        self.solid([(x-u, y-v), (x+u, y-v), (x+u, y+v), (x-u, y+v)], z+depth/2, z-depth/2, paint, mat, bevel)

    def beam(self, first, last, radius, paint, mat=BRASS, sides=5):
        from mathutils import Vector
        a, b = Vector(first), Vector(last)
        axis = (b-a).normalized()
        tangent = axis.cross(Vector((0, 0, 1)) if abs(axis.z) < .8 else Vector((0, 1, 0))).normalized()
        bitangent = axis.cross(tangent)
        offsets = [radius*(math.cos(k*math.tau/sides)*tangent+math.sin(k*math.tau/sides)*bitangent) for k in range(sides)]
        for index, vector in enumerate(offsets):
            next_vector = offsets[(index+1) % sides]
            self.face([a+vector, a+next_vector, b+next_vector, b+vector], paint, mat)
        self.face([a+v for v in reversed(offsets)], paint, mat)
        self.face([b+v for v in offsets], paint, mat)

    def object(self, name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        if mesh.validate(verbose=True):
            raise RuntimeError(f'{name} has invalid geometry')
        for mat in self.mats:
            mesh.materials.append(mat)
        rgb = mesh.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='CORNER')
        for polygon, (shade, mat_index) in zip(mesh.polygons, self.paints):
            polygon.material_index = mat_index
            for corner in polygon.loop_indices:
                rgb.data[corner].color = (*shade, 1)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def arch_shell(name, grotto=False):
    mesh = Mesh()
    rng = random.Random(72 if grotto else 114)
    n = 15 if grotto else 17
    for k in range(n):
        a, b = [m/n*math.pi for m in (k, k+1)]
        outer_r = 1.0 + (.24 if grotto else .17) + rng.uniform(-.027, .027)
        if grotto:
            outer_r += .09 * math.sin(k*1.76)
        outer_h = 1.0 + (.37 if grotto else .19) + rng.uniform(-.04, .055)
        midpoint = (a+b)/2
        outer = [(math.cos(a)*outer_r, math.sin(a)*outer_h),
                 (math.cos(midpoint)*(outer_r+.026), math.sin(midpoint)*(outer_h+.045)),
                 (math.cos(b)*outer_r, math.sin(b)*outer_h)]
        inner = [(math.cos(a), math.sin(a)), (math.cos(b), math.sin(b))]
        outline = [*inner, *reversed(outer)]
        tint = ([0x392952,0x44325d,0x4a2d66,0x563879,0x38264e] if grotto else STONE_TONES)[k % (5 if grotto else 6)]
        depth = .85 + rng.uniform(-.1,.24)
        mesh.solid(outline, depth, -.98, tint, bevel=.065)
        for side in (-1, 1):
            edge = [(x*1.022, y*1.023) for x,y in inner]
            mesh.beam((edge[0][0], edge[0][1], depth-.02 if side==1 else -.99),
                      (edge[1][0], edge[1][1], depth-.02 if side==1 else -.99),
                      .012, 0x775995 if not grotto else 0x694181, STONE, 4)
        if grotto and 2 <= k < n-2 and k%2:
            tip = (math.cos(midpoint)*1.025, math.sin(midpoint)*1.016, depth+.25)
            wide_a = (math.cos(a)*outer_r*.99, math.sin(a)*outer_h*.91, depth-.38)
            wide_b = (math.cos(b)*outer_r*1.02, math.sin(b)*outer_h*.99, depth-.30)
            ridge = (math.cos(midpoint)*outer_r*.99, math.sin(midpoint)*outer_h*.98, depth+.44)
            mesh.face([tip,wide_a,ridge], 0x64417e)
            mesh.face([tip,ridge,wide_b], 0x432957)
            mesh.face([ridge,wide_a,wide_b], 0x351f51)
    mesh.object(name)


MAIN_RINGS = [(0,36),(0,27),(-1,17),(-2,6),(0,-6),(2,-18),(3,-30),(1,-42),(-2,-54),(-1,-68),(1,-82),(0,-102)]


def vaulted_run(name, rings, width, height, seed, gaps):
    """Split inward-facing rock facets, with narrow transverse mineral ridges."""
    rng = random.Random(seed)
    m = Mesh()
    count = 18
    positions = []
    for rx, rz in rings:
        row = []
        for k in range(count+1):
            turn = k/count*math.pi
            ripple = rng.uniform(.93,1.065)
            row.append((rx+math.cos(turn)*width*ripple, math.sin(turn)*height*ripple,
                        rz+rng.uniform(-1.0,1.0)*math.sin(turn)))
        positions.append(row)
    for row, (front, back) in enumerate(zip(positions,positions[1:])):
        mid_z = (rings[row][1]+rings[row+1][1])/2
        for k in range(count):
            if any(start <= mid_z <= end and ((k < 4 and side > 0) or (k >= count-4 and side < 0))
                   for side,start,end in gaps):
                continue
            a,b,c,d = front[k],back[k],back[k+1],front[k+1]
            t = rng.uniform(.31,.67)
            center = tuple((u*t+v*(1-t)+w*t+q*(1-t))*.5 for u,v,w,q in zip(a,b,c,d))
            center = (center[0]*rng.uniform(.974,1.023),center[1]*rng.uniform(.83,.96),center[2])
            shades = (0x241d3e,0x2d224a,0x382756,0x443165,0x3f275e,0x523373)
            start = rng.randrange(6)
            for j,(u,v) in enumerate(((a,b),(b,c),(c,d),(d,a))):
                m.face([u,v,center],shades[(start+j%3)%len(shades)])
            if (k+row)%4==0 and 1 < k < count-2:
                ridge = (center[0]*.97,center[1]*.945,center[2]+.16)
                m.face([a,center,ridge],0x614081)
                m.face([a,ridge,d],0x482d65)
    m.object(name)


def tavern():
    m = Mesh()
    # Full open entry, with a second band of rough crystalline stones around the trim.
    inner = [(-2.66,.08),(-2.66,3.54),(-2.31,4.14),(-1.28,4.63),(0,4.94),
             (1.28,4.63),(2.31,4.14),(2.66,3.54),(2.66,.08)]
    outer = [(-4.3,.04),(-4.26,3.74),(-3.78,4.87),(-2.05,6.52),(0,7.53),
             (2.05,6.52),(3.78,4.87),(4.26,3.74),(4.3,.04)]
    for j in range(len(inner)-1):
        a,b = inner[j:j+2]
        c,d = outer[j:j+2]
        polygon = [a,b,d,c]
        m.solid(polygon,.34,-.39,STONE_TONES[(j+1)%6],bevel=.045)
        middle = [(a[0]*.79+c[0]*.21,a[1]*.78+c[1]*.22),(b[0]*.79+d[0]*.21,b[1]*.78+d[1]*.22)]
        m.solid([a,b,*reversed(middle)],.49,.22,0x8c5141,WOOD,.035)
        m.beam((*a,.53),(*b,.53),.046,0xe29d4c,BRASS,6)
        m.beam((*c,.38),(*d,.38),.052,0x885373,STONE,5)
        if j in (0,7):
            for y in (.22,.62,1.12,1.61,2.1,2.58,3.05):
                x = math.copysign(rng_tavern((int(y*100)+j),3.11,4.12),a[0])
                m.beam((x-.12,y,.36),(x+.16,y+.06,.37),.023,0x875477,STONE,4)
    # Sculpted overhanging pitched roof with three beveled crystalline shingles across each pitch.
    for side in (-1,1):
        outer_roof=(side*4.42,4.87,.53)
        ridge=(0,7.58,.48)
        for j in range(5):
            a,b = j/5,(j+1)/5
            def at(t,z,dip=0):
                h = 4.87+(7.58-4.87)*t
                return (side*(1-t)*4.42,h-.085*z+dip,z)
            quad=[at(a,.54),at(b,.54),at(b,-8.25),at(a,-8.25)]
            m.face(quad,STONE_TONES[(j+2)%6])
            m.face([quad[0],at(a,.56,-.18),at(b,.55,-.18),quad[1]],0x684775)
            m.beam(quad[0],quad[1],.051,0x9d6975,STONE,5)
            m.beam(quad[0],quad[-1],.07,0x483054,STONE,5)
        m.beam(outer_roof,ridge,.071,0xca8047,BRASS,6)
    m.solid([(-.86,5.48),(.86,5.48),(1.05,6.03),(.79,6.73),(-.79,6.73),(-1.05,6.03)],.58,.31,0x493049,WOOD,.078)
    cup = [(-.42,6.48),(.42,6.48),(.35,6.2),(.18,5.99),(0,5.94),(-.18,5.99),(-.35,6.2),(-.42,6.48)]
    for a,b in zip(cup,cup[1:]):
        m.beam((*a,.651),(*b,.651),.043,0xffcf85,AMBER,6)
    m.beam((0,5.94,.65),(0,5.67,.65),.037,0xffce73,AMBER,6)
    m.beam((-.27,5.67,.65),(.27,5.67,.65),.041,0xffce73,AMBER,6)
    m.object('TavernFacade')


def rng_tavern(seed, start, end):
    return random.Random(seed).uniform(start,end)


def door(name, handle_side):
    m=Mesh()
    m.solid([(-.9,.10),(.9,.10),(.9,4.35),(-.9,4.35)],.08,-.08,0x403045,WOOD,.045)
    for face in (-1,1):
        z=face*.116
        for x in (-.81,.81):
            m.box(x,2.23,z,.13,4.23,.14,0xab7246,BRASS,.2)
        for y in (.19,1.08,4.26):
            m.box(0,y,z,1.67,.13,.15,0xb67a48,BRASS,.19)
        for row in range(4):
            for column in range(2):
                x, y = (column-.5)*.81,1.51+row*.68
                mids = .3 if row==3 else .34
                points = [(x-.33,y),(x,y-mids),(x+.33,y),(x,y+mids)]
                z0,z1 = max(z+face*.03,z-face*.05),min(z+face*.03,z-face*.05)
                m.solid(points,z0,z1,[0x704054,0x895044,0x6f4968][(column+row)%3],WOOD,.1)
                for a,b in zip(points,[*points[1:],points[0]]):
                    m.beam((*a,z+face*.055),(*b,z+face*.055),.016,0xb47448,BRASS,4)
        m.box(handle_side*.61,2.08,z+face*.067,.21,.56,.05,0x9c6a48,BRASS,.12)
        m.beam((handle_side*.61,1.92,z+face*.136),(handle_side*.61,2.23,z+face*.136),.062,0xcf9754,BRASS,6)
    m.object(name)


def freight_bridge():
    m=Mesh()
    m.box(0,-.22,0,30,.44,3.18,0x513c70,bevel=.035)
    for side in (-1,1):
        z=1.5*side
        length=27.5 if side==1 else 30
        x1,x2=-15,-15+length
        m.box((x1+x2)/2,.08,z,length,.16,.29,0x79578a,bevel=.018)
        m.beam((x1,.985,z),(x2,.985,z),.063,0x9b769d,BRASS)
        for cell in range(19 if side==1 else 20):
            left=x1+cell*length/(19 if side==1 else 20)
            right=x1+(cell+1)*length/(19 if side==1 else 20)
            m.beam((left,.13,z),(left,.985,z),.037,0x826086,BRASS,4)
            m.beam((left,.19,z),(right,.92,z),.029,0x65486f,BRASS,4)
            m.beam((right,.19,z),(left,.92,z),.029,0x65486f,BRASS,4)
        m.beam((x2,.13,z),(x2,.985,z),.037,0x826086,BRASS,4)
    m.object('FreightBridge')


def market_stall():
    m=Mesh()
    m.box(0,1.9,0,3.6,3.8,2.7,0x3d2c49,WOOD,.07)
    m.box(0,.84,1.95,3.7,1.5,1.01,0x593950,WOOD,.065)
    m.box(0,1.65,1.95,3.9,.18,1.2,0xa06c54,WOOD,.06)
    m.box(0,2.12,1.385,2.36,1.77,.16,0xa37150,BRASS,.07)
    m.box(0,2.12,1.495,2.12,1.53,.1,0x442d43,WOOD,.065)
    for i in (-1,0,1):
        m.box(i*.65,2.13,1.551,.55,1.39,.039,0xbd8655,AMBER,.04)
    for z in (1.48,1.57):
        for yy in (1.27,2.12,2.96):
            m.box(0,yy,z,2.32,.072,.077,0x8a5a42,WOOD)
    for x in (-.99,-.325,.325,.99):
        m.box(x,2.12,1.58,.088,1.64,.06,0x93664b,BRASS,.07)
    # Canopy scallops and brackets sit above the walkable stall front.
    for i in range(8):
        x=-1.87+i*.53
        c=0x5a365b if i%2 else 0x673f68
        m.face([(x-.26,3.68,1.33),(x+.26,3.68,1.33),(x+.26,3.08,2.93),(x-.26,3.08,2.93)],c,WOOD)
        m.face([(x-.26,3.08,2.93),(x+.26,3.08,2.93),(x+.23,2.81,2.92),
                (x,2.68,2.92),(x-.23,2.81,2.92)],c,WOOD)
    for x in (-1.68,1.68):
        m.beam((x,2.64,1.34),(x,3.11,2.71),.059,0xa57c58)
    m.object('MarketStall')


def terrace_bed():
    m=Mesh()
    rng=random.Random(826)
    n=10
    levels=[(0,.91),(.23,1.01),(.69,1.0),(.93,.985),(1,.919)]
    for face in (-1,1):
        for k in range(n):
            z=-3.85+7.7*k/n
            zz=-3.85+7.7*(k+1)/n
            for band,((ay,ax),(by,bx)) in enumerate(zip(levels,levels[1:])):
                a,b=(face*ax,ay,z),(face*ax,ay,zz)
                c,d=(face*bx,by,zz),(face*bx,by,z)
                facet=tuple((u+v+w+t)*.25 for u,v,w,t in zip(a,b,c,d))
                facet=(facet[0]*rng.uniform(.99,1.12),facet[1],facet[2])
                tint=[0x3e2d58,0x54366d,0x5f3d75,0x795487][band]
                m.face([a,b,facet],tint)
                m.face([b,c,facet],STONE_TONES[(k+band)%6])
                m.face([c,d,facet],tint)
                m.face([d,a,facet],STONE_TONES[(k+band+1)%6])
    m.face([(-.919,1,-3.85),(-.919,1,3.85),(.919,1,3.85),(.919,1,-3.85)],0x5a3b63)
    for z in (-3.85,3.85):
        for (ay,ax),(by,bx) in zip(levels,levels[1:]):
            m.face([(-ax,ay,z),(ax,ay,z),(bx,by,z),(-bx,by,z)],0x5d416f)
    m.object('TerraceBed')


ROAD = [(0,36,0),(1.5,22,0),(1.5,10,.1),(1.5,-2,1.8),(1,-16,3.2),(3,-30,5.2),(1,-42,5.8),(-2,-56,2.8),(-1,-70,0),(1,-88,0),(0,-102,0)]


def tiles(m, points, tint, rng, inset=.963):
    center=tuple(sum(p[i] for p in points)/4 for i in range(3))
    broad=[tuple(center[i]+(p[i]-center[i])*inset for i in range(3)) for p in points]
    top=[(center[0]+(x-center[0])*.959,y+.011,center[2]+(z-center[2])*.959) for x,y,z in broad]
    lower=[(x,y-.025,z) for x,y,z in broad]
    ridge = (center[0]+rng.uniform(-.15,.15),center[1]+rng.uniform(.013,.023),center[2]+rng.uniform(-.15,.15))
    for i,a in enumerate(top):
        j=(i+1)%4
        m.face([a,top[j],ridge],tint if i%2 else STONE_TONES[(tint+i)%6])
        m.face([lower[i],lower[j],top[j],a],0x443052 if i%2 else 0x654575)


def paving():
    rng=random.Random(890)
    m=Mesh()
    for i,((x,z,y),(xx,zz,yy)) in enumerate(zip(ROAD,ROAD[1:])):
        width={0:13,2:7}.get(i,8)
        row_count=round(abs(z-zz)/1.08)
        cols=5 if i==0 else 4
        rows=[]
        for row in range(row_count+1):
            line=[]
            for j in range(cols+1):
                t=(row+rng.uniform(-.22,.22))/row_count if 0<row<row_count else row/row_count
                xin=(j/cols-.5)*width + (rng.uniform(-.24,.24) if 0<j<cols else 0)
                line.append((x+(xx-x)*t+xin,y+(yy-y)*t+.059,z+(zz-z)*t))
            rows.append(line)
        for row in range(row_count):
            for j in range(cols):
                tiles(m,[rows[row][j],rows[row][j+1],rows[row+1][j+1],rows[row+1][j]],rng.choice(STONE_TONES),rng)
    m.object('CultivationPaving')


def grotto():
    rng=random.Random(609)
    m=Mesh()
    # Continuous uneven cleavages behind the crossing. Share the vertices between
    # shards so the wall reads as solid rock rather than as stacked blockwork.
    walls=[]
    for row in range(5):
        line=[]
        for column in range(8):
            x=69.85+column*1.24
            k=rng.uniform(-.13,.14) if column in (0,7) else rng.uniform(-.52,.46)
            y=row*1.52
            dy=rng.uniform(-.02,.08) if row==0 else rng.uniform(-.68,.7)
            z=-85.13+(.12 if column%3==0 else 0)+rng.uniform(-.22,.31)
            line.append((x+k+row*.16,y+dy,z))
        walls.append(line)
    colors=(0x21182f,0x2a1e3d,0x352648,0x3a2853,0x47315c)
    for row in range(4):
        for column in range(7):
            a,b=walls[row][column:column+2]
            d,c=walls[row+1][column:column+2]
            if (row+column)%3==0:
                corners=([a,b,d],[b,c,d])
            else:
                corners=([a,b,c],[a,c,d])
            for vertices in corners:
                m.face(vertices,colors[rng.randrange(len(colors))])
    for column in (0,2,5):
        a = walls[0][column+1]
        b = walls[2][column]
        c = walls[4][column]
        d = walls[3][column+1]
        ledge = (b[0]+rng.uniform(.24,.5),b[1]+.31,b[2]+.55)
        m.face([a,b,ledge],0x3c2a52)
        m.face([b,c,ledge],0x4c355f)
        m.face([c,d,ledge],0x291e3c)
        m.face([d,a,ledge],0x2d1f42)
    for k in range(6):
        x = 70.0+k*1.44
        a=(x,5.45,-84.4)
        b=(x+1.38,6.92,-83.66)
        c=(x+1.14,6.0,-81.15)
        d=(x+1.46,7.0,-83.23)
        tip=(x+.42,5.03+(.3 if k%2 else 0),-81.65)
        for j,part in enumerate(([a,b,tip],[b,d,c],[b,c,tip],[tip,c,d])):
            m.face(part,[0x513569,0x775286,0x4a2d60,0x321f4a][j])
    m.object('CrossingRockFace')
    m=Mesh()
    tiles_at=[[(70.8,-75.7),(74.6,-77.4),(73.5,-79.2),(71.5,-80.8)],
              [(74.6,-77.4),(78.9,-76.2),(78.0,-79.0),(73.5,-79.2)],
              [(71.5,-80.8),(73.5,-79.2),(76.2,-80.7),(75.2,-83.7)],
              [(73.5,-79.2),(78.0,-79.0),(77.8,-81.6),(76.2,-80.7)]]
    for i,outline in enumerate(tiles_at):
        tiles(m,[(x,.054,z) for x,z in outline],STONE_TONES[(i+2)%6],rng,.992)
    m.object('CrossingPaving')


def crossing_lamp():
    m=Mesh()
    # Long shepherd's crook rising out of the outcrop, filigree beneath the hook.
    arc=[(1.7,-.09,-.30),(1.54,.50,-.27),(1.31,.80,-.22),(1.01,1.00,-.17),
         (.70,1.05,-.11),(.39,.99,-.05),(.14,.83,-.015),(0,.62,0),
         (.022,.49,0),(.143,.46,0),(.19,.57,0),(.121,.625,0)]
    for i,(a,b) in enumerate(zip(arc,arc[1:])):
        m.beam(a,b,.055 if i<7 else .034,0xb97742,BRASS,8)
    m.beam((0,.63,0),(0,.31,0),.029,0xe39c4f,BRASS,8)
    rings=[(.22,.37),(.36,.22),(.26,-.26),(.14,-.38)]
    levels=[[(math.cos(i*math.tau/6)*r,y,math.sin(i*math.tau/6)*r) for i in range(6)] for r,y in rings]
    for i in range(6):
        j=(i+1)%6
        for band in range(3):
            high,low=levels[band],levels[band+1]
            mat,shade=[(BRASS,0x966134),(AMBER,0xffcf79),(BRASS,0x8e552b)][band]
            m.face([high[i],low[i],low[j],high[j]],shade,mat)
            m.beam(high[i],low[i],.023,0xd18e4e,BRASS,5)
            m.beam(high[i],high[j],.025,0xe19a50,BRASS,5)
        m.beam(levels[1][i],levels[2][j],.012,0xdc9853,BRASS,4)
    m.face(levels[0],0xb37549,BRASS)
    m.face(levels[-1],0x94613a,BRASS)
    m.object('CrossingLamp')


def satchel():
    m=Mesh()
    body=[(-.285,.035),(.253,.019),(.31,.09),(.266,.32),(.19,.39),(-.21,.38),(-.31,.31)]
    m.solid(body,.133,-.169,0x614044,WOOD,.10)
    flap=[(-.273,.334),(-.192,.191),(.08,.182),(.25,.234),(.267,.331),(.183,.401),(-.205,.39)]
    m.solid(flap,.152,.106,0x855446,WOOD,.06)
    for i,(u,v) in enumerate(zip(flap,[*flap[1:],flap[0]])):
        if i%2==0:
            m.beam((*u,.153),(*v,.153),.008,0xb18160,WOOD,5)
    x,y,z=-.075,.222,.166
    for side in (-1,1):
        m.box(x+side*.046,y,z,.014,.096,.026,0xd79355,BRASS,.15)
        m.box(x,y+side*.046,z,.10,.014,.026,0xc48145,BRASS,.15)
    strap=[(-.24,.088,.15),(-.36,.018,.23),(-.52,.012,.22),(-.67,.012,.13),
            (-.66,.012,-.003),(-.51,.012,-.12),(-.34,.014,-.144),(-.25,.071,-.125)]
    for a,b in zip(strap,strap[1:]):
        m.beam(a,b,.017,0x875646,WOOD,4)
    m.object('CrossingSatchel')


arch_shell('CultivationArch')
arch_shell('CrossingArch', grotto=True)
vaulted_run('CultivationVault', MAIN_RINGS, 20, 17.4, 17, [(1,-11,12),(1,-76,-50),(-1,-50,-25)])
vaulted_run('GrowingChamber', [(0,16),(-1,7),(1,-4),(0,-16)],16,12.8,528,[(-1,-18,18),(1,-7,7)])
vaulted_run('FreightForkVault', [(0,28),(1,9.33),(-1,-9.33),(0,-28)],9,10,770,[])
vaulted_run('CrossingForkVault', [(0,23),(1,7.67),(-1,-7.67),(0,-23)],8.5,10.2,830,[(1,0,23)])
vaulted_run('CrossingVault', [(76,-63),(77,-76),(76,-89),(77,-101)],7.6,11.8,905,[(-1,-96,-68),(1,-96,-68)])
tavern()
door('TavernDoorLeft',1)
door('TavernDoorRight',-1)
freight_bridge()
market_stall()
terrace_bed()
paving()
grotto()
crossing_lamp()
satchel()

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Cavern.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT/'cavern.glb'),export_format='GLB',export_normals=True)
