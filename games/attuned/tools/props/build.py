"""Builds props.glb from the sources.

usage: blender -b --factory-startup -P build.py -- <work dir> <atlas.webp> <out.glb>
The work dir holds kaykit/ (source GLBs) and dump/ (see dump.html and dump() in build.mjs).
"""
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))

import bpy  # noqa: E402
from mathutils import noise  # noqa: E402

import convert  # noqa: E402
import made  # noqa: E402
from common import material, to_object  # noqa: E402


def main():
    work, atlas, out = sys.argv[sys.argv.index('--') + 1:]
    work = Path(work)
    kit, dumps = work / 'kaykit', work / 'dump'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # noise_vector starts from a random seed in every session.
    noise.seed_set(7)
    paint = material('props', atlas)
    warm = material('props_glow', atlas, emission=(0.88, 0.72, 0.43))
    pale = material('props_light', atlas, emission=(0.80, 0.78, 0.72))

    pieces = {
        'wall_a': lambda: convert.wall(kit, 'wall', seed=1),
        'wall_broken_a': lambda: convert.wall(
            kit, 'wall', seed=4, profile=convert.steps((-2, 3.95), (-1.35, 3.45), (-0.85, 2.9), (-0.2, 3.05), (0.2, 2.05),
                                                  (0.95, 1.6), (1.4, 1.05)),
            stones=((-1.05, 0.27), (-0.5, 0.2), (0.5, 0.3), (1.15, 0.18), (1.72, 0.22))),
        'wall_broken_b': lambda: convert.wall(
            kit, 'wall', seed=7, profile=convert.steps((-2, 1.15), (-1.35, 1.65), (-0.85, 2.2), (-0.3, 1.95), (0.1, 2.85),
                                                  (0.7, 3.4), (1.2, 3.95)),
            stones=((-1.65, 0.28), (-0.62, 0.2), (0.38, 0.26), (0.9, 0.2))),
        'wall_breach_a': lambda: convert.wall(kit, 'wall_broken', seed=2),
        'wall_half_a': lambda: convert.centre_on_origin(convert.wall(kit, 'wall_half', seed=5)),
        'wall_window_a': lambda: convert.wall(kit, 'wall_archedwindow_open', pointed=True, seed=6),
        'wall_arch_a': lambda: convert.wall(kit, 'wall_doorway', skip=('doorway_door',), pointed=True, seed=8),
        'pillar_a': lambda: convert.block(kit, 'pillar', 3),
        'pillar_broken_a': lambda: convert.broken_pillar(kit),
        'column_a': lambda: convert.block(kit, 'column', 4, 0.03),
        'rubble_a': lambda: convert.rubble(kit, 'rubble_half', 5),
        'rubble_b': lambda: convert.rubble(kit, 'rubble_large', 6),
        'rubble_c': made.block_heap,
        'stairs_a': lambda: convert.block(kit, 'stairs_wide', 7, 0.03),
        'wall_low_a': lambda: made.dry_wall(),
        'wall_low_a_lod1': lambda: made.dry_wall(far=True),
        'rock_a': lambda: convert.rock(dumps, 'rock_a', 0, 1),
        'rock_b': lambda: convert.rock(dumps, 'rock_b', 0, 2),
        'rock_c': lambda: convert.rock(dumps, 'rock_c', 0, 3),
        'rock_a_lod1': lambda: convert.rock(dumps, 'rock_a', 1, 1),
        'rock_b_lod1': lambda: convert.rock(dumps, 'rock_b', 1, 2),
        'rock_c_lod1': lambda: convert.rock(dumps, 'rock_c', 1, 3),
        'dead_tree': lambda: convert.dead_tree(dumps),
        'dead_tree_lod1': lambda: convert.dead_tree_far(dumps),
        'brazier': lambda: convert.brazier(dumps),
        'crate': lambda: convert.crate(kit),
        'barrel': lambda: convert.barrel(kit),
        'banner': lambda: convert.banner_cloth(kit),
        'banner_pole': made.banner_pole,
        'tent': made.tent,
    }
    for name, build in pieces.items():
        to_object(build(), name, paint)

    stone, glow = made.waystone()
    to_object(glow, 'waystone_glow', warm, parent=to_object(stone, 'waystone', paint))
    spike, cage, light = made.anchor_spike()
    anchor = to_object(spike, 'anchor_spike', paint)
    to_object(cage, 'anchor_cage', paint, parent=anchor)
    to_object(light, 'anchor_light', pale, parent=anchor)

    stats = {}
    bpy.context.view_layer.update()
    for ob in bpy.context.scene.collection.objects:
        xs, ys, zs = zip(*(v.co for v in ob.data.vertices))
        stats[ob.name] = {
            'tris': sum(len(p.vertices) - 2 for p in ob.data.polygons),
            # glTF axes: x across, y up, z front.
            'min': [round(min(xs), 2), round(min(zs), 2), round(-max(ys), 2)],
            'max': [round(max(xs), 2), round(max(zs), 2), round(-min(ys), 2)],
        }
    Path(out).with_suffix('.stats.json').write_text(json.dumps(stats, indent=1))

    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_animations=False,
        export_image_format='NONE', export_materials='EXPORT', export_normals=True, export_texcoords=True,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12)


main()
