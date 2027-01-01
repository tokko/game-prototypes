# Asset pipeline learnings

These are lessons from building the runtime models in `assets/models/`: the astronaut, dirt bike, Albatross, Verdant
flora/fauna and the Prospector rover.
- **Art sources** (Blender files, build scripts, Daz scenes, reference images) are kept out of this public repo.
- **Runtime GLBs** are the only art committed here.

## Image-to-3D for hard-surface parts (Prospector rover, 2026-11)

We generated the rover's 10 components with three local image-to-3D generators: TRELLIS.2, TripoSG and Pixal3D. Each ran
from three kinds of reference image. We compared all candidates side by side and kept the best for each part.
- **Jobs:** 81 in total, all successful.
- **Final model:** of 10 components, 5 came from generators and 5 were modelled procedurally in Blender.

**What the reference image does:**
- **Blockout render:** a render of a Blender blockout comes back as a lumpier copy of the blockout. The generator adds
  little.
- **FLUX.1-schnell text-to-image:** the images look good, but FLUX *redesigns* the part. The spine came back as a rocket
  body, and the leg and nose references grew wheels. It won no components.
- **Qwen-Image-Edit-2509, repainting the blockout render as photoreal machined hardware:** this keeps the silhouette and
  proportions almost exactly, so it is the **recommended route**. It won the spine and tied elsewhere, though on the
  refinery it dropped the electrolysis stacks.

**Where generators help and where they don't:**
- **Procedural Blender modelling still wins** on clean, primitive-based parts: tanks, wheels, suspension legs, fairings,
  and thin folding panels such as solar wings and radiators. Folding panels also need exact hinges, which generated meshes
  can't give.
- **Generators earn their keep** on greebled, detail-dense parts: the truss spine, refinery, drill head, sensor head and
  RCS blocks.

**Generator character:**

| Generator | Speed | Strength |
|---|---|---|
| TripoSG | Fastest (~30 s per job) | Crispest on boxy parts |
| TRELLIS.2 | Slowest | Keeps fine detail best (truss, auger, nozzles) |
| Pixal3D | In between | |

**Cleanup applied to every pick:**
- Decimate to budget.
- Remove floaters, merge by distance, recompute normals.
- Re-material to the house palette: off-white, burnt orange, graphite, gold foil.
- Generated textures were not used.

**Tooling gotcha:** Blender 5.2's glTF importer crashes on TRELLIS.2's materials. Read the GLB geometry directly
instead, then assign materials in Blender.

## GPU scheduling

Batch by model:
- **Lease:** take one GPU lease per generator.
- **Run:** run all of that generator's jobs back to back in one session.
- **Switch:** only then move to the next model.
- **Never unload:** never unload or free weights between prompts.

With a lease per job, the server evicted and reloaded weights every time. Batching cut Pixal3D from 200–450 s to
37–85 s per job. Apply the same rule to image generation: all FLUX jobs, then all Qwen jobs.

## Runtime model conventions (game side)

- **Orientation and units:** −Z forward, +Y up, metres.
- **Moving parts:** every moving part hangs under a `<name>_hinge` empty that rotates about local +X. Deploy states are
  glTF animation clips (e.g. `legs_extend`, `panels_deploy`), and the game scrubs them by name.
- **Anchors:** plumes, wheels, contact pads, the dock port, the crew exit and the drill tip are named empties. The game
  reads them by name, so a re-export must keep names, anchors, clip names, orientation and dimensions identical.
- **Textures and budget:** textures are WebP (`EXT_texture_webp`). A vehicle is about 40–60k tris and under 6 MB.
- **Fallback:** keep a procedural fallback in `glbmodels.js` for when a GLB fails to load.

## Rover model limits

- **Launch stance:** in the vertical launch stance the folded wheels splay to the 4.6 m design width. Tucking them
  further in collides the hubs with the tanks.
