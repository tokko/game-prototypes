"""Poses of the party for icons, rendered with a clear background.

blender -b <copy of Werewolf|Minotaur|Naga .blend> -P figures.py -- <out folder> <spp> <pose> ...
The source files stay read-only: open copies. `cutout.py <picture.png> ...` trims the renders and stores them in figures/,
where the icon and portrait scripts find them.
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

out, spp, *names = sys.argv[sys.argv.index('--') + 1:]
os.makedirs(out, exist_ok=True)
scene = bpy.context.scene
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
bones = rig.pose.bones


def rot(name, x=0, y=0, z=0):
    """Degrees about the character's own axes at rest: x bends forward, y rolls, z turns left."""
    q = (Quaternion((0, 0, 1), math.radians(z)) @ Quaternion((0, 1, 0), math.radians(y))
         @ Quaternion((1, 0, 0), math.radians(x)))
    m = bones[name].bone.matrix_local.to_quaternion()
    return m.inverted() @ q @ m


def both(name, x=0, y=0, z=0):
    return {name + '_L': (x, y, z), name + '_R': (x, -y, -z)}


def fingers(curl, spread=0, sides='LR'):
    o = {}
    for i, f in enumerate(('Index', 'Middle', 'Ring', 'Little')):
        for k, g in ((1, .8), (2, 1.), (3, .7)):
            for s in sides:
                m = 1 if s == 'L' else -1
                o[f'{f}{k}_{s}'] = (-curl * g * .35, m * curl * g * .95, m * (1.5 - i) * spread if k == 1 else 0)
    return o


ROAR = dict(turn=(0, 0), view=(37, 2), frame='Head', reach=.80, below=.22, bones={
    'Neck': (-6, 0, 0), 'Head': (-16, 0, 0), 'Jaw': (46, 0, 0)})

# pose: bones, whole-body turn (x forward, y roll), camera bearing and height in degrees, scale of the head;
# `frame` centres the picture on a bone and takes in `reach` metres around it and `below` metres under it;
# `only` keeps the parts that hang on these bones, except of the mesh `whole`; `ember` is a lamp in the mouth, the only light then
POSES = {
    'slide': dict(turn=(16, 0), view=(72, 8), bones={
        'UpperLeg_L': (-112, 0, 0), 'LowerLeg_L': (108, 0, 0), 'Foot_L': (-22, 0, 0),
        'UpperLeg_R': (-18, -14, 0), 'LowerLeg_R': (92, 0, 0), 'Foot_R': (-62, 0, 0),
        'Spine': (20, 0, 0), 'Chest': (16, 0, 0), 'UpperChest': (12, 0, 0), 'Neck': (-24, 0, 0), 'Head': (-26, 0, 0),
        'UpperArm_L': (-74, 24, 0), 'LowerArm_L': (-26, 0, 0), 'UpperArm_R': (54, -34, 0), 'LowerArm_R': (-18, 0, 0)}),
    'land': dict(turn=(10, 0), view=(60, 6), bones={
        'UpperLeg_L': (-104, 14, 0), 'LowerLeg_L': (112, 0, 0), 'Foot_L': (-16, 0, 0),
        'UpperLeg_R': (-20, -22, 0), 'LowerLeg_R': (96, 0, 0), 'Foot_R': (-30, 0, 0),
        'Spine': (22, 0, 0), 'Chest': (18, 0, 0), 'UpperChest': (10, 0, 0), 'Neck': (-22, 0, 0), 'Head': (-24, 0, 0),
        'UpperArm_L': (-62, 6, 0), 'LowerArm_L': (-10, 0, 0), 'UpperArm_R': (70, -40, 0), 'LowerArm_R': (-24, 0, 0)}),
    'toss': dict(turn=(16, 0), view=(74, 2), head=1.4, bones={             # a larger head, so that the wolf reads at 48 px
        **{f'Skirt_{i}_{j}': (26 if j == 1 else 10, 0, 0) for i in range(8) for j in (1, 2, 3)},
        'UpperLeg_L': (-118, 8, 0), 'LowerLeg_L': (132, 0, 0), 'Foot_L': (30, 0, 0),
        'UpperLeg_R': (-70, -10, 0), 'LowerLeg_R': (128, 0, 0), 'Foot_R': (34, 0, 0),
        'Spine': (6, 0, 0), 'Chest': (4, 0, 0), 'Neck': (-14, 0, 0), 'Head': (-16, 0, 0),
        'UpperArm_L': (78, 10, 0), 'LowerArm_L': (-14, 0, 0), 'UpperArm_R': (64, -24, 0), 'LowerArm_R': (-20, 0, 0)}),
    'roar': ROAR,
    'roar_fire': dict(ROAR, ember=(-.02, -.31, 2.10)),
    'collar': dict(turn=(0, 0), view=(31, 0), frame='Neck', reach=.37, below=.30, whole='Naga_Outfit',
                   only=('Shoulder', 'UpperArm'), curl=0, spread=0, bones={}),
    'hand_back': dict(turn=(0, 0), view=(270, 0), only=('LowerArm_L', 'Hand_L'), side='L', curl=6, spread=10, bones={
        'UpperArm_L': (-90, 0, 0), 'Hand_L': (-10, 0, 0)}),
    'hand_cup': dict(turn=(0, 0), view=(225, 0), only=('LowerArm_L', 'Hand_L'), side='L', curl=6, spread=10, bones={
        'UpperArm_L': (-90, 0, 0), 'Hand_L': (-10, 0, 0)}),
    'give': dict(turn=(0, 0), view=(90, 8), only=('LowerArm_L', 'Hand_L'), side='L', curl=14, spread=5, bones={
        'UpperArm_L': (-60, 0, 0), 'LowerArm_L': (-34, 0, 0), 'Hand_L': (-10, 0, 0)}),
}


def light(name, energy, angle, direction, colour):
    d = bpy.data.lights.new(name, 'SUN')
    d.energy, d.angle, d.color = energy, angle, colour
    o = bpy.data.objects.new(name, d)
    scene.collection.objects.link(o)
    o.parent = camera
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector(direction).to_track_quat('Z', 'Y')
    return o


camera = bpy.data.objects.new('IconCam', bpy.data.cameras.new('IconCam'))
scene.collection.objects.link(camera)
scene.camera = camera
camera.data.type = 'ORTHO'
day = [light('Key', 3.2, .3, (-.55, .75, .6), (1, .95, .88)), light('Rim', 2.4, .3, (.7, .5, -.7), (.8, .85, 1))]
lamp = bpy.data.objects.new('Ember', bpy.data.lights.new('Ember', 'POINT'))
lamp.data.energy, lamp.data.shadow_soft_size = 4, .02
scene.collection.objects.link(lamp)
world = bpy.data.worlds.new('IconWorld')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.5, .46, .6, 1)
r = scene.render
r.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = int(spp)
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 3
scene.cycles.transparent_max_bounces = 48
r.threads_mode, r.threads = 'FIXED', 6
r.film_transparent = True
scene.view_settings.view_transform = 'Standard'
r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGBA'
r.resolution_x = r.resolution_y = 768

if rig.animation_data:
    rig.animation_data.action = None
rest = rig.matrix_world.copy()
meshes = [o for o in bpy.data.objects if o.type == 'MESH' and not o.hide_render]


def keep_only(mesh_object, prefixes, side):
    """Hide everything that does not hang on the named bones (fingers belong to their hand)."""
    fing = ('Index', 'Middle', 'Ring', 'Little', 'Thumb')
    hit = [g.name.startswith(prefixes) or (g.name.startswith(fing) and (side is None or g.name.endswith(side)))
           for g in mesh_object.vertex_groups]
    group = mesh_object.vertex_groups.new(name='icon_keep')
    group.add([v.index for v in mesh_object.data.vertices
               if v.groups and hit[max(v.groups, key=lambda g: g.weight).group]], 1, 'REPLACE')
    mod = mesh_object.modifiers.new('IconKeep', 'MASK')
    mod.vertex_group = 'icon_keep'


for name in names:
    p = POSES[name]
    for o in meshes:
        for m in [m for m in o.modifiers if m.name.startswith('IconKeep')]:
            o.modifiers.remove(m)
            o.vertex_groups.remove(o.vertex_groups['icon_keep'])
        if p.get('only') and o.name != p.get('whole'):
            keep_only(o, p['only'], p.get('side'))
    for b in bones:
        b.rotation_mode = 'QUATERNION'
        b.rotation_quaternion = (1, 0, 0, 0)
        b.scale = (1, 1, 1)
    for n, v in {**fingers(p.get('curl', 22), p.get('spread', 5)), **p['bones']}.items():
        if n in bones:
            bones[n].rotation_quaternion = rot(n, *v)
    bones['Neck'].scale = (p.get('head', 1),) * 3
    rig.matrix_world = Matrix.Rotation(math.radians(p['turn'][0]), 4, 'X') @ rest
    bpy.context.view_layer.update()
    for o in day:
        o.hide_render = 'ember' in p
    lamp.hide_render = 'ember' not in p
    world.node_tree.nodes['Background'].inputs[1].default_value = 0 if 'ember' in p else .35
    if 'ember' in p:
        head = bones['Head']
        lamp.location = rig.matrix_world @ head.matrix @ head.bone.matrix_local.inverted() @ rest.inverted() @ Vector(p['ember'])
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in meshes:
        e = o.evaluated_get(dg)
        m = e.to_mesh()
        pts += [e.matrix_world @ v.co for i, v in enumerate(m.vertices) if i % 7 == 0]
        e.to_mesh_clear()
    az, el = map(math.radians, p['view'])
    toward = Vector((-math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    right = Vector((math.cos(az), -math.sin(az), 0))
    up = toward.cross(right)
    if p.get('frame'):
        head = rig.matrix_world @ bones[p['frame']].head
        pts = [q for q in pts if (q - head).length < p['reach'] and q.z > head.z - p['below']]
    u = [q.dot(right) for q in pts]
    v = [q.dot(up) for q in pts]
    size = max(max(u) - min(u), max(v) - min(v)) * 1.06
    centre = right * (max(u) + min(u)) / 2 + up * (max(v) + min(v)) / 2
    camera.matrix_world = Matrix.Translation(centre + toward * 8) @ Matrix((right, up, toward)).transposed().to_4x4()
    camera.data.ortho_scale = size
    camera.data.clip_end = 50
    r.filepath = os.path.abspath(f'{out}/{name}.png')
    bpy.ops.render.render(write_still=True)
    print('rendered', name)
