"""GLB export settings shared by all characters: Draco, no pictures, all bones, custom attributes."""
import bpy


def plain_material(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)


def drop_colours(obj):
    """Colour layers of the source packs. In the game they would tint the picture."""
    if obj.type == 'MESH':
        for layer in reversed(obj.data.color_attributes[:]):
            obj.data.color_attributes.remove(layer)


def export_level(path, objects):
    for obj in objects:
        drop_colours(obj)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_yup=True,
        export_image_format='NONE', export_attributes=True, export_def_bones=False, export_animations=False,
        export_rest_position_armature=True, export_all_influences=False, export_influence_nb=4,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6)
