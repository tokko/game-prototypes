"""UE 5.9 MetaHuman geometry export for the Night Maintenance ceiling woman."""
from pathlib import Path
import unreal as u
out=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_saved_dir()))/'NightMaintenance'
out.mkdir(parents=True,exist_ok=True)
editor=u.EditorAssetLibrary
registry=u.AssetRegistryHelpers.get_asset_registry()
registry.scan_paths_synchronous(['/MetaHumanCharacter/Optional/Presets'],True)
preset=u.load_object(None,'/MetaHumanCharacter/Optional/Presets/Jelena.Jelena')
u.log('WARDEN preset '+str(preset))
char=u.AssetToolsHelpers.get_asset_tools().duplicate_asset('Creature','/Game',preset)
u.log('WARDEN character '+str(char))
system=u.get_editor_subsystem(u.MetaHumanCharacterEditorSubsystem)
if not char or not system.try_add_object_to_edit(char):
    raise RuntimeError('No editable MetaHuman')
try:
    settings=u.MetaHumanGeometryExportParams()
    settings.project_path='/Game/Export'
    settings.head_skeletal_mesh=True
    settings.body_skeletal_mesh=True
    settings.full_body_skeletal_mesh=False
    settings.overwrite_existing_assets=True
    u.MetaHumanCharacterExportBlueprintLibrary.export_geometry(char,settings)
    u.log('WARDEN exported '+str(editor.list_assets('/Game/Export')))
    for part in ('Head','Body'):
        mesh=u.load_object(None,'/Game/Export/Creature_'+part+'.Creature_'+part)
        if not mesh: raise RuntimeError(part)
        task=u.AssetExportTask()
        task.object=mesh
        task.filename=str(out/(part+'.fbx'))
        task.automated=True
        task.prompt=False
        task.replace_identical=True
        task.options=u.FbxExportOption()
        task.options.level_of_detail=True
        task.options.export_morph_targets=False
        ok=u.Exporter.run_asset_export_task(task)
        if not ok: raise RuntimeError(str(task.errors))
finally:
    system.remove_object_to_edit(char)
