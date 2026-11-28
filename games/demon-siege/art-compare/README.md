# Comparison art

Painted targets for the procedural renderer. The game never loads these files; runtime art stays fully procedural.

Each piece is drawn at the game's fixed camera (orthographic, 45 degrees elevation and azimuth) so it lines up with a screenshot:

- `knight-*.png`: arcane knight (reference 09), idle, front three-quarter.
- `beast-*.png`: horde beast (reference 11), prowling stride, near flank to the camera.
- `*-1x.png` is game scale (the knight is 180 px tall, as at 1600 by 900). `*-4x.png` is the same image at four times that.
- `*-night-*` uses the game's night rig and ground colours from `wiki/visual-spec.md` section 3. `*-neutral-*` uses flat sheet lighting on the reference sheets' grey.
- `*-compare.png` puts night and neutral side by side with the 1x versions inset.

Regenerate with `python generate.py` (or `python generate.py knight`). It needs numpy, Pillow and scipy and is deterministic. `cel.py` is the painter, `knight.py` and `beast.py` hold the forms, proportions and colours.
