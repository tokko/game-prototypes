# Kyra | skinned fitting body

This is the body checkpoint for the Three.js prototype. The author approved the proportions and identity sheets and asked for a 25% increase in bust volume. Visual approval of this 3D body is pending. The clay head and blank eye inserts are placeholders for fitting. The slate material covers the continuous fitted surface from the collar to the wrists and ankles. Hair, likeness, corset support, garments, props and secondary motion belong to later passes.

Open [kyra-base.blend](kyra-base.blend) for the editable master. The saved armature is in A-rest with no action assigned. Select `KyraRig` and use the Dope Sheet action editor to inspect Idle, Walk or Raise. On `KyraFit`, the shape key `Local bust volume +25%` is saved at 1. Set it to 0 to see the matched sheet baseline. The GLB contains the approved adjustment baked at 1.

## Fit and measurement

Built from the MPFB 2.0.17 MakeHuman hm08 mesh in Blender 5.3.1 with the detailed joint helpers, native UVs and standard deformation weights. [brief.json](brief.json) contains the macro and modifier inputs. The 13,380 body vertices retain the MPFB indexing. The body, neck and head share one continuous topology. The suit bridges the anatomical folds at the centre front and seat. These are geometric fit surfaces with two opaque materials, without a separate simulated garment.

The front and profile panels of [bodysuit.png](../../kyra/bodysuit.png) provided section limits. I used 2 mm per image pixel, the floor at row 890, the front centre at column 404.5 and the profile ankle axis at column 873. I placed the bare crown at 1.700 m, allowing about 22 mm for the silhouette of the hair. I averaged asymmetric widths, estimated obscured contours at the inner arms, chest, hips and feet, and aligned the shoulder, elbow, wrist, hip, knee and ankle pivots separately. The [head reference](../../kyra/head-fit.png) is reserved for the identity pass. It did not supply facial landmarks for this body.

[fit.py](fit.py) stores the measured section controls and the smooth interpolation between them. The table compares selected A-rest dimensions in millimetres. Width excludes the arms. Anterior and posterior offsets use the ankle axis. Reference values are estimates from the drawing.

| Landmark | Sheet | Matched mesh | Adjusted mesh |
|---|---:|---:|---:|
| Anterior bust offset at 1,290 mm | 190 | 191 | 198 |
| Chest width at 1,290 mm | 250 | 248 | 258 |
| Waist width at 1,135 mm | 170 | 170 | 170 |
| Waist front / back offsets at 1,135 mm | 151 / 17 | 150 / 17 | 150 / 17 |
| Hip width at 940 mm | 342 | 344 | 344 |
| Maximum thigh envelope at 820 mm | 384 | 382 | 382 |
| Knee envelope at 540 mm | 330 | 330 | 330 |
| Calf envelope at 380 mm | 406 | 406 | 406 |

### Local volume

The chosen metric is the combined volume between the anterior suit panels and a common reconstructed chest wall. This is a geometric proxy. Two illustrated views do not identify tissue boundaries or an absolute anatomical volume.

1. Construct a smooth sternum profile in the matched mesh using the upper abdomen and upper chest as anchors. Add a quadratic lateral recession of 42 mm at 112 mm from centre. Fade the wall smoothly outside 1.190 to 1.374 m in height and 140 mm either side of the centreline. Exclude arm influence and posterior vertices.
2. Use the same triangle winding and diagonal for every state. Sum signed tetrahedral volumes `dot(a, cross(b, c)) / 6` over the affected faces and subtract the integral for the reconstructed chest wall. Unchanged boundaries cancel, so the difference accounts for a closed local volume. The measurement combines both sides.
3. Expand about the paired centres laterally, vertically and anteriorly. Smooth the displacements over the original topology. Solve for a scalar by bisection until the volume ratio is 1.25. Only the local panel vertices move. The largest displacement is 10.70 mm.

The editable mesh measures **1,130.82 cm³ at the sheet fit and 1,413.53 cm³ after the adjustment**, a gain of 282.71 cm³ or 25.00%. See [measurement.json](measurement.json) for the unrounded values. This is the recalibrated baseline after smoothing the suit against the reference profile. The earlier preview used a different fabric envelope.

The fitted body positions in the GLB and the saved shape key matched exactly after axis conversion. Reintegrating the 840 affected triangles from the GLB with the same proxy wall and matching reference vertices gave a ratio of 1.24999997.

## Rig and playback

The export has 66 named bones with the same parent tree as the existing gameplay GLB, four or fewer normalized influences per vertex, 28,004 triangles, four material primitives and two opaque materials. The three skinned objects are the fitted body and two clay eye inserts. Units are metres with Y up, forward along −Z and the floor at Y = 0. Gameplay R is +X. The new joint centres and relaxed A-rest alter bind offsets. Existing hard-coded IK lengths, equipment offsets and the remaining actions need retargeting at integration. The study has no outfit or prop nodes and cannot replace the complete playable Kyra yet.

The existing paired mantle and upper-arm sockets move together with the shoulder girdle. The mantle carries an intermediate rotation over the collar and deltoid while the upper arm continues through the reach. The gameplay hierarchy is preserved without introducing a new clavicle parent. The knee uses the existing patella and fold controls. Each hand retains all fifteen digit bones. The braid and hem chains remain available for the components that will use them.

| Clip | Playback |
|---|---|
| Idle | 4.0 s loop with a small breath and weight shift |
| Walk | 1.0 s in place, loop once per 1.094 m toward −Z. At phase 0 the R heel lands. The opposite foot follows half a cycle later. |
| Raise | 2.0 s once, clamp at the end. R upper arm reaches 149.15° from down at 1.4 s and holds. The highest point is 1.918 m. |

## Rebuild and checks

From this directory use the user profile with MPFB enabled for creation. The builder requires a fresh destination and refuses to replace an existing GLB, master or measurement file. It writes the new master and measurement into a child `source` directory. Keep manual sculpt edits in their own master.

```powershell
$blender = 'C:/blender/blender-5.3.1-windows-x64/blender.exe'
$dest = Join-Path $env:TEMP ('kyra-fit-' + [guid]::NewGuid())
& $blender -b --python-exit-code 1 -P build.py -- $dest
python verify.py (Join-Path $dest 'kyra-base.glb')
& $blender -b --factory-startup (Join-Path $dest 'source/kyra-base.blend') --python-exit-code 1 -P check_body.py
```

[verify.py](verify.py) uses the local Python installation with NumPy and SciPy. It reads the actual GLB skin, inverse bind matrices and sampled animations, and compares the joint tree against the installed gameplay GLB. The maximum measured bind error was 0.00014 mm. Both looping clips returned to the starting mesh exactly at their endpoint samples. The held reach changed by less than 0.008 mm between 1.4 and 2.0 s.

The walk uses two-link leg solves, the evaluated sole shape for the height of each rolling contact and 30 Hz animation keys. Sampling the exported transforms at 120 Hz with normalized quaternion interpolation gave a worst absolute sole displacement from the floor of 0.47 mm during the 56% stance interval. During the flat portion, phases 0.134 to 0.366, peak-to-peak drift after subtracting 1.094 m per cycle was 0.04 mm fore/aft and 0.18 mm laterally. The swing sole rose by up to 67.4 mm. This check covers the authored walk on a flat floor. It does not cover transitions, uneven ground, interactive IK or gameplay equipment.

[check_body.py](check_body.py) found zero overlapping pairs of non-neighbor body polygons in 214 Blender evaluations. These included the A-rest and every integer frame of Idle (121), Walk (31) and Raise (61), including endpoints. This test excludes the separate eye inserts and adjacent polygons that share a vertex. The initial comparison files remain together in `preview/` for recovery.
