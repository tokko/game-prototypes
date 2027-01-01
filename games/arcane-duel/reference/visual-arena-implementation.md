# Observatory candidate

Native Astra senior author, 2026-11-24. Authoring route: editable Three.js geometry and deterministic Canvas material painting in `src/observatory.js`, as explicitly permitted by the arena assignment. No Blender conversion or third-party asset is needed for this route.

Brief: reference 05 and the common setting visually inspected in all eight concepts. Keep a level indigo slate duelling surface at y=0, radius eight metres, with quiet gold astronomy inlay. A grounded bronze astrolabe frames the left, a telescope on a level tripod and ruined ribbed dome frame the right. Broken bevelled sandstone bays and low balustrades extend around the arena; distant ridges, clouds and a small castle supply depth without another traversable world.

Interface agreed with presentation owner: synchronous `createObservatory(scene)` returns its scenery group. Presentation supplies camera, lights and fog. Starting camera approximately (2.2,2.4,8.2), looking at (0,1.1,0.5), 40-degree vertical FOV. All large fixtures remain outside the gameplay radius; geometry has no simulation/collision effects. Astrolabe support remains level and only the rings tilt. Dome columns support the ribs. Telescope has three grounded feet and a separately aimed tube.

Components are authored here, not derived from downloaded artwork. Concept images guide silhouette, color and composition; their pixels are not shipped as textures. Existing KayKit doorways are not used: their coarse complete doorway silhouettes do not supply the thin broken Gothic bays in the reference. Texture painting, meshes and layout remain editable in the module.

## Delivered candidate and evidence

Current/best editable source: `src/observatory.js`. `createObservatory(scene)` is integrated by the presentation owner in the normal entry, `http://127.0.0.1:8765/`. There is no downloaded texture, GLB, Blender dependency, asynchronous load, or separate generated source to preserve. Geometry, deterministic material paintings and assembly positions are all editable in this module.

Delivered forms:

- Narrow-jointed bevelled indigo slate tiles on the existing octagonal footprint. Paving top is y=-0.0015 m, effectively flush with the y=0 simulation plane. Astronomy is a separate transparent, weathered 2048-pixel surface mask at y=0.004 m; it adds no raised tube geometry.
- Seven complete/broken Gothic bays, sixteen low broken balustrade sections, selected rubble/leaf/flower clusters and ivy. Static fixtures lie outside the eight-metre playable radius.
- Level astrolabe pedestal at (-8.9,0,-6.3), nested tilted flat bronze bands with exposed gold edges, rivets and a central globe. Pedestal front carries a sun relief; support does not tilt with the rings.
- Ribbed dome at (4.7,0,-11), with a supported annex plinth and incomplete masonry drum. Telescope at (3.6,0,-10.5) has three level grounded feet, braces, pivot, tapered tube, collars, dark lens and eyepiece. Tube aim is independent of tripod orientation.
- Painted cobalt/apricot sky, three irregular low-contrast distant ridges and a small castle on its own ridge. No distant playable terrain or scene lighting is introduced.

All evidence files below are in `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-visual-arena/`:

| File | Inspection |
| --- | --- |
| `01-first-runtime.png` | First live layout; caught unsupported arch tracery and castle. Presenter camera was on the wrong side and another owner's character was still changing. Superseded. |
| `02-corrected-runtime.png` | Corrected +X shoulder camera, darker slate, attached tracery, supported castle. Right dome was cropped. Superseded. |
| `03-final-opening.png` | Major correction brought the dome to the right edge and reduced star/castle dominance. Telescope still partly cropped. Superseded by 06. |
| `04-circle-right.png`, `05-circle-left.png` | Ordinary D/A input captures. Rotating combat view retains paving, balustrades, broken bays and depth. These precede the final small dome/telescope placement correction. |
| `06-final-opening.png` | Final corrected source, ordinary 1280×720 Edge opening. Left astrolabe, right dome and entire telescope tube fit the frame. |
| `07-final-held.png` | Same source after ordinary C + 1 + 2 inputs. The held-spell state retains both environment landmarks and open space between fighters. |

Verification performed: `node --check games/arcane-duel/src/observatory.js` passed. Headless Edge/Playwright using the existing normal entry reported no page errors during the final opening and held captures. A direct instantiation of the same exported module counted 14 meshes/material batches, 66,880 triangles, and zero nonfinite vertex coordinates. Its slate batch bounds are approximately (-11.918,-0.14,-11.918) to (11.918,-0.0015,11.918). No frame-rate or hardware-budget claim is inferred from the software renderer.

Visual limitations: this candidate is a more sparsely ornamented real-time interpretation than reference 05. The foliage, painted clouds, ridges and castle remain deliberately simple. A dome column partly occludes the telescope's middle and tripod in the opening view, though the lens, tube ends and grounded feet are visible. The camera crops the tops of the large astrolabe and dome, as it crops parts of the concept architecture. These captures establish actual runtime appearance, not human acceptance or completion of other owners' character/effect work.

Working state: one major shape/material correction and the coordinator-authorized final minor dome/telescope placement correction are complete. No render job or authoring process remains active. Production module and receipt are the only files changed by this owner. Human visual acceptance remains pending.
