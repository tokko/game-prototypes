# Kyra Zorantis

## Identity and wardrobe

Kyra is the adult viewpoint character of The First Expedition and a former Guardswoman and mercenary. Her distinctive plum hair appears in a long plait in her traveling kit and under a mauve bonnet in the café disguise. Her existing outfit design supplies the indigo and magenta palette, gold edging and diamond gorget. The author's low-cut sweetheart corset and full bust remain the fitting target. Pre-awakening eye color is unspecified in the manuscript research. The muted violet eyes on the head sheet are an art choice and should read as ordinary eyes.

Sources are the project research under [cast](../../../reference/research/cast.md) and [people](../../../reference/research/people.md), the [original turnaround](../turnarounds/01-kyra.png) and the author's neckline direction recorded in [WORKING.md](../../WORKING.md).

The author approved Kyra’s face and body proportions for this pass with one correction: increase bust volume by 25% relative to the body reference fit. The face is locked as reference for the later face stage.

## Technical target

- Deliver into the existing Three.js/WebGL prototype as a Blender master and skinned GLB. The authored rig can change internally if the exported gameplay attachment points and motion contract remain compatible with the player. Preserve the existing sword, sidearm, disguise, coat and braid controls.
- Judge the playable third-person camera first, with a matching close camera for face, wrist, neck and garment inspection. Check the character in Crown daylight and cool cave or night lighting.
- Begin with an MPFB/MakeHuman base mesh, fitted using matched-scale front and side body sheets. Map it to the existing game skeleton, or retarget to it before the body is reviewed. Use a neutral A-pose for rest fit and prove idle, locomotion and a raised-arm stress pose in WebGL.
- Build the face from matched landmarks after body acceptance. Use Blender curves or skinned hair cards for the swept hairline and exposed braid shape. Pattern and fit clothing around the supported corset shape. Keep solid gear separate and check clearance over bent limbs. Paint and bake the UVs for the game master.
- Treat the current 66 exported bones and 13 actions as the runtime baseline. The current traveling outfit is 34,740 triangles across 40 GLB material primitives with the sword stowed. Use about 45,000 visible triangles as an initial whole-character working budget. Confirm material slots, weights and rendering cost in the engine before setting a production cap.
- Use MPFB and original project meshes, materials and paint for the prototype. Clear any outside asset rights before incorporating it.

## Review order

Review the face and body references together first. The fitted skinned body is the next WebGL checkpoint. Face, hair, garments and kit follow on that locked body. Use the existing independent category review and keep the strongest candidate archived separately from the latest. Prove Kyra before applying the method to supporting characters.
