"""Bake the ImageGen pigment and a Blender roughness map to a periodic UV tile.

Run with Blender in background mode: --python bake_stone.py -- <pigment.png>
The shader tile is packed into StoneTile.blend. PNGs are intermediate web exports.
"""

import math
from pathlib import Path
import sys

import bpy


out = Path(__file__).resolve().parent
source = Path(sys.argv[sys.argv.index("--") + 1]).resolve()

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 1
scene.render.threads_mode = 'FIXED'
scene.render.threads = 4
scene.view_settings.view_transform = 'Standard'
bpy.ops.mesh.primitive_plane_add()
plane = bpy.context.object
plane.name = 'Violet stone · UV tile'

mat = bpy.data.materials.new('Violet stone · periodic paint and roughness')
mat.use_nodes = True
plane.data.materials.append(mat)
tree = mat.node_tree
tree.nodes.clear()


def node(kind, label, x, y):
    n = tree.nodes.new(kind)
    n.label = label
    n.location = (x, y)
    return n


def assign(value, target):
    if isinstance(value, bpy.types.NodeSocket):
        tree.links.new(value, target)
    else:
        target.default_value = value


def operation(op, a, b, x, y):
    n = node('ShaderNodeMath', '', x, y)
    n.operation = op
    assign(a, n.inputs[0])
    assign(b, n.inputs[1])
    return n.outputs[0]


source_image = bpy.data.images.load(str(source))
source_image.name = 'ImageGen · violet stone pigment'
source_image.colorspace_settings.name = 'sRGB'
source_image.pack()

coords = node('ShaderNodeTexCoord', 'UVs cover one repeat', -1800, 0).outputs['UV']
separate = node('ShaderNodeSeparateXYZ', '', -1600, 0)
assign(coords, separate.inputs[0])
u, v = separate.outputs[:2]


def shifted(coordinate, y):
    offset = operation('ADD', coordinate, .5, -1400, y)
    return operation('FRACT', offset, 0, -1225, y)


def margin_weight(coordinate, y):
    middle = operation('SUBTRACT', coordinate, .5, -1400, y)
    dist = operation('ABSOLUTE', middle, 0, -1225, y)
    remap = node('ShaderNodeMapRange', 'Crossfade the border to continuous interior pigment', -1050, y)
    remap.interpolation_type = 'SMOOTHERSTEP'
    remap.inputs['From Min'].default_value = .35
    remap.inputs['From Max'].default_value = .495
    assign(dist, remap.inputs['Value'])
    return remap.outputs[0]


u_half, v_half = shifted(u, 250), shifted(v, -25)
u_mask, v_mask = margin_weight(u, -300), margin_weight(v, -650)


def pigment(uv_x, uv_y, y):
    combined = node('ShaderNodeCombineXYZ', '', -825, y)
    assign(uv_x, combined.inputs[0])
    assign(uv_y, combined.inputs[1])
    sample = node('ShaderNodeTexImage', 'Flat ImageGen pigment · sRGB', -650, y)
    sample.image = source_image
    assign(combined.outputs[0], sample.inputs['Vector'])
    return sample.outputs['Color']


def blend(mask, a, b, x, y):
    mix = node('ShaderNodeMixRGB', '', x, y)
    assign(mask, mix.inputs[0])
    assign(a, mix.inputs[1])
    assign(b, mix.inputs[2])
    return mix.outputs[0]


row0 = blend(u_mask, pigment(u, v, 650), pigment(u_half, v, 350), -350, 500)
row1 = blend(u_mask, pigment(u, v_half, 40), pigment(u_half, v_half, -260), -350, 15)
albedo = blend(v_mask, row0, row1, -130, 500)

grey = node('ShaderNodeRGBToBW', 'Mineral patches vary the matte finish', 90, 200)
assign(albedo, grey.inputs[0])
remap = node('ShaderNodeMapRange', 'Linear roughness: dark mortar to smooth minerals', 280, 200)
for key, value in (('From Min', .04), ('From Max', .16), ('To Min', .96), ('To Max', .77)):
    remap.inputs[key].default_value = value
assign(grey.outputs[0], remap.inputs['Value'])

# A 4D torus keeps the procedural microtexture periodic across both axes.
angles = [operation('MULTIPLY', axis, math.tau, -1400, -960 - i * 230)
          for i, axis in enumerate((u, v))]
circle = [operation(op, angle, 0, -1200, -940 - i * 185)
          for i, (op, angle) in enumerate((('SINE', angles[0]), ('COSINE', angles[0]),
                                          ('SINE', angles[1]), ('COSINE', angles[1])))]
combined = node('ShaderNodeCombineXYZ', 'Periodic micrograin', -970, -980)
for channel, val in zip(combined.inputs, circle):
    assign(val, channel)
noise = node('ShaderNodeTexNoise', 'Independent mineral grain', -750, -980)
noise.noise_dimensions = '4D'
noise.inputs['Scale'].default_value = 22
noise.inputs['Detail'].default_value = 2
assign(combined.outputs[0], noise.inputs['Vector'])
assign(circle[3], noise.inputs['W'])
grain = operation('SUBTRACT', noise.outputs['Fac'], .5, -485, -970)
grain = operation('MULTIPLY', grain, .07, -290, -970)
roughness = operation('ADD', remap.outputs[0], grain, 550, 170)

output = node('ShaderNodeOutputMaterial', '', 1150, 480)
bake = node('ShaderNodeEmission', 'Temporary emissive output for channel bakes', 875, 185)
assign(bake.outputs[0], output.inputs['Surface'])


def write_map(name, data, color_space, size=512, y=-250):
    img = bpy.data.images.new(name, width=size, height=size, alpha=False, float_buffer=False)
    img.colorspace_settings.name = color_space
    target = node('ShaderNodeTexImage', name, 950, y)
    target.image = img
    tree.nodes.active = target
    assign(data, bake.inputs['Color'])
    bpy.ops.object.bake(type='EMIT')
    img.file_format = 'PNG'
    img.filepath_raw = str(out / (name + '.png'))
    img.save()
    img.pack()
    return target


color_tile = write_map('stone-color', albedo, 'sRGB')
rough_tile = write_map('stone-roughness', roughness, 'Non-Color', y=-620)
height_tile = write_map('stone-height', noise.outputs['Fac'], 'Non-Color', size=256, y=-990)
bsdf = node('ShaderNodeBsdfPrincipled', 'World preview · matte painted masonry', 1350, 500)
assign(color_tile.outputs['Color'], bsdf.inputs['Base Color'])
assign(rough_tile.outputs['Color'], bsdf.inputs['Roughness'])
bump = node('ShaderNodeBump', 'Optional fine stone relief', 1150, -180)
bump.inputs['Strength'].default_value = .18
bump.inputs['Distance'].default_value = .006
assign(height_tile.outputs['Color'], bump.inputs['Height'])
assign(bump.outputs['Normal'], bsdf.inputs['Normal'])
assign(bsdf.outputs[0], output.inputs['Surface'])
output.location = (1650, 500)
bpy.ops.wm.save_as_mainfile(filepath=str(out / 'StoneTile.blend'))
