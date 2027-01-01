"""Pieces built from nothing: the tent, the waystone, the anchor spike, the flag on a pole, the dry-stone
wall and the heap of fallen blocks."""
import math
import random

import bmesh
from mathutils import Matrix, Vector, noise

from common import NAMES, Mesh, atlas_uv, box, loft, lumpy, planar, ring, rod, unwrap
from layout import CELLS, STONE_HALF_WIDTH, glyph_lines


def quad_grid(mesh, grid, cell, outward):
    """Quads over rows of points, wound so that their normal agrees with outward."""
    faces = []
    for a, b in zip(grid, grid[1:]):
        for i in range(len(a) - 1):
            pts = [a[i], a[i + 1], b[i + 1], b[i]]
            normal = (pts[1] - pts[0]).cross(pts[2] - pts[0])
            faces.append(mesh.face(pts if normal.dot(outward) > 0 else pts[::-1], cell))
    return faces


def facing(mesh, points, cell, outward):
    pts = [Vector(p) for p in points]
    normal = (pts[1] - pts[0]).cross(pts[2] - pts[0])
    return mesh.face(pts if normal.dot(Vector(outward)) > 0 else pts[::-1], cell)


def clip(polygon, corners):
    """The part of a flat polygon inside a triangle, both as 2D points."""
    (ax, ay), (bx, by), (cx, cy) = corners
    turn = 1 if (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) > 0 else -1
    for (px, py), (qx, qy) in zip(corners, corners[1:] + corners[:1]):
        side = [turn * ((qx - px) * (y - py) - (qy - py) * (x - px)) for x, y in polygon]
        out = []
        for i, (point, here) in enumerate(zip(polygon, side)):
            following, there = polygon[(i + 1) % len(polygon)], side[(i + 1) % len(side)]
            if here >= 0:
                out.append(point)
            if here * there < 0:
                k = here / (here - there)
                out.append(tuple(a + (b - a) * k for a, b in zip(point, following)))
        polygon = out
        if len(polygon) < 3:
            return []
    return polygon


def on_triangle(point, corners, values):
    """Barycentric: the 3D place of a 2D point of the triangle."""
    (ax, ay), (bx, by), (cx, cy) = corners
    d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    u = ((by - cy) * (point[0] - cx) + (cx - bx) * (point[1] - cy)) / d
    v = ((cy - ay) * (point[0] - cx) + (ax - cx) * (point[1] - cy)) / d
    return values[0] * u + values[1] * v + values[2] * (1 - u - v)


def swatch_uv(point, quad, swatch):
    """The picture coordinates of a point of the quad, by mean value weights."""
    offsets = [Vector((x - point[0], y - point[1], 0)) for x, y in quad]
    lengths = [o.length for o in offsets]
    for length, uv in zip(lengths, swatch):
        if length < 1e-6:
            return uv
    halves = [math.tan(a.angle(b) / 2) for a, b in zip(offsets, offsets[1:] + offsets[:1])]
    weights = [(halves[i - 1] + halves[i]) / lengths[i] for i in range(len(quad))]
    return tuple(min(1.0, max(0.0, sum(w * uv[k] for w, uv in zip(weights, swatch)) / sum(weights))) for k in (0, 1))


def tent():
    """A ridge tent of patched canvas, open towards the front."""
    mesh = Mesh()
    front, back, ridge, eave, wall = -2.45, 2.45, 2.85, 0.75, 2.0

    def roof_point(side, t, s):
        """t runs from front to back, s from the eave to the ridge."""
        y = front + (back - front) * t
        sag = math.sin(math.pi * s) * 0.14 + math.sin(math.pi * t) * math.sin(math.pi * s) * 0.14
        x = side * wall * (1 - s)
        z = eave + (ridge - eave) * s - sag - math.sin(math.pi * t) * 0.16 * s
        return Vector((x, y, z))

    # The roof is triangles in (t, s), so that the patches can lie flat on them.
    cells = []
    for i in range(2):
        for j in range(3):
            a, b, c, d = (i / 2, j / 3), ((i + 1) / 2, j / 3), ((i + 1) / 2, (j + 1) / 3), (i / 2, (j + 1) / 3)
            cells += [[a, b, c], [a, c, d]]
    roof = {side: [(corners, [roof_point(side, t, s) for t, s in corners]) for corners in cells] for side in (-1, 1)}
    for side in (-1, 1):
        out = Vector((side, 0, 0.8))
        for corners, points in roof[side]:
            facing(mesh, points, 'canvas', out)
            # The lining follows the roof just below it, so that no gap opens under the sagging ridge.
            facing(mesh, [p - Vector((side * 0.03 * (1 - s), 0, 0.04)) for p, (_, s) in zip(points, corners)], 'ash', -out)
        hem = [[Vector((side * (wall + 0.18), front + (back - front) * t / 2, 0.0)) for t in range(3)],
               [roof_point(side, t / 2, 0) for t in range(3)]]
        quad_grid(mesh, hem, 'canvas', Vector((side, 0, 0)))
        # The inner wall, seen through the opening.
        inner = [[Vector((side * (wall - 0.03), y, z)) for y in (front, back)] for z in (0.02, eave - 0.04)]
        quad_grid(mesh, inner, 'ash', Vector((-side, 0, 0)))

    # The back wall is flush with the sagging edge of the roof, or a slit would show under it.
    edge = [roof_point(-1, 1, s / 3) for s in range(4)] + [roof_point(1, 1, s / 3) for s in (2, 1, 0)]
    gable = [(-wall - 0.18, 0)] + [(p.x, p.z) for p in edge] + [(wall + 0.18, 0)]
    facing(mesh, [(x, back, z) for x, z in gable], 'canvas', (0, 1, 0))
    facing(mesh, [(x, back - 0.05, z) for x, z in gable], 'ash', (0, -1, 0))

    # Front: one flap hangs half closed, the other is tied back.
    apex = (0.0, front, ridge - 0.05)
    facing(mesh, [apex, (-wall, front, eave), (-wall - 0.18, front, 0), (-0.55, front - 0.1, 0)], 'canvas', (0, -1, 0))
    facing(mesh, [apex, (-0.55, front - 0.09, 0), (-wall - 0.18, front + 0.02, 0), (-wall, front + 0.02, eave)], 'ash', (0, 1, 0))
    facing(mesh, [apex, (1.35, front - 0.32, 0.95), (wall, front - 0.04, eave)], 'canvas', (0, -1, 0))
    facing(mesh, [(wall, front - 0.04, eave), (1.35, front - 0.32, 0.95), (wall + 0.18, front - 0.02, 0)], 'canvas', (0, -1, 0))
    facing(mesh, [(wall, front - 0.01, eave), (1.35, front - 0.29, 0.95), (wall + 0.18, front + 0.01, 0)], 'ash', (0, 1, 0))
    facing(mesh, [apex, (wall, front, eave), (1.35, front - 0.29, 0.95)], 'ash', (0, 1, 0))

    for side, t, s in ((-1, 0.08, 0.1), (-1, 0.58, 0.42), (1, 0.34, 0.2), (1, 0.68, 0.5)):
        patch = [(t, s), (t + 0.3, s + 0.04), (t + 0.25, s + 0.42), (t + 0.02, s + 0.36)]
        swatch = ((0, 0), (1, 0), (1, 1), (0, 1))
        out = Vector((side, 0, 0.8))
        for corners, points in roof[side]:
            part = clip(patch, corners)
            if not part:
                continue
            lift = (points[1] - points[0]).cross(points[2] - points[0]).normalized()
            lift *= 0.025 if lift.dot(out) > 0 else -0.025
            placed = [on_triangle(p, corners, points) + lift for p in part]
            face = facing(mesh, placed, 'patch', out)
            # The picture of a patch has to lie whole on the patch, however the roof creases cut it.
            face[mesh.fixed] = 1
            for loop in face.loops:
                point = part[min(range(len(part)), key=lambda i: (placed[i] - loop.vert.co).length)]
                loop[mesh.uv].uv = atlas_uv('patch', *swatch_uv(point, patch, swatch))

    rod(mesh, [(0, front - 0.28, ridge - 0.02), (0, 0, ridge - 0.17), (0, back + 0.28, ridge - 0.02)],
        [0.055] * 3, 4, 'wood')
    for y in (front - 0.02, back + 0.02):
        rod(mesh, [(0, y, 0), (0, y, ridge + 0.28)], [0.065, 0.045], 4, 'wood')
    for y, reach in ((front, -0.55), (back, 0.55)):
        for side in (-1, 0, 1):
            top = (0, y, ridge + 0.05) if side == 0 else (side * wall, y, eave)
            peg = (0, y + reach * 1.0, 0.12) if side == 0 else (side * (wall + 0.85), y + reach * 0.35, 0.12)
            rod(mesh, [peg, top], [0.014, 0.014], 3, 'rope', caps=False)
            rod(mesh, [(peg[0], peg[1], -0.08), (peg[0] * 1.03, peg[1], 0.24)], [0.04, 0.03], 3, 'wood', caps=False)
    unwrap(mesh, offsets='none', seed=20)
    return mesh


FLAT = 0.2  # half depth of the waystone's carved face


def waystone():
    """A leaning grey stone with a carved spiral, in a ring of small stones. Returns stone and glow."""
    mesh = Mesh()
    sides = 11
    profile = [(-0.15, 0.62, 0.36), (0.3, 0.6, 0.34), (0.95, 0.56, 0.31), (1.55, 0.52, 0.29), (1.95, 0.45, 0.26),
               (2.2, 0.31, 0.2), (2.34, 0.12, 0.1)]
    rings = []
    for k, (z, rx, ry) in enumerate(profile):
        pts = []
        for i in range(sides):
            a = 2 * math.pi * i / sides + math.pi / 2 - math.pi / sides
            wob = 1 + noise.noise(Vector((i * 1.31, k * 0.77, 2.0))) * 0.22
            x, y = rx * math.cos(a) * wob, ry * math.sin(a) * wob * 1.15
            pts.append(Vector((x + 0.03 * z * (z > 2.0), max(y, -FLAT), z + noise.noise(Vector((i * 0.9, k, 7))) * 0.07)))
        rings.append(pts)
    loft(mesh, rings, 'rock', cap_top=True)
    mesh.bm.normal_update()
    front = [f for f in mesh.bm.faces if f.normal.y < -0.93]
    planar(mesh, front, 'waystone', lambda c: c.x / (2 * STONE_HALF_WIDTH) + 0.5, lambda c: c.z / CELLS['waystone'][5])
    rnd = random.Random(31)
    for i in range(7):
        a = 2 * math.pi * i / 7 + rnd.uniform(-0.25, 0.25) + 0.45
        r = rnd.uniform(0.86, 1.05)
        size = rnd.uniform(0.13, 0.24)
        lumpy(mesh, (math.cos(a) * r, math.sin(a) * r * 0.8, size * 0.25), (size * 1.3, size, size * 0.75),
              'moss' if i % 3 == 0 else 'stone', rough=0.28, seed=40 + i)
    unwrap(mesh, seed=30)

    glow = Mesh()
    for line in glyph_lines():
        pts = [Vector((x, -FLAT - 0.012, z)) for x, z in line]
        sides_of = []
        for i, p in enumerate(pts):
            d = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
            n = Vector((-d.z, 0, d.x)).normalized() * 0.021
            sides_of.append((p - n, p + n))
        for (a0, a1), (b0, b1) in zip(sides_of, sides_of[1:]):
            facing(glow, [a0, b0, b1, a1], 'glow', (0, -1, 0))
    unwrap(glow, offsets='none')
    return mesh, glow


def torus_link(mesh, centre, along, normal, length, width, thick):
    """One chain link: a long ring of triangular section."""
    along = along.normalized()
    across = along.cross(normal).normalized()
    half, rings = 8, []
    for i in range(half):
        a = 2 * math.pi * i / half
        out = along * math.cos(a) * (length / 2 - width / 2) + across * math.sin(a) * width / 2
        out += along * (width / 2 if math.cos(a) > 0.1 else -width / 2 if math.cos(a) < -0.1 else 0)
        p = centre + out
        radial = out.normalized()
        up = along.cross(across).normalized()
        rings.append([p + radial * thick, p + up * thick, p - up * thick])
    loft_closed(mesh, rings, 'rust')


def loft_closed(mesh, rings, cell):
    verts = [[mesh.bm.verts.new(p) for p in r] for r in rings]
    faces = []
    for a, b in zip(verts, verts[1:] + verts[:1]):
        for i in range(len(a)):
            j = (i + 1) % len(a)
            faces.append(mesh.bm.faces.new((a[i], a[j], b[j], b[i])))
    for f in faces:
        f[mesh.cell] = NAMES.index(cell)
    bmesh.ops.recalc_face_normals(mesh.bm, faces=faces)


def chain(mesh, start, end, sag):
    length, width, thick = 0.66, 0.36, 0.08
    points = []
    steps = 120
    for i in range(steps + 1):
        t = i / steps
        p = start.lerp(end, t)
        p.z -= math.sin(math.pi * t) * sag
        points.append(p)
    total = sum((b - a).length for a, b in zip(points, points[1:]))
    count = int(total / (length * 0.78))
    walked, want, made = 0.0, total / count / 2, 0
    for a, b in zip(points, points[1:]):
        step = (b - a).length
        while made < count and walked + step >= want:
            along = (b - a).normalized()
            side = along.cross(Vector((0, 0, 1))).normalized()
            normal = side if made % 2 else along.cross(side).normalized()
            torus_link(mesh, a.lerp(b, (want - walked) / step), along, normal, total / count * 1.3, width, thick)
            made += 1
            want += total / count
        walked += step


def anchor_spike():
    """The Ashen siphon spike, 9 m. Returns spike, cage and light."""
    spike = Mesh()
    levels = [(-0.4, 0.95), (0.35, 0.86), (0.6, 0.64), (2.8, 0.52), (2.9, 0.7), (3.25, 0.7), (3.35, 0.47),
              (6.1, 0.34), (6.22, 0.54), (6.62, 0.54), (6.75, 0.3), (7.35, 0.25)]
    loft(spike, [ring((0, 0, z), r, 6, phase=z * 0.09) for z, r in levels], 'iron', cap_top=True)
    for k, (z, angle) in enumerate(((1.1, 5.2), (1.6, 0.3), (2.2, 2.5), (3.8, 4.4), (4.5, 1.3), (5.2, 3.4))):
        d = Vector((math.cos(angle), math.sin(angle), 0))
        rod(spike, [Vector((0, 0, z)) + d * 0.3, Vector((0, 0, z + 0.45)) + d * 0.82,
                    Vector((0, 0, z + 1.05)) + d * (1.02 - k * 0.03)], [0.19, 0.1, 0.006], 4, 'rust', caps=False)
    # Iron teeth around the foot.
    for k in range(5):
        a = 2 * math.pi * k / 5 + 0.4
        d = Vector((math.cos(a), math.sin(a), 0))
        rod(spike, [d * 0.7, d * 1.12 + Vector((0, 0, 0.7 + 0.2 * (k % 2)))], [0.2, 0.006], 4, 'iron', caps=False)
    # Torn crimson bindings under the upper collar.
    for angle, drop in ((0.9, 1.5), (3.6, 1.0), (5.1, 1.9)):
        d = Vector((math.cos(angle), math.sin(angle), 0))
        s = Vector((-d.y, d.x, 0))
        a = Vector((0, 0, 6.22)) + d * 0.56
        points = [a - s * 0.24, a + s * 0.24, a + s * 0.1 + d * 0.22 - Vector((0, 0, drop)),
                  a - s * 0.16 + d * 0.3 - Vector((0, 0, drop * 0.7))]
        facing(spike, points, 'crimson', d)
        facing(spike, [p - d * 0.012 for p in points], 'crimson', -d)
    rnd = random.Random(51)
    for i in range(9):
        a = 2 * math.pi * i / 9 + rnd.uniform(-0.2, 0.2)
        size = rnd.uniform(0.2, 0.46)
        lumpy(spike, (math.cos(a) * rnd.uniform(0.95, 1.3), math.sin(a) * rnd.uniform(0.95, 1.3), size * 0.2),
              (size, size * 0.8, size * 0.6), 'capstone', rough=0.35, seed=60 + i)
    for k in range(3):
        a = 2 * math.pi * k / 3 + math.pi / 6
        d = Vector((math.cos(a), math.sin(a), 0))
        stake = d * 4.3
        rod(spike, [stake + d * 0.25 - Vector((0, 0, 0.3)), stake - d * 0.12 + Vector((0, 0, 0.75))], [0.24, 0.1], 5,
            'iron')
        box(spike, tuple(stake - d * 0.1 + Vector((0, 0, 0.66))), (0.16, 0.16, 0.07), 'rust', jitter=0.02,
            rot=(0, 0, a))
        lumpy(spike, tuple(stake + Vector((0, 0, 0.02))), (0.5, 0.45, 0.22), 'capstone', rough=0.3, seed=70 + k)
        chain(spike, Vector((0, 0, 6.42)) + d * 0.54, stake - d * 0.1 + Vector((0, 0, 0.72)), 0.28)
    unwrap(spike, seed=50)

    cage = Mesh()
    loft(cage, [ring((0, 0, z), r, 8) for z, r in ((7.2, 0.3), (7.36, 0.78), (7.56, 0.74))], 'iron', cap_top=True)
    for k in range(6):
        a = 2 * math.pi * k / 6
        d = Vector((math.cos(a), math.sin(a), 0))
        pts = [d * r + Vector((0, 0, z)) for r, z in ((0.66, 7.5), (0.88, 7.95), (0.8, 8.45), (0.46, 8.82), (0.08, 9.0))]
        rod(cage, pts, [0.09, 0.075, 0.068, 0.062, 0.05], 4, 'iron', caps=False)
    for k in range(4):
        a = 2 * math.pi * (k + 0.5) / 4
        d = Vector((math.cos(a), math.sin(a), 0))
        pts = [d * r + Vector((0, 0, z)) for r, z in ((0.6, 7.3), (1.25, 7.55), (1.38, 8.2), (1.12, 8.95))]
        rod(cage, pts, [0.17, 0.12, 0.07, 0.006], 4, 'iron', caps=False)
    hoop = ring((0, 0, 8.14), 0.88, 12)
    for a, b in zip(hoop, hoop[1:] + hoop[:1]):
        rod(cage, [a, b], [0.055, 0.055], 3, 'rust', caps=False)
    loft(cage, [ring((0, 0, z), r, 6) for z, r in ((8.93, 0.2), (9.08, 0.22), (9.65, 0.004))], 'rust', cap_bottom=True)
    unwrap(cage, seed=52)

    light = Mesh()
    lumpy(light, (0, 0, 8.14), (0.46, 0.46, 0.66), 'glow', subdivisions=2, rough=0.1, seed=80)
    unwrap(light, offsets='none')
    # Built to 9.65 m by eye; the design says 9 m.
    for part in (spike, cage, light):
        part.transform(Matrix.Scale(9 / 9.65, 4))
    return spike, cage, light


def banner_pole():
    """A tattered Ashen flag streaming from a pole towards +x."""
    mesh = Mesh()
    rod(mesh, [(0, 0, -0.3), (0.02, 0, 3.0), (0, 0, 6.2)], [0.09, 0.075, 0.06], 5, 'wood')
    loft(mesh, [ring((0, 0, z), r, 4) for z, r in ((6.15, 0.06), (6.32, 0.13), (6.75, 0.003))], 'iron', cap_bottom=True)
    rows = []
    columns = 8
    tail = (0.0, -0.45, 0.05, -0.6)
    for j in range(4):
        row = []
        for i in range(columns + 1):
            t = i / columns
            reach = 2.7 + (tail[j] if i == columns else 0)
            x = 0.06 + reach * t
            top, bottom = 6.05 + 0.18 * t, 4.55 + 0.85 * t
            z = top + (bottom - top) * j / 3 + math.sin(t * 7.0) * 0.14 * t
            if j == 3 and i % 2:
                z -= 0.22 * t
            row.append(Vector((x, math.sin(t * 8.5) * 0.3 * t, z)))
        rows.append(row)
    for side in (-1, 1):
        shifted = [[p + Vector((0, side * 0.006, 0)) for p in row] for row in rows]
        quad_grid(mesh, shifted, 'crimson', Vector((0, side, 0)))
    unwrap(mesh, offsets='none', seed=15)
    return mesh


def fit_to(mesh, low, high):
    lo, hi = mesh.bounds()
    for v in mesh.bm.verts:
        for i in range(3):
            v.co[i] = low[i] + (v.co[i] - lo[i]) * (high[i] - low[i]) / (hi[i] - lo[i])


def dry_wall(far=False):
    """A field wall of laid stones: courses that narrow upwards under a row of coping stones set on edge.
    The far level is the same wall in fewer, longer stones, fitted to the same box."""
    mesh = Mesh()
    rnd = random.Random(11)
    # (height of the bed, height of the course, half depth)
    courses = [(-0.1, 0.36, 0.43), (0.26, 0.4, 0.37)] if far else [(-0.1, 0.31, 0.43), (0.21, 0.24, 0.39), (0.45, 0.21, 0.35)]
    for bed, height, depth in courses:
        # Two faces of stones; the far level is too small on screen to show both joints.
        for face in ((0,) if far else (-1, 1)):
            x = -1.5
            while x < 1.5:
                length = rnd.uniform(0.75, 1.15) if far else rnd.uniform(0.28, 0.62)
                if 1.5 - (x + length) < 0.25:
                    length = 1.5 - x
                half = depth if far else depth * rnd.uniform(0.52, 0.6)
                box(mesh, (x + length / 2, face * (depth - half), bed + height / 2),
                    (length / 2 - 0.008, half, height / 2 - 0.004), rnd.choice(('stone', 'stone', 'rock', 'capstone')),
                    jitter=0.028, rot=(0, rnd.uniform(-0.04, 0.04), rnd.uniform(-0.05, 0.05)), rnd=rnd)
                x += length
    top = courses[-1][0] + courses[-1][1]
    x = -1.5
    while x < 1.45:
        width = min(1.5 - x, rnd.uniform(0.5, 0.72) if far else rnd.uniform(0.17, 0.27))
        height = rnd.uniform(0.17, 0.24)
        box(mesh, (x + width / 2, rnd.uniform(-0.03, 0.03), top + height / 2 - 0.02), (width / 2, 0.29, height / 2),
            rnd.choice(('stone', 'rock', 'moss' if rnd.random() < 0.6 else 'capstone')), jitter=0.035,
            rot=(0, rnd.uniform(0.08, 0.28), rnd.uniform(-0.12, 0.12)), rnd=rnd)
        x += width
    fit_to(mesh, (-1.5, -0.44, -0.1), (1.5, 0.44, 0.85))
    unwrap(mesh, seed=12)
    return mesh


def block_heap():
    """Squared blocks fallen from a wall, about a metre high."""
    mesh = Mesh()
    rnd = random.Random(17)
    # centre, half size, turn about x, y, z
    blocks = [
        ((-1.1, 0.15, 0.18), (0.44, 0.3, 0.23), (0, 0.05, 0.4)),
        ((-0.22, -0.4, 0.21), (0.5, 0.32, 0.25), (0, 0, -0.15)),
        ((0.72, -0.22, 0.18), (0.4, 0.3, 0.24), (0.08, 0, 0.7)),
        ((1.38, 0.38, 0.14), (0.34, 0.27, 0.2), (0, 0.18, -0.5)),
        ((0.3, 0.52, 0.2), (0.46, 0.3, 0.24), (0, 0, 0.2)),
        ((-0.68, 0.64, 0.15), (0.36, 0.26, 0.2), (0, 0, -0.8)),
        ((-0.52, 0.0, 0.58), (0.42, 0.28, 0.2), (0, -0.22, 0.55)),
        ((0.4, 0.08, 0.6), (0.44, 0.3, 0.2), (0, 0.12, -0.35)),
        ((-0.08, 0.1, 0.9), (0.35, 0.25, 0.17), (0.1, -0.15, 0.2)),
        ((1.2, -0.85, 0.09), (0.25, 0.2, 0.15), (0.25, 0, 0.3)),
        ((-1.6, -0.6, 0.08), (0.21, 0.18, 0.13), (0, 0.3, 1.1)),
    ]
    for number, (centre, half, rot) in enumerate(blocks):
        box(mesh, centre, half, ('stone', 'capstone', 'stone', 'stone', 'capstone')[number % 5], jitter=0.035, rot=rot,
            rnd=rnd)
    mesh.bm.normal_update()
    for f in mesh.bm.faces:
        if f.normal.z > 0.9 and rnd.random() < 0.3:
            f[mesh.cell] = NAMES.index('moss')
    unwrap(mesh, seed=18)
    return mesh
