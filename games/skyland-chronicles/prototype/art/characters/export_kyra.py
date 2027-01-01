"""Export the open Kyra master to a new GLB without writing to the blend."""
import sys
from pathlib import Path

import bpy


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if len(args) != 1 or not bpy.data.filepath:
        raise SystemExit("Open the Kyra blend and pass a new .glb path after --.")
    destination = Path(args[0]).resolve()
    if destination.suffix.lower() != ".glb" or destination.exists():
        raise SystemExit("Choose an unused .glb path.")

    rig = bpy.data.objects["KyraRig"]
    # Props and the disguise are hidden for editing. The game toggles them.
    for obj in bpy.context.scene.objects:
        obj.hide_set(False)
    rig.animation_data.action = None
    for bone in rig.pose.bones:
        bone.matrix_basis.identity()
    bpy.context.scene.frame_set(1)

    result = bpy.ops.export_scene.gltf(
        filepath=str(destination),
        export_format="GLB",
        export_apply=False,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_frame_range=False,
        export_yup=True,
        export_skins=True,
        export_all_influences=False,
        export_extras=True,
    )
    if result != {"FINISHED"}:
        raise RuntimeError(f"Kyra GLB export failed: {result}")


if __name__ == "__main__":
    main()
