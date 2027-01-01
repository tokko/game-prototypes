"""Rooted plum locks for Kyra's continuous MPFB master. Blender 5.3, CPU only."""
from math import cos, sin, pi, tau
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import numpy as np


HERE = Path(__file__).resolve().parent
BASE = HERE.parents[1] / "finished/fit/source/kyra-base.blend"
bpy.ops.wm.open_mainfile(filepath=str(BASE))
bpy.context.preferences.filepaths.save_version = 0
rig = bpy.data.objects["KyraRig"]
body = bpy.data.objects["KyraFit"]
surface = BVHTree.FromPolygons(
    [v.co * 1000 for v in body.data.shape_keys.key_blocks[-1].data],
    [tuple(p.vertices) for p in body.data.polygons])
center = Vector((0, 10, 1595))


def pigment():
    """Four ribbons of layered, curved fiber strokes in one opaque UV atlas."""
    w, h = 1024, 1024
    paint = np.ones((h, w, 4), dtype=np.float32)
    rng = np.random.default_rng(1287)
    y, x = np.mgrid[0:h, 0:w//4]
    y, x = y/(h-1), x/(w//4-1)
    for band, tone in enumerate(((77,16,56),(126,25,82),(157,33,98),(180,43,112))):
        u = x + .012*np.sin(7*y+band+3*x) + .008*np.sin(15*y+band*4+x)
        edge = np.sin(np.clip(x, 0, 1)*pi)**.48
        shade = .64 + .40*edge + .08*np.sin(5.2*u+band)
        shade *= .92 + .16*np.sin(pi*y) - .16*np.exp(-y*14)
        shade += .14*np.exp(-((y-.34-.12*u)/.11)**2)
        for count, value in ((12,.105), (32,.07), (97,.043)):
            coordinate = count*u + .32*np.sin((3+rng.random()*5)*y+band)
            shade += np.sin(tau*coordinate) * value * (.5+.5*np.cos(6*y+u*5))
        for i in range(52):
            fiber = rng.random()+.009*np.sin(y*rng.uniform(3,10)+rng.random()*6)
            fade = np.exp(-((y-rng.random())/rng.uniform(.09,.36))**2)
            shade += rng.uniform(-.31,.38)*fade*np.exp(-((u-fiber)/rng.uniform(.002,.012))**2)
        paint[:,band*256:(band+1)*256,:3] = np.clip(
            shade[...,None]*np.array(tone)/255, .012,.96)**2.2
    image = bpy.data.images.new("Kyra | Mulberry brush atlas", width=w, height=h)
    image.pixels.foreach_set(paint.ravel())
    image.pack()
    mat = bpy.data.materials.new("Kyra | Mulberry locks")
    mat.use_nodes = True
    node = mat.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = image
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .68
    shader.inputs["Specular IOR Level"].default_value = .23
    mat.node_tree.links.new(node.outputs["Color"], shader.inputs["Base Color"])
    return mat


def sample(path, t):
    p = t*(len(path)-1)
    i = min(len(path)-2, int(p))
    u = p-i
    a, b = path[i:i+2]
    m = (b-path[max(i-1,0)])*.5
    n = (path[min(i+2,len(path)-1)]-a)*.5
    return a+(m+((b-a)*3-m*2-n+((a-b)*2+m+n)*u)*u)*u


class Cards:
    def __init__(self):
        self.verts, self.uv, self.faces = [], [], []

    def strip(self, rings, swatch, wrap=True):
        start = len(self.verts)
        cols = len(rings[0])
        for row, ring in enumerate(rings):
            for col, pt in enumerate(ring):
                self.verts.append(tuple(pt*.001))
                if row == 0 or (not wrap and col == cols-1):
                    continue
                i = start + (row-1)*cols
                nxt = (col+1)%cols
                self.faces.append((i+col,i+nxt,i+nxt+cols,i+col+cols))
                u = col/(cols if wrap else cols-1)
                end = (col+1)/(cols if wrap else cols-1)
                for a, b in ((u,row-1),(end,row-1),(end,row),(u,row)):
                    self.uv.append(((swatch+.016+.968*a)/4,.015+.97*b/(len(rings)-1)))

    def lock(self, guide, size, steps, swatch, normal=None, roll=0, sides=6):
        rail = [Vector(v) for v in guide]
        width = [v[0] for v in size]
        depth = [v[1] for v in size]
        rings = []
        prior = None
        for i in range(steps+1):
            t = i/steps
            p = sample(rail,t)
            tangent = (sample(rail,min(1,t+.004))-sample(rail,max(0,t-.004))).normalized()
            axis = Vector(normal) if normal else p-center
            across = axis.cross(tangent).normalized()
            if prior is not None and prior.dot(across)<0:
                across.negate()
            prior = across.copy()
            out = tangent.cross(across)
            theta = roll*sin(t*pi)
            across, out = across*cos(theta)+out*sin(theta), out*cos(theta)-across*sin(theta)
            a, b = max(.22,sample(width,t)), max(.22,sample(depth,t))
            ring = []
            for j in range(sides):
                angle = tau*j/sides-pi/2
                ring.append(p+across*(a*cos(angle))+out*(b*sin(angle)))
            rings.append(ring)
        self.strip(rings, swatch)

    def bind(self, name, material, tail=False):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.verts,[],self.faces)
        data.update()
        uv = data.uv_layers.new(name="Fiber")
        uv.data.foreach_set("uv",np.asarray(self.uv,dtype=np.float32).ravel())
        data.materials.append(material)
        for poly in data.polygons:
            poly.use_smooth = True
        ob = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(ob)
        ob.parent = rig
        groups = {}
        for i, (_,_,z) in enumerate(self.verts):
            if tail:
                t = max(-1,min(5,(1.535-z)/.065))
                k = min(4,int(np.floor(t)))
                weights = [("head" if k<0 else f"braid_{k}", 1-t+k),(f"braid_{k+1}", t-k)]
            else:
                weights = [("head",1.)]
            for bone, weight in weights:
                if weight > 1e-6:
                    if bone not in groups:
                        assert bone in rig.data.bones
                        groups[bone] = ob.vertex_groups.new(name=bone)
                    groups[bone].add([i],weight,"REPLACE")
        arm = ob.modifiers.new("Follow Kyra", "ARMATURE")
        arm.object = rig
        print(name, "triangles", len(self.faces)*2)


def undergrowth(cards):
    # Ground the hairline in the actual temple and forehead, with a tucked nape.
    rings = []
    for j in range(12):
        ring = []
        t = 1-j/11
        for i in range(44):
            a = tau*i/44
            f = cos(a)
            limit = np.interp(f, [-1,-.60,-.34,-.16,.06,.33,.62,.86,1],
                              [2.41,2.14,1.77,1.55,1.55,1.59,1.34,1.10,1.14])
            angle = .015 + (limit-.015)*t
            radius = Vector((72*sin(a)*sin(angle),95*f*sin(angle),105*cos(angle))).normalized()
            hit = surface.ray_cast(center+220*radius,-radius,215)[0]
            if hit is None:
                hit = center+85*radius
            volume = (1-t**12)*(10+5*max(0,-f))+.85
            ring.append(hit+volume*radius)
        rings.append(ring)
    cards.strip(rings,0)


def sweep(cards):
    # Fan the rolled part over the skull. The wide leading wave comes down to
    # the temple before the first crossing of the eyebrow on the longer side.
    cards.lock([(-22,95,1649),(-14,108,1681),(8,105,1691),(37,91,1679),
                (59,81,1651),(61,85,1627),(72,76,1603),(81,65,1582),
                (73,67,1563),(88,56,1532),(79,50,1512),(83,46,1491)],
               [(7,4),(20,12),(29,14),(30,14),(25,12),(20,11),(16,8),
                (14,7),(10,6),(8,4),(4,2),(.35,.25)],30,2,(0,1,0),-.48,8)
    cards.lock([(-24,92,1653),(-41,91,1661),(-63,75,1648),(-71,60,1622),
                (-65,68,1590),(-77,61,1564),(-86,53,1540),(-74,50,1513),(-79,49,1493)],
               [(4,3),(15,8),(21,12),(18,9),(11,6),(10,5),(8,4),(4.5,2.5),(.30,.20)],
               24,2,(0,1,0),.55,8)
    # Layers are individually rooted and buried into a shared gathering point.
    for s in (1,-1):
        for layer in range(5):
            start = (-21+layer*2, 95-15*layer, 1646+11*layer)
            high = 1 if s==1 else 0
            rail = [start,
                    (s*(20+10*layer),82-4*layer,1679+10*high-7*layer),
                    (s*(48+10*layer),47-7*layer,1692+6*high-12*layer),
                    (s*(55+10*layer),2-6*layer,1686+6*high-15*layer),
                    (s*(48+9*layer),-57+4*layer,1660-15*layer),
                    (s*(22+7*layer),-92+3*layer,1609-10*layer),
                    (-9+s*9,-96,1543)]
            if layer==0:
                rail[1] = (s*5,73,1702)
                rail[2] = (s*15,31,1713+high*5)
                rail[3] = (s*20,-23,1704)
                rail[4] = (s*17,-74,1666)
            cards.lock(rail,[(6,3),(20,10),(25,13),(26,14),(24,13),(19,10),(4,3)],
                       15,1+(layer%2),roll=s*.17)
        cards.lock([(s*48,79,1631),(s*67,51,1623),(s*79,13,1607),
                    (s*73,-30,1589),(s*46,-66,1559),(-8+s*8,-83,1533)],
                   [(6,3),(17,9),(17,8),(16,9),(16,7),(4,2)],13,1)
        cards.lock([(s*62,33,1602),(s*62,20,1574),(s*61,-19,1550),
                    (s*43,-43,1531),(-8+s*7,-79,1520)],
                   [(8,4),(9,5),(11,6),(12,6),(4,3)],9,0)
    # Fine, lifted edge cards break the ribbon outline in the cheek shadows.
    for s in (1,-1):
        points = [(s*54,88,1641),(s*70,83,1613),(s*75,80,1589),
                  (s*78,73,1567),(s*87,64,1543),(s*83,58,1526)]
        if s==1:
            points[2]=(89,65,1586)
            points[3]=(83,62,1567)
        cards.lock(points,[(.5,.4),(1.6,.8),(1.3,.55),(1.0,.4),(.7,.3),(.22,.22)],
                   13,3,(0,1,0),sides=4)


def plait(cards):
    # Three continuous flattened sections alternately pass over and under.
    # A figure-eight centerline makes successive crossovers point to the V.
    for strand in range(3):
        rail, sizes = [], []
        for step in range(31):
            t = step/30
            phase = strand*tau/3 + 1.33*tau*t
            spread = (1-.35*t)*min(1,.73+4*t, .23+6*(1-t))
            x = -11-8*t + 24*cos(phase)*spread
            y = -92-42*t-21*sin(pi*t)-17*sin(phase*2)*spread
            rail.append((x,y,1559-240*t))
            sizes.append((24*spread,18*spread))
        cards.lock(rail,sizes,40,1+strand%2,(0,-1,0),roll=.12,sides=8)
    cards.lock([(-18,-135,1331),(-19,-135,1310),(-21,-145,1283),(-18,-153,1251)],
               [(10,10),(18,14),(15,11),(.4,.4)],9,2,(0,-1,0),sides=8)


material = pigment()
cranium = Cards()
undergrowth(cranium)
sweep(cranium)
cranium.bind("Hair_SweptPlum",material)
tail = Cards()
plait(tail)
tail.bind("Hair_ThreeStrand",material,True)
total = 2*(len(cranium.faces)+len(tail.faces))
print("Hair total",total, flush=True)
assert total <= 7000
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"Hair.blend"), compress=True)
