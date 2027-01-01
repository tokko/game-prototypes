"""Rebuild Stardust's processional hall in Blender, in mansion-local metres."""
from math import ceil, cos, pi, sin
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector


OUT = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = Random(606)
surfaces = {}


def linear(channel):
    return channel / 12.92 if channel < .04045 else ((channel + .055) / 1.055) ** 2.4


def material(name, hex_code, roughness, metallic=0, emission=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes.get('Principled BSDF')
    rgba = tuple(linear(int(hex_code[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)
    m.diffuse_color = rgba
    shader.inputs['Base Color'].default_value = rgba
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Emission Color'].default_value = rgba
    shader.inputs['Emission Strength'].default_value = emission
    tint = m.node_tree.nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Pigment'
    m.node_tree.links.new(tint.outputs['Color'], shader.inputs['Base Color'])
    surfaces[name] = m, rgba, [], [], []


material('Indigo ashlar', '483667', .92)
material('Cut violet stone', '684f86', .79)
material('Polished violet tread nosing', '846199', .53)
material('Brass inlay', 'd39954', .51, .42)
material('Burnished brass', 'ae743c', .58, .38)
material('Amber lantern glass', 'ff9d42', .36, 0, .92)
material('Lantern crystal core', 'ffbe69', .45, 0, 1.4)
material('Honey window crystal', 'd98039', .60, 0, .41)
material('Rose window crystal', 'b55d3b', .61, 0, .31)
material('Amethyst fanlight', '995bd9', .59, 0, .74)
material('Rose amethyst', 'c482e2', .57, 0, .66)
material('Deep amethyst', '7153ad', .58, 0, .58)
material('Stardust velvet runner', '4e2c62', .95)
material('Polished violet flagstone', '574675', .46)
material('Smoky violet flagstone', '382c5b', .53)

STONE = 'Indigo ashlar'
CUT = 'Cut violet stone'
LIP = 'Polished violet tread nosing'
GILT = 'Brass inlay'
BRASS = 'Burnished brass'


def facet(key, points, shade=1):
    _, base, vertices, faces, colors = surfaces[key]
    start = len(vertices)
    vertices.extend((x, -z, y) for x, y, z in points)
    faces.append(tuple(range(start, start + len(points))))
    pigment = rng.uniform(.87, 1.07) * shade
    for _ in points:
        grain = rng.uniform(.92, 1.035) * pigment
        colors.append(tuple(min(1, c * grain) for c in base[:3]) + (1,))


def extrusion(key, profile, back_profile, shade=1):
    facet(key, profile, shade)
    facet(key, back_profile[::-1], shade * .85)
    for i, current in enumerate(profile):
        j = (i + 1) % len(profile)
        facet(key, (current, back_profile[i], back_profile[j], profile[j]), shade * .88)


def block(key, x, y, z, width, height, depth, cut=.02):
    """Chromatically varied masonry with actual chamfered top and bottom faces."""
    dx, dz = width / 2, depth / 2
    if not cut:
        base = [(x + a * dx, y, z + b * dz) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))]
        extrusion(key, base, [(u, y + height, w) for u, _, w in base])
        return
    cut = min(cut, dx * .42, dz * .42, height * .32)
    loop = [(-dx, -dz + cut), (-dx + cut, -dz), (dx - cut, -dz), (dx, -dz + cut),
            (dx, dz - cut), (dx - cut, dz), (-dx + cut, dz), (-dx, dz - cut)]

    def contour(level, inset):
        return [(x + a * (dx - inset) / dx, level, z + b * (dz - inset) / dz) for a, b in loop]

    rings = [contour(y, cut), contour(y + cut, 0), contour(y + height - cut, 0), contour(y + height, cut)]
    facet(key, rings[0][::-1], .75)
    facet(key, rings[-1], 1.09)
    for low, high, shade in zip(rings, rings[1:], (.9, 1, 1.08)):
        for i in range(len(loop)):
            j = (i + 1) % len(loop)
            facet(key, (low[i], low[j], high[j], high[i]), shade)


def rod(key, start, end, radius, sides=6):
    a, b = Vector(start), Vector(end)
    axis = (b - a).normalized()
    right = axis.cross(Vector((0, 1, 0)))
    if right.length < .01:
        right = axis.cross(Vector((1, 0, 0)))
    right.normalize()
    up = right.cross(axis)
    rings = [[tuple(center + radius * (cos(i * 2 * pi / sides) * right + sin(i * 2 * pi / sides) * up))
              for i in range(sides)] for center in (a, b)]
    for i in range(sides):
        j = (i + 1) % sides
        facet(key, (rings[0][i], rings[1][i], rings[1][j], rings[0][j]))


def plank(key, start, end, width, height, side_offset=0):
    ax, ay, az = start
    bx, by, bz = end
    length = max(((bx - ax) ** 2 + (bz - az) ** 2) ** .5, .001)
    sx, sz = -(bz - az) / length, (bx - ax) / length
    ax, az = ax + sx * side_offset, az + sz * side_offset
    bx, bz = bx + sx * side_offset, bz + sz * side_offset
    front = [(ax + sx * width / 2, ay, az + sz * width / 2),
             (bx + sx * width / 2, by, bz + sz * width / 2),
             (bx + sx * width / 2, by + height, bz + sz * width / 2),
             (ax + sx * width / 2, ay + height, az + sz * width / 2)]
    extrusion(key, front, [(x - sx * width, y, z - sz * width) for x, y, z in front])


def lathe(key, x, z, rings, sides=8):
    layers = [[(x + cos(2 * pi * i / sides + pi / 8) * radius, y,
                z + sin(2 * pi * i / sides + pi / 8) * radius) for i in range(sides)] for y, radius in rings]
    facet(key, layers[0][::-1])
    for lower, upper in zip(layers, layers[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            facet(key, (lower[i], lower[j], upper[j], upper[i]))
    facet(key, layers[-1])


def stairs(x1, z1, x2, z2, width, y1, y2, count):
    dx, dz = x2 - x1, z2 - z1
    length = (dx * dx + dz * dz) ** .5
    step = length / count
    horizontal = abs(dx) > abs(dz)
    for i in range(count):
        t = (i + .5) / count
        x, z = x1 + dx * t, z1 + dz * t
        y = y1 + (y2 - y1) * (i + 1) / count
        w, d = (step + .025, width) if horizontal else (width, step + .025)
        block(STONE, x, 0, z, w, y - .045, d, 0)
        block(CUT, x, y - .056, z, w + (.00 if horizontal else .012), .056, d, .023)
        # The polished nosing catches warm practicals and cool overhead light.
        n_x, n_z = x - dx / count * .5, z - dz / count * .5
        block(LIP, n_x, y - .031, n_z, .068 if horizontal else w, .031, d if horizontal else .068, .013)
        if not horizontal and x1 == 0:
            block('Stardust velvet runner', x, y + .001, z, 2.45, .012, d, 0)
            for trim_x in (-1.20, 1.20):
                block(BRASS, trim_x, y + .012, z, .023, .004, d - .01, 0)


def railing(x1, z1, x2, z2, y1, y2=None, height=1):
    if y2 is None:
        y2 = y1
    dx, dz = x2 - x1, z2 - z1
    length = (dx * dx + dz * dz) ** .5
    sx, sz = -dz / length, dx / length

    def at(t, v, inset=0):
        return x1 + dx * t + sx * inset, y1 + (y2 - y1) * t + v * height, z1 + dz * t + sz * inset

    for material_key, level, depth, thickness in (
        (STONE, .075, .32, .132), (CUT, .207, .27, .066), (STONE, .935, .31, .135),
        (CUT, 1.063, .36, .116), (LIP, 1.168, .355, .046)
    ):
        plank(material_key, at(0, level), at(1, level), depth, thickness * height)
    for offset in (-.173, .173):
        plank(GILT, at(0, 1.147), at(1, 1.147), .018, .026 * height, offset)
    count = max(1, ceil(length / .83))
    for i in range(count + 1):
        t = i / count
        x, y, z = at(t, 0)
        pier = .19 if i in (0, count) else .147
        block(STONE, x, y + .20 * height, z, pier, .79 * height, .26, 0)
        block(CUT, x, y + .27 * height, z, pier + .032, .10 * height, .27, 0)
    for i in range(count):
        start, end = (i + .09) / count, (i + .91) / count
        for k in range(4):
            a, b = start + (end - start) * k / 4, start + (end - start) * (k + 1) / 4
            va = .49 + .33 * sin(k * pi / 4) ** .72
            vb = .49 + .33 * sin((k + 1) * pi / 4) ** .72
            poly = ((a, va), (b, vb), (b, .99), (a, .99))
            front = [at(t, v, .12) for t, v in poly]
            back = [at(t, v, -.12) for t, v in poly]
            key = CUT if k in (0, 3) else STONE
            facet(key, front)
            facet(key, back[::-1])
            facet(STONE, (front[0], back[0], back[1], front[1]))


def lancet(width, height, slices):
    """Two swept Gothic shoulders from the springline to a pointed crown."""
    left = [(-width / 2, 0)]
    for i in range(slices + 1):
        t = i / slices
        left.append((-width / 2 * cos(t * pi / 2), height * (.53 + .47 * t ** 1.18)))
    left[-1] = (0, height)
    return left + [(-x, y) for x, y in left[-2::-1]]


def arch(x, z, base, width, height, side=False, luminous=True):
    profile = lancet(width, height, 5)
    orient = -1 if x > 0 else 1

    def to_world(u, v, inset=0):
        return (x + inset * orient, base + v, z + u) if side else (x + u, base + v, z + inset)

    # Layered keystones, deep stone reveal, and a slender brass line.
    for i, ((u, v), (q, w)) in enumerate(zip(profile, profile[1:])):
        def segment(scale, offset_y, depth):
            return (to_world(u * scale, v * scale + offset_y, depth),
                    to_world(q * scale, w * scale + offset_y, depth))
        outer = segment(1.055, -.023, .14)
        inner = segment(.91, .017, .14)
        cut = [outer[0], outer[1], inner[1], inner[0]]
        key = STONE if i % 4 else CUT
        facet(key, cut)
        reveal = segment(.86, .017, -.06)
        facet(CUT, (inner[0], inner[1], reveal[1], reveal[0]), .79)
        liner = segment(.913, .017, .146)
        liner_inner = segment(.902, .014, .147)
        facet(GILT if i % 5 == 0 else BRASS, (*liner, *liner_inner[::-1]))
    if not luminous:
        return
    inset = [to_world(u * .81, v * .90 + .04, -.04) for u, v in profile]
    anchor = to_world(0, height * .29, -.022)
    for i, (a, b) in enumerate(zip(inset, inset[1:] + inset[:1])):
        facet('Honey window crystal' if i in (0, len(inset) - 2, len(inset) - 1) else 'Rose window crystal',
              (anchor, a, b), .95)
    rod(BRASS, to_world(0, .04, -.006), to_world(0, height * .77, -.006), width * .009, 4)
    for sign in (-1, 1):
        rod(BRASS, to_world(sign * width * .21, .03), to_world(sign * width * .21, height * .55), width * .007, 4)
        rod(BRASS, to_world(sign * width * .21, height * .55), to_world(0, height * .79), width * .007, 4)


def fanlight():
    for cx, width, rise in ((-7.9, 7.3, 3.95), (0, 8.2, 5.1), (7.9, 7.3, 3.95)):
        elevation, z = 10.65, -10.25
        profile = [(u, v) for u, v in lancet(width, rise, 9) if v > .01]
        center = (cx, elevation - .12, z + .14)
        crown = (cx, elevation + rise, z + .025)
        edge = [(cx + u, elevation + v, z) for u, v in profile]
        base_left = (cx - width / 2, elevation, z)
        base_right = (cx + width / 2, elevation, z)
        path = [base_left, *edge, base_right]
        for i, (a, b) in enumerate(zip(path, path[1:])):
            midpoint = tuple((aa + bb + cc) / 3 for aa, bb, cc in zip(a, b, center))
            lifted = (midpoint[0], midpoint[1], midpoint[2] + .10 + .14 * rng.random())
            keys = ('Amethyst fanlight', 'Rose amethyst', 'Deep amethyst')
            facet(keys[i % 3], (center, a, lifted))
            facet(keys[(i + 1) % 3], (a, b, lifted))
            facet(keys[(i + 2) % 3], (b, center, lifted))
            rod(CUT if i % 4 == 0 else STONE, a, b, .16, 5)
        rod(STONE, base_left, base_right, .17)
        rod(CUT, center, crown, .055)
        for k in (3, 6, 12, 15):
            rod(CUT, center, path[k], .042)
    for i in range(24):
        arcs = [pi * j / 24 for j in (i, i + 1)]
        rod(STONE, *((cos(a) * 12.5, 10.97 + sin(a) * 5.1, -10.41) for a in arcs), .29, 6)


def lantern(x, y, z, size):
    def rings(seq):
        return [(y + off * size, rad * size) for off, rad in seq]
    lathe(BRASS, x, z, rings([(-.34, .075), (-.28, .18), (-.23, .24)]))
    lathe('Amber lantern glass', x, z, rings([(-.23, .23), (-.10, .31), (.10, .30), (.27, .15)]))
    lathe(GILT, x, z, rings([(.265, .17), (.31, .15), (.41, .085), (.47, .07)]))
    lathe('Lantern crystal core', x, z, rings([(-.26, .025), (-.22, .09), (-.12, .068)]), 6)
    for i in range(8):
        a = i * 2 * pi / 8 + pi / 8
        for (low, r1), (high, r2) in (((-.23, .23), (-.10, .312)), ((-.10, .312), (.10, .304)),
                                      ((.10, .304), (.27, .151))):
            rod(GILT, (x + cos(a) * r1 * size, y + low * size, z + sin(a) * r1 * size),
                (x + cos(a) * r2 * size, y + high * size, z + sin(a) * r2 * size), .013 * size, 4)


def clip_polygon(poly, axis, plane, inward):
    outline = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        ahead, behind = (a[axis] - plane) * inward, (b[axis] - plane) * inward
        if ahead >= 0:
            outline.append(a)
        if (ahead >= 0) != (behind >= 0):
            ratio = ahead / (ahead - behind)
            outline.append(tuple(p + (q - p) * ratio for p, q in zip(a, b)))
    return outline


def flagstones():
    diagonal = 2 ** -.5
    step = 2.64
    for a in range(-12, 13):
        for b in range(-12, 13):
            corners = [((a + da) * step, (b + db) * step) for da, db in ((0, 0), (1, 0), (1, 1), (0, 1))]
            outline = [((u + v) * diagonal, (v - u) * diagonal + 5.2) for u, v in corners]
            for axis, plane, inward in ((0, -19.58, 1), (0, 19.58, -1), (1, -13.1, 1), (1, 22.26, -1)):
                outline = clip_polygon(outline, axis, plane, inward)
            if len(outline) < 3:
                continue
            x = sum(u for u, _ in outline) / len(outline)
            z = sum(v for _, v in outline) / len(outline)
            tint = (.94 + .12 * rng.random())
            key = 'Polished violet flagstone' if (a+b) % 2 else 'Smoky violet flagstone'
            outside = [(x + (u - x) * .996, .006, z + (v - z) * .996) for u, v in outline]
            top = [(x + (u - x) * .983, .029, z + (v - z) * .983) for u, v in outline]
            for i, current in enumerate(top):
                j = (i + 1) % len(top)
                facet(key, (current, top[j], (x, .029, z)), tint)
                facet(key, (outside[i], outside[j], top[j], current), tint * 1.11)


flagstones()
stairs(0, 4, 0, .5, 7.2, 0, 3.4, 12)
railing(-3.6, 4, -3.6, .5, 0, 3.4, .78)
railing(3.6, 4, 3.6, .5, 0, 3.4, .78)
railing(-3.6, -2.5, 3.6, -2.5, 3.4, 3.4, .4)
railing(-1.85, .5, 1.85, .5, 3.4, 3.4, .66)
railing(-5.2, -9.1, 5.2, -9.1, 6.2)
arch(-.45, -3.01, 3.55, 2.45, 3.65, luminous=False)
arch(0, -12.23, 8.65, 3.2, 2.1)
for x in (-3.1, 0, 3.1):
    arch(x, -17.69, 8.67, 2.5, 1.72)

for side in (-1, 1):
    for z, y in ((4.05, 0), (.5, 3.4)):
        x = side * 3.6
        block(STONE, x, y, z, .52, 1.12, .52, .059)
        block(CUT, x, y, z, .72, .17, .72, .044)
        block(CUT, x, y + .98, z, .66, .18, .66, .047)
        block(GILT, x, y + 1.145, z, .63, .026, .63, .009)
        block(LIP, x, y + 1.16, z, .68, .10, .68, .031)
    stairs(side * 3.6, -1, side * 6.3, -1, 3, 3.4, 4.55, 9)
    stairs(side * 7.8, -1, side * 11, -1, 3, 4.55, 6.2, 8)
    stairs(side * 7.6, -2.5, side * 7.6, -9.3, 2.8, 4.55, 6.2, 12)
    for a, az, d, dz, ay, dy, h in (
        (3.6, .5, 6.3, .5, 3.4, 4.55, .56),
        (3.6, -2.5, 6.3, -2.5, 3.4, 4.55, 1),
        (7.8, .5, 11, .5, 4.55, 6.2, .56),
        (7.8, -2.5, 11, -2.5, 4.55, 6.2, .64),
        (11, .5, 13, .5, 6.2, 6.2, .56),
        (6.2, -2.5, 6.2, -9.3, 4.55, 6.2, 1),
        (9.8, -9.1, 9.8, -2.8, 6.2, 6.2, 1),
        (9.8, .8, 9.8, 6, 6.2, 6.2, 1),
        (9.8, 6, 13, 6, 6.2, 6.2, 1),
        (6.3, .5, 7.8, .5, 4.55, 4.55, .56),
    ):
        railing(side * a, az, side * d, dz, ay, dy, h)
    for a, d, ya, yd in ((3.6, 6.3, 3.4, 4.55), (6.3, 7.8, 4.55, 4.55),
                          (7.8, 11, 4.55, 6.2), (11, 13, 6.2, 6.2)):
        for key, off, depth, h in ((STONE, -.58, .32, .26), (CUT, -.34, .43, .23),
                                    (LIP, -.14, .44, .092), (BRASS, -.07, .35, .038)):
            plank(key, (side * a, ya + off, .64), (side * d, yd + off, .64), depth, h)
    for j in range(2):
        arch(side * (4.15 + j * 1.4), .62, .3, 1.05, 2.5 + j * .45)
    arch(side * 7.7, -2.65, .25, 2.8, 4.05)
    arch(side * 9.2, -5.2, 4.65, 5.2, 6.8, True, False)
    for z in (-11, -6, 1, 7, 12):
        x = side * 13.4
        block(STONE, x, 0, z, .75, 11.1, .75, .12)
        for y, w, h in ((0, 1.24, .24), (.24, 1.08, .27), (5.92, 1.13, .28),
                         (9.58, .94, .22), (10.84, 1.05, .23)):
            block(CUT, x, y, z, w, h, w, .09)
            block(BRASS, x, y + h, z, w * .98, .055, w * .98, .015)
        rod(CUT, (x - side * .365, .52, z), (x - side * .365, 9.62, z), .09, 6)
        for y in (1, 7):
            if z != -6:
                arch(side * 19.6, z, y, 2.1, 3.6, True)
    for z in (-8.7, -2.5, 3.7, 9.5):
        arch(side * 13.45, z, 6.35, 5.1, 5.9, True)
        arch(side * 19.53, z, .25, 4.7, 5.5, True, False)
    for x in (5, 8.1, 11.2):
        arch(side * x, -12.2, 6.35, 2.5, 4.1)
    lantern(side * 4.8, 3, 5.4, 1.25)
    lantern(side * 8, 8.2, -7, 1.2)
    for z in (-8.7, -2.5, 3.7, 9.5):
        lantern(side * 12.75, 5.6, z, .7)

fanlight()
for z in (-11, -4, 3, 10):
    coords = [(x, 16.23 - 2.5 * abs(x / 13.4) ** 1.8) for x in (-13.4, -11.9, -9.8, -7.5, -4.5, 0, 4.5, 7.5, 9.8, 11.9, 13.4)]
    tangent = z * .024
    for (x, y), (xx, yy) in zip(coords, coords[1:]):
        rod(STONE, (x, y, z + tangent), (xx, yy, z + tangent), .24, 8)
        rod(CUT, (x, y - .16, z + .033), (xx, yy - .16, z + .033), .09, 6)
        rod(BRASS, (x, y - .232, z + .033), (xx, yy - .232, z + .033), .024, 5)

root = bpy.data.objects.new('MansionArchitecture', None)
bpy.context.collection.objects.link(root)
triangles = 0
for name, (m, _, verts, polygons, colors) in surfaces.items():
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], polygons)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = root
    obj.data.materials.append(m)
    attr = mesh.color_attributes.new(name='Pigment', type='BYTE_COLOR', domain='POINT')
    for i, c in enumerate(colors):
        attr.data[i].color = c
    mesh.color_attributes.active_color = attr
    mesh.calc_loop_triangles()
    triangles += len(mesh.loop_triangles)

bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'Mansion.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=str(OUT / 'mansion.glb'), export_format='GLB', export_yup=True,
                          export_materials='EXPORT', export_vertex_color='ACTIVE')
print(f'Mansion geometry: {triangles:,} triangles in {len(surfaces)} material groups')
