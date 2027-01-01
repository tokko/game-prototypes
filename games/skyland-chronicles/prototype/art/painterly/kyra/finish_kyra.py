"""Fit the painterly Kyra preview using the measured body and the game's rig."""

import importlib.util
from pathlib import Path
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree


HERE = Path(__file__).resolve().parent
CHARACTERS = HERE.parents[1] / "characters"
OUTPUT = HERE / "refitted"
FIT_SOURCE = HERE / "finished" / "fit" / "source" / "kyra-base.blend"


def smoothstep(start, end, value):
    t = min(1.0, max(0.0, (value - start) / (end - start)))
    return t * t * (3 - 2 * t)


def chest_surface(objects, fabric_only=False):
    vertices, faces = [], []
    for obj in objects:
        coords = obj.data.vertices
        if obj.data.shape_keys:
            coords = obj.data.shape_keys.key_blocks[-1].data
        points = [obj.matrix_world @ vertex.co for vertex in coords]
        for polygon in obj.data.polygons:
            if fabric_only and obj.data.materials[polygon.material_index].name != "midnight indigo enamel":
                continue
            points_on_face = [points[index] for index in polygon.vertices]
            center = sum(points_on_face, Vector()) / len(points_on_face)
            if abs(center.x) < .155 and center.y > .035 and 1.14 < center.z < 1.385:
                faces.append(tuple(index + len(vertices) for index in polygon.vertices))
        vertices.extend(points)
    return BVHTree.FromPolygons(vertices, faces)


def fit_chest(fitting):
    body = bpy.data.objects["Kyra"]
    travel = bpy.data.objects["Normal"]
    dress = bpy.data.objects["Dress"]
    target = chest_surface([fitting])
    source = chest_surface([body, travel])

    def offset(point):
        x, y, z = point
        weight = (smoothstep(.085, .139, y) * smoothstep(.147, .103, abs(x))
                  * smoothstep(1.155, 1.228, z) * smoothstep(1.366, 1.306, z))
        if weight == 0:
            return 0
        origin = (x, .35, z)
        old = source.ray_cast(origin, (0, -1, 0), .32)[0]
        new = target.ray_cast(origin, (0, -1, 0), .32)[0]
        if old is None or new is None:
            return 0
        # A shallow supported cup sits outside the revised body. Move the skin,
        # corset, darts and metallic binding by the same field to retain their fit.
        allowance = .004 * smoothstep(1.32, 1.26, z)
        delta = max(-.012, min(.043, new.y + allowance - old.y))
        return weight * delta

    for obj in (body, travel, dress):
        matrix = obj.matrix_world
        inverse = matrix.inverted_safe().to_3x3()
        keys = obj.data.shape_keys
        coords = keys.key_blocks[-1].data if keys else obj.data.vertices
        moves = [inverse @ Vector((0, offset(matrix @ vertex.co), 0)) for vertex in coords]
        layers = [obj.data.vertices]
        if keys:
            layers.extend(key.data for key in keys.key_blocks)
        for layer in layers:
            for vertex, move in zip(layer, moves):
                vertex.co += move
        obj.data.update()
        print(obj.name, "maximum front fit adjustment in mm", round(max(v.length for v in moves)*1000, 3))

    # In the overlapping band, keep the visible skin just inside the supported
    # corset. The piping follows the outside of the fabric and marks the edge.
    shell = chest_surface([travel], fabric_only=True)
    matrix = body.matrix_world
    inverse = matrix.inverted_safe().to_3x3()
    keys = body.data.shape_keys.key_blocks
    moves = []
    for vertex in keys[-1].data:
        x, y, z = matrix @ vertex.co
        setback = 0
        if abs(x) < .14 and y > .095 and 1.17 < z < 1.32:
            cup = shell.ray_cast((x, .35, z+.003), (0, -1, 0), .28)[0]
            if cup is not None:
                setback = max(0, y-cup.y+.004)
        moves.append(inverse @ Vector((0, -setback, 0)))
    for layer in [body.data.vertices, *(key.data for key in keys)]:
        for vertex, move in zip(layer, moves):
            vertex.co += move
    body.data.update()
    print("Neckline skin clearance adjustment in mm", round(max(v.length for v in moves)*1000, 3))


def finish_materials():
    for name, color, roughness in (
        ("midnight indigo enamel", (.040, .022, .095), .72),
        ("mulberry sleeves", (.212, .016, .076), .81),
        ("Garnet twill", (.242, .014, .081), .83),
        ("fine brushed corset gold", (.53, .265, .065), .56),
    ):
        material = bpy.data.materials[name]
        shader = material.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = (*color, 1)
        shader.inputs["Roughness"].default_value = roughness


def main():
    OUTPUT.mkdir(exist_ok=True)
    master = OUTPUT / "kyra.blend"
    glb = OUTPUT / "kyra.glb"
    # The proof remains in place until the replacement export succeeds.
    if master.exists() != glb.exists():
        raise SystemExit("Expected an empty or complete candidate directory.")
    export_path = glb.with_name("kyra-next.glb")
    if export_path.exists():
        raise SystemExit("Remove the unfinished export before retrying.")
    bpy.ops.wm.open_mainfile(filepath=str(CHARACTERS / "kyra.blend"))
    with bpy.data.libraries.load(str(FIT_SOURCE), link=False) as (_, destination):
        destination.objects = ["KyraFit"]
    fitting = destination.objects[0]
    fit_chest(fitting)
    finish_materials()

    sys.path.insert(0, str(HERE))
    sys.dont_write_bytecode = True
    from portrait import build_portrait

    body = bpy.data.objects["Kyra"]
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    body.select_set(False)
    build_portrait(fitting, HERE / "head-fit.png")
    bpy.data.objects.remove(fitting, do_unlink=True)

    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(master), compress=True)

    spec = importlib.util.spec_from_file_location("export_kyra", CHARACTERS / "export_kyra.py")
    exporter = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(exporter)
    sys.argv = [sys.argv[0], "--", str(export_path)]
    exporter.main()
    export_path.replace(glb)


if __name__ == "__main__":
    main()
