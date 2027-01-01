"""Build the traveling portrait from the fitted head and approved paint sheet."""

import math

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import interpolate_bezier


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x-a)/(b-a)))
    return t*t*(3-2*t)


def material(name, color, roughness, paint=False):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    if paint:
        node = mat.node_tree.nodes.new("ShaderNodeVertexColor")
        node.layer_name = "Paint"
        mat.node_tree.links.new(node.outputs["Color"], shader.inputs["Base Color"])
    return mat


def mesh(name, points, faces, mat, weight, paint=None):
    rig = bpy.data.objects["KyraRig"]
    data = bpy.data.meshes.new(name)
    data.from_pydata(points, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.parent = rig
    mod = obj.modifiers.new("Kyra game skin", "ARMATURE")
    mod.object = rig
    groups = {}
    for index, co in enumerate(points):
        for bone, amount in weight(co).items():
            if amount <= 0:
                continue
            if bone not in groups:
                groups[bone] = obj.vertex_groups.new(name=bone)
            groups[bone].add([index], amount, "REPLACE")
    data.materials.append(mat)
    for face in data.polygons:
        face.use_smooth = True
    if paint is not None:
        colors = data.color_attributes.new(name="Paint", type="FLOAT_COLOR", domain="POINT")
        for entry, color in zip(colors.data, paint):
            entry.color = (*color, 1)
    return obj


def head_weight(point):
    neck = smooth(1.463, 1.502, point[2])
    return {"head": neck, "spine": 1-neck}


def remove_old_portrait():
    for name in ("Hair", "Braid"):
        bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)
    for name, cutoff in (("Kyra", 1.471), ("Common", 1.410)):
        obj = bpy.data.objects[name]
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        faces = [face for face in bm.faces if (obj.matrix_world @ face.calc_center_median()).z > cutoff]
        bmesh.ops.delete(bm, geom=faces, context="FACES")
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()


def paint_head(fitting, reference):
    shape = fitting.data.shape_keys.key_blocks[-1]
    source_faces = [tuple(face.vertices) for face in fitting.data.polygons
                    if min(shape.data[i].co.z for i in face.vertices) >= 1.4625]
    used = sorted(set(i for face in source_faces for i in face))
    indices = {index: local for local, index in enumerate(used)}
    points = []
    for index in used:
        x, y, z = shape.data[index].co
        front = smooth(.015, .078, y)
        malar = math.exp(-((abs(x)-.049)/.019)**2-((z-1.558)/.026)**2)
        jaw = math.exp(-((z-1.504)/.027)**2)
        orbit = math.exp(-((abs(x)-.029)/.019)**4-((z-1.584)/.013)**4)*smooth(.075,.100,y)
        # Relax the wide aperture and lift the outer edge into a level gaze.
        eyelid = orbit*(-.28*(z-1.584)+.11*(abs(x)-.029))
        points.append((x*(1-.045*jaw*front), y+.003*front*malar, z+eyelid))
    faces = [tuple(indices[i] for i in face) for face in source_faces]

    sheet = bpy.data.images.load(str(reference), check_existing=True)
    width, height = sheet.size
    pixels = np.empty(width*height*4, dtype=np.float32)
    sheet.pixels.foreach_get(pixels)
    pixels = pixels.reshape(height, width, 4)[::-1]
    # Correlate the painted panel with the fit's projected chin, mouth, nose,
    # eye aperture, brow and forehead. Fade to a warm side plane around the ears.
    levels = [1.463, 1.491, 1.519, 1.551, 1.583, 1.607, 1.638, 1.668]
    rows = [654, 548, 452, 381, 309, 270, 184, 145]
    default = np.array([.68, .339, .248])
    color = []
    for x, y, z in points:
        col = int(np.clip(355+2640*x, 156, 552))
        row = int(np.clip(np.interp(z, levels, rows), 148, 650))
        sample = pixels[row, col, :3].astype(float)
        sample = np.where(sample <= .04045, sample/12.92, ((sample+.055)/1.055)**2.4)
        front = smooth(.064, .101, y) * smooth(.071, .049, abs(x))
        cheek = math.exp(-((abs(x)-.045)/.020)**2-((z-1.555)/.022)**2)*front
        skin = default * np.array([1+.055*cheek, 1-.10*cheek, 1-.04*cheek])
        # Sample only the approved cheek palette. Paint the brows and lips in
        # anatomical space so the lighting from the sheet stays out of the game.
        skin += .16*cheek*(np.clip(sample, default*.72, default*1.12)-default)
        brow_z = 1.607 + .006*math.exp(-((abs(x)-.038)/.014)**2)
        brow = math.exp(-((abs(x)-.030)/.022)**6-((z-brow_z)/.0032)**2)*front
        lip_z = 1.520+.002*math.exp(-((abs(x)-.010)/.006)**2)
        lip = math.exp(-(x/.021)**6-((z-lip_z)/.005)**2)*front
        skin = skin*(1-.25*brow)+np.array([.063,.022,.021])*(.25*brow)
        skin = skin*(1-.67*lip)+np.array([.48,.142,.118])*(.67*lip)
        color.append(tuple(skin))
    mesh("Painterly portrait", points, faces, material("Painted warm complexion", default, .78, True), head_weight, color)
    bpy.data.images.remove(sheet)
    eyebrows(BVHTree.FromPolygons(points, faces))


def eyebrows(surface):
    mat = material("Plum brown brows", (.077, .026, .035), .88)
    points, faces = [], []
    for side in (-1, 1):
        start = len(points)
        for i in range(19):
            t = i/18
            x = side*(.011+.045*t)
            z = 1.605+.014*math.sin(math.pi*t*.82)-.006*t
            thickness = .0043*smooth(0,.15,t)*smooth(1,.60,t)+.00035
            for h in (z-thickness*.57,z+thickness*.43):
                contact = surface.ray_cast((x,.25,h),(0,-1,0),.24)[0]
                points.append((x,contact.y+.00065,h))
            if i:
                a = start+2*(i-1)
                face = (a,a+1,a+3,a+2)
                faces.append(face if side>0 else tuple(reversed(face)))
    mesh("Kyra brows", points, faces, mat, lambda _: {"head": 1})


def eye_geometry():
    # The iris follows the inset sphere; there is no flat decal over the lids.
    mats = [material("Warm ivory sclera", (.45, .39, .36), .57),
            material("Violet iris", (.105, .035, .197), .43),
            material("Iris limbal ring", (.042, .016, .071), .38),
            material("Soft pupil", (.013, .007, .019), .36)]
    for side in (-1, 1):
        cx = side*.029
        points, faces, materials = [], [], []
        rings = [(.0003, 3), (.00215, 3), (.00223, 1), (.0044, 1),
                 (.00462, 2), (.0049, 2), (.00501, 0), (.0077, 0), (.0101, 0),
                 (.0134, 0), (.0153, 0)]
        for radius, _ in rings:
            depth = .0786 + .01565*math.sqrt(max(0, 1-(radius/.0158)**2))
            for step in range(32):
                angle = math.tau*step/32
                points.append((cx+radius*math.cos(angle), depth, 1.584+.95*radius*math.sin(angle)))
        for ring in range(len(rings)-1):
            for step in range(32):
                a = ring*32+step
                b = ring*32+(step+1)%32
                faces.append((a, b, b+32, a+32))
                materials.append(rings[ring][1])
        obj = mesh(f"Kyra eye {side:+}", points, faces, mats[0], lambda _: {"head": 1})
        for mat in mats[1:]:
            obj.data.materials.append(mat)
        for polygon, index in zip(obj.data.polygons, materials):
            polygon.material_index = index


class Groom:
    def __init__(self):
        self.points, self.faces, self.colors = [], [], []

    def append(self, rings, colors):
        start = len(self.points)
        n = len(rings[0])
        for ring in rings:
            self.points.extend(ring)
        self.colors.extend(colors)
        for row in range(len(rings)-1):
            for col in range(n):
                a = start+row*n+col
                b = start+row*n+(col+1)%n
                self.faces.append((a,a+n,b+n,b))

    def lock(self, path, radii, phase):
        points = list(map(Vector, path))
        rings, colors = [], []
        for i in range(len(points)-1):
            a, b = points[i:i+2]
            previous = points[max(i-1, 0)]
            following = points[min(i+2, len(points)-1)]
            smooth_path = interpolate_bezier(a, a+(b-previous)/6, b-(following-a)/6, b, 7)
            for j, p in enumerate(smooth_path[:-1]):
                t = j/6
                tangent = (smooth_path[j+1]-p).normalized()
                cross = tangent.cross(Vector((0,1,0))).normalized()
                depth = cross.cross(tangent).normalized()
                rx, ry = [(1-t)*radii[i][k]+t*radii[i+1][k] for k in (0,1)]
                ring = []
                for side in range(12):
                    angle = math.tau*side/12
                    ring.append(tuple(p+cross*(rx*math.cos(angle))+depth*(ry*math.sin(angle))))
                    stroke = .72+.18*math.sin(3*angle+phase)+.12*math.cos(angle-phase)
                    colors.append((.223*stroke, .018*stroke, .118*stroke))
                rings.append(ring)
        self.append(rings, colors)


def hair(fitting):
    mat = material("Painted plum hair", (.20,.015,.11), .72, True)
    crown = Groom()
    basis = fitting.data.shape_keys.key_blocks[-1]
    skull = BVHTree.FromPolygons([v.co.copy() for v in basis.data],
                               [tuple(p.vertices) for p in fitting.data.polygons])
    pivot = Vector((0,.012,1.592))
    rings, colors = [], []
    for row in range(37):
        t = 1-row/37
        ring = []
        for step in range(96):
            azimuth = math.tau*step/96
            outer = 1.14+.93*smooth(0, 1, (1-math.cos(azimuth))/2)
            outer += .09*math.sin(azimuth-.25) * max(0,math.cos(azimuth))
            shape = t*outer
            turn = azimuth+.81*(1-t)*math.sin(t*math.pi/2)
            direction = Vector((.078*math.sin(shape)*math.sin(turn),
                                .100*math.sin(shape)*math.cos(turn), .116*math.cos(shape))).normalized()
            scalp = skull.ray_cast(pivot+.24*direction, -direction, .24)[0]
            if scalp is None:
                scalp = pivot+.075*direction
            stream = 10*azimuth+3.1*shape+.37*math.sin(3*azimuth)
            swept_mass = .015*math.exp(-((t-.55)/.38)**2)*max(0,math.cos(azimuth+.64))**2
            ridge = .0028*(.5+.5*math.sin(stream))**2 * smooth(1,.79,t)
            thickness = .004 + swept_mass + ridge+.005*smooth(1,.50,t)
            ring.append(tuple(scalp+direction*thickness))
            shade = .68+.085*math.sin(stream)+.055*math.sin(3*stream)+.095*math.cos(azimuth+.57)
            colors.append((.203*shade,.016*shade,.112*shade))
        rings.append(ring)
    crown.append(rings, colors)
    crown.lock([(.025,.088,1.669),(-.012,.108,1.663),(-.047,.096,1.646),
                (-.069,.074,1.614),(-.071,.078,1.584),(-.062,.081,1.555),
                (-.076,.068,1.530),(-.069,.059,1.503)],
               [(.007,.003),(.016,.006),(.019,.007),(.014,.007),(.010,.005),(.007,.004),
                (.005,.003),(.0007,.0007)], .8)
    crown.lock([(.053,.079,1.650),(.070,.062,1.625),(.073,.061,1.594),
                (.068,.072,1.561),(.082,.053,1.533),(.076,.047,1.506)],
               [(.005,.003),(.010,.005),(.010,.006),(.007,.004),(.005,.003),(.0007,.0007)], -.6)
    mesh("Hair", crown.points, crown.faces, mat, lambda _: {"head": 1}, crown.colors)

    braid = Groom()
    for strand in range(3):
        phase = strand*math.tau/3
        path, radii = [], []
        for section in range(25):
            t = section/24
            twist = phase+t*math.tau*2.7
            size = .034*(1-.58*t)*smooth(1.04, .91, t)
            path.append((-.006-.031*t+size*math.sin(twist)*.74,
                         -.099-.117*t+size*math.cos(twist)*.57, 1.557-.409*t))
            radii.append((max(.0008,size*.66), max(.0008,size*.49)))
        braid.lock(path, radii, phase)

    def braid_weight(point):
        index = min(5, max(0, (1.535-point[2])/.065))
        low = int(index)
        return {f"braid_{low}": 1-(index-low), f"braid_{min(5,low+1)}": index-low} if low<5 else {"braid_5": 1}

    mesh("Braid", braid.points, braid.faces, mat, braid_weight, braid.colors)


def build_portrait(fitting, reference):
    remove_old_portrait()
    paint_head(fitting, reference)
    eye_geometry()
    hair(fitting)
