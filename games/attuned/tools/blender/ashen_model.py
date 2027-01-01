"""Blender: one Ashen from CC0 parts and modelled gear to three raw GLB levels, plus the data for the painter.

blender -b --factory-startup --disable-autoexec -P ashen_model.py -- <kind> <output folder>
"""
import importlib
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ashen_kinds import ASHEN, DENSITY  # noqa: E402
from lib.attributes import ASHEN as BONES, ChestField, write  # noqa: E402
from lib.export import export_level, plain_material  # noqa: E402
from lib.forge import Skin, join, mark, project, weigh  # noqa: E402
from lib.mesh import activate, collapse, crease, limit_weights, positions, triangles  # noqa: E402
from lib.reduce import reduce  # noqa: E402
from lib.unwrap import clean, keep_places, occlusion, pack, spread, triangle_data  # noqa: E402
from paths import HEROINE, OUTFITS  # noqa: E402
from weapon_shapes import nodes  # noqa: E402

kind, out = sys.argv[sys.argv.index('--') + 1:][:2]
row = ASHEN[kind]
gear_module = importlib.import_module(f'gear.{kind}')
TO_GLTF = Matrix.Rotation(np.radians(-90), 4, 'X')   # weapon space in Blender to weapon space in the GLB
REAL = 1 if row.get('scaled_weapons') else 1 / row['scale']   # weapons keep their real size whatever the scale of the body
PALM = {'l': Vector((0.088, 0.0, -0.028)), 'r': Vector((-0.088, 0.0, -0.028))}   # from the wrist, stretched arm


class Kit:
    """What a gear module may use."""

    def __init__(self, parts):
        self.parts = parts
        self.rng = np.random.default_rng(sum(map(ord, kind)))

    def skin(self, *names):
        return Skin([self.parts[n] for n in names])


def load():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=HEROINE if row['source'] == 'Heroine' else f'{OUTFITS}/{row["source"]}.gltf')
    rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    rig.name = rig.data.name = f'{kind}_rig'
    parts = {}
    for obj in [o for o in bpy.data.objects if o.type == 'MESH']:
        if obj.name in row['parts']:
            parts[obj.name] = obj
        else:
            bpy.data.objects.remove(obj)
    drop_bones(rig, parts.values(), row.get('drop', ()))
    return rig, parts


def drop_bones(rig, objects, prefixes):
    if not prefixes:
        return
    activate(rig)
    bpy.ops.object.mode_set(mode='EDIT')
    for bone in [b for b in rig.data.edit_bones if b.name.startswith(prefixes)]:
        rig.data.edit_bones.remove(bone)
    bpy.ops.object.mode_set(mode='OBJECT')
    for obj in objects:
        for group in [g for g in obj.vertex_groups if g.name.startswith(prefixes)]:
            obj.vertex_groups.remove(group)


def bone_frame(head, along, forward):
    along, forward = Vector(along).normalized(), Vector(forward).normalized()
    side = along.cross(forward).normalized()
    frame = Matrix((side, along, side.cross(along))).transposed().to_4x4()
    frame.translation = head
    return frame


def add_bone(rig, name, parent, frame, length=0.1):
    bone = rig.data.edit_bones.new(name)
    bone.head, bone.tail = (0, 0, 0), (0, length, 0)
    bone.matrix = frame
    bone.length = length
    bone.parent = rig.data.edit_bones[parent]
    bone.use_deform = True


def add_bones(rig):
    """Sockets: +Y runs along the shaft, thumb side; +Z is where blade, shield or arrow face (ARCHITECTURE.md 7.4)."""
    activate(rig)
    bpy.ops.object.mode_set(mode='EDIT')
    bones = rig.data.edit_bones
    thumb, up = (0, -1, 0), (0, 0, 1)
    hand = {s: bones[f'hand_{s}'].head.copy() for s in 'lr'}
    grip = {s: hand[s] + PALM[s] * row.get('palm', 1) for s in 'lr'}
    bow = 'Bow' in row['weapons'].values()
    if bow:
        weapon = ('hand_l', bone_frame(grip['l'], thumb, (1, 0, 0)))
        focus = ('hand_r', bone_frame(hand['r'] + Vector((-0.13, 0, -0.03)), thumb, (-1, 0, 0)))
    else:
        weapon = ('hand_r', bone_frame(grip['r'], thumb, (-1, 0, 0)))
        focus = ('Weapon', weapon[1] @ Matrix.Translation(Vector(row['focus']) * REAL))
    add_bone(rig, 'Weapon', *weapon)
    add_bone(rig, 'Shield', 'hand_l', bone_frame(grip['l'], thumb, up))
    add_bone(rig, 'Focus', *focus)
    for parent, chain in gear_module.BONES.items():
        for (name, head), (_, tail) in zip(chain, chain[1:]):
            bone = rig.data.edit_bones.new(name)
            bone.head, bone.tail = head, tail
            bone.align_roll((0, 1, 0))
            bone.parent, parent = rig.data.edit_bones[parent], name
    bpy.ops.object.mode_set(mode='OBJECT')


def cut(obj, left, right, low, high):
    co = positions(obj)
    out = (co[:, 0] < left) | (co[:, 0] > right) | (co[:, 2] < low) | (co[:, 2] > high)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[v for v, gone in zip(bm.verts, out) if gone], context='VERTS')
    bm.to_mesh(obj.data)
    bm.free()


def prepare_part(obj, part):
    """Separate UV layers for the source picture and the atlas; which picture and class each face has."""
    mesh = obj.data
    if 'cls' in part:
        while mesh.uv_layers:
            mesh.uv_layers.remove(mesh.uv_layers[0])
        if 'keep' in part:
            cut(obj, *part['keep'])
        collapse(obj, part['to'])
        mesh.uv_layers.new(name='UVMap')
        project(obj)
        mark(obj, part['cls'])
        return
    while len(mesh.uv_layers) > 1:
        mesh.uv_layers.remove(mesh.uv_layers[-1])
    mesh.uv_layers[0].name = 'source_uv'
    mesh.uv_layers.new(name='UVMap')
    if 'to' in part:
        collapse(obj, part['to'])
    names = [m.name for m in mesh.materials]
    index = np.zeros(len(mesh.polygons), np.int32)
    mesh.polygons.foreach_get('material_index', index)
    skin = np.array(['Regular' in n for n in names])[index]
    mark(obj, 'leather')
    mesh.attributes.new('source', 'INT', 'FACE').data.foreach_set(
        'value', np.where(skin, 0, 1 + list(row['parts']).index(obj.name)).astype(np.int32))
    if hasattr(gear_module, 'mark_part'):
        gear_module.mark_part(obj)


def reshape(rig, objects):
    """Other proportions: scales bones (`shape`; Y is the length) and makes that the rest pose, with the feet down again.

    What hangs on a stretched bone moves with its end but keeps its own form.
    """
    for name, scale in row['shape'].items():
        rig.pose.bones[name].scale = scale
        if min(scale) < max(scale):
            for child in rig.data.bones[name].children:
                child.inherit_scale = 'NONE'
    for obj in objects:
        activate(obj)
        for mod in [m.name for m in obj.modifiers if m.type == 'ARMATURE']:
            bpy.ops.object.modifier_apply(modifier=mod)
    activate(rig)
    bpy.ops.object.mode_set(mode='POSE')
    bpy.ops.pose.armature_apply()
    bpy.ops.object.mode_set(mode='OBJECT')
    down = Matrix.Translation((0, 0, -min(v.co.z for obj in objects for v in obj.data.vertices)))
    for data in (rig.data, *(obj.data for obj in objects)):
        data.transform(down)


def grow(rig, objects):
    """Scales what hangs on a bone about the bone's head."""
    for prefix, factor in row['grow'].items():
        for bone in [b for b in rig.data.bones if b.name.startswith(prefix)]:
            follow = {bone.name} | {b.name for b in bone.children_recursive}
            for obj in objects:
                index = {g.index for g in obj.vertex_groups if g.name in follow}
                for v in obj.data.vertices:
                    w = sum(g.weight for g in v.groups if g.group in index)
                    if w > 0:
                        v.co = bone.head_local + (v.co - bone.head_local) * (1 + (factor - 1) * w)


def weapon_objects(rig, socket, node):
    """A weapon in the hand, with the painter's data from its own space: one object, or one per sort of piece."""
    pieces = []
    for made, matrix in nodes(node).values():
        for piece in made:
            piece.data.transform(matrix)
            pieces.append(piece)
    for piece in pieces:
        keep_places(piece)
    occlusion(pieces)
    spread(pieces)
    sorts = {}
    for piece in pieces:
        sorts.setdefault(piece.name.split('.')[0] if row.get('split') else node, []).append(piece)
    made = [join(group, name) for name, group in sorts.items()]
    for obj in made:
        obj.data.transform(rig.data.bones[socket].matrix_local @ Matrix.Scale(REAL, 4) @ TO_GLTF)
        weigh(obj, socket)
    return made


def worn_object(node, bone):
    pieces = [piece for made, _ in nodes(node).values() for piece in made]
    spread(pieces)
    obj = join(pieces, node)
    obj.data.transform(gear_module.WORN[node])
    return weigh(obj, bone)


def far_from_chest(rig, objects):
    """Vertex attribute `chest`: how far the front of a shift has to go to each vertex, over body and robes together."""
    whole = join([copy_of(o) for o in objects], 'whole')
    field = ChestField(whole, rig, BONES)
    for obj in objects:
        write(obj, 'chest', field.sample(positions(obj)))
    bpy.data.objects.remove(whole)


def hang_nodes(rig, pieces, bone, material):
    """Copies of rigid pieces as nodes of their own under a bone, each with its origin in its middle."""
    made = []
    for name, piece in pieces.items():
        obj = copy_of(piece)
        obj.name = obj.data.name = name
        obj.data.materials.append(plain_material(material))
        co = positions(obj)
        middle = Vector((co.min(0) + co.max(0)) / 2)
        obj.data.transform(Matrix.Translation(-middle))
        obj.parent, obj.parent_type, obj.parent_bone = rig, 'BONE', bone
        bpy.context.view_layer.update()
        obj.matrix_world = Matrix.Translation(middle)
        made.append(obj)
    return made


def bind(rig, obj):
    obj.parent = rig
    obj['importance'] = next((v for k, v in row['importance'].items() if obj.name.startswith(k)), 1.0)
    if not any(m.type == 'ARMATURE' for m in obj.modifiers):
        obj.modifiers.new('Armature', 'ARMATURE').object = rig


def copy_of(obj):
    other = obj.copy()
    other.data = obj.data.copy()
    bpy.context.scene.collection.objects.link(other)
    return other


rig, parts = load()
for name, obj in parts.items():
    prepare_part(obj, row['parts'][name])
if 'shape' in row:
    reshape(rig, parts.values())
grow(rig, parts.values())
if hasattr(gear_module, 'shape_parts'):
    gear_module.shape_parts(parts)
pieces = gear_module.build(Kit(parts))
add_bones(rig)
pieces += [worn_object(node, bone) for node, bone in row.get('worn', {}).items()]

sets = {'body': [], 'gear': pieces}
for name, obj in parts.items():
    sets[row['parts'][name]['group']].append(obj)
clothes = sets['body'] + sets['gear']
loose = gear_module.orbs() if hasattr(gear_module, 'orbs') else {}
everything = clothes + list(loose.values())
for obj in everything:
    keep_places(obj)
occlusion(everything)
if row.get('chest'):
    far_from_chest(rig, clothes)
hands = [obj for socket, node in row['weapons'].items() for obj in weapon_objects(rig, socket, node)]
everything += hands
spread(everything)
pack(everything, scales=DENSITY)
np.savez(f'{out}/paint.npz', **triangle_data(everything))
size = Matrix.Scale(row['scale'], 4)
rig.data.transform(size)
rig.data.update_tag()   # or pieces are hung on where its bones were before
for obj in everything:
    clean(obj)
    if obj not in loose.values():
        bind(rig, obj)
    obj.data.transform(size)
    obj.data.materials.clear()

for level in ('E0', 'E1', 'E2'):
    rule = row['levels'].get(level)
    made = []
    for part, sources in sets.items():
        copies = [copy_of(o) for o in sources if not (rule and o.name.startswith(rule.get('without', ())))]
        if rule:
            reduce(copies, rule[part], rule['small'], rule['tufts'])
        if rule and part == 'gear' and 'weapon' in rule:
            arms = [copy_of(o) for o in hands if not o.name.startswith(rule.get('without', ()))]
            reduce(arms, rule['weapon'], rule['small'], 1)
            copies += arms
        obj = join(copies, f'{kind}_{part}')
        obj.data.materials.append(plain_material(f'{kind}_{part}'))
        limit_weights(obj)
        obj.data.validate()
        crease(obj)
        made.append(obj)
    made += hang_nodes(rig, loose, 'Head', f'{kind}_gear')
    print('LEVEL', kind, level, sum(map(triangles, made)), [triangles(o) for o in made])
    export_level(f'{out}/{kind}.{level}.raw.glb', [rig, *made])
    for obj in made:
        bpy.data.objects.remove(obj)
