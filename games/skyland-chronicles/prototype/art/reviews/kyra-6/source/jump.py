"""Author the Jump action on a staged Kyra master."""
from pathlib import Path
import math
import sys

import bpy
from mathutils import Matrix, Vector, Quaternion


def main():
    source_folder, destination = map(Path, sys.argv[sys.argv.index("--") + 1:])
    if destination.exists():
        raise FileExistsError(destination)
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(source_folder))
    from kyra_motion import bend_leg, rot

    rig = bpy.data.objects["KyraRig"]
    active = rig.animation_data.action
    old = bpy.data.actions["Jump"]
    bpy.data.actions.remove(old)
    shot = bpy.data.actions.new("Jump")
    shot.use_fake_user = True
    rig.animation_data.action = shot
    to_blender = Matrix.Rotation(math.pi / 2, 3, "X").to_quaternion()
    space = {b.name: b.matrix_local.to_quaternion().inverted() @ to_blender
             for b in rig.data.bones}
    channels = ("hip", "upper_R", "upper_L", "mantle_R", "mantle_L", "fold_R", "fold_L")

    # Foot trajectories are in character space. Flight height comes from the
    # game. Ankles lower under the pelvis before landing and rise into the tuck.
    # frame, hip height, trunk pitch, lead ankle (height/depth), trail ankle
    # (height/depth), arm lift (right/left), independent coat and braid follow.
    poses = (
        (1,  .855, -.25, (.085, -.08), (.085, .07), (-.36, -.44), .08, .02),
        (4,  .918, -.21, (.185, -.19), (.105, .21), (.55, .33), .26, -.12),
        (8,  .911, -.09, (.375, -.23), (.215, .18), (.85, .62), .55, -.17),
        (11, .898, -.07, (.405, -.20), (.283, .13), (.61, .52), .68, -.06),
        (15, .894, -.10, (.265, -.17), (.245, .10), (.43, .23), .57, .09),
        (19, .914, -.15, (.128, -.11), (.157, .08), (.26, .07), .32, .04),
        (22, .889, -.20, (.087, -.10), (.098, .08), (.18, -.07), .19, -.04),
        (24, .855, -.26, (.085, -.09), (.085, .08), (.05, -.13), .13, -.025),
    )
    last_quaternion = {}
    for frame, hip_height, trunk, lead, trail, arms, cloth, hair in poses:
        pelvis = Vector((.012, hip_height, 0))
        q = {"hip": rot(0, -.055, 0), "spine": rot(trunk, .10, -.04),
             "head": rot(-trunk * .7, -.095, .025), "braidRoot": rot(hair * .76, .01, -.16)}
        shifts = {"hip": pelvis - Vector((0, .927, 0))}
        for side, label, (height, depth), arm in ((1, "R", lead, arms[0]), (-1, "L", trail, arms[1])):
            thigh_root = pelvis + q["hip"] @ Vector((side * .087, -.092, 0))
            ankle = Vector((side * (.129 if frame < 20 else .117), height, depth))
            toe = 0 if frame in (1, 24) else min(.46, (height - .085) * 1.15)
            thigh, shin, foot = bend_leg(thigh_root, ankle, .19 * side, -.12 * side, toe)
            q["thigh_" + label] = q["hip"].inverted() @ thigh
            q["shin_" + label] = shin
            q["foot_" + label] = foot
            mid = Quaternion().slerp(shin, .5)
            q["patella_" + label] = q["fold_" + label] = mid
            shifts["fold_" + label] = mid @ Vector((0, 0, .033 * math.sin(shin.angle * .5) ** 2))
            q["upper_" + label] = rot(arm, side * .14, side * (.24 + .57 * cloth))
            q["fore_" + label] = rot(.50 + .45 * cloth)
            q["hand_" + label] = rot(-.115 - .08 * cloth, -.23 * side, .044 * side)
            axis = q["upper_" + label] @ Vector((0, -1, 0))
            lift = 1 + axis.y
            q["mantle_" + label] = rot(-.235 * axis.z, -.135 * side * axis.z, .205 * side * lift)
            shifts["upper_" + label] = Vector((0, .019 * lift, .009 * axis.z))
            shifts["mantle_" + label] = shifts["upper_" + label] + Vector((0, .004 * lift, .009 * axis.z))
            for i, factor in enumerate((.71, .49, .24, -.09)):
                side_phase = math.sin(frame * .27 - i * .65 + side * .8)
                q[f"hem_{label}_{i}"] = rot(-cloth * factor, side * (cloth * .14 + side_phase * .06),
                                             side * .05 + side_phase * cloth * .21)
            for i in range(4):
                curl = .30 + .16 * cloth + i * .038
                stem = f"finger_{label}_{i}"
                q[stem] = rot(-curl, 0, side * (i - 1.5) * -.05)
                q[stem + "_2"] = rot(-curl * 1.20)
                q[stem + "_3"] = rot(-curl * .73)
            for suffix, amount in (("", .23), ("_2", .13), ("_3", .06)):
                q[f"thumb_{label}{suffix}"] = rot(-.11, amount * side, .13 * side)
        for i in range(6):
            q[f"braid_{i}"] = rot(hair * .29 + .054 * math.sin(frame * .26 - i * .73), .02, -.025)
        for bone in rig.pose.bones:
            name = bone.name
            basis = space[name]
            quat = basis @ q.get(name, Quaternion()) @ basis.inverted()
            if name in last_quaternion and quat.dot(last_quaternion[name]) < 0:
                quat.negate()
            last_quaternion[name] = quat
            bone.rotation_quaternion = quat
            bone.keyframe_insert(data_path="rotation_quaternion", frame=frame, group=name)
            if name in channels:
                bone.location = basis @ shifts.get(name, Vector())
                bone.keyframe_insert(data_path="location", frame=frame, group=name)

    for layer in shot.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for curve in bag.fcurves:
                    for key in curve.keyframe_points:
                        key.handle_left_type = key.handle_right_type = "AUTO_CLAMPED"
    rig.animation_data.action = active
    bpy.context.scene.frame_set(1)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(destination.resolve()))


if __name__ == "__main__":
    main()
