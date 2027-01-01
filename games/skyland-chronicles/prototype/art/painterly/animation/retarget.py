"""Bake Quaternius UAL1 v2 locomotion onto the Skyland gameplay rig.

blender --background --factory-startup --python retarget.py -- UAL1_Standard.glb
"""
import json
import math
import struct
import sys
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector


HERE = Path(__file__).parent
TARGET = HERE.parent.parent / "characters" / "kyra.glb"
BLENDER_TO_GLTF = Quaternion((1, 0, 0), -math.pi / 2)
SOURCE_TO_SKYLAND = Quaternion((0, 0, 1), math.pi)
IDENTITY = Quaternion()
FPS = 24
MOTIONS = {"Idle": "Idle_Loop", "Walk": "Walk_Formal_Loop",
           "Run": "Jog_Fwd_Loop", "Sprint": "Sprint_Loop"}
AIRBORNE_LIMIT = {"Idle": 0, "Walk": .03, "Run": .115, "Sprint": .145}


def load_armature(path):
    existing = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    rig = next(obj for obj in set(bpy.data.objects)-existing if obj.type == "ARMATURE")
    for track in rig.animation_data.nla_tracks:
        track.mute = True
    return rig


def rest_description(path):
    with path.open("rb") as file:
        file.read(12)
        length, = struct.unpack("<I", file.read(4))
        file.read(4)
        data = json.loads(file.read(length))
    nodes = data["nodes"]
    parents = {child: index for index, node in enumerate(nodes)
               for child in node.get("children", [])}

    def global_rotation(index):
        x, y, z, w = nodes[index].get("rotation", (0, 0, 0, 1))
        rotation = Quaternion((w, x, y, z))
        if index in parents:
            return global_rotation(parents[index]) @ rotation
        return rotation

    return {nodes[index]["name"]: (global_rotation(index),
                                    Vector(nodes[index].get("translation", (0, 0, 0))))
            for index in data["skins"][0]["joints"]}


def aim_correction(rig, joint, child, direction):
    bones = rig.data.bones
    return (bones[child].head_local-bones[joint].head_local).rotation_difference(direction)


def transfer(source, target, rest, airborne_limit):
    poses, base = source.pose.bones, source.data.bones
    bones = target.data.bones
    oriented = {}

    def map_rotation(dst, src, segment=None):
        change = poses[src].matrix.to_quaternion() @ base[src].matrix_local.to_quaternion().inverted()
        change = SOURCE_TO_SKYLAND @ change @ SOURCE_TO_SKYLAND.inverted()
        correction = IDENTITY
        if segment:
            target_child, source_child = segment
            source_axis = SOURCE_TO_SKYLAND @ (base[source_child].head_local-base[src].head_local)
            correction = aim_correction(target, dst, target_child, source_axis)
        oriented[dst] = change @ correction

    map_rotation("hip", "pelvis")
    map_rotation("spine", "spine_03")
    map_rotation("head", "Head")
    # Keep the look direction readable on the following camera.
    oriented["head"] = IDENTITY.slerp(oriented["head"], .65)
    for side in "LR":
        label = side.lower()
        parent = "thigh_" + side
        lower = "shin_" + side
        ankle = "foot_" + side
        map_rotation(parent, "thigh_" + label, (lower, "calf_" + label))
        map_rotation(lower, "calf_" + label, (ankle, "foot_" + label))
        map_rotation(ankle, "foot_" + label)
        upper = "upper_" + side
        fore = "fore_" + side
        hand = "hand_" + side
        map_rotation(upper, "upperarm_" + label, (fore, "lowerarm_" + label))
        map_rotation(fore, "lowerarm_" + label, (hand, "hand_" + label))
        # Follow the forearm swing with restrained source wrist articulation.
        wrist_global = poses["hand_"+label].matrix.to_quaternion()
        source_fore_global = poses["lowerarm_"+label].matrix.to_quaternion()
        neutral_local = base["lowerarm_"+label].matrix_local.to_quaternion().inverted() @ base["hand_"+label].matrix_local.to_quaternion()
        local_delta = source_fore_global.inverted() @ wrist_global @ neutral_local.inverted()
        wrist_axis = SOURCE_TO_SKYLAND @ source_fore_global
        wrist_delta = wrist_axis @ local_delta @ wrist_axis.inverted()
        oriented[hand] = IDENTITY.slerp(wrist_delta, .46) @ oriented[fore]
        for knee in ("patella_", "fold_"):
            oriented[knee+side] = oriented[parent].slerp(oriented[lower], .5)

    # Equalize heel and toe contact on the shorter Skyland legs without moving
    # the gameplay root. The in-place source retains the aerial part of a run.
    hip = bones["hip"].head_local.copy()
    pelvis = SOURCE_TO_SKYLAND @ (poses["pelvis"].head-base["pelvis"].head_local)
    hip += Vector((pelvis.x*.8, 0, pelvis.z*.88))
    target_floor = 100
    source_floor = 100
    for side in "LR":
        thigh, shin, foot = (part+"_"+side for part in ("thigh", "shin", "foot"))
        start = hip + oriented["hip"] @ (bones[thigh].head_local-bones["hip"].head_local)
        knee = start + oriented[thigh] @ (bones[shin].head_local-bones[thigh].head_local)
        ankle = knee + oriented[shin] @ (bones[foot].head_local-bones[shin].head_local)
        target_floor = min(target_floor, *((ankle+oriented[foot]@Vector((0,y,-.084))).z
                                           for y in (-.052,.154)))
        end = poses["foot_"+side.lower()]
        src_roll = end.matrix.to_quaternion() @ base[end.name].matrix_local.to_quaternion().inverted()
        source_floor = min(source_floor, poses["ball_"+side.lower()].head.z-.015,
                           (end.head+src_roll@Vector((0,.046,-.104))).z)
    # Keep the borrowed loop's takeoff/landing rhythm with a lower trajectory
    # suitable for an on-foot chase camera and the fitted heeled boots.
    flight = airborne_limit * (1-math.exp(-max(0,source_floor)/.11))
    hip.z += max(-.31, min(.13, flight-target_floor))

    rotations = {name: BLENDER_TO_GLTF @ value @ BLENDER_TO_GLTF.inverted() @ rest[name][0]
                 for name, value in oriented.items()}
    channels = {}
    for name, world in rotations.items():
        parent = bones[name].parent
        local = rotations[parent.name].inverted() @ world if parent else world
        channels[name+".quaternion"] = (local.x, local.y, local.z, local.w)
    channels["hip.position"] = tuple(rest["hip"][1]+BLENDER_TO_GLTF@(hip-bones["hip"].head_local))
    return channels


def main():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    source = load_armature(Path(sys.argv[sys.argv.index("--") + 1]))
    target = load_armature(TARGET)
    rest = rest_description(TARGET)
    scene = bpy.context.scene
    clips = {}
    for name, raw in MOTIONS.items():
        source.animation_data.action = bpy.data.actions[raw]
        source.animation_data.action_slot = source.animation_data.action.slots[0]
        start, end = source.animation_data.action.frame_range
        seconds = (end-start)/(scene.render.fps/scene.render.fps_base)
        count = round(seconds*FPS)
        tracks = {}
        for i in range(count+1):
            frame = start+(end-start)*(i%count)/count
            scene.frame_set(int(frame), subframe=frame-int(frame))
            for channel, values in transfer(source, target, rest, AIRBORNE_LIMIT[name]).items():
                previous = tracks.setdefault(channel, [])
                if len(values)==4 and previous and sum(a*b for a,b in zip(previous[-4:],values))<0:
                    values = [-value for value in values]
                previous.extend(round(value, 5) for value in values)
        clips[name] = {"duration": round(seconds, 5), "count": count, "tracks": tracks}
        print(f"{raw} -> {name}: {count+1} frames, {len(tracks)} tracks")
    output = HERE/"locomotion.js"
    data = json.dumps(clips, separators=(",", ":"), allow_nan=False)
    output.write_text("// Blender-retargeted Quaternius UAL1 v2 Standard (CC0); see retarget.py.\nexport const locomotion="+data+";\n", encoding="utf-8")


if __name__ == "__main__":
    main()
