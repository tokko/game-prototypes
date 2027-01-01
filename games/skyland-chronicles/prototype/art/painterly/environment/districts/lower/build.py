"""Build the lower-district architecture kit in Blender 5.3.1.

Run with blender --background --factory-startup --python build.py.
Construction coordinates match the runtime, with +Y up and a +Z frontage.
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector


OUT = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
SCENE = bpy.context.scene


def color(hex_value):
    srgb = bytes.fromhex(hex_value)
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in (v / 255 for v in srgb)) + (1,)


def surface(name, tone, roughness=.87, metal=0, emission=0):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    material.diffuse_color = color(tone)
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = material.diffuse_color
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Emission Color'].default_value = material.diffuse_color
    shader.inputs['Emission Strength'].default_value = emission
    return material


HOME = surface('Parlor | smoky mulberry masonry', '58435e')
HOME_EDGE = surface('Parlor | lilac ash limestone', '856985')
HOME_SHADOW = surface('Parlor | glazed umber shadow', '312638')
HOME_CLOTH = surface('Parlor | damson awning', '824c74', .97)
HOME_LIGHT = surface('Parlor | shaded shell awning', 'b47491', .95)
GOLD = surface('Undercity | brushed amber brass', 'b98a53', .57, .33)
WARM = surface('Undercity | honey glass', 'e49c53', .51, .04, 1.22)
WARM_SHADOW = surface('Undercity | smoked honey glass', '8e5536', .72, .03, .76)
WORKS = surface('Works | dusty blue-violet stone', '484261')
WORKS_EDGE = surface('Works | old lilac tool marks', '766884')
WORKS_SHADOW = surface('Works | oiled black iron', '292637', .72, .15)
IRON = surface('Works | oxidation under brushed iron', '55546e', .62, .29)
THREAD = surface('Works | pearl crystal thread', 'a294cc', .56, .06, .48)
TEAL = surface('Collectors | patinated blue metal', '3b6b72', .65, .28)
CYAN = surface('Collectors | saturated cyan conductors', '58c5c6', .42, .11, 1.28)
COLD = surface('Collectors | deep marine stone', '313850')
FAINT = surface('Collectors | frost grey stone', '59677b')


def coord(point):
    x, y, z = point
    return (x, -z, y)


class Kit:
    def __init__(self, name):
        self.anchor = bpy.data.objects.new(name, None)
        self.anchor.empty_display_size = .25
        SCENE.collection.objects.link(self.anchor)
        self.parts = []

    def add(self, obj, material):
        obj.parent = self.anchor
        obj.data.materials.append(material)
        self.parts.append(obj)
        return obj

    def box(self, at, size, material, bevel=0):
        bpy.ops.mesh.primitive_cube_add(size=1, location=coord(at))
        part = bpy.context.object
        part.scale = coord(size)
        part.scale.y = abs(part.scale.y)
        if bevel:
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
            modifier = part.modifiers.new('Tool-dressed edges', 'BEVEL')
            modifier.width = bevel
            modifier.segments = 1
            bpy.ops.object.modifier_apply(modifier=modifier.name)
        return self.add(part, material)

    def beam(self, first, last, radius, material, sides=6, tip=None):
        first, last = Vector(coord(first)), Vector(coord(last))
        span = last - first
        bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=radius, radius2=radius if tip is None else tip,
                                       depth=span.length, location=(first + last) / 2)
        part = bpy.context.object
        part.rotation_euler = span.to_track_quat('Z', 'Y').to_euler()
        return self.add(part, material)

    def prism(self, profile, z_min, z_max, material):
        count = len(profile)
        vertices = [coord((x, y, z)) for z in (z_min, z_max) for x, y in profile]
        faces = [tuple(reversed(range(count))), tuple(range(count, 2 * count))]
        for i in range(count):
            j = (i + 1) % count
            faces.append((i, j, count + j, count + i))
        return self.mesh(vertices, faces, material)

    def mesh(self, vertices, faces, material):
        mesh = bpy.data.meshes.new('Dressed masonry')
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        part = bpy.data.objects.new('Dressed masonry', mesh)
        SCENE.collection.objects.link(part)
        return self.add(part, material)

    def ring(self, y, radius, width, material, sides=24):
        bpy.ops.mesh.primitive_torus_add(major_segments=sides, minor_segments=5, location=(0, 0, y),
                                        major_radius=radius, minor_radius=width)
        return self.add(bpy.context.object, material)

    def polygon_ring(self, at, radius, thick, depth, material, sides=16, sector=0):
        x, y, z = at
        vertices = []
        for row in (y - depth / 2, y + depth / 2):
            for r in (radius - thick / 2, radius + thick / 2):
                vertices.extend(coord((x + math.cos(angle) * r, row, z + math.sin(angle) * r))
                                for angle in (sector + i * math.tau / sides for i in range(sides)))
        faces = []
        for i in range(sides):
            j = (i + 1) % sides
            faces.extend(((j, i, sides + i, sides + j),
                          (2 * sides + i, 2 * sides + j, 3 * sides + j, 3 * sides + i),
                          (i, j, 2 * sides + j, 2 * sides + i),
                          (sides + j, sides + i, 3 * sides + i, 3 * sides + j)))
        return self.mesh(vertices, faces, material)

    def finish(self):
        bpy.ops.object.select_all(action='DESELECT')
        for part in self.parts:
            part.select_set(True)
        bpy.context.view_layer.objects.active = self.parts[0]
        bpy.ops.object.join()
        part = bpy.context.object
        part.name = self.anchor.name + ' masonry and metalwork'
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')


def profile_point(cx, bottom, spring, width, rise, index, sections):
    angle = math.pi * index / sections
    return cx + math.cos(angle) * width, bottom + spring + math.sin(angle) * rise


def frame(kit, cx, base, half_width, spring, rise, z, thickness, depth, stone, metal,
          sections=10, blocks=False):
    """Elliptical head and stacked jambs, sized from the clear opening."""
    for sign in (-1, 1):
        x = cx + sign * (half_width + thickness / 2)
        if blocks:
            course = spring / max(1, round(spring / .74))
            for segment in range(round(spring / course)):
                kit.box((x, base + (segment + .5) * course, z),
                        (thickness, course - .014, depth), stone, .025)
        else:
            kit.box((x, base + spring / 2, z), (thickness, spring, depth), stone, .065)
        kit.box((x, base + .14, z + depth * .04), (thickness * 1.1, .28, depth * 1.16), stone, .035)
        kit.box((x, base + spring, z), (thickness * 1.13, .15, depth * 1.11), metal, .025)
    for segment in range(sections):
        pair = (segment + (.014 if blocks else 0), segment + 1 - (.014 if blocks else 0))
        inner = [profile_point(cx, base, spring, half_width, rise, i, sections) for i in pair]
        outer = [profile_point(cx, base, spring, half_width + thickness, rise + thickness * .9, i, sections) for i in pair]
        kit.prism((inner[0], outer[0], outer[1], inner[1]), z - depth * .5, z + depth * .5,
                  metal if segment in (sections // 2, (sections - 1) // 2) else stone)
    if blocks:
        for i in range(sections + 1):
            px, py = profile_point(cx, base, spring, half_width + thickness * .48, rise + thickness * .43, i, sections)
            if i % 2 == 0:
                kit.box((px, py, z + depth * .51), (.066, .066, .068), metal, .012)


def amber_window(kit, cx, base, half_width, spring, rise, z, surround):
    pts = [(cx - half_width, base), (cx + half_width, base)]
    pts += [profile_point(cx, base, spring, half_width, rise, i, 10) for i in range(11)]
    kit.prism(pts, z - .023, z + .018, WARM)
    kit.box((cx, base + .21, z + .025), (half_width * 1.9, .40, .037), WARM_SHADOW)
    kit.box((cx, base + (spring + rise) * .5, z + .045), (.061, spring + rise, .068), HOME_SHADOW, .008)
    kit.box((cx, base + spring * .61, z + .045), (half_width * 2, .058, .068), HOME_SHADOW, .008)
    frame(kit, cx, base, half_width, spring, rise, z + .07, .135, .23, surround, GOLD, sections=8)
    kit.box((cx, base - .086, z + .09), (half_width * 2 + .47, .17, .50), surround, .044)


def parlor(name, width, height, door, awning):
    kit = Kit(name)
    wing = (width - door) / 2
    for side in (-1, 1):
        x = side * (door + wing) / 2
        kit.box((x, height / 2, -.10), (wing, height, .48), HOME, .07)
        kit.box((x, .21, .19), (wing - .28, .42, .32), HOME_SHADOW, .066)
        kit.box((x, height - .32, .20), (wing, .28, .30), HOME_EDGE, .054)
        kit.box((x, height - .10, .23), (wing, .14, .35), GOLD, .022)
        for j in (0, 1):
            amber_window(kit, x + (j - .5) * wing * .46, .92, min(.68, wing * .1), 1.75, .53, .17, HOME_EDGE)
        for px in (side * (width / 2 - .25), side * (door / 2 + .73)):
            for yy, w, h in ((.22, .58, .44), (height - .53, .54, .24)):
                kit.box((px, yy, .20), (w, h, .55), HOME_EDGE, .07)
            kit.box((px, height * .48, .24), (.25, height * .82, .33), HOME_EDGE, .052)
        for j in (0, 1, 2):
            kit.box((x, 3.62 + j * .32, .17), (wing - 1.25, .045, .12), HOME_EDGE, .012)
    kit.box((0, (height + 4.1) / 2, -.07), (door, height - 4.1, .48), HOME, .04)
    kit.box((0, height - .32, .20), (door, .28, .30), HOME_EDGE, .042)
    kit.box((0, height - .10, .23), (door, .14, .35), GOLD, .023)
    frame(kit, 0, 0, door / 2, 3.17, .87, .27, .38, .44, HOME_EDGE, GOLD, blocks=True)
    # Awning ends above the 4.1 m sill, so both sides of the entry remain clear.
    if awning:
        span = (door + 4.7) / 2
        ribs = 10
        for j in range(ribs):
            x1 = -span + j * 2 * span / ribs
            x2 = -span + (j + 1) * 2 * span / ribs
            folds = ((5.08, .10), (4.98, .60), (4.67, 1.35), (4.43, 1.93), (4.19, 1.98))
            vertices = [coord((x, y, z)) for y, z in folds for x in (x1, x2)]
            quads = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(folds) - 1)]
            fabric = kit.mesh(vertices, quads, HOME_CLOTH if j % 3 else HOME_LIGHT)
            bpy.context.view_layer.objects.active = fabric
            shell = fabric.modifiers.new('Woven canvas thickness', 'SOLIDIFY')
            shell.thickness = .035
            bpy.ops.object.modifier_apply(modifier=shell.name)
            kit.beam((x1, 4.20, 1.98), (x2, 4.20, 1.98), .023, GOLD, 5)
        for x in (-span, span):
            kit.beam((x, 4.62, .23), (x, 4.44, 1.92), .055, GOLD)
            kit.beam((x, 4.35, .22), (x, 4.44, 1.74), .041, HOME_EDGE)
    kit.finish()


def hall(name, distribution):
    kit = Kit(name)
    width, length = 34, 39
    stone = COLD if distribution else WORKS
    edge = FAINT if distribution else WORKS_EDGE
    lamp = CYAN if distribution else WARM
    kit.box((0, 10.1, 0), (width + 1, .8, length + 1), stone, .15)
    kit.box((0, 4.8, -length / 2), (width, 9.6, 1), stone, .11)
    for side in (-1, 1):
        kit.box((side * width / 2, 4.8, 0), (1, 9.6, length), stone, .14)
        kit.box((side * 11, 4.5, 19.5), (12, 9, 1), stone, .14)
        kit.box((side * 11, .38, 19.96), (12, .76, .28), WORKS_SHADOW, .12)
        kit.box((side * 11, 8.82, 20.02), (12, .42, .48), edge, .09)
        kit.box((side * 11, 9.19, 20.05), (12, .13, .44), GOLD, .027)
        # Deep mullioned windows and iron-coated pilasters carry the workshop silhouette.
        for i in (0, 1, 2):
            x = side * (7.5 + i * 3.4)
            amber_window(kit, x, 3.25, 1.03, 2.85, .58, 20.02, edge)
            kit.box((x, 2.33, 20.04), (2.31, .75, .15), WORKS_SHADOW, .06)
            kit.box((x, 2.33, 20.145), (2.10, .12, .08), lamp, .018)
            kit.box((x, 7.72, 20.12), (1.84, .19, .23), GOLD, .04)
        for px in (side * 5.43, side * 16.65):
            kit.box((px, 4.75, 20.1), (.48, 9.12, .63), edge, .13)
            for y in (.63, 2.8, 7.62, 9.28):
                kit.box((px, y, 20.16), (.68, .22, .76), GOLD, .028)
        for z in (-15, -7, 1, 9, 17):
            px = side * 16.25
            kit.box((px, 4.65, z), (.48, 8.50, .72), edge, .09)
            kit.box((side * 16.03, 7.8, z), (.13, .30, .44), lamp, .025)
    frame(kit, 0, 0, 5, 5.36, 3.56, 20.0, .62, 1.40, edge, GOLD, sections=14, blocks=True)
    # The different guilds have different shapes in the keystone sign, without lettering.
    for i in range(6 if distribution else 5):
        x = (i - (2.5 if distribution else 2)) * .38
        kit.beam((x, 9.36, 20.73), (x, 9.68 + abs(x) * .08, 20.73),
                 .081, lamp, 5, .033)
    kit.finish()


def mill_arch(name, half_width, h, depth, collector=False):
    kit = Kit(name)
    edge, insert = (FAINT, CYAN) if collector else (WORKS_EDGE, GOLD)
    jamb = max(1, 1.28 if collector else 1.05)
    clear = half_width - jamb * .43
    spring = h * .55
    frame(kit, 0, 0, clear, spring, h - spring, 0, jamb, depth, edge, GOLD, sections=12)
    for sign in (-1, 1):
        x = half_width * sign
        kit.box((x, .30, 0), (1.4, .60, depth * 1.07), WORKS_SHADOW, .10)
        for z in (-depth * .507, depth * .507):
            kit.box((x, spring * .49, z), (.13, spring *.78, .08), insert, .022)
            kit.box((x, .91, z), (.48, .16, .08), GOLD, .027)
            kit.box((x, spring - .6, z), (.62, .12, .08), GOLD, .027)
    kit.finish()


def loom():
    kit = Kit('WorksCrystalLoom')
    kit.box((0, .30, 0), (5, .60, 4.2), WORKS_SHADOW, .12)
    kit.box((0, .56, 0), (4.68, .14, 3.93), WORKS_EDGE, .03)
    kit.box((0, .69, 0), (4.54, .13, 3.74), IRON, .03)
    for side in (-1, 1):
        x = side * 2.20
        for z in (-1.71, 1.71):
            kit.box((x, 1.99, z), (.32, 2.64, .48), IRON, .055)
            kit.box((x, .92, z), (.51, .29, .59), GOLD, .055)
            kit.box((x, 3.47, z), (.56, .29, .58), GOLD, .043)
            kit.beam((x, 1.14, z), (x, 3.27, -z), .082, WORKS_EDGE)
        kit.box((x, 3.46, 0), (.42, .32, 3.91), IRON, .074)
        kit.box((x, 3.51, 0), (.48, .10, 3.92), GOLD, .026)
        kit.box((x, 1.22, 0), (.42, .23, 3.91), GOLD, .049)
    for y, z in ((3.31, -1.61), (.88, 1.67)):
        kit.beam((-2.08, y, z), (2.08, y, z), .14, GOLD, 10)
        for x in (-1.55, -.78, 0, .78, 1.55):
            kit.beam((x - .09, y, z), (x + .09, y, z), .18, IRON, 8)
    for i in range(17):
        x = -1.8 + i * .225
        kit.beam((x, .91, 1.66), (x, 3.30, -1.60), .022, CYAN if i % 4 == 0 else THREAD, 3)
    kit.box((0, 2.43, 1.8), (2.73, .24, .26), WORKS_SHADOW, .035)
    for j in range(5):
        kit.box((-.90 + j * .45, 2.44, 1.94), (.18, .07, .05), WARM if j % 2 else CYAN, .013)
    kit.finish()


def polar(radius, azimuth, height):
    return radius * math.cos(azimuth), height, radius * math.sin(azimuth)


def cage():
    kit = Kit('CollectorsGeyserCage')
    for y, radius, thickness, depth in ((.18, 5.44, .54, .35), (.53, 5.18, .44, .35),
                                        (5.82, 6.62, .36, .34), (11.98, 5.49, .43, .46),
                                        (17.88, 2.73, .30, .50)):
        kit.polygon_ring((0, y, 0), radius, thickness, depth, COLD, sides=24)
        kit.polygon_ring((0, y + depth * .52, 0), radius, thickness * .8, .075, GOLD, sides=24)
        kit.polygon_ring((0, y - depth * .50, 0), radius - thickness * .13, thickness * .35, .060, CYAN, sides=24)
    for i in range(6):
        a = i * math.pi / 3
        outer = ((4.86, -2.), (5.44, 1.31), (6.14, 3.96), (6.62, 5.82), (6.21, 8.56),
                 (5.49, 11.98), (4.19, 15.18), (2.73, 17.88))
        for j, ((r1, y1), (r2, y2)) in enumerate(zip(outer, outer[1:])):
            kit.beam(polar(r1, a, y1), polar(r2, a, y2), .34 - j * .022, GOLD, 6, .30 - j * .024)
            for offset in (-.036, .036):
                kit.beam(polar(r1 + .21, a + offset, y1 + .05), polar(r2 + .21, a + offset, y2),
                         .115 - j * .007, TEAL, 5)
        for x, y in ((5.37, 1.14), (6.63, 5.83), (5.50, 11.98), (2.79, 17.76)):
            kit.beam(polar(x, a - .08, y), polar(x, a + .08, y), .21, COLD, 7)
            kit.beam(polar(x + .22, a - .074, y), polar(x + .22, a + .074, y), .075, CYAN, 5)
        for sign in (-1, 1):
            kit.beam(polar(5.47, a, 11.42), polar(4.29, a + sign * .16, 13.89), .16, TEAL, 5, .079)
            kit.beam(polar(4.34, a + sign * .16, 13.87), polar(4.02, a + sign * .24, 14.78), .096, CYAN, 5, .015)
    kit.finish()


def shrine():
    kit = Kit('CollectorsPrismShrine')
    kit.beam((0, 0, 0), (0, .39, 0), 4.2, COLD, 8, 3.82)
    kit.beam((0, .39, 0), (0, .95, 0), 3.82, TEAL, 8, 3.47)
    kit.beam((0, .95, 0), (0, 1.18, 0), 3.47, FAINT, 8, 3.32)
    for y, radius, thickness, material in ((.32, 3.92, .16, GOLD),(.83, 3.59, .15, CYAN), (1.18, 3.29, .17, GOLD),
                                           (6.72, 1.68, .20, COLD), (6.89, 1.61, .10, CYAN)):
        kit.polygon_ring((0, y, 0), radius, thickness, .12, material, sides=16)
    for idx in range(3):
        a = idx * math.tau / 3
        for diff in (-.09, .09):
            kit.beam(polar(2.42, a + diff, .96), polar(3.12, a + diff, 3.46), .135, GOLD, 6)
            kit.beam(polar(3.12, a + diff, 3.46), polar(2.81, a + diff, 4.66), .135, TEAL, 6)
            kit.beam(polar(2.81, a + diff, 4.66), polar(1.69, a + diff, 6.80), .12, GOLD, 6)
        kit.beam(polar(3.25, a - .14, 3.45), polar(3.25, a + .14, 3.45), .175, CYAN, 6)
    kit.finish()


parlor('HomeParlorFront', 23, 6, 4.4, True)
parlor('HomeParlorUpperFront', 18, 5.2, 3.4, False)
hall('WorksFilamentHall', False)
hall('WorksDistributionHall', True)
mill_arch('WorksServiceArch', 7.5, 13, 1.2)
mill_arch('CollectorsObservationArch', 9, 14, 1.8, True)
loom()
cage()
shrine()

bpy.ops.object.select_all(action='DESELECT')
SCENE.unit_settings.system = 'METRIC'
SCENE.view_settings.view_transform = 'AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'LowerDistricts.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=str(OUT / 'lower.glb'), export_format='GLB', export_yup=True)
