"""Rebuild the Crown café table, chair and lantern from the stakeout painting."""

import math
from pathlib import Path

import bpy
from mathutils import Vector


OUT = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)


def linear(channel):
    return channel / 12.92 if channel <= .04045 else ((channel + .055) / 1.055) ** 2.4


def rgb(hex_color):
    return tuple(linear(int(hex_color[index:index + 2], 16) / 255) for index in (0, 2, 4))


def material(name, color, roughness, metallic=0, emission=None, strength=1, tint=False):
    tone = (*rgb(color), 1)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = tone
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = tone
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    if tint:
        attribute = mat.node_tree.nodes.new('ShaderNodeVertexColor')
        attribute.layer_name = 'Tint'
        mat.node_tree.links.new(attribute.outputs['Color'], shader.inputs['Base Color'])
    if emission:
        shader.inputs['Emission Color'].default_value = (*rgb(emission), 1)
        shader.inputs['Emission Strength'].default_value = strength
    return mat


bronze = material('Aged honey brass', '8E4F28', .44, .57)
gold = material('Burnished edges', 'DBA05D', .32, .36)
inlay = material('Restrained pale gold', 'F3B86E', .40, .25)
wood = material('Deep plum lacquer', '41234B', .55)
under = material('Shaded violet lacquer', '2A193A', .66)
velvet = material('Crimson velvet seat', '823956', .89)
stone = material('Cut violet stone', 'FFFFFF', .48, tint=True)
stone_palette = ('69517E', '654E7A', '5C4776', '6B527D', '5E4977', '654C7A')
gem = material('Amethyst fan facets', 'FFFFFF', .40, .10, '60258A', .20, tint=True)
gem_palette = ('8951BE', '6C3D98', 'BA74DB', '4A2879', 'A766C8', '5D398C')
glass = [material(f'Amber vein {i}', tint, .28, 0, emit, strength)
         for i, (tint, emit, strength) in enumerate((
             ('FCC06B', 'FF9D37', 1.12), ('FFDC9D', 'FFC66B', 1.75),
             ('F19D3B', 'FC862C', .78)))]


def root(name):
    empty = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(empty)
    return empty


def mesh(parent, name, verts, faces, materials, indexes=None, uv_scale=None, tints=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    for mat in materials:
        data.materials.append(mat)
    if indexes is not None:
        for poly, index in zip(data.polygons, indexes):
            poly.material_index = index
    if tints:
        color = data.color_attributes.new(name='Tint', type='FLOAT_COLOR', domain='CORNER')
        for poly, tint in zip(data.polygons, tints):
            rgba = (*rgb(tint), 1)
            for li in poly.loop_indices:
                color.data[li].color = rgba
    if uv_scale:
        uvs = data.uv_layers.new(name='SurfaceUV')
        for poly in data.polygons:
            axis = max(range(3), key=lambda index: abs(poly.normal[index]))
            u, v = tuple(index for index in range(3) if index != axis)
            for li in poly.loop_indices:
                vert = data.vertices[data.loops[li].vertex_index].co
                uvs.data[li].uv = (vert[u] * uv_scale + .5, vert[v] * uv_scale + .5)
    return obj


def lathe(parent, name, profile, segments, mats, bands, phase=0):
    vertices = [(r * math.cos(a), r * math.sin(a), z)
                for r, z in profile for i in range(segments)
                for a in [phase + math.tau * i / segments]]
    faces = [tuple(reversed(range(segments)))]
    colors = [bands[0]]
    for row in range(len(profile) - 1):
        for i in range(segments):
            a, b = row * segments + i, row * segments + (i + 1) % segments
            faces.append((a, b, b + segments, a + segments))
            colors.append(bands[row])
    start = (len(profile) - 1) * segments
    faces.append(tuple(range(start, start + segments)))
    colors.append(bands[-1])
    return mesh(parent, name, vertices, faces, mats, colors, uv_scale=.86)


def beam(parent, name, points, radii, mat, sides=6):
    """Make a low-poly sweep with physically continuous corners."""
    ring = []
    for i, center in enumerate(points):
        center = Vector(center)
        tangent = (Vector(points[min(i + 1, len(points) - 1)]) -
                   Vector(points[max(0, i - 1)])).normalized()
        across = tangent.cross(Vector((0, 1, 0)))
        if across.length < .02:
            across = tangent.cross(Vector((1, 0, 0)))
        across.normalize()
        up = tangent.cross(across)
        ring.extend(center + (across * math.cos(a) + up * math.sin(a)) * radii[i]
                    for j in range(sides) for a in [math.tau * j / sides])
    faces = []
    for i in range(len(points) - 1):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.extend((tuple(reversed(range(sides))), tuple(range(len(ring) - sides, len(ring)))))
    return mesh(parent, name, ring, faces, [mat])


def beveled_box(parent, name, location, dimensions, mat, width):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    bevel = obj.modifiers.new('Machined edges', 'BEVEL')
    bevel.width = width
    bevel.segments = 2
    normal = obj.modifiers.new('Broad soft planes', 'WEIGHTED_NORMAL')
    normal.keep_sharp = True
    return obj


def make_table():
    table = root('CafeTable')
    lathe(table, 'Turned lower pedestal', [
        (.238, .007), (.26, .021), (.26, .041), (.248, .051), (.191, .061), (.163, .075),
        (.153, .115), (.101, .186), (.074, .334), (.076, .420),
        (.095, .500), (.112, .574), (.181, .654), (.292, .697), (.30, .710),
    ], 16, [wood, bronze, gold, under], [1, 1, 2, 1, 3, 0, 0, 3, 0, 0, 0, 3, 0, 1, 1])
    for arm in range(4):
        angle = math.tau * arm / 4 + math.pi / 4
        path = [(r * math.cos(angle), r * math.sin(angle), z)
                for r, z in ((.194, .063), (.163, .150), (.122, .265), (.119, .395),
                             (.151, .508), (.217, .606), (.322, .691))]
        beam(table, 'Curved brass apron rib', path, [.016, .017, .015, .015, .018, .020, .025], gold)
    lathe(table, 'Beveled brass tabletop surround', [
        (.497, .699), (.552, .703), (.570, .714), (.580, .732), (.580, .746),
        (.574, .754), (.560, .759), (.551, .756),
    ], 48, [wood, bronze, gold, inlay], [0, 1, 1, 2, 1, 2, 3, 1])
    vertices = [(0, 0, .760)]
    for size in (.17, .35, .553):
        for i in range(48):
            angle = i * math.tau / 48
            vertices.append((size * math.cos(angle), size * math.sin(angle), .760))
    faces = [(0, 1 + i, 1 + (i + 1) % 48) for i in range(48)]
    for ring in range(2):
        for i in range(48):
            a, b = 1 + ring * 48 + i, 1 + ring * 48 + (i + 1) % 48
            faces.append((a, a + 48, b + 48, b))
    tones = [stone_palette[(i // 5 + i // 43) % len(stone_palette)] for i in range(len(faces))]
    mesh(table, 'Violet stone and violet-grain piecing', vertices, faces, [stone], uv_scale=.84, tints=tones)


def make_chair():
    chair = root('CafeChair')
    beveled_box(chair, 'Seat stained frame', (0, 0, .458), (.56, .54, .080), wood, .017)
    beveled_box(chair, 'Rounded velvet seat', (0, .004, .504), (.52, .50, .064), velvet, .026)
    for sx in (-1, 1):
        for sy in (-1, 1):
            beam(chair, 'Tapered sabot foot', [(sx * .269, sy * .251, .010),
                 (sx * .252, sy * .233, .065), (sx * .225, sy * .208, .448)],
                 [.019, .026, .038], bronze)
    outline = [(-.261, .528), (-.325, .713), (-.299, .973), (-.218, 1.154),
               (-.105, 1.256), (0, 1.286), (.105, 1.256), (.218, 1.154),
               (.299, .973), (.325, .713), (.261, .528)]
    border = [(x, -.242 - (z - .52) * .19, z) for x, z in outline]
    beam(chair, 'Bronze swept arched frame', [*border, border[0]], [.043] * (len(border) + 1), bronze, 8)
    inner = [(x * .92, y - .011, .91 + (z - .91) * .926) for x, y, z in border]
    beam(chair, 'Burnished edge bead', [*inner, inner[0]], [.010] * (len(inner) + 1), gold)
    center = (0, -.391, .895)
    rear = [(x * .93, y, .912 + (z - .912) * .95) for x, y, z in border]
    facets = [(0, (i + 1) % len(rear) + 1, i + 1) for i in range(len(rear))]
    verts = [center, *rear, (0, -.235, .909)]
    front = len(verts) - 1
    facets.extend((front, b, a) for _, a, b in facets[:])
    mesh(chair, 'Amethyst fan chevrons', verts, facets, [gem], uv_scale=.76,
         tints=[gem_palette[i % len(gem_palette)] for i in range(len(facets))])


def make_lantern():
    lantern = root('CafeLantern')
    sides = 6
    phase = math.pi / 6
    bronze_profile = [(.052, .003), (.060, .010), (.061, .016), (.057, .025), (.056, .031)]
    lathe(lantern, 'Lantern cast foot', bronze_profile, sides, [bronze, gold], [0, 1, 0, 1, 0], phase)
    lathe(lantern, 'Lantern crown and hanging button',
          [(.050, .153), (.054, .158), (.057, .165), (.051, .177), (.035, .185),
           (.020, .190), (.012, .194), (.013, .201), (.008, .207)],
          sides, [bronze, gold], [0, 1, 0, 1, 0, 0, 1, 0, 1], phase)
    profile = [(.053, .025), (.075, .085), (.051, .158)]
    points = [(r * math.cos(a), r * math.sin(a), z)
              for r, z in profile for i in range(sides) for a in [phase + math.tau * i / sides]]
    faces = []
    tones = []
    for band in range(2):
        for side in range(sides):
            a = side + band * sides
            b = (side + 1) % sides + band * sides
            faces.extend(((a, b, a + sides), (b, b + sides, a + sides)))
            tones.extend(((side + band) % len(glass), (side + 1 + band * 2) % len(glass)))
    mesh(lantern, 'Twelve panes of mottled amber', points, faces, glass, tones, uv_scale=4)
    for side in range(sides):
        beam(lantern, 'Metal muntin', [points[side], points[side + sides], points[side + 2 * sides]],
             [.0048, .0042, .0036], bronze)


def join_parts(parent):
    """One indexed Blender mesh per prop. glTF keeps material groups."""
    parts = [obj for obj in parent.children if obj.type == 'MESH']
    if not parts:
        return
    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts:
        bpy.context.view_layer.objects.active = obj
        for modifier in list(obj.modifiers):
            bpy.ops.object.modifier_apply(modifier=modifier.name)
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    bpy.context.object.name = parent.name + 'Mesh'


make_table()
make_chair()
make_lantern()
roots = [bpy.data.objects[name] for name in ('CafeTable', 'CafeChair', 'CafeLantern')]
for prop in roots:
    join_parts(prop)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'CafeKit.blend'))
bpy.ops.export_scene.gltf(
    filepath=str(OUT / 'cafe-kit.glb'), export_format='GLB', export_yup=True,
    export_apply=True, export_animations=False,
)
