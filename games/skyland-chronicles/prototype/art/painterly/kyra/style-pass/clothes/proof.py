"""CPU Cycles proofs of the packed outfit against the shared fitting mesh."""
import bpy
import bmesh
import json
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = Path(__file__).resolve().parent
scene = bpy.context.scene
rig = bpy.data.objects["KyraRig"]
body = bpy.data.objects["KyraFit"]
bpy.context.view_layer.objects.active = body
bpy.ops.object.shape_key_remove(all=True,apply_mix=True)
skin = body.data.materials[1]
body.data.materials[0] = skin
skin.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (.58,.285,.20,1)
bm = bmesh.new()
bm.from_mesh(body.data)
mask = set(json.loads((OUT/"occlusion.json").read_text()))
bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.index in mask],context='FACES')
bm.to_mesh(body.data)
bm.free()
body.data.update()
for ob in bpy.data.objects:
    if ob.name.startswith("Clothes_"):
        assert ob.modifiers[0].object == rig
        assert all(abs(sum(g.weight for g in v.groups)-1)<1e-3 for v in ob.data.vertices),ob.name
        assert all(rig.data.bones.get(g.name) for g in ob.vertex_groups),ob.name
for m in bpy.data.materials:
    if m.name.startswith("Kyra |"):
        for t in m.node_tree.nodes:
            if t.type=="TEX_IMAGE":
                assert t.image.packed_file
                print("FABRIC",m.name,t.image.colorspace_settings.name,tuple(round(x,3) for x in t.image.pixels[0:3]))
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=6
scene.cycles.max_bounces=2
scene.cycles.use_denoising=True
scene.render.resolution_x=560
scene.render.resolution_y=780
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.threads_mode='FIXED'
scene.render.threads=8
scene.render.use_persistent_data=True
scene.view_settings.view_transform='Khronos PBR Neutral'
scene.world = bpy.data.worlds.new("Clothing proof")
scene.world.color=(.27,.28,.36)
camera = bpy.data.cameras.new("Proof camera")
camera.type="ORTHO"
view = bpy.data.objects.new("Proof",camera)
scene.collection.objects.link(view)
scene.camera=view
def light(pos,color,power,size):
    data=bpy.data.lights.new("Softbox","AREA")
    data.energy=power
    data.color=color
    data.shape='DISK'
    data.size=size
    lamp=bpy.data.objects.new("Softbox",data)
    scene.collection.objects.link(lamp)
    lamp.location=pos
    lamp.rotation_euler=(Vector((0,0,1.05))-lamp.location).to_track_quat("-Z","Y").to_euler()
light((-2.5,2.7,3.8),(1,.81,.72),245,2.1)
light((2,1.8,2),(.73,.80,1),122,2.2)
light((.5,-2.8,3),(1,.62,.52),265,1.7)
def capture(name,origin,action,frame,at=.873,scale=1.84):
    rig.animation_data.action=bpy.data.actions[action]
    scene.frame_set(frame)
    camera.ortho_scale=scale
    target=Vector((0,0,at))
    view.location=Vector(origin)+target
    view.rotation_euler=(target-view.location).to_track_quat("-Z","Y").to_euler()
    scene.render.filepath=str(OUT/(name+".png"))
    bpy.ops.render.render(write_still=True)
capture("front",(0,4,.28),"Idle",15)
capture("quarter",(-2.2,3.4,.31),"Idle",15)
capture("back",(0,-4,.18),"Idle",15)
capture("close",(-1.5,3.6,.64),"Idle",15,1.255,.784)
capture("walk",(2.25,3.6,.25),"Walk",1)
capture("reach",(-1.2,4,.3),"Raise",52,.97,2.05)
capture("boots",(-2.6,3,.9),"Idle",15,.240,.780)
capture("boot-side",(-4,.73,.68),"Idle",15,.230,.716)
capture("cup-side",(-3.9,1.32,.42),"Idle",15,1.235,.701)
capture("cup-front",(0,4,.36),"Idle",15,1.245,.534)

