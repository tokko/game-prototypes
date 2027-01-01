"""Build the Kyra fitting body in the Blender 5.3 user profile with MPFB enabled."""
from pathlib import Path
import json, sys, math
import bpy
import numpy as np
import argparse
from mathutils import Vector, Quaternion, Euler, Matrix
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
from bl_ext.blender_org import mpfb

HERE = Path(__file__).resolve().parent
DATA = Path(mpfb.__file__).parent / "data"
SCENE = bpy.context.scene
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version = 0

def foundation():
    cfg = json.loads((HERE / "brief.json").read_text())
    obj = HumanService.create_human(mask_helpers=False, detailed_helpers=True,
        extra_vertex_groups=True, feet_on_ground=True, scale=.1, macro_detail_dict=cfg["macro"])
    for target, weight in cfg["modifiers"].items():
        TargetService.load_target(obj, TargetService.target_full_path(target), weight=weight)
    for mod in obj.modifiers:
        mod.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    ev = obj.evaluated_get(dg)
    # Author in X right, Y up, -Z forward. Native MPFB faces -Y in Blender.
    xyz = np.array([tuple(obj.matrix_world @ v.co) for v in ev.data.vertices])[:, [0,2,1]]
    groups = {g.name: [] for g in obj.vertex_groups}
    for v in obj.data.vertices:
        for g in v.groups:
            if g.weight > .5:
                groups[obj.vertex_groups[g.group].name].append(v.index)
    count = len(groups["body"])
    assert sorted(groups["body"]) == list(range(count))
    polys = [p for p in obj.data.polygons if max(p.vertices) < count]
    faces = [list(reversed(p.vertices[:])) for p in polys]
    uv = obj.data.uv_layers.active
    uvs = [tuple(uv.data[j].uv) for p in polys for j in reversed(p.loop_indices)]
    bpy.data.objects.remove(obj, do_unlink=True)
    table = json.loads((DATA / "rigs/standard/weights.default.json").read_text())["weights"]
    w = {}
    for name, entries in table.items():
        w[name] = np.zeros(count)
        for i, weight in entries:
            if i < count:
                w[name][i] += weight
    joints = {k[6:]: xyz[indices].mean(0) for k, indices in groups.items() if k.startswith('joint-') and indices}
    return xyz[:count], joints, faces, uvs, w, groups


def destination():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--volume-ratio", type=float, default=1.25)
    parser.add_argument("--soften-underbust", action="store_true")
    parser.add_argument("--gather-mm", type=float, default=0)
    parser.add_argument("--soft-tissue", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    out = args.output.resolve()
    for path in (out/"kyra-base.glb",out/"source"/"kyra-base.blend",out/"source"/"measurement.json"):
        if path.exists():
            raise SystemExit("Refusing to overwrite "+str(path))
    (out/"source").mkdir(parents=True,exist_ok=True)
    return out, args


def xyz(p):
    return (p[0],-p[2],p[1])


def material(name, color, roughness):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color,1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color,1)
    shader.inputs["Roughness"].default_value = roughness
    return mat


def skeleton(joints):
    arm = bpy.data.armatures.new("Kyra anatomical rig")
    rig = bpy.data.objects.new("KyraRig",arm)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for name,(pt,parent) in joints.items():
        bone = arm.edit_bones.new(name)
        bone.head = xyz(pt)
        # Match the gameplay bone basis, including the hand and mantle sockets.
        length = .023 if name.startswith(("finger","thumb")) else .064
        bone.tail = Vector(xyz(pt))+Vector((0,0,length))
        if parent:
            bone.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    arm.display_type = "STICK"
    rig.select_set(False)
    return rig


def skin(obj, rig, weights):
    for name, entries in weights.items():
        group = obj.vertex_groups.new(name=name)
        for i in np.flatnonzero(entries):
            group.add([int(i)],float(entries[i]),"REPLACE")
    mod = obj.modifiers.new("Game skin","ARMATURE")
    mod.object = rig
    obj.parent = rig
    for p in obj.data.polygons:
        p.use_smooth = True


def build():
    sys.dont_write_bytecode = True
    sys.path.insert(0,str(HERE))
    from fit import fit, add_volume
    from motion import animate
    out, args = destination()
    base, marks, faces, uvs, source, groups = foundation()
    q, joints, W, arms = fit(base,marks,faces,source,groups)
    result, info = add_volume(q,faces,arms,args.volume_ratio,args.soften_underbust,
                              args.gather_mm/1000,args.soft_tissue)
    print("VOLUME",info)
    rig = skeleton(joints)
    rig["WalkStrideMetres"] = 1.094
    body = bpy.data.meshes.new("Kyra | hm08 fitting topology")
    body.from_pydata([xyz(v) for v in q],[],faces)
    body.update()
    uv = body.uv_layers.new(name="MakeHuman")
    uv.data.foreach_set("uv",np.asarray(uvs,dtype=np.float32).ravel())
    obj = bpy.data.objects.new("KyraFit",body)
    bpy.context.collection.objects.link(obj)
    suit = material("Slate | opaque fitting suit",(.091,.096,.167),.81)
    clay = material("Warm clay | study",(.478,.362,.312),.76)
    body.materials.append(suit)
    body.materials.append(clay)
    for p in body.polygons:
        ids = list(p.vertices)
        x,y,z = result[ids].mean(0)
        if y>1.463 or y<.119 or (arms[ids].mean()>.92 and y<.929-(abs(x)-.306)*.36):
            p.material_index = 1
    skin(obj,rig,W)
    obj.shape_key_add(name="Sheet fit")
    change = obj.shape_key_add(name=f"Local bust volume +{(args.volume_ratio-1)*100:g}%")
    change.data.foreach_set("co",np.array([xyz(v) for v in result],dtype=np.float32).ravel())
    change.value = 1
    for s, side in ((1,"R"),(-1,"L")):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=14,radius=1)
        eye = bpy.context.object
        eye.name = "Study eye "+side
        eye.data.transform(Matrix.Translation(xyz((s*.029,1.586,-.081)))@Matrix.Diagonal((.0158,.0157,.0156,1)))
        eye.data.materials.append(clay)
        skin(eye,rig,{"head":np.ones(len(eye.data.vertices))})
        eye.select_set(False)
    SCENE.unit_settings.system = "METRIC"
    animate(rig,joints,result)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    # Store editable reference and art-directed states. Bake the latter in the export
    # copy to keep a single definitive bind for the next component.
    bpy.ops.wm.save_as_mainfile(filepath=str(out/"source"/"kyra-base.blend"),compress=True)
    obj.shape_key_clear()
    for v,co in zip(obj.data.vertices,result):
        v.co = xyz(co)
    obj.data.update()
    bpy.context.view_layer.update()
    status = bpy.ops.export_scene.gltf(
        filepath=str(out/"kyra-base.glb"),export_format="GLB",export_apply=False,
        export_animations=True,export_animation_mode="ACTIONS",export_force_sampling=True,
        export_frame_range=False,export_yup=True,export_skins=True,export_all_influences=False,
        export_extras=True,export_morph=False)
    assert status=={"FINISHED"}
    (out/"source"/"measurement.json").write_text(json.dumps(info,indent=2)+"\n")


build()
