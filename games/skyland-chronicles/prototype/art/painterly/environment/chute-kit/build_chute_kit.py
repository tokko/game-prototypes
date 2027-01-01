"""Rebuild the four modular interchange fittings with Blender's CPU tools."""

import math
from pathlib import Path

import bmesh
import bpy


OUT = Path(__file__).resolve().parent
FULL = math.tau
FRONT = math.pi / 2
NOTCH = 0.44


def linear_channel(channel):
    channel /= 255
    return channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4


def material(name, hex_color, roughness, metallic=0, emission=None, strength=0):
    def color(value):
        return tuple(linear_channel(int(value[i:i + 2], 16)) for i in (0, 2, 4)) + (1,)

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = color(hex_color)
    principled = mat.node_tree.nodes.get("Principled BSDF")
    principled.inputs["Base Color"].default_value = mat.diffuse_color
    principled.inputs["Metallic"].default_value = metallic
    principled.inputs["Roughness"].default_value = roughness
    if emission:
        principled.inputs["Emission Color"].default_value = color(emission)
        principled.inputs["Emission Strength"].default_value = strength
    return mat


class Fitting:
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.materials = []
        self.face_materials = []

    def add_faces(self, points, faces, mat):
        if mat not in self.materials:
            self.materials.append(mat)
        offset = len(self.vertices)
        self.vertices.extend(points)
        self.faces.extend(tuple(offset + index for index in face) for face in faces)
        self.face_materials.extend([self.materials.index(mat)] * len(faces))

    def sweep(self, profile, start, span, steps, mat):
        """Close a radial profile along an arc. Coordinates export Y-up, +Z front."""
        n = len(profile)
        closed = abs(span - FULL) < 1e-6
        rows = steps if closed else steps + 1
        points = []
        for i in range(rows):
            angle = start + span * i / steps
            for radius, height in profile:
                points.append((radius * math.cos(angle), -radius * math.sin(angle), height))
        faces = []
        for i in range(steps):
            k = (i + 1) % rows
            for j in range(n):
                l = (j + 1) % n
                faces.append((i * n + j, k * n + j, k * n + l, i * n + l))
        if not closed:
            faces.extend((tuple(reversed(range(n))), tuple(range((rows - 1) * n, rows * n))))
        self.add_faces(points, faces, mat)

    def plaque(self, polygon, radius, depth, mat):
        points = [
            (x, -r, h) for r in (radius, radius - depth) for x, h in polygon
        ]
        n = len(polygon)
        faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
        for i in range(n):
            j = (i + 1) % n
            faces.append((i, j, j + n, i + n))
        self.add_faces(points, faces, mat)

    def finish(self, name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        for mat in self.materials:
            mesh.materials.append(mat)
        for polygon, material_index in zip(mesh.polygons, self.face_materials):
            polygon.material_index = material_index
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def band(radius, height, width, thickness, bevel):
    """Clipped rectangular cross section catches a gold line on two edges."""
    a, b = radius - width / 2, radius + width / 2
    c, d = height - thickness / 2, height + thickness / 2
    return [
        (a + bevel, c), (b - bevel, c), (b, c + bevel), (b, d - bevel),
        (b - bevel, d), (a + bevel, d), (a, d - bevel), (a, c + bevel),
    ]


def collar(name, up, accent, stone, bronze, brass, shadow):
    fitting = Fitting()
    start = FRONT + NOTCH
    span = FULL - 2 * NOTCH
    # Sixteen fitted voussoirs follow the existing solid lip and leave its southern notch.
    for part in range(16):
        a = start + span * part / 16
        width = span / 16
        profile = [(2.175, 0), (2.205, .037), (2.08, .875), (2.025, .95),
                   (1.935, .95), (1.90, .90), (1.90, .02), (1.925, 0)]
        fitting.sweep(profile, a + .005, width - .010, 3, stone[part % len(stone)])
        # A tapered raised panel breaks the continuous barrel into visible stone work.
        relief = [(2.182, .137), (2.198, .146), (2.204, .162), (2.108, .815),
                  (2.099, .834), (2.08, .834)]
        fitting.sweep(relief, a + width * .16, width * .68, 3, stone[(part + 1) % len(stone)])
    fitting.sweep(
        [(2.175, 0), (2.205, .037), (2.104, .749), (2.06, .81),
         (1.93, .81), (1.90, .77), (1.90, 0)],
        FRONT - NOTCH, 2 * NOTCH, 12, stone[-1],
    )
    fitting.sweep(band(2.16, .055, .097, .092, .019), 0, FULL, 72, bronze)
    fitting.sweep(band(2.184, .082, .041, .035, .012), 0, FULL, 72, brass)
    fitting.sweep(band(1.995, .951, .205, .106, .023), start, span, 64, brass)
    fitting.sweep(band(2.004, .81, .226, .094, .021), FRONT - NOTCH, 2 * NOTCH, 14, brass)
    fitting.sweep(band(1.938, .871, .028, .04, .008), start, span, 64, shadow)
    for sign in (-1, 1):
        fitting.sweep(band(2.008, .875, .199, .162, .025),
                      FRONT + sign * NOTCH - .028, .056, 2, bronze)

    # The enamel arrow stays on the vertical face, clear of the transport opening.
    fitting.plaque([(-.32, .19), (.32, .19), (.36, .23), (.36, .66),
                    (.32, .70), (-.32, .70), (-.36, .66), (-.36, .23)], 2.183, .092, bronze)
    fitting.plaque([(-.28, .23), (.28, .23), (.316, .264), (.316, .625),
                    (.28, .66), (-.28, .66), (-.316, .625), (-.316, .264)], 2.187, .008, shadow)
    arrow = [(-.09, .265), (.09, .265), (.09, .445), (.205, .445),
             (0, .635), (-.205, .445), (-.09, .445)]
    if not up:
        arrow = [(x, .9 - height) for x, height in arrow]
    fitting.plaque(arrow, 2.191, .007, accent)
    return fitting.finish(name)


def crown(name, accent, bronze, brass, shadow):
    fitting = Fitting()
    fitting.sweep(band(1.977, 0, .211, .180, .039), 0, FULL, 72, bronze)
    fitting.sweep(band(1.982, .026, .199, .128, .029), 0, FULL, 72, brass)
    fitting.sweep(band(1.92, -.077, .105, .078, .019), 0, FULL, 72, shadow)
    fitting.sweep(band(1.91, -.117, .057, .045, .013), 0, FULL, 72, accent)
    for sector in range(12):
        a = FULL * sector / 12
        fitting.sweep(band(2.048, .02, .087, .122, .017), a - .04, .08, 3, bronze)
        fitting.sweep(band(2.089, .02, .021, .055, .008), a - .023, .046, 3, brass)
    return fitting.finish(name)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = "METRIC"
bpy.context.scene.view_settings.view_transform = "Khronos PBR Neutral"
stone = [
    material("Chute stone · plum", "4F386B", .88),
    material("Chute stone · lavender", "604579", .83),
    material("Chute stone · slate", "45365F", .89),
    material("Chute stone · mauve", "5E416D", .85),
    material("Chute stone · violet", "543D73", .87),
]
bronze = material("Dark aged brass", "98603E", .56, .34)
brass = material("Brushed brass", "D4A364", .5, .28)
shadow = material("Inset violet enamel", "282034", .79)
cyan = material("Cyan glyph glass", "49D1D7", .39, .03, "65EAEF", 1.6)
amber = material("Amber glyph glass", "E6A544", .4, .03, "FFBF51", 1.55)

for name, up, accent in (("Cyan", False, cyan), ("Amber", True, amber)):
    collar("ChuteCollar" + name, up, accent, stone, bronze, brass, shadow)
    crown("ChuteCrown" + name, accent, bronze, brass, shadow)

bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "ChuteKit.blend"))
bpy.ops.export_scene.gltf(
    filepath=str(OUT / "chute-kit.glb"), export_format="GLB",
    export_yup=True, export_animations=False,
)
