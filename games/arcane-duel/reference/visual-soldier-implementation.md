# Authored soldier candidate

2026-11-24. Native senior asset author, scripted Blender 5.2. Base repository SHA: `5d33c8a671c89dddeb0c316b3d08ebb476e140b5`. This is a candidate handoff, not human visual acceptance.

## Delivered

- `assets/visual-soldier/soldier.glb`: 1,018,076 bytes, 24,994 triangles, ten material regions, 42 bones, `idle` and `walk` clips.
- `src/soldier-model.js`: `createSoldierModel(THREE, scene)` loads the asset and exposes native pose/attachment handles.
- `assets/visual-soldier/SOURCE.txt`: provenance and editable source locations. The old CC0 knight and adjacent attribution remain untouched.
- Editable source: `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-visual-soldier/soldier.blend`.
- Executed authoring operations: same directory, `build.py`.
- Neutral preview scene: same directory, `soldier-preview.blend`.
- Inspected source preview: same directory, `soldier-preview.png`.
- Inspected fresh GLB reimport preview: same directory, `soldier-import-preview.png`.

No downloaded geometry, photographs, textures or animation clips were embedded. This is original project geometry with standard material parameters; no external texture dependencies. Existing staged third-party sources/licenses were preserved.

## Reference and visual choices

Read the canonical roadmap and visually inspected originals 05, 03 and 08. Soldier design follows their closed crowned helmet and slit visor, fitted broad steel torso, red padded upper sleeves, short pleated red tabard, articulated greaves and gauntlets, slender straight sword, and convex round buckler with rolled rim and boss. The runtime photo shell was inspected as an integration reference only.

The adult is approximately 1.82 m tall, facing +Z after glTF conversion. Anatomical right is negative X, matching the heroine and integration owner's IK targets. Feet begin at 0.004 m; helmet crest reaches 1.823 m. Sword reaches above the helmet in the guard rest pose: do not normalize the complete asset bounding box to body height. Sword blade is 0.80 m from base to tip, with 0.14 m grip; buckler diameter is approximately 0.45 m including rim.

Actual plate volumes, edge strips and small rivets establish metal form. Dark steel uses a metallic response with roughness .34, brighter edges .27; vermilion cloth and charcoal trousers are rough nonmetals. Preserve exported standard materials instead of replacing them with the old photo/toon conversion. Fine patterned wear and a painted surface atlas are not delivered. Sleeve quilting is explicit geometry.

An initial whole-character preview exposed jacket/plate intersections. The final candidate reduces the hidden jacket volume and enlarges overlapping shoulder plates. The final fresh import visually matches that corrected source. The result is a stylized authored model; it does not establish the concept's richer illustrated finish or runtime acceptance.

## Loader and animation contract

`createSoldierModel(THREE, scene)` immediately returns a mutable object and optionally adds its `root` to `scene`. Await `ready`, which resolves the same populated object. It exposes:

- `root`, `model`, `mixer`, `clips.idle`, `clips.walk`.
- `bones`: all native bone names. The 14 principal names are `Body`, `Head`, `UpperArm.r/l`, `LowerArm.r/l`, `Hand.r/l`, `UpperLeg.r/l`, `LowerLeg.r/l`, `Foot.r/l`.
- `rest[name]`: cloned native `position`, `quaternion`, `scale`, suitable for animation/IK resets.
- `sword`, `buckler`: native rigid equipment nodes. They inherit complete final hand transforms and must not receive the old position-only equipment copy.
- `sockets.rightGrip`, `swordBase`, `swordTip`, `bucklerGrip`, `leftPalm`: native loaded attachment nodes.
- `limbs.head/rightArm/leftArm/rightLeg/leftLeg`: separate skinned geometry groups.
- `caps` with the same five zone keys: hidden authored dark cut interiors, available for presentation-controlled visibility.
- `limbBranches`: canonical principal branch plus child bones and cloned rest scales for compatibility with the previous actor structure.

The rest pose has bent guard elbows. Runtime joint positions in metres:

| Joint | X | Y | Z |
| --- | ---: | ---: | ---: |
| Right shoulder | -.245 | 1.46 | 0 |
| Right elbow | -.40 | 1.225 | .055 |
| Right wrist | -.40 | 1.25 | .32 |
| Left shoulder | .245 | 1.46 | 0 |
| Left elbow | .40 | 1.225 | .055 |
| Left wrist | .235 | 1.25 | .32 |
| Sword grip | -.40 | 1.285 | .344 |
| Sword base | -.40 | 1.395 | .344 |
| Sword tip | -.40 | 2.195 | .344 |
| Left palm | .235 | 1.29 | .355 |

The sword node origin is its grip; blade direction is local +Y. Buckler faces forward +Z in the reference guard. Native bone local +Y points down its head-to-tail axis before export; use world-space endpoints and rest quaternions for IK rather than assuming Euler axes. Four three-segment fingers plus two thumb bones per hand permit opening the default modeled grasp. Names are `Finger1_1.r` through `Finger4_3.r`, `Thumb1.r`, `Thumb2.r`, and equivalent `.l` names.

`idle` is restrained breathing; `walk` is modest leg motion. The presenter owns attack timing, planted guard/crouch, surrender, and IK. Authored clips do not provide the eight action sequences. Hide old soldier fallback body, sleeves, tabard and equipment after successful load. Keep geometry at native scale 1.

For limb loss, the groups allow hiding an intact limb without collapsing its skin with bone scale. Cap placement is prepared at the corresponding principal branch origin. Actual detached-pose capture, dropped equipment, cap visibility and living surrender remain integration responsibilities. No claim is made that merely exposing these groups establishes reference-08 behavior.

## Checks and limits

- `node --check src/soldier-model.js` passed.
- Blender export completed with exit code 0. GLB JSON inspection confirmed both clips, equipment/socket names, cap metadata, ten materials, file size and triangle count.
- A fresh Blender process imported the GLB successfully, reported 42 bones and expected socket locations, and rendered the imported asset. Source and imported full-character previews were visually inspected.
- Bone display Icosphere generated by Blender's importer is hidden display geometry, not an exported soldier mesh; exclude it from imported-scene bounds queries.
- No new test harness or runtime instrumentation was added. Normal-browser loading, shared scene lighting, action deformation and paired combat were handed to the owning presentation worker and were not claimed as passed here.
- Render/export jobs are finished. No task-owned background job remains.
