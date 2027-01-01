# WP-002 heroine candidate

Authored 2026-11-24 by the human-selected native Astra senior asset owner. Scripted Blender 5.2.0 CPU route; no GPU job or shared interactive Blender session used. Candidate is reviewable, not human accepted.

## Brief and source

Reference 05 is primary, with 01 confirming the costume from behind: fitted plum torso, bare shoulders and upper thighs, near-black fitted armor with gold edges, black chin-length bob with a broad white front lock, and broad split purple/gold tails toward the calves. Existing Quaternius adult anatomical proportions, joint topology, skin weights and names are retained. The renderer's existing `createHeroModel` API and external UAL clips remain the consumer contract.

Starting source: `assets/hero/base/Superhero_Female_FullBody.gltf`, covered by the retained `assets/hero/LICENSE-base.txt` CC0 license. Original source downloads and Ranger/long-hair files remain untouched. The candidate no longer displays the Ranger outfit or long hair. Face/eye/eyebrow maps come from that licensed base; fitted clothing, trim, boots, solid hair locks, robe geometry and its 2048px painted ornament atlas are authored derivatives. No additional third-party source was introduced.

## Delivery

- Runtime: `assets/visual-hero/arcane-heroine.glb` (approximately 5.97 MB), with maps embedded.
- Editable packed source: `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-hero/arcane-heroine.blend` (approximately 4.80 MB).
- Reproducible authoring operations: `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-hero/author.py`.
- Matching neutral CPU previews: `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-hero/front.png` and `back.png`.
- Standalone authored cloth atlas: `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-hero/plum-gold-atlas.png`, also packed in source/export.

One original-compatible armature drives skin, clothing, boots and hair. Six additional robe bones form two three-bone chains parented to pelvis. The tail-only four-second loop layers onto existing action clips. Blender's sampled export also contains constant body tracks; the loader explicitly selects only `robe_*` tracks for this secondary loop so it cannot dilute the UAL body pose.

Fitted garments derive their surface curvature and weights from the anatomical base; exposed skin has its own material, removing the previous black underwear marks from the shoulders/thighs. Metal keeps a Standard metallic response; skin, cloth and hair use the existing Toon treatment with original maps/colors preserved. Broad robe ornament is a real UV texture. Solid bob locks are head-skinned, with an ivory forelock sized for medium-range readability. The loader's longsword now has a tapered diamond blade, curved guard and pommel.

## Integration seam

`createHeroModel` retains `root`, `ready`, `mixer`, `clips`, `bones`, `limbBranches`, `parts`, `setPose` and the 1.85m grounded +Z-forward convention. `bones` now exposes the complete bone map. `poseBones(name)` returns the one shared rig's matching bone. Existing left palm, sword, pistol and holster parts remain; right palm and muzzle are added. Sword/pistol keep a fixed local grip transform instead of `setPose` re-aiming them every frame. Limb/equipment visibility gating remains. Mixer actions additionally forward `time` and `setEffectiveTimeScale` for presenter-owned phase synchronization.

## Verification and limitations

Actual checks performed: Blender author/export exited successfully; both full-figure CPU renders inspected; a fresh Blender process imported the exported GLB; `node --check src/hero-model.js` passed. Fresh export contains one skin/armature, 71 bones, 66 visible skinned mesh objects and 55,812 triangles. Required head/pelvis/hand/thigh/calf/foot bone names are present. Embedded image dimensions include the 2048px ornament atlas, 2048px source face/hair maps and 256px eyes. Rest bounds before loader normalization: X -0.840 to 0.840m, Y -0.162 to 0.432m, Z -0.0174 to 1.7959m in Blender. Loader grounds and scales the complete figure to 1.85m.

Neutral renders establish the new costume/hair/tail silhouette. They do not establish runtime casting, sword contact, finger grasp, turning deformation or all eight action gates. Those remain the coordinated presenter/browser review. The geometry is deliberately stylized; it does not claim the references' fine face likeness or full engraving detail. Tail motion is restrained baked follow-through, not collision-aware cloth. Existing injury presentation contracts are preserved rather than expanded here.

One major silhouette correction replaced jagged extracted garment boundaries with smoothed surface-projected edges and closed boot toe shapes. A transient boot transform error was corrected before delivery. Current and best source are the paths above. No authoring/render jobs remain active at handoff.

## Authorized final appearance correction

The integrated `wp002-integrated/25-held-spell-verified.png` showed the black bob as a nearly featureless mass and obscured its original far-side white lock. The final bounded correction moves the tapered forelock toward the accepted camera side, adds one discreet silver temple sweep and authors muted plum highlight bands. Hair face winding is corrected for front-sided runtime materials. The fresh rear three-quarter CPU preview shows the accent and hair surface bands. GLB joint names and all joint rest transforms compare exactly equal to the retained pre-correction export; the runtime file is now 6,010,028 bytes and contains 67 visible meshes. Pre-correction source/export are retained alongside the current source as `arcane-heroine-before-hair.blend` and `.glb`.

The coordinator separately authorized the presentation owner's concrete weapon-construction findings: blade triangle winding is reversed outward, and the fixed sword grip is shifted by 0.09m along hand-local Y plus 0.10m along blade-local Y so the grip midpoint lies at the knuckles. `node --check` passed after this targeted loader correction. No pose, camera or gameplay logic changed here.

Final actual runtime views inspected: `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-browser/wp002-held-final.png` and `wp002-parry-final.png`. The silver near-side lock and broad dark-plum highlight bands now remain visible in the accepted rear three-quarter composition; the previous solid black mass is resolved. The parry frame shows an outward-facing blade. Hair is still a simplified stylized interpretation, and the camera continues to obscure most facial profile. These captures support this bounded correction, not acceptance of the full eight-state visual target.

## Hero detached-part contract

Separate WP-002 functional completion adds authored hidden counterparts for `head`, `leftArm`, `rightArm`, `leftLeg`, `rightLeg`, exposed as `model.limbs[zone]`. Each contains a plane-cut anatomical source subset, its matching existing hair or costume pieces, and a restrained cut-surface disk. They retain the same original skin weights and shared armature. No second skeleton or change to active body topology was introduced. All counterpart groups live beneath the permanently invisible `HeroDetachedCounterparts` parent, so ordinary animation renders only the existing figure.

`model.caps[zone]` exposes five separately skinned stump disks. Their weights bind to the intact branch parent: neck for head, clavicle for arms, pelvis for legs. They therefore remain at the stump when the original limb root collapses. The loader's existing `setPose` still performs active-skin branch shrink; the presenter's usual limb-group branch is not its replacement for this model.

The presenter adapter is `model.withDetachedPose(zone, () => bakeDetachedPart(part, equipment))`, falling back to its existing soldier bake when that method is absent. The synchronous method temporarily restores only the requested branch scale, updates world matrices, returns the snapshot callback's result, then restores the exact prior scale in `finally`. The existing snapshot can thus bake an anatomically sized posed counterpart after active-skin collapse. Presenter visibility handling must leave the hidden counterpart hierarchy hidden; the presentation owner installed that guard and wrapper.

Checks performed: successful Blender author/export; normal rear neutral preview remains unchanged; exported node inspection confirms all five counterpart mappings and detached cut disks plus five stump caps, one skin and the unchanged 71-joint rig. Source inspection confirms stump-cap weights target intact parent bones. JavaScript syntax passes. Full normal-input hero severance event capture remains the owning browser pass; the authoring evidence does not claim it occurred.
