"""Author Kyra's continuous face on the approved MPFB fitting body in Blender."""
import bpy
import sys
import subprocess
from pathlib import Path
import math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
BASE = HERE.parent / 'fit/source/kyra-base.blend'
bpy.ops.wm.open_mainfile(filepath=str(BASE))
bpy.context.preferences.filepaths.save_version = 0
body = bpy.data.objects['KyraFit']
rig = bpy.data.objects['KyraRig']
mesh = body.data
for obj in list(bpy.context.scene.objects):
    if obj.name.startswith('Study eye'):
        bpy.data.objects.remove(obj, do_unlink=True)

P = np.array([vertex.co[:] for vertex in mesh.vertices]) * 1000
faces = np.array([list(poly.vertices) for poly in mesh.polygons])
assert P.shape == (13380, 3) and faces.shape[1] == 4
neighbors = [set() for _ in P]
for edge in mesh.edges:
    i, j = edge.vertices
    neighbors[i].add(j)
    neighbors[j].add(i)


def quad_ring(first, second, count):
    # At regular vertices the opposite edge continues the native feature ring.
    path = [first]
    previous, current = first, second
    while current != first:
        path.append(current)
        assert len(path) <= count
        forward = [n for n in neighbors[current] if n != previous
                   and not (neighbors[previous] & neighbors[n] - {current})]
        assert len(forward) == 1
        previous, current = current, forward[0]
    assert len(path) == count
    return np.array(path)


def ramp(v, low, high):
    t = np.clip((v-low)/(high-low), 0, 1)
    return t*t*(3-2*t)


def gauss(v, width):
    return np.exp(-(v/width)**2)


def eye_loops():
    for side, lid, socket in [(1, 6784, 7747), (-1, 0, 1055)]:
        yield side, quad_ring(lid, lid+1, 28), quad_ring(socket, socket+1, 28)


def sculpt():
    # Coordinates are mm. The three portrait panels share eye row 311, nasal
    # tip 395, oral crease 455 and chin 549, for a 155 pixel iris spacing.
    q = P.copy()
    x, y, z = P.T
    ax = abs(x)
    front = ramp(y, 30, 82)*ramp(z, 1472, 1491)*ramp(z, 1640, 1605)
    mouth = gauss(z-1522, 19)*gauss(ax, 33)*front
    cheek = gauss(ax-41, 18)*gauss(z-1542, 27)*front
    chin = gauss(z-1494, 19)*ramp(ax, 62, 16)*front
    tip = gauss(ax, 15)*gauss(z-1555, 15)*front
    q[:, 1] += 3.2*cheek + 1.8*chin - 2*mouth - 3.8*tip
    q[:, 2] += 6.7*mouth + 2.6*chin + 3.2*tip
    q[:, 2] += (4.4+.9*np.sign(x))*gauss(ax-22, 10)*gauss(z-1521, 15)*front
    q[:, 0] *= 1-.108*chin-.051*tip-.045*mouth
    eye = gauss(ax-30, 22)*gauss(z-1586, 15)*ramp(y, 64, 86)
    q[:, 0] += np.sign(x)*(.235*(ax-28)+.98)*eye
    q[:, 2] += eye*(.168*(ax-29)+.124*(z-1586))
    # Vertical and lateral damping outside the face keeps the scalp and neck
    # at their original coordinates, including every torso and clothing anchor.
    q[z < 1474] = P[z < 1474]
    q[z > 1640] = P[z > 1640]
    q[y < 25] = P[y < 25]

    # Re-seat the lip loops round the revised central seam. Keep the outer
    # mouth line a small, asymmetric smile with a crisp Cupid's bow.
    for seed, halfwidth, blend in [(537, .57, .92), (520, .15, .95), (474, .39, .93),
                                   (468, 2.8, .64), (509, 3.6, .54), (467, 5.0, .28)]:
        loop = quad_ring(seed, max(neighbors[seed], key=lambda j: P[j, 0]), 38)
        xi = q[loop, 0]
        u = np.minimum(np.arange(38), 38-np.arange(38))
        relative = np.interp(u, [0, 6, 10, 11, 12, 16, 19], [1, .9, .3, 0, -.3, -.9, -1])
        midline = 1529.30 + 1.55*(abs(xi)/21)**2 + .75*(xi/21) + .62*gauss(abs(xi)-8, 4)
        q[loop, 2] += blend*(midline + halfwidth*relative - q[loop, 2])
        q[loop, 1] += {537:1.75,520:2.3,474:1.28,468:.45}.get(seed,0)*ramp(abs(xi),22,9)
    smile = gauss(abs(q[:,0])-21,10)*gauss(q[:,2]-1530,12)*ramp(y,75,97)
    q[:,2] += (2.65+.65*np.sign(x))*smile
    return q


Q = sculpt()
key = body.shape_key_add(name="Kyra | portrait landmarks", from_mix=False)
key.data.foreach_set("co", (Q/1000).astype(np.float32).ravel())
key.value = 1
assert np.array_equal(P[P[:, 2] < 1474], Q[P[:, 2] < 1474])
assert body.data.shape_keys.key_blocks[1].value == 1
print('Lid measures', [(side, np.round(Q[lid[[7,21]], :], 2).tolist()) for side, lid, _ in eye_loops()])
print('Mouth centre and tip', Q[[474, 297]].round(2).tolist())


def skin_material(name, color, roughness, texture=None):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    if texture:
        image = bpy.data.images.load(str(HERE / texture))
        image.pack()
        node = material.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = image
        material.node_tree.links.new(node.outputs['Color'], shader.inputs['Base Color'])
    return material


# Repack the native face island at higher density. Preserve face index order.
layer = mesh.uv_layers.active
UV = np.array([loop.uv[:] for loop in layer.data]).reshape((-1, 4, 2))
face_chart = (UV[:, :, 0].min(axis=1) > .63) & (UV[:, :, 1].min(axis=1) > .145)
face_chart &= Q[faces, 2].mean(axis=1) > 1440
u, v = UV.transpose((2,0,1))
U = np.where(face_chart[:,None], .502+(v-.48317)*1.414, .008+.461*u)
V = np.where(face_chart[:,None], .984-(u-.64)*1.89, .008+.252*v)
UV = np.stack((U,V), axis=2)
layer.data.foreach_set("uv", UV.astype(np.float32).ravel())
atlas = HERE / 'skin-registry.npz'
np.savez(atlas, points=Q, faces=faces, uv=UV, chart=face_chart,
         rims=np.stack([Q[lid] for _, lid, _ in eye_loops()]))
try:
    subprocess.run(['C:/Users/andre/AppData/Local/Programs/Python/Python310/python.exe',
                    '-B', str(HERE / 'paint.py')], check=True)
finally:
    atlas.unlink(missing_ok=True)
skin = skin_material('Kyra | velvet wine and plum', (.74,.32,.21), .64, 'Complexion.png')
mesh.materials[1] = skin
for poly in mesh.polygons:
    if poly.center.z >= 1.232:
        poly.material_index = 1
    poly.use_smooth = True

iris = skin_material("Kyra | violet limbal ring", (.26,.125,.32), .36, 'Iris.png')
lash = skin_material("Kyra | kohl liner", (.010,.003,.013), .56)
shadow = skin_material("Kyra | smoked waterline", (.060,.013,.043), .65)
sculpted = BVHTree.FromPolygons(Q, faces)


def add_mesh(name, vertices, polygons, material, texcoords=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata(np.array(vertices)/1000, [], polygons)
    data.update()
    obj = bpy.data.objects.new('Makeup_'+name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(material)
    if texcoords is not None:
        uv = data.uv_layers.new(name='Iris')
        for loop in data.loops:
            uv.data[loop.index].uv = texcoords[loop.vertex_index]
    for poly in data.polygons:
        poly.use_smooth = True
        if poly.normal.y < 0:
            poly.flip()
    obj.parent = rig
    mod = obj.modifiers.new('Game skin', 'ARMATURE')
    mod.object = rig
    group = obj.vertex_groups.new(name='head')
    group.add(list(range(len(vertices))), 1, 'REPLACE')
    return obj


def iris_patch(side, lid, socket):
    # Vault from iris centre to the innermost 28-vertex MPFB lid ring. The eye
    # terminates inside the aperture, avoiding a sphere intersecting the face.
    edge = Q[socket]
    centre = Q[lid[[0,1,14,15]]].mean(axis=0)
    centre[0] = side*(abs(Q[lid[7],0])*.48+abs(Q[lid[21],0])*.52)
    centre[2] += .35
    centre[1] = Q[lid,1].max()+.27
    points = [centre]
    polygons = []
    for ring in range(1,10):
        t = ring/9
        current = len(points)
        for end in edge:
            point = (1-t)*centre+t*end
            point[1] = centre[1] + t*t*(end[1]-centre[1])+.18*t*(1-t)
            points.append(point)
        for j in range(len(edge)):
            a = current+j
            b = current+(j+1)%len(edge)
            polygons.append((0,a,b) if ring==1 else (a-len(edge), a, b, b-len(edge)))
    uv = [(.5+(a[0]-centre[0])/39, .5+(a[2]-centre[2])/39) for a in points]
    add_mesh('Eye'+str(side), points, polygons, iris, uv)


def strips(name, rows, material):
    points, polygons = [], []
    for row in rows:
        first = len(points)
        for a,b in row:
            points.extend((a,b))
        for i in range(len(row)-1):
            j = first+2*i
            polygons.append((j, j+1, j+3, j+2))
    add_mesh(name, points, polygons, material)


def face_depth(x,z):
    hit = sculpted.ray_cast((x,240,z),(0,-1,0),200)[0]
    if hit is None:
        raise ValueError((x,z))
    return hit.y


def eyeliner(side, lid):
    # Liner follows the new socket. The brow itself is UV painted to retain
    # the fine brushwork and avoid stand-off in profile.
    for upper, indices in [(True, [5,4,3,2,1,0,27,26,25,24,23,22,21]),
                           (False, [9,10,11,12,13,14,15,16,17,18,19,20])]:
        path = Q[lid[indices]].copy()
        lengths = np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]
        def point(t):
            return np.array([np.interp(t*lengths[-1], lengths, column) for column in path.T])
        rows = []
        lashes = []
        for t in np.linspace(0,1,31):
            a = point(t)
            a[1] += .22
            rise = .36+2.18*math.sin(1.86*t) if upper else -.31-.49*t
            b = a + np.array([side*.9*t**4,.54,rise])
            b[1] = max(b[1],face_depth(b[0], b[2])+.23)
            rows.append((a,b))
        if upper:
            base = rows[-1][0]
            # Lay the upswept outer corner over the temple, retaining only
            # the fine physical lashes above the UV-blended smoke.
            for dx,low,high in [(1.8,.7,3.2),(3.8,2.1,4.0),(6,4.0,5.1),(8.2,6.35,6.47)]:
                x = base[0]+side*dx
                rows.append([np.array([x,face_depth(x,base[2]+dz)+.56,base[2]+dz])
                             for dz in (low,high)])
            for t in np.linspace(.35,.99,13):
                a = point(t)
                a[1] += .45
                strip = []
                for distance in [0,.45,1]:
                    b = a + np.array([side*3.6*t*distance, 3.0*distance, 3.5*t*distance**1.8])
                    width = .30*(1-.98*distance)
                    strip.append((b-[width,0,0], b+[width,0,0]))
                lashes.append(strip)
        strips(('Liner' if upper else 'Waterline')+str(side), [rows]+lashes, lash if upper else shadow)


for side, lid, socket in eye_loops():
    iris_patch(side, lid, socket)
    eyeliner(side, lid)

extras = sum(len(o.data.loop_triangles) for o in bpy.context.scene.objects if o.name.startswith('Makeup_'))
assert extras < 2000, extras
print('Eye and lash triangles', extras)
print('Mesh continuity', len(mesh.vertices), len(mesh.polygons), len(mesh.edges))
for i, vertex in enumerate(mesh.vertices):
    assert abs(vertex.co.z - P[i,2]/1000) < .000001
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'Makeup.blend'), compress=True)
