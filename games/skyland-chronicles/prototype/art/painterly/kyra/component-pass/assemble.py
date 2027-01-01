"""Assemble additive Kyra components on the accepted continuous proof rig."""

import argparse
import json
from pathlib import Path
import sys

import bmesh
import bpy


HERE = Path(__file__).resolve().parent
BASE = HERE.parent / "finished" / "fit" / "source" / "kyra-base.blend"
COMPONENTS = {
    "hair": ("Hair.blend", "Hair_"),
    "clothes": ("Clothes.blend", "Clothes_"),
    "makeup": ("Makeup.blend", "Makeup_"),
}


def append_component(part, rig, directory):
    filename, prefix = COMPONENTS[part]
    path = directory if part == "makeup" else directory / part
    path = path / filename
    with bpy.data.libraries.load(str(path), link=False) as (source, destination):
        names = [name for name in source.objects if name.startswith(prefix)]
        if part == "makeup":
            if "KyraFit" not in source.objects:
                raise ValueError(f"{path} must contain the continuous KyraFit mesh")
            names.append("KyraFit")
        if not names:
            raise ValueError(f"No {prefix} components in {path}")
        destination.objects = names

    for name, obj in zip(names, destination.objects):
        bpy.context.collection.objects.link(obj)
        world = obj.matrix_world.copy()
        obj.parent = rig
        obj.matrix_world = world
        for modifier in obj.modifiers:
            if modifier.type == "ARMATURE":
                modifier.object = rig
        if name == "KyraFit":
            obj.name = "KyraFit"
        obj.hide_set(False)


def body_contract(body):
    faces = [tuple(face.vertices) for face in body.data.polygons]
    # Keep the neckline and torso coordinates from the accepted support fit.
    # The makeup pass may sculpt expression above the lower jaw.
    coords = body.data.shape_keys.key_blocks[0].data
    support = next(key for key in body.data.shape_keys.key_blocks if key.name.startswith("Local bust volume"))
    below_face = {i: support.data[i].co.copy() for i, vertex in enumerate(coords) if vertex.co.z < 1.463}
    return faces, below_face


def check_body(contract, transfer_support=False):
    expected_faces, expected_support = contract
    body = bpy.data.objects["KyraFit"]
    faces, support = body_contract(body)
    if faces != expected_faces or support.keys() != expected_support.keys():
        raise ValueError("The makeup pass changed the accepted body topology")
    if transfer_support:
        shape = next(key for key in body.data.shape_keys.key_blocks if key.name.startswith("Local bust volume"))
        for i, point in expected_support.items():
            shape.data[i].co = point
        return
    if any((support[i] - point).length > .00001 for i, point in expected_support.items()):
        raise ValueError("The makeup pass changed the torso or the approved support fit")


def remove_covered_faces(directory):
    mask = directory / "clothes" / "occlusion.json"
    if not mask.exists():
        return
    indices = set(json.loads(mask.read_text()))
    body = bpy.data.objects["KyraFit"]
    if any(not isinstance(i, int) or i < 0 or i >= len(body.data.polygons) for i in indices):
        raise ValueError("Clothing mask contains invalid KyraFit polygon IDs")
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in indices], context="FACES")
    bm.to_mesh(body.data)
    bm.free()
    body.data.update()


def batch_clothes(rig):
    # Keep the separate tailoring pieces in Blender. In WebGL, draw the
    # pieces sharing a material together instead of drawing each trim strip.
    meshes = [obj for obj in bpy.context.scene.objects
              if obj.type == "MESH" and obj.name.startswith("Clothes_") and obj.parent == rig
              and len(obj.modifiers) == 1 and obj.modifiers[0].type == "ARMATURE"]
    if len(meshes) < 2:
        return
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    meshes[0].name = "Clothes_Travel"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("view", choices=[*COMPONENTS, "full"])
    variant = parser.add_mutually_exclusive_group()
    variant.add_argument("--style", action="store_true", help="Use the dark glam and supported corset revision.")
    variant.add_argument("--soft-fit", action="store_true", help="Use the softer chest shape and its fitted corset.")
    parser.add_argument("--face-profile", action="store_true", help="Use the fitted face profile on the soft body.")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    if args.face_profile and (not args.soft_fit or args.view != "full"):
        parser.error("--face-profile requires full --soft-fit")
    parts = list(COMPONENTS) if args.view == "full" else [args.view]
    style = HERE.parent / "style-pass"
    directory, base = HERE, BASE
    if args.soft_fit:
        directory = HERE.parent / "soft-fit"
        base = directory / "fit-calibration" / "source" / "kyra-base.blend"
    elif args.style:
        directory = style
        base = directory / "fit" / "source" / "kyra-base.blend"
    output = directory / ("kyra-profile.glb" if args.face_profile else f"kyra-{args.view}.glb")
    staging = output.with_name(f"{output.stem}-next.glb")
    if staging.exists():
        raise SystemExit(f"An unfinished export exists at {staging}")

    bpy.ops.wm.open_mainfile(filepath=str(base))
    rig = bpy.data.objects["KyraRig"]
    actions = set(bpy.data.actions)
    if "makeup" in parts:
        contract = body_contract(bpy.data.objects["KyraFit"])
        for name in ("KyraFit", "Study eye R", "Study eye L"):
            bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)
    for part in parts:
        source = directory
        if part == "hair":
            source = HERE
        elif part == "makeup":
            source = directory / "face-profile" if args.face_profile else (style if args.soft_fit else directory) / "makeup"
        append_component(part, rig, source)
    if "makeup" in parts:
        check_body(contract, transfer_support=args.soft_fit)
    for action in list(bpy.data.actions):
        if action not in actions:
            bpy.data.actions.remove(action)

    if args.view == "full":
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.file.pack_all()
        master = directory / ("Kyra-profile.blend" if args.face_profile else "Kyra.blend")
        bpy.ops.wm.save_as_mainfile(filepath=str(master), compress=True)

    # Export an evaluated rest surface with the source topology and all weights.
    # Shape keys stay editable in the source files and assembled Blender master.
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH" and obj.data.shape_keys:
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    if "clothes" in parts:
        remove_covered_faces(directory)
        batch_clothes(rig)

    if bpy.ops.export_scene.gltf(
        filepath=str(staging), export_format="GLB", export_yup=True,
        export_animations=True, export_animation_mode="ACTIONS", export_force_sampling=True,
        export_frame_range=False, export_skins=True, export_morph=False,
    ) != {"FINISHED"}:
        raise RuntimeError(f"Failed to export {args.view}")
    staging.replace(output)
    print(f"Exported {output}")


if __name__ == "__main__":
    main()
