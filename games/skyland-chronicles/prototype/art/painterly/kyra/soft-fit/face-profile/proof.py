"""Reopen the packed source for CPU-only portrait evaluation."""
from pathlib import Path
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(HERE/'Makeup.blend'))
scene = bpy.context.scene
print('Scene',[(o.name,o.type) for o in scene.objects])
body = bpy.data.objects['KyraFit']
assert bpy.data.objects['KyraRig'].data.bones.get('head')
print('Keys',[(k.name,k.value) for k in body.data.shape_keys.key_blocks])
print('Materials',[(m.name,m.diffuse_color[:]) for m in body.data.materials])
assert all(bpy.data.images[name].packed_file for name in ('Iris.png','Complexion.png'))
for obj in list(scene.objects):
    if obj.type in ('LIGHT','CAMERA'):
        bpy.data.objects.remove(obj,do_unlink=True)

scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=6
scene.cycles.use_denoising=True
scene.cycles.denoising_use_gpu=False
scene.cycles.max_bounces=3
scene.render.resolution_x=scene.render.resolution_y=620
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.film_transparent=False
scene.view_settings.view_transform='Khronos PBR Neutral'
scene.view_settings.look='None'
scene.view_settings.exposure=-.25
target=Vector((0,.042,1.583))
camera = bpy.data.cameras.new('Portrait')
camera.type='ORTHO'
camera.ortho_scale=.285
obj=bpy.data.objects.new(camera.name,camera)
scene.collection.objects.link(obj)
scene.camera=obj
world=bpy.data.worlds.new("Dressing room")
scene.world=world
world.use_nodes=True
background=world.node_tree.nodes.get('Background')

def aim(obj,location):
    obj.location=location
    obj.rotation_euler=(target-obj.location).to_track_quat('-Z','Y').to_euler()

def area(location,power,color,size):
    lamp=bpy.data.lights.new("Softbox",'AREA')
    lamp.color=color
    lamp.energy=power
    lamp.shape='DISK'
    lamp.size=size
    light=bpy.data.objects.new(lamp.name,lamp)
    scene.collection.objects.link(light)
    aim(light,location)

for name,position,side in [('Side',(-1,.042,1.583),-1),('Front',(0,1.04,1.583),1),('ThreeQuarter',(.65,.97,1.598),-1),('Before',(-1,.042,1.583),-1)]:
    if name=='Before':
        source=HERE.parents[1]/'style-pass/makeup/Makeup.blend'
        with bpy.data.libraries.load(str(source)) as (_,old):
            old.objects=['KyraFit']
        prior=old.objects[0].data.shape_keys.key_blocks['Kyra | portrait landmarks']
        active=body.data.shape_keys.key_blocks[prior.name]
        for current,original in zip(active.data,prior.data):
            current.co=original.co
        body.data.update()
    for light in list(scene.objects):
        if light.type=='LIGHT':
            bpy.data.objects.remove(light,do_unlink=True)
    aim(obj,position)
    background.inputs['Color'].default_value=(.32,.37,.45,1)
    background.inputs['Strength'].default_value=.57
    area((.39*side,.62,1.96),8,(1,.916,.845) if side==1 else (.76,.84,1),.59)
    area((-.52*side,.48,1.71),4,(.86,.93,1) if side==1 else (1,.83,.68),.52)
    area((.2,-.32,1.89),8,(1,.86,.73),.32)
    scene.render.filepath=str(HERE/(name+'.png'))
    bpy.ops.render.render(write_still=True)
