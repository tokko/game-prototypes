"""Places the scripts read from and write to. Everything under SORCERERS is read-only."""
import os
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__)).replace('\\', '/')
GAME = os.path.dirname(os.path.dirname(HERE))
WORK = os.environ.get('ATTUNED_WORK', os.path.join(tempfile.gettempdir(), 'attuned-p02')).replace('\\', '/')

BLENDER = os.environ.get('BLENDER', 'C:/blender/blender-5.3.1-windows-x64/blender.exe')
SORCERERS = 'L:/Work/ai_projects/asset-pipeline/candidates/elemental-sorcerers-20261231'
OUTFITS = ('L:/Work/ai_projects/game-prototypes-staging/arcane-duel-motion-downloads/modular-character-outfits-fantasy/'
           'Modular Character Outfits - Fantasy[Standard]/Exports/glTF (Godot-Unreal)/Outfits')
HEROINE = 'L:/Work/ai_projects/game-prototypes/games/arcane-duel/assets/visual-hero/arcane-heroine.glb'

CHARS = f'{GAME}/assets/chars'
ENEMIES = f'{GAME}/assets/enemies'


def work(*parts):
    """A path in the working directory; its folder is created."""
    path = '/'.join((WORK,) + parts)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    return path
