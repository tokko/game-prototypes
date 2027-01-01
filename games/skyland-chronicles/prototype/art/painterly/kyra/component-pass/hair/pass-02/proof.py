"""Neutral and warm/cool CPU fitting proofs. Run in a new Blender process."""
from pathlib import Path
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(HERE/"Hair.blend"))
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 5
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 2
scene.render.threads_mode = "FIXED"
scene.render.threads = 8
scene.render.resolution_x = 560
scene.render.resolution_y = 560
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "Khronos PBR Neutral"
scene.world = bpy.data.worlds.new("Preview")
scene.world.color = (.28,.29,.34)
camera = bpy.data.cameras.new("Portrait")
scene.camera = bpy.data.objects.new("Camera", camera)
scene.collection.objects.link(scene.camera)
camera.type = "ORTHO"


def aim(obj, point):
    obj.rotation_euler = (Vector(point)-obj.location).to_track_quat("-Z","Y").to_euler()


def lamp(name, position, power, size):
    light = bpy.data.lights.new(name,"AREA")
    obj = bpy.data.objects.new(name,light)
    scene.collection.objects.link(obj)
    obj.location = position
    aim(obj,(0,0,1.58))
    light.energy = power
    light.shape = "DISK"
    light.size = size
    return light


key = lamp("Window",(.62,.50,2.1),12,.55)
fill = lamp("Fill",(-.65,.53,1.68),6,.75)
rim = lamp("Rim",(-.29,-.61,1.95),12,.45)


def capture(name, position, target, span):
    scene.camera.location = Vector(position)
    aim(scene.camera,target)
    camera.ortho_scale = span
    scene.render.filepath = str(HERE/(name+".png"))
    bpy.ops.render.render(write_still=True)


capture("front",(0,1,1.592),(0,0,1.59),.315)
capture("quarter",(-.75,.78,1.60),(0,.0,1.59),.322)
capture("rear",(0,-1,1.515),(0,-.045,1.485),.526)
capture("hairline",(.53,.87,1.706),(.012,.073,1.631),.222)
key.color = (1,.62,.44)
fill.color = (.37,.57,1)
rim.color = (.98,.39,.66)
capture("sunset",(.84,.55,1.607),(0,0,1.584),.33)
