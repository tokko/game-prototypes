"""Bake Kyra's planted heeled walk for both gameplay rigs in Blender 5.3.1.

blender --background --factory-startup --python heel_walk.py
"""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from retarget import BLENDER_TO_GLTF, HERE, TARGET, load_armature, rest_description


FITTED = HERE.parent / "kyra" / "soft-fit" / "kyra-profile.glb"
STEP_END = .60
PHASE_SAMPLES = 48
TAU = math.tau
FORWARD = Vector((0, 1, 0))


def smooth(t):
    t = min(1., max(0., t))
    return t*t*(3.-2.*t)


def mix(a, b, weight):
    return a+(b-a)*weight


def turn(x=0., y=0., z=0.):
    return (Quaternion((0, 0, 1), z) @ Quaternion((0, 1, 0), y)
            @ Quaternion((1, 0, 0), x))


def soft_min(a, b, width=.018):
    t = max(0., 1.-abs(a-b)/width)
    return min(a, b)-width*t*t*.25


def foot_path(bone, sole, phase, side, stride, fitted):
    swing = max(0., (phase-STEP_END)/(1.-STEP_END))
    travel = stride*(.268-phase+smooth(swing))
    lift = .115 * math.sin(math.pi*swing)**1.6 * (1.21-.38*swing)
    contact_x = .078 if fitted else .074
    # The boot has a raised toe and separate heel block. Roll around these
    # authored ground contacts so the toe/heel can stay put as weight shifts.
    heel_y, ball_y = (-.040, .144) if fitted else (-.049, .135)
    if phase < .115:
        pitch, pad_y = .133*(1.-smooth(phase/.115)), heel_y
    elif phase < .415:
        pitch, pad_y = 0., heel_y
    elif phase < STEP_END:
        pitch, pad_y = -.48*smooth((phase-.415)/(STEP_END-.415)), ball_y
    else:
        pitch = mix(-.48, .133, smooth(swing))-.085*math.sin(math.pi*swing)**2
        pad_y = mix(ball_y, heel_y, smooth(swing))
    yaw = side*-.047
    pivot = Vector((0., pad_y-bone.y, .001-bone.z))
    flat = Vector((side*(contact_x+.023*math.sin(math.pi*swing)**2),
                   bone.y+travel, bone.z+lift))
    foot_turn = turn(x=pitch,z=yaw)
    ankle = flat+turn(z=yaw)@pivot-foot_turn@pivot
    # The boot toe extends past the nominal ball pivot. Contact its actual
    # silhouette throughout the roll to avoid pushing the toe through stone.
    ankle.z = .001+lift-min((foot_turn @ point).z for point in sole)
    return ankle, foot_turn


def solve_leg(upper, lower, foot, origin, ankle, side):
    a = lower-upper
    b = foot-lower
    target = ankle-origin
    d = target.length
    axis = target/d
    along = (a.length_squared-b.length_squared+d*d)/(2.*d)
    pole = FORWARD + Vector((side*.035, 0, 0))
    pole = (pole-axis*pole.dot(axis)).normalized()
    knee = origin+axis*along+pole*math.sqrt(max(0., a.length_squared-along*along))
    return a.rotation_difference(knee-origin), b.rotation_difference(ankle-knee)


def pose(rig, rest, soles, phase, stride, fitted):
    bones = rig.data.bones
    joint = lambda name: bones[name].head_local
    sway = math.sin(TAU*(phase-.022))
    counterturn = math.cos(TAU*(phase-.023))
    rise = .024 * (1.-math.cos(TAU*2.*(phase-.037))) * .5
    hip = joint("hip") + Vector((.036*sway, .011*math.sin(TAU*2.*phase),
                                  rise-(.079 if fitted else .091)))
    # Opposite rotations separate pelvis and rib cage and let the shoulders
    # counterbalance without taking the eyes off the horizon.
    oriented = {
        "hip": turn(x=.019+.011*math.sin(TAU*phase), y=-.074*sway, z=.137*counterturn),
        "spine": turn(x=.021+.012*math.sin(TAU*phase+.3), y=.025*sway, z=-.078*counterturn),
        "head": turn(x=.012*math.sin(TAU*2.*phase+.3),y=.009*sway,z=-.025*counterturn),
    }
    legs = []
    for label, side, offset in (("R", 1, 0.), ("L", -1, .5)):
        thigh, shin, foot = (part+"_"+label for part in ("thigh","shin","foot"))
        ankle, foot_turn = foot_path(joint(foot),soles[label],(phase+offset)%1.,side,stride,fitted)
        offset_hip = oriented["hip"]@(joint(thigh)-joint("hip"))
        reach = (joint(shin)-joint(thigh)).length+(joint(foot)-joint(shin)).length-.006
        dx, dy = ankle.x-hip.x-offset_hip.x, ankle.y-hip.y-offset_hip.y
        hip.z = soft_min(hip.z, ankle.z+math.sqrt(max(.08,reach*reach-dx*dx-dy*dy))-offset_hip.z)
        legs.append((label, side, thigh, shin, foot, offset_hip, ankle, foot_turn))
    for label, side, thigh, shin, foot, offset_hip, ankle, foot_turn in legs:
        upper_turn,lower_turn = solve_leg(joint(thigh),joint(shin),joint(foot),hip+offset_hip,ankle,side)
        oriented[thigh],oriented[shin],oriented[foot] = upper_turn,lower_turn,foot_turn
        for prefix in ("patella_","fold_"):
            oriented[prefix+label] = upper_turn.slerp(lower_turn,.50)

        upper, fore, hand = (part+"_"+label for part in ("upper","fore","hand"))
        arc = -side*.089*math.cos(TAU*(phase-.064))
        fore_arc = arc*.76+.036+.019*side*math.sin(TAU*(phase-.060))
        upper_rest, fore_rest = joint(fore)-joint(upper),joint(hand)-joint(fore)
        oriented[upper] = upper_rest.rotation_difference(Vector((side*.042,arc,-.208)))
        oriented[fore] = fore_rest.rotation_difference(Vector((side*.036,fore_arc,-.209)))
        oriented[hand] = turn(x=-.067*side*math.sin(TAU*(phase-.101)), y=side*.035) @ oriented[fore]
        oriented["mantle_"+label] = oriented["spine"].slerp(oriented[upper],.33)

    rotations = {name: BLENDER_TO_GLTF @ value @ BLENDER_TO_GLTF.inverted() @ rest[name][0]
                 for name, value in oriented.items()}
    channels = {}
    for name, world in rotations.items():
        parent = bones[name].parent
        local = rotations[parent.name].inverted() @ world if parent else world
        channels[name+".quaternion"] = (local.x, local.y, local.z, local.w)
    channels["hip.position"] = tuple(rest["hip"][1]+BLENDER_TO_GLTF@(hip-joint("hip")))
    return channels


def bake(path, stride, fitted):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    rig, rest = load_armature(path), rest_description(path)
    shoe = bpy.data.objects["Clothes_Travel" if fitted else "Common"]
    soles = {}
    for label,sign in (("L",-1.),("R",1.)):
        origin = rig.data.bones["foot_"+label].head_local
        points = [shoe.matrix_world@v.co for v in shoe.data.vertices]
        soles[label] = [p-origin for p in points if p.x*sign>.02 and p.z<.035]
    tracks = {}
    for sample in range(PHASE_SAMPLES+1):
        phase = (sample % PHASE_SAMPLES)/PHASE_SAMPLES
        for key, values in pose(rig,rest,soles,phase,stride,fitted).items():
            previous = tracks.setdefault(key,[])
            if len(values)==4 and previous and sum(a*b for a,b in zip(previous[-4:],values))<0.:
                values = [-value for value in values]
            previous.extend(round(component,5) for component in values)
    return {"duration": .99, "count": PHASE_SAMPLES, "stride": stride, "tracks": tracks}


destination = HERE / "locomotion.js"
data = json.loads(destination.read_text(encoding="utf-8").split("export const locomotion=",1)[1].strip().rstrip(";"))
data["HeelWalk"] = bake(TARGET,1.42,False)
data["HeelWalkFitted"] = bake(FITTED,1.55,True)
payload = json.dumps(data,separators=(",",":"),allow_nan=False)
destination.write_text("// Blender-retargeted Quaternius UAL1 v2 (CC0) and authored heel gait. See SOURCE.md.\n"
                       "export const locomotion="+payload+";\n",encoding="utf-8")
