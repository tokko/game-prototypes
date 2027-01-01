# Ocean Farming surface maps

The six employee models in `crew/` use MPFB HM08 body and face geometry. See the [crew recipe](../reference/crew-mpfb/RECIPE.md) for the private build inputs and retained motion rig. The PNG portraits come from the locked MOSS sheets. The Amber study is historical. Keep source and distribution review separate from visual acceptance.

Codex ImageGen supplied the overhead, evenly lit albedo sources. The sand prompt specified pale beige quartz sand with tiny shell flecks. The rock prompt specified weathered coastal granite with buff feldspar, thin fissures, and faint olive lichen. The square sources were blended across opposite edges and resized in linear light.

The normal and roughness maps follow local detail in the albedo and incorporate fine procedural detail baked on a UV plane with Blender 5.3.1 Cycles on the CPU. These channels approximate surface relief and roughness for rendering.

Use repeat wrapping. Albedo maps are 512 × 512 sRGB. Normal maps are 512 × 512 linear with green pointing along positive V. Roughness maps are 256 × 256 linear grayscale, with the same value in every color channel. Both materials are dielectrics with metalness set to zero.

The supply crate uses a Codex ImageGen cutout of a weathered olive case with an orange lid. Pixal3D generated the mesh and surface maps. Blender leveled the base for the game. The GLB contains the UVs, albedo, normal, and packed occlusion, roughness, and metalness textures.

The passing whale is built by `createWhale` in [reef.js](../reef.js). Interpolated cross-sections form a round body, with separate fin shapes, mottled vertex colors, and a lighter underside. A vertex shader bends the tail more than the body. The slow, shallow arc in `createReef` gives it the calm pass.

The coastal tree atlas uses a Codex ImageGen sheet of four isolated North Atlantic evergreen silhouettes in flat overcast light. The four alpha cutouts share one WebP. The renderer colors the trees with the same day and dusk values as the coast and includes them in the bay reflections.

The kelp material uses a Codex ImageGen sheet of four isolated, backlit marine kelp blades in amber, olive, and brown. A transparent WebP atlas follows the animated blade meshes, with procedural blades available during loading.

Harvestable wild kelp and the shallow crop use modeled stipes and curled ribbons with the same atlas. The ribbon edges come from mesh geometry, with translucency approximated in the shader. The bed and rack are constructed from textured, batched meshes. Fresh and cured kelp use separate geometry and surface finishes.

`kelp-harvest.glb` uses a full MakeHuman/MPFB body rig authored with its camera at the eye midpoint. The game export carries the animated sleeves, gloves and harvested kelp in that camera's coordinates. The glove mesh is Margaret Toigo's CC0 [Toigo Long Gloves](https://static.makehumancommunity.org/assets/assetpacks/gloves01.html), fitted and weighted to the MPFB body.

The catch material uses a Codex ImageGen atlas of orthographic wet, cleaned, grilled, and mottled perch specimens. The texture describes the flanks of the live 3D fish meshes. The renderer combines it with procedural dorsal and belly tones, scale relief, roughness, and separate fin geometry.

The day and dusk sky textures use Poly Haven's CC0 [Kloppenheim 05 Pure Sky](https://polyhaven.com/a/kloppenheim_05_puresky) and [Qwantani Sunset Pure Sky](https://polyhaven.com/a/qwantani_sunset_puresky) panoramas. The 2K equirectangular WebPs compress the HDR range and remove the photographed sun. The same runtime sun casts shadows, draws the disk, and sets the direction of the water glints.

`caustic-focus.webp` is a seamless linear light-density texture. A CPU bake splatted a grid of rays through overlapping directional waves, then filtered the accumulated light. Two scrolling projections use this texture in the water ceiling and on the upper surfaces of underwater objects.

`reef-coral.glb` is the foreground granite ledge. Trellis2 generated the mesh and surface maps from a Codex ImageGen study of branching cold-water corals, sponges, and kelp. The game asset uses the source UVs and 14,488 triangles. Its baked normal and occlusion maps retain linear color, and the surface is nonmetallic.

`leviathan.glb` is the offshore predator generated with Trellis2 from a Codex ImageGen concept. The processed 18,000-triangle asset points along positive X. Its tail bends in the vertex shader as it crosses the drop-off, and the encounter uses the same path and sighting rules as the procedural model.

`camp-prep-bench.glb` uses Pixal3D geometry and surface maps from a Codex ImageGen study of salt-worn planks. The processed 11,000-triangle mesh has a leveled work surface and supports the existing removable cutting board during fish preparation.

`prep-grip.glb` and `prep-brace-left.glb` use posed MakeHuman/MPFB forearms with modeled canvas cuffs. The right wrist and knife move together through the preparation stroke. Both models reference the same baked surface textures. The worktop uses a Codex ImageGen albedo of salt-worn Douglas fir, with normal and roughness maps derived from its grain.

`meal-grip-pair.glb` uses posed MakeHuman/MPFB hands fitted to the dinner plate profile. It shares the preparation gloves’ baked color and normal maps. The game places the sleeves at the exported wrist positions.

`oyster-diver.glb` uses the CC0 MakeHuman body, skin and eyes. Blender fits, reduces and weights the meshes. The bright orange swimwear adapts Elvaerwyn’s CC-BY All Tied Up Bikini with a reduced mesh, reshaped cups and higher hip ties fitted to the revised body. The game attaches the mask and crop bag to the rig on shift. [MakeHuman asset license](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md) · [MakeHuman swimwear pack and attribution](https://static.makehumancommunity.org/assets/assetpacks/underwear03.html)

The [Moss turnaround](../reference/oyster-diver-turnaround/Turnaround.png) guided a new skinned hair mesh with a strand atlas and three animated shape keys. The [current Blender file](../reference/oyster-diver-turnaround/Oyster-Diver-Cove.blend) includes the four actions, guide curves and packed materials. The [material notes](../reference/oyster-diver-turnaround/Notes.md) describe the UV layouts and texture channels. [Earlier and current hair](../reference/oyster-diver-turnaround/Before-After.jpg) · [Game model](../reference/oyster-diver-turnaround/Game-Turnaround.jpg)

The [six Moss stills](../reference/oyster-diver-moss/Moss-Stills.jpg) guided [six MiniMax H3 clips](../reference/oyster-diver-moss/). MediaPipe Pose tracked body joints at 24 fps. The front and side views of walking and swimming are independent takes aligned by stride and stroke phase. The [Blender file](../reference/oyster-diver-moss/Oyster-Diver.blend) contains the retargeted 30 fps actions on the existing rig, with foot contact corrections and an authored finger grip. The game loops `Idle`, `Walk` and `Swim`, plays `Collect` once per stop, and controls travel, dive angle and timing. The [side-by-side video](../reference/oyster-diver-moss/Moss-to-Game.mp4) shows the Three.js rig at reference speed. The [first motion study](../reference/oyster-diver-motion/) is archived separately.

`long-fin.glb` uses TRELLIS2 geometry and baked surfaces from the ImageGen long-fin study. `reserve-bottle.glb` uses Pixal3D geometry and baked surfaces from the ImageGen reserve-cylinder study. Both retain their generated UVs and use resized texture maps. The game positions them against the bench top and loads them after the gear bench unlocks.

`work-skiff-outboard.glb` uses a TripoSG mesh generated from the ImageGen engine study. Blender decimates the mesh, fits it to the stern, and derives painted surface color from the source image. Two materials distinguish the cast case from the lower unit.

`dulse-fronds.webp` is a Codex ImageGen alpha atlas of four red dulse fronds, trimmed and packed into four cells. The wild crop, grow ropes and drying rack use the same silhouettes at different angles and scales.

`oyster-lift.glb` uses the full MPFB head-camera rig and Toigo’s CC0 long gloves from the kelp harvest. Blender solves both forearm poses and bakes the tray anchor with the lift animation. The game attaches the wire tray and four shell meshes to that anchor.

`swordfish-profile.glb` uses a cross-section mesh fitted in Blender to the Codex ImageGen swordfish profile. The UVs project that study onto the flank and fins. The game bends the tail during swimming.

`reef-garden.webp` is a Codex ImageGen alpha atlas of sea fans, orange soft corals, staghorns and violet cauliflower corals. The game bends the fronds around each stem and mixes them with branching meshes and plate corals. `reef-stone.webp` is a Codex ImageGen study of encrusting growth on limestone, projected across the reef banks on three axes. The reference photographs guided the composition and colours.

The filleting animation uses [a first-person H3 take](../reference/fillet-source.mp4) generated from [frame 34](../reference/34-fillet.jpg). The preview is 576 × 320, 107 frames at 24 fps. Forward and backward Lucas–Kanade optical flow tracked small patches around the knife handle, glove and bracing hand. The right cuff leaves the image, so the handle supplies the late blade travel and the grip angle is bridged over the occlusion. [The motion samples](../fillet-motion.js) retain the short strokes, hand shift and return lift. The Three.js rig maps them onto the board and fixes the blade contact point, clamping the first cuts near the gill and giving the final lift more time. The finger poses are fixed. The forearm alignment and separation of the fillet are solved in the game.
