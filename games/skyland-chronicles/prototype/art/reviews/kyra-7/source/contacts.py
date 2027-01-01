"""Refit the existing Sit and hand actions to Kyra's staging scene."""
import math
from pathlib import Path
import sys

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

DOWN = Vector((0, -1, 0))

def animate_sit(rig):
    scene = bpy.context.scene
    rig.animation_data.action = bpy.data.actions["Sit"]
    upper = rig.pose.bones["upper_R"]
    fore = rig.pose.bones["fore_R"]
    hand = rig.pose.bones["hand_R"]
    mantle = rig.pose.bones["mantle_R"]
    support_fore = rig.pose.bones["fore_L"]
    support_hand = rig.pose.bones["hand_L"]

    def align(bone, target):
        original = bone.matrix.to_quaternion()
        along = original @ DOWN
        adjustment = along.rotation_difference(target.normalized())
        orient(bone, adjustment @ original)
        return adjustment

    def orient(bone, rotation):
        bone.matrix = Matrix.Translation(bone.head) @ rotation.to_matrix().to_4x4()
        bpy.context.view_layer.update()

    # Table center is 0.8 m ahead at a top height of 0.760 m. In Blender's
    # character frame +Y faces it. Keep the elbow pad and palm on the top.
    for frame in range(1, 62, 2):
        scene.frame_set(frame)
        palm_orientation = hand.matrix.to_quaternion()
        support_orientation = support_hand.matrix.to_quaternion()
        plate_orientation = mantle.matrix.to_quaternion()
        shoulder = upper.head.copy()
        pad_height = .807
        reach = math.sqrt(.252 ** 2 - (pad_height - shoulder.z) ** 2)
        toward_table = Vector((.23 - shoulder.x, .38 - shoulder.y, 0)).normalized()
        elbow = shoulder + toward_table * reach
        elbow.z = pad_height
        delta = align(upper, elbow - shoulder)
        target_wrist = Vector((.17, .55, .791))
        align(fore, target_wrist - fore.head)
        forward = Vector((-.16, .985, .011)).normalized()
        orient(hand, (palm_orientation @ DOWN).rotation_difference(forward) @ palm_orientation)
        orient(mantle, Quaternion().slerp(delta, .40) @ plate_orientation)

        # Leave the supporting elbow where it is. Bring the knuckles just
        # forward of the lower jaw so the glove has a readable silhouette.
        target_support = support_hand.head + Vector((-.004, .022, -.008))
        align(support_fore, target_support - support_fore.head)
        orient(support_hand, support_orientation)
        for bone in (upper, fore, hand, mantle, support_fore, support_hand):
            bone.keyframe_insert(data_path="rotation_quaternion", frame=frame)

def animate_hands(rig):
    scene = bpy.context.scene
    to_blender = Matrix.Rotation(math.pi / 2, 3, "X").to_quaternion()
    space = {b.name:b.matrix_local.to_quaternion().inverted() @ to_blender for b in rig.data.bones}
    for action in ("Jump", "Walk", "Run"):
        rig.animation_data.action = data = bpy.data.actions[action]
        start, end = data.frame_range
        frames = (1, 4, 8, 11, 15, 19, 22, 24) if action == "Jump" else range(int(start), int(end)+1, 2)
        for frame in frames:
            scene.frame_set(frame)
            phase = (frame - start) / max(1, end - start)
            for sign, side in ((1,"R"), (-1,"L")):
                swing = math.cos(2 * math.pi * phase + (0 if sign == 1 else math.pi))
                if action == "Jump":
                    flex = .03 + (.045 if sign == 1 else -.046) * math.sin(math.pi * phase)
                    twist = -.11 * sign
                    curl = (.39 if sign == 1 else .27) + .09 * math.sin(math.pi * phase)
                    spread = -.05
                else:
                    flex = -.045 + .09 * swing
                    twist = (-.29 + .09 * swing) * sign
                    curl = (.29 if action == "Run" else .23) + .06 * swing
                    spread = -.08
                local = {"hand_" + side: Euler((flex, twist, sign * .025), "ZYX").to_quaternion()}
                for finger in range(4):
                    degree = curl + finger * .032
                    name = f"finger_{side}_{finger}"
                    local[name] = Euler((-.91 * degree, 0, sign * (finger - 1.5) * spread), "ZYX").to_quaternion()
                    local[name + "_2"] = Quaternion((1, 0, 0), -degree * 1.12)
                    local[name + "_3"] = Quaternion((1, 0, 0), -degree * .52)
                for name, rotation in local.items():
                    bone = rig.pose.bones[name]
                    basis = space[name]
                    bone.rotation_quaternion = basis @ rotation @ basis.inverted()
                    bone.keyframe_insert(data_path="rotation_quaternion", frame=frame)

def main():
    destination = Path(sys.argv[sys.argv.index("--") + 1])
    if destination.exists():
        raise FileExistsError(destination)
    rig = bpy.data.objects["KyraRig"]
    active = rig.animation_data.action
    animate_sit(rig)
    animate_hands(rig)
    rig.animation_data.action = active
    bpy.context.scene.frame_set(1)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(destination.resolve()))

if __name__ == "__main__":
    main()
