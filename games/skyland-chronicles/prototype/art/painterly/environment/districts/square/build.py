"""Skyland Edge Square and Pioneer kit. Run Blender headless with --python build.py."""

import math
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon


HERE = Path(__file__).resolve().parent
TAU = math.tau


def linear(channel):
    channel /= 255
    return channel / 12.92 if channel < .04045 else ((channel + .055) / 1.055) ** 2.4


def material(name, color, roughness=.87, metal=0, emission=0):
    rgba = tuple(linear(int(color[i:i + 2], 16)) for i in (0, 2, 4)) + (1,)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = rgba
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    for key, value in {
        'Base Color': rgba, 'Roughness': roughness, 'Metallic': metal,
        'Emission Color': rgba, 'Emission Strength': emission,
    }.items():
        shader.inputs[key].default_value = value
    return mat


class Mesh:
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.materials = []
        self.properties = []

    def polygons(self, vertices, faces, mat):
        if mat not in self.materials:
            self.materials.append(mat)
        index = self.materials.index(mat)
        start = len(self.vertices)
        self.vertices.extend((x, -z, y) for x, y, z in vertices)
        for face in faces:
            self.faces.append(tuple(start + i for i in face))
            self.properties.append(index)

    def loft(self, loops, mat, caps=True):
        count = len(loops[0])
        faces = [(j * count + i, j * count + (i + 1) % count,
                  (j + 1) * count + (i + 1) % count, (j + 1) * count + i)
                 for j in range(len(loops) - 1) for i in range(count)]
        if caps:
            faces.extend((tuple(reversed(range(count))),
                          tuple(range((len(loops) - 1) * count, len(loops) * count))))
        self.polygons(sum(loops, []), faces, mat)

    def prism(self, face, shift, mat):
        n = len(face)
        translated = [(x + shift[0], y + shift[1], z + shift[2]) for x, y, z in face]
        # Explicit triangulation preserves the concave arches and crescent fins.
        triangles = tessellate_polygon([[Vector(point) for point in face]])
        sides = [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
        sides.extend(tuple(reversed(tri)) for tri in triangles)
        sides.extend(tuple(i + n for i in tri) for tri in triangles)
        self.polygons(face + translated, sides, mat)

    def box(self, x, y, z, width, height, depth, mat):
        w, h, d = width / 2, height / 2, depth / 2
        loop = [(x + a * w, y - h, z + b * d) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))]
        self.loft([loop, [(a, y + h, c) for a, _, c in loop]], mat)

    def pillar(self, x, z, profile, mat, count=8, phase=math.pi / 8):
        self.loft([[(x + r * math.sin(phase + k * TAU / count), y,
                     z + r * math.cos(phase + k * TAU / count)) for k in range(count)]
                   for y, r in profile], mat)

    def beam(self, a, b, radius, mat, sides=5):
        direction = (Vector(b) - Vector(a)).normalized()
        side = direction.cross(Vector((0, 1, 0)))
        if side.length < .01:
            side = direction.cross(Vector((0, 0, 1)))
        side.normalize()
        up = direction.cross(side)
        self.loft([[tuple(Vector(center) + radius * (math.cos(i * TAU / sides) * side +
                                                   math.sin(i * TAU / sides) * up))
                    for i in range(sides)] for center in (a, b)], mat)

    def strip(self, outside, inside, mat):
        n = len(outside)
        self.polygons(outside + inside,
                      [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)], mat)

    def object(self, name):
        data = bpy.data.meshes.new(name + ' geometry')
        data.from_pydata(self.vertices, [], self.faces)
        for mat in self.materials:
            data.materials.append(mat)
        for polygon, index in zip(data.polygons, self.properties):
            polygon.material_index = index
        data.validate()
        data.update()
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def arch_points(half, base, spring, rise, count=8):
    points = [(-half, base)]
    for i in range(count * 2 + 1):
        u = i / count - 1
        points.append((half * u, spring + rise * (1 - abs(u) ** 1.55) ** .70))
    points.append((half, base))
    return points


def stone_palette():
    return {
        'shadow': material('Basalt in deep violet shadow', '33274e'),
        'stone': material('Worked amethyst stone', '513b75'),
        'facet': material('Smoky violet dressed face', '624987'),
        'edge': material('Lavender brushed edges', '775792'),
        'pale': material('Pencil-lilac dressed arris', '936da8'),
        'brass': material('Warm burnished brass', 'b88143', .61, .24),
        'gold': material('Temple brass arris', 'eab766', .52, .22),
        'light': material('Amber glass inner light', 'ffd18a', .63, emission=.82),
        'light_low': material('Smoky amber glass base', 'd98343', .62, emission=.48),
        'light_hot': material('Honey window facets', 'ffe4aa', .70, emission=1.02),
    }


def window(m, put, half, height, p):
    frame = arch_points(half, -.04, height * .60, height * .40, 4)
    inner = arch_points(half * .84, .09, height * .60, height * .34, 4)
    m.prism([put(u, v, -.05) for u, v in frame], tuple(Vector(put(0, 0, .01)) - Vector(put(0, 0, -.05))), p['shadow'])
    m.strip([put(u, v, .085) for u, v in frame], [put(u, v, .090) for u, v in inner], p['pale'])
    left, right = inner[0][0], inner[-1][0]
    crossbar = height * .42
    lower_pane = [inner[0], (left, crossbar), (right, crossbar), inner[-1]]
    upper_pane = [(left, crossbar), *inner[1:-1], (right, crossbar)]
    for pane, color in [(lower_pane, 'light_low'), (upper_pane, 'light')]:
        points = [put(u, v, .062) for u, v in pane]
        m.polygons(points, tessellate_polygon([[Vector(point) for point in points]]), p[color])
    for u in (-.43, 0, .43):
        m.beam(put(half * u, .07, .107), put(half * u, height * (.92 if not u else .70), .107),
               .037, p['brass'], 4)
    m.beam(put(-half * .84, crossbar, .105), put(half * .84, crossbar, .105),
           .035, p['brass'], 4)
    for side in (-1, 1):
        for sign in (-1, 1):
            m.beam(put(0, height * .64, .110), put(side * half * .72, height * (.63 + sign * .15), .110), .031, p['brass'], 4)


def arcade(p):
    m = Mesh()
    m.box(-26, -.28, -4, 12, .5, 65, p['shadow'])
    m.box(-31.5, 7.7, -4, 1, 15.4, 65, p['stone'])
    m.box(-26.1, 11.02, -4, 10.7, 4.65, 65, p['shadow'])
    for y, w, h, col in [(8.74, 11.46, .21, 'shadow'), (8.96, 11.6, .22, 'edge'),
                         (9.18, 11.2, .10, 'pale'), (13.19, 11.15, .16, 'facet'),
                         (13.43, 11.75, .27, 'edge'), (13.62, 12, .15, 'pale'),
                         (13.78, 12.35, .18, 'stone')]:
        m.box(-26, y, -4, w, h, 65.5, p[col])
    for k in range(9):
        z = -36 + k * 8
        m.box(-20.9, .18, z, 1.58, .36, 1.52, p['shadow'])
        m.box(-20.9, .39, z, 1.48, .13, 1.45, p['edge'])
        m.pillar(-20.9, z, [(.35, .77), (.67, .67), (.86, .62), (4.62, .53), (4.93, .66)], p['stone'], 10)
        m.pillar(-20.9, z, [(.6, .70), (.67, .73), (.75, .68)], p['edge'], 10)
        m.pillar(-20.9, z, [(4.91, .62), (5.00, .73), (5.10, .71)], p['brass'], 10)
        m.pillar(-20.9, z, [(5.10, .70), (5.30, .71), (5.50, .77)], p['facet'], 8)
        m.box(-20.9, 5.49, z, 1.56, .17, 1.52, p['pale'])
        if k == 8:
            continue
        cz = z + 4
        def front(u, v, offset=0):
            return (-20.46 + offset, v, cz - u)

        edge = arch_points(3.43, 5.53, 5.75, 2.83, 7)[1:-1]
        shell = [(-4, 5.45), *edge, (4, 5.45), (4, 9.02), (-4, 9.02)]
        m.prism([front(u, v, -.08) for u, v in shell], (-1.12, 0, 0), p['stone'])
        outer = [(u * 1.073, 5.52 + (v - 5.52) * 1.09 + .24) for u, v in edge]
        inner = [(u * .972, v - .11) for u, v in edge]
        # Each voussoir is a discrete cut wedge with a narrow mortar seam.
        for i in range(len(edge) - 1):
            def narrow(points):
                a, b = points[i:i + 2]
                return (tuple(.977 * x + .023 * y for x, y in zip(a, b)),
                        tuple(.977 * y + .023 * x for x, y in zip(a, b)))
            a, b = narrow(inner)
            c, d = narrow(outer)
            m.prism([front(u, v, .048) for u, v in [a, b, d, c]], (-.16, 0, 0),
                    p[['facet', 'edge', 'facet', 'pale', 'stone'][i % 5]])
        m.strip([front(u, v, .085) for u, v in inner],
                [front(u * 1.012, v + .048, .09) for u, v in inner], p['brass'])
        for u in (-2.07, 0, 2.07):
            window(m, lambda a, v, d: front(u + a, 9.48 + v, -.005 + d), .85, 3.0, p)
        window(m, lambda u, v, d: (-30.91 + d, .56 + v, cz - u), 1.56, 4.83, p)
        m.beam((-23, 8.15, cz), (-23, 5.55, cz), .044, p['brass'])
        m.box(-29.6, .48, cz + 2.8, 1.1, .95, 2.2, p['shadow'])
        m.box(-29.6, 1, cz + 2.8, 1.25, .16, 2.4, p['edge'])
    m.box(-26.3, 16.4, 22, 10, 5.07, 12, p['stone'])
    m.box(-26.3, 18.98, 22, 10.75, .26, 12.6, p['edge'])
    m.box(-26.3, 19.19, 22, 11.2, .24, 13, p['pale'])
    m.prism([(-20.70, 19.32, 15.45), (-20.70, 20.48, 22), (-20.70, 19.32, 28.55)],
            (-10.9, 0, 0), p['shadow'])
    for z in (18, 22, 26):
        window(m, lambda u, v, d: (-21.23 + d, 14.73 + v, z - u), 1.17, 3.73, p)
    return m.object('EdgeArcade')


def tower(p):
    m = Mesh()
    for profile, col in [
        ([(0, 4.48), (.25, 4.43), (.73, 4.10), (.93, 4.07)], 'shadow'),
        ([(.85, 4.10), (1.01, 4.20), (1.19, 3.82), (1.27, 3.66)], 'edge'),
        ([(1.19, 3.59), (1.45, 3.60), (7.02, 3.56)], 'stone'),
        ([(6.91, 3.62), (7.10, 3.86), (7.28, 4.19), (7.50, 4.19)], 'facet'),
        ([(7.48, 4.16), (7.57, 4.20), (7.65, 4.03)], 'gold'),
        ([(7.66, 4.06), (7.88, 3.80), (8.17, 3.63)], 'edge'),
        ([(8.03, 3.57), (14.2, 3.56), (19.8, 3.65), (20.8, 3.81)], 'stone'),
        ([(20.67, 3.75), (20.87, 4.13), (21.04, 4.50), (21.29, 4.47)], 'shadow'),
        ([(21.26, 4.43), (21.51, 4.56), (21.68, 4.34)], 'edge'),
        ([(21.59, 4.39), (21.69, 4.42), (21.78, 4.21)], 'gold'),
        ([(21.72, 4.28), (22.36, 3.46), (22.57, 3.44), (23.31, 1.66), (23.59, .87)], 'facet'),
        ([(22.54, 3.47), (22.59, 3.51), (22.66, 3.21)], 'edge'),
        ([(23.55, .91), (23.73, .71), (23.83, .57)], 'shadow'),
        ([(23.8, .57), (24.03, .61), (24.70, .025)], 'gold'),
    ]:
        m.pillar(0, 0, profile, p[col])
    for i in range(8):
        a = i * TAU / 8
        normal = (math.sin(a), math.cos(a))
        def put(u, v, d, dist=3.36):
            return (normal[0] * (dist + d) + normal[1] * u, v,
                    normal[1] * (dist + d) - normal[0] * u)
        window(m, lambda u, v, d: put(u, 1.58 + v, d), 1.12, 4.89, p)
        window(m, lambda u, v, d: put(u, 8.49 + v, d), .85, 5.07, p)
        corner = a + math.pi / 8
        for y, h, r in [(1.26, 1.0, 3.53), (2.24, 4.7, 3.52), (8.02, 12.85, 3.61)]:
            x, z = math.sin(corner) * r, math.cos(corner) * r
            m.beam((x, y, z), (x, y + h, z), .15 if h < 2 else .11, p['edge'], 4)
        for y, radius in [(3.1, 2.7), (15.25, 2.6)]:
            if i:
                w = .27
                m.prism([put(-w, y, .06), put(0, y + .37, .1), put(w, y, .06), put(0, y - .37, .1)],
                        (normal[0] * .06, 0, normal[1] * .06), p['brass'])
    cy = 17.25
    octagon = [(math.sin((i + .5) * TAU / 8) * 3.19, cy + math.cos((i + .5) * TAU / 8) * 3.19, 2.74)
               for i in range(8)]
    m.prism(octagon, (0, 0, .92), p['shadow'])
    def ring(radius, z):
        return [(radius * math.sin(i * TAU / 40), cy + radius * math.cos(i * TAU / 40), z) for i in range(41)]
    m.strip(ring(2.94, 3.76), ring(2.80, 3.89), p['brass'])
    m.strip(ring(2.80, 3.89), ring(2.66, 3.94), p['gold'])
    m.strip(ring(2.66, 3.94), ring(2.54, 3.87), p['brass'])
    for i in range(40):
        a, b = ring(2.55, 3.869)[i:i + 2]
        m.polygons([(0, cy, 3.869), a, b], [(0, 1, 2)], p['light_hot' if i % 5 == 0 else 'light'])
    def dial_point(a, r, z=3.906):
        return (math.sin(a) * r, cy + math.cos(a) * r, z)
    for i in range(8):
        a = i * TAU / 8
        top, left, right = dial_point(a, 2.38 if i % 2 == 0 else 1.78), dial_point(a - .39, .53), dial_point(a + .39, .53)
        center = (0, cy, 3.945)
        m.polygons([top, left, center], [(0, 1, 2)], p['stone'])
        m.polygons([top, center, right], [(0, 1, 2)], p['brass'])
    for i in range(12):
        a = i * TAU / 12
        m.beam(dial_point(a, 2.35), dial_point(a, 2.50), .027, p['shadow'], 4)
    for side in (-1, 1):
        base = [(2.56, 7.61), (3.3, 8.0), (3.74, 9.92), (4.05, 11.70),
                (4.53, 13.41), (5.06, 14.92), (5.80, 16.08), (4.58, 15.47),
                (3.65, 14.53), (2.94, 13.33), (2.54, 11.79)]
        m.prism([(side * x, y, 2.04) for x, y in base], (0, 0, .68), p['facet'])
        m.strip([(side * x, y, 2.763) for x, y in base[:7]],
                [(side * (x - .15), y, 2.77) for x, y in base[:7]], p['gold'])
        m.beam((side * 4.7, 13.88, 2.57), (side * 4.7, 10.56, 2.57), .052, p['brass'])
    return m.object('EdgeTower')


def compass(p):
    m = Mesh()
    p = {
        **p,
        'inlay': material('Brass compass inlay', 'd39b51', .46, .29, .10),
        'shine': material('Polished east face', 'f0c57a', .40, .26, .12),
        'low': material('Shadow on engraved west face', '9f653a', .59, .22, .02),
    }
    def pt(a, r, y):
        return (math.sin(a) * r, y, math.cos(a) * r)
    m.pillar(0, 0, [(.011, 3.31), (.032, 3.31)], p['shadow'], 8)
    for radius, width, y, key, count in [(3.15, .147, .046, 'inlay', 8), (3.29, .021, .051, 'shine', 8),
                                         (3.01, .018, .050, 'low', 8), (.74, .093, .049, 'shine', 32),
                                         (.65, .025, .052, 'low', 32)]:
        ring = lambda r, h: [pt(i * TAU / count, r, h) for i in range(count + 1)]
        m.strip(ring(radius + width, y), ring(radius - width, y), p[key])
    for i in range(8):
        a = i * TAU / 8
        outer = 3.03 if i % 2 == 0 else 2.27
        tip, center = pt(a, outer, .053), pt(a, .66, .067)
        base1, base2 = pt(a - .35, .74, .051), pt(a + .35, .74, .051)
        m.polygons([tip, center, base1], [(0, 1, 2)], p['inlay'])
        m.polygons([tip, base2, center], [(0, 1, 2)], p['shine'])
    tips = [pt(i * TAU / 4, .58, .055) for i in range(4)]
    lows = [pt((i + .5) * TAU / 4, .16, .055) for i in range(4)]
    for i in range(4):
        m.polygons([tips[i], (0, .081, 0), lows[i]], [(0, 1, 2)], p['shine'])
        m.polygons([tips[i], lows[i - 1], (0, .081, 0)], [(0, 1, 2)], p['inlay'])
    return m.object('EdgeCompass')


def paving():
    m = Mesh()
    stones = [material(f'Burnished lavender flagstone {i + 1}', color, .90) for i, color in enumerate(
        ['6e5b90', '665789', '725d93', '62517e', '746692', '6b5887', '77628f'])]
    mortar = material('Covered mortar seams', '433457', .99)
    m.box(0, -.065, -6.5, 64, .105, 77, mortar)
    for row in range(25):
        z0, z1 = -45 + 77 * row / 25, -45 + 77 * (row + 1) / 25
        edges = [-32] + [x + 1.5 * (row % 2) for x in range(-29, 32, 3) if x + 1.5 * (row % 2) < 32] + [32]
        for i, (x0, x1) in enumerate(zip(edges, edges[1:])):
            x0, x1, z, zz = x0 + .018, x1 - .018, z0 + .018, z1 - .018
            def loop(y, s):
                return [(x0 + s, y, z + s), (x0 + s, y, zz - s),
                        (x1 - s, y, zz - s), (x1 - s, y, z + s)]
            m.loft([loop(-.026, 0), loop(.001, .039)], stones[(row * 109 + i * 31 + i * row) % len(stones)])
    return m.object('EdgePaving')


def pioneer(p):
    m = Mesh()
    silk = [material(f'Pioneer pearl membrane {i+1}', c, .76, emission=e) for i, (c, e) in enumerate([
        ('b985b5', .04), ('c295c4', .05), ('c9abce', .07), ('e2bed9', .09), ('f3d9e3', .17),
        ('8880ba', .03), ('ac85b9', .04), ('d29eb8', .07)])]
    fin_tint = [material(f'Pioneer plum web {i+1}', c, .82) for i, c in enumerate(['744c87', '9c649d', 'be81b0'])]
    profile = [(-28, 0), (-22, .43), (-14, .78), (-4, .97), (6, 1), (15, .86), (20.7, .47), (23, 0)]
    def radius(x):
        for i in range(len(profile) - 1):
            a, u = profile[i]
            b, v = profile[i + 1]
            if a <= x <= b:
                t = (x - a) / (b - a)
                l = profile[max(i - 1, 0)][1]
                r = profile[min(i + 2, len(profile) - 1)][1]
                return max(0, u + .5*t*((v-l) + t*((2*l-5*u+4*v-r) + t*(3*u-3*v+r-l))))
        return 0

    def surface(x, angle, raised=0):
        r = radius(x)
        return (x + 16.5, 33 + (10.5 * r + raised) * math.cos(angle), -62 + (9.2 * r + raised) * math.sin(angle))

    n = 30
    rings = 29
    xs = [-28 + 51*i/rings for i in range(rings + 1)]
    gores = (4, 4, 3, 3, 2, 2, 7, 7, 1, 1, 6, 6, 5, 5, 5,
             5, 5, 6, 6, 0, 0, 1, 1, 7, 2, 2, 3, 3, 4, 4)
    for i in range(rings):
        for j in range(n):
            a, b = j * TAU / n, (j + 1) * TAU / n
            col = gores[j]
            verts = [surface(xs[i], a), surface(xs[i], b), surface(xs[i + 1], b), surface(xs[i + 1], a)]
            if i == 0:
                faces = [(0, 2, 3)]
            elif i == rings - 1:
                faces = [(0, 1, 2)]
            else:
                faces = [(0, 1, 2), (0, 2, 3)] if (i+j) % 2 else [(0, 1, 3), (3, 1, 2)]
            m.polygons(verts, faces, silk[col])

    for center, width in [(-14, .69), (3.5, .76), (16.1, .64), (21, .35)]:
        def band(u, raised):
            return [surface(center + u, j * TAU / n, raised) for j in range(n + 1)]
        m.strip(band(-width, .1), band(-width + .12, .18), p['brass'])
        m.strip(band(-width + .12, .18), band(width - .12, .18), p['gold'])
        m.strip(band(width - .12, .18), band(width, .1), p['brass'])
    for a in (.96, 1.53, 2.30, 4.54, 5.22):
        m.strip([surface(x, a - .009, .08) for x in xs[1:-1]],
                [surface(x, a + .009, .08) for x in xs[1:-1]], p['brass'])

    def bezier(points, steps):
        for i in range(steps):
            t = i / steps
            u = 1 - t
            yield tuple(u**3*a + 3*u*u*t*b + 3*u*t*t*c + t**3*d for a, b, c, d in zip(*points))

    outlines = [
        ((-25, -1), (-19, 1), (-9, 5.5), (-4, 9.3)),
        ((-4, 9.3), (-15, 15.5), (-30, 16.1), (-41, 10.45)),
        ((-41, 10.45), (-28, 13.8), (-20.65, 10.8), (-22, 7.3)),
        ((-22, 7.3), (-23, 4.65), (-27.4, 2.1), (-29, .45)),
        ((-29, .45), (-27.6, .91), (-25.1, .72), (-25, -1)),
    ]
    fin = sum((list(bezier(points, 12)) for points in outlines), [])
    for a, radial, dx in [(.11, 1, 0), (2.75, .79, -1.7), (-.64, .83, -4)]:
        ca, sa = math.cos(a), math.sin(a)
        def place(pt, depth=0):
            x, y = pt
            return (16.5 + x + dx, 33 + y * ca * radial - depth * sa, -62 + y * sa * radial + depth * ca)
        m.prism([place(x, -.21) for x in fin], (0, -.42*sa, .42*ca), fin_tint[0])
        core = [(-22 + (x + 22) * .992, 5.7 + (y - 5.7) * .967) for x, y in fin]
        m.strip([place(x, .225) for x in fin + fin[:1]],
                [place(x, .236) for x in core + core[:1]], p['gold'])
        m.strip([place(x, -.228) for x in fin + fin[:1]],
                [place(x, -.236) for x in core + core[:1]], p['brass'])
        vein = list(bezier(((-24, .12), (-20.5, 4.8), (-12, 8.1), (-4.2, 9.33)), 20))
        m.strip([place((x, y + .06), .26) for x, y in vein],
                [place((x, y - .06), .26) for x, y in vein], p['gold'])
    return m.object('PioneerEnvelope')


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    palette = stone_palette()
    objects = [arcade(palette), tower(palette), compass(palette), paving(), pioneer(palette)]
    for obj in objects:
        print(obj.name, len(obj.data.vertices), len(obj.data.polygons))
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene.unit_settings.length_unit = 'METERS'
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / 'EdgeSquare.blend'))
    bpy.ops.export_scene.gltf(filepath=str(HERE / 'square.glb'), export_format='GLB', export_yup=True,
                              export_animations=False, export_texcoords=False)


if __name__ == '__main__':
    main()
