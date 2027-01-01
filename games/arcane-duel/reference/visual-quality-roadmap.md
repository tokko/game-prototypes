# Arcane Duel: visual quality roadmap

Astra High review, 2026-11-24. This report provides review and instructions. It supplements [the previous screenshot review](development-visual-review.md) and [visual specification](../visual-spec.md). No implementation was performed.

## Decision

The current renderer remains substantially below the appearance and character quality of the eight concepts. Reaching that target requires authored character surfaces and silhouettes, action-specific animation, and a composed observatory environment. These are the priorities for the next visual pass.

Keep Three.js, the existing simulation, event/state contracts, controls, and licensed source assets. Replace the visible elements that cannot carry the design. Build **reference 05, held spell at medium range, as the first high-fidelity playable slice**, then solve paired melee contact and extend to the other actions. This report proposes the work and its order. Implementation remains outside the present review task.

Use the references as illustrated art direction. Preserve their consistent identity, proportions, silhouette, color relationships, material distinctions, staged actions, and information hierarchy. Resolve inconsistencies in small ornament and anatomy into a coherent model, and show actual control bindings. Acceptance should judge a convincing real-time interpretation of that shared design.

## Evidence inspected

All original images were visually inspected again: [01 parry](01-matched-line-parry.png), [02 riposte](02-riposte-window.png), [03 ward](03-recovery-ward.png), [04 cantrip](04-cantrip-interrupt.png), [05 held combo](05-held-spell-combo.png), [06 interception](06-counterspell-intercept.png), [07 pistol](07-off-hand-pistol.png), and [08 surrender](08-surrender-after-injury.png).

Current normal Edge captures, inspected directly:

- `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-browser/roadmap-current/22-arena-verified.png`
- `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-browser/roadmap-current/23-cantrip-verified.png`
- `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-browser/roadmap-current/24-ward-verified.png`
- `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-browser/roadmap-current/25-held-spell-verified.png`
- `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-browser/roadmap-current/26-pistol-verified.png`
- `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-browser/roadmap-current/27-riposte-verified.png`

The bilateral soldier repair, tighter framing, visible combo text, spent pistol circle, and anatomical aim cue are present. The arm/weapon poses, plain angular shield, orbiting-ball effect, thin photo-textured soldier, abbreviated heroine costume, pale terrain, and simplified scenery remain visibly unlike the targets. Event filenames do not establish that the exact contact frame was captured.

The coordinator reports normal-input guard, ward absorption, combo hold/release, pistol reload, and riposte prompt/command checks passed. Those are separate mechanical evidence. No matched-blade contact, clearly deflected opening, ward-impact instant, interrupted enemy pose, opposing-projectile intercept, muzzle flash/smoke, or living injured surrender is conclusively shown here. Current limb-sever and terminal-pose source exists, but these captures do not visually verify it.

## Why the current result looks this way

Line numbers below refer to the source inspected for this report. Use the named symbols to locate the same code after edits.

| Visible gap | Owning source and diagnosis |
| --- | --- |
| Ranger silhouette obscures the arcane-knight design | `src/hero-model.js:3–12` loads the superhero female base, four Ranger parts, and `Hair_Long`. `decorateMaterials`, lines 161–175, multiplies existing textures by tints. A tint cannot remove unwanted straps/underlayers, reshape a bodice, expose shoulders, or create gold engraving. |
| Tiny forelock, narrow tails, bulky primitive bracers | `addRobeTails`, lines 45–79, builds two narrow flat polygons. `addArmor`, lines 82–110, adds spheres, boxes, and open cylinders. `addWhiteForelock`, lines 112–120, adds one small capsule. These accents leave the underlying costume unchanged. The rigid pelvis-parented tails lack the width and deformation of the target cloth. |
| Weak and inconsistent material identity | `makeToonMaterial`, lines 27–34, retains only color map/transparency settings. `presentation.js:398–405` similarly converts soldier materials to toon plus the original photo map. One shared ramp (`toonGradient`, lines 12–23) is applied broadly. Steel, cloth, skin, stone, and gold do not receive distinct surface responses. |
| Soldier is present but does not perform a convincing sword fight | `attachEnemyModel`, lines 387–442, loads only idle/walk clips. `setActor`, lines 909–945, blends those and adds small rotations to three right-arm bones for slash. This cannot supply deliberate high/left/right anticipation, weight transfer, braced defense, or a full deflected recovery. |
| Ward pose is a sword-block pose | `setActor`, lines 877–883, selects `block` for both `blockHeld` and `wardActive`. `makeClips` selects `Sword_Block`. `hero-model.js:281` sets `handOpen` user data without posing fingers or the arm. `updateWard`, lines 1001–1007, positions the surface from the actor root. |
| Held spell looks beside the face | `updateHeldSpell`, lines 1010–1025, already uses `parts.leftPalm.getWorldPosition`. Retain that attachment and correct the casting pose and palm-local effect offset. The photographed state hides the supporting hand behind the effect/head. |
| Weapon direction and grasp do not form one authored action | `hero-model.js:293–307` overwrites weapon quaternions using actor facing and hand inverse rotation. The weapon is hand-parented, but can rotate independently of the authored wrist/grip. Enemy equipment copies hand position at `presentation.js:923–934`, before the later arm rotations, and does not inherit the complete hand transform. |
| Correct action name, weak phase correspondence | Hero selection/blending at `presentation.js:877–902` plays generic clips at mixer speed, with a fixed 0.12-second fade. It does not map authored anticipation/contact/recovery keys to the simulation phases. A clip name and a working hit event are insufficient evidence of visible contact. |
| Pale, sparse observatory | `makeArena`, lines 64–198, uses flat discs, tube arches, whole-group-tilted astrolabe, repeated stem/sphere plants, and cone mountains. The astrolabe's base tilts and rises with its ring assembly at lines 141–150. The 240-radius flat ground also fills much of the horizon. Camera settings at 809 and 952–964 compress the scene into a high, narrow-lens view. |
| Generic balls and shards stand in for distinct events | `makeSpellOrb`, lines 738–749. `syncProjectiles`, lines 967–989. And `createParticleEffect`, lines 688–701, use spheres/tori and the same seven-shard burst for many events. Pistol smoke and a muzzle-specific treatment are not supplied by that generic burst. |
| HUD reports state but misses the reference hierarchy | `style.css:23–36` defines rectangular mana/ammunition/help panels. `updateHud`, lines 1114–1123, puts the prompt close to the projected enemy torso, explaining the overlap. `zonePoints`, lines 793–802, uses fixed anatomical offsets. New poses must not visually imply that this existing targeting model changed. |

## Asset decisions

These decisions use the local [hero receipt](hero-asset.md), [soldier receipt](soldier-asset.md), [motion inventory](motion-downloads.md), [prop inventory](prop-downloads.md), and retained runtime license files. The decisions concern the assets already recorded locally.

| Existing material | Decision and reason |
| --- | --- |
| Quaternius female base and matching rig | Keep as the starting topology/rig and motion compatibility base. Reshape the visible face/body where required and repaint skin/underlayers. Retain usable joint loops and weights. It saves rigging work while the visible design is rebuilt. |
| Ranger body/arms/legs/feet | Use as fitting/weight-transfer references only. Replace the visible outfit with bespoke plum bodice, fitted black/gold plates, articulated gauntlets, thigh-high boots, and split tails. Recoloring the Ranger meshes is the wrong remaining investment. |
| `Hair_Long` and capsule forelock | Replace with a deliberately shaped chin-length black bob and a broad white front lock, visible from the gameplay angle. Keep the head attachment. |
| UAL1/UAL2 | Keep licensed in-place locomotion and useful motion foundations. `Sword_Idle`, `Walk_Loop`, `Sword_Regular_A/B/C`, their recovery clips, `Sword_Block`, spell, pistol, hit, and death clips are starting motion. Retarget/correct and bake them to the final rigs, checking the resulting action visually. Custom ward, directional parry/deflection, left-hand pistol, and surrender poses are required. |
| Repaired Fullplate Knight | Keep as a placeholder and proportion/armor reference. Its recorded 446 triangles, 14 joints, photo-derived surface, and limited motion are too coarse for this hero-facing role. Author a new fitted armored exterior with a real closed helmet, vermilion sleeves, articulated plate limbs, and buckler. Bind it to a compatible humanoid rig. |
| Staged KayKit characters | Retain them as unused fallback candidates. Their stylization differs substantially from these adult semi-realistic designs. |
| Staged KayKit doorway/arched wall/weapon props | Reuse only where their silhouette can be reshaped and resurfaced into the chosen sandstone/steel style. The final focal sector still needs authored architectural detail and variation. |
| Staged OpenGameArt flintlock `.blend` | Inspect once in the authoring application as the preferred starting prop. Fit, simplify, UV, and retexture if its outline works. Export is not yet demonstrated in the receipt. If its shape is unsuitable, author the small flintlock directly. Do not begin another asset search loop. |
| Procedural floor, rings, background layout | Keep the octagonal footprint and broad astronomy layout. Replace visible flat surfaces, floating supports, repeated plants, and thin landmark silhouettes as detailed below. |

Preserve the original downloads and their receipts. Author derivatives separately. The local knight note attributes the source armor photo as public domain. Do not describe that small note as proof of rights to unrelated assets.

## Ordered work with observable gates

### 0. Establish the first frame and its composition

Start with reference 05 using existing assets. Establishing the camera and display scale first identifies which details subsequent artwork must support.

Use the existing medium-range held state in the ordinary browser entry. Compose the heroine on the left third, seen from behind her left shoulder. Show torso, both arms/hands, sword and most legs. Put the soldier center-right and leave open travel space between them. The present framing is better than pass 1 but still side-on and steep enough to privilege floor area.

Tune `cameraTarget` and the existing perspective camera together. A vertical FOV around 35–45 degrees is a reasonable starting experiment versus the present 28. Lower the camera toward roughly 2.0–2.4 metres and reduce the large lateral offset until the view clearly reads over the near shoulder. Tune these starting values against the displayed composition. Set final distances so the heroine occupies roughly the left third with a prominent full-body silhouette, the medium-range soldier is clearly smaller, both feet are readable, and the spell lane lies between them. Keep weapon length and simulation range fixed while tuning the camera.

**Pass criteria**

At the actual 1280×720 test size, the hand that will hold the spell is visible against the background, both fighters are distinct, and the floor is subordinate. A circle and approach must keep the opposing weapon and defense exposed at close range. 

**Visible failures**

A pleasing fixed shot that collapses when the fighters close or turn, or a camera that disguises weapon separation by overlap.

### 1. Author the heroine as one designed asset

This serves all eight references, with first acceptance in 05. It depends on frame 0 and the existing rig. The heroine is the largest object in every concept, so costume, hair and coherent anatomy dominate the result.

In Blender or the chosen DCC, fit a bespoke outfit to the existing female base. Use actual curved bodice panels, shoulder-opening edges, layered hip/forearm/boot plates and gold borders. Shape the waist/hip/torso and visible face as coherent semi-realistic anime anatomy, preserving the supplied adult proportions. Use real edge thickness and restrained bevels on armor. Build a slender straight longsword with a coherent grip, guard, blade bevel and point. Replace primitive bracer rings with fitted gauntlets. Model fingers that can form a grasp and a recognizably open palm.

Build the bob as a handful of tapered, curved solid locks with controlled normals and painted highlight shapes. Give the white forelock enough area to survive the gameplay distance. Its width must remain visible against the black hair. Do not depend on many transparent hair cards for the first slice.

Make two broad, shaped cloth panels that fall from the hips toward the calves, with a persistent center split, thickness/double-sided treatment where needed, and a painted gold ornament atlas. Skin each tail to a short three- or four-bone chain. Bake restrained follow-through into the slice's idle/cast clips. Later add simple damped secondary motion only if the baked motions cannot cover turns. Keep the upper cloth constrained at the pelvis and avoid swinging it through the knees. Full runtime cloth simulation is unnecessary for this target.

Paint a base-color atlas for the new design. Define skin, plum cloth, near-black armor, gold and leather as intentional regions. Put engraving in base-color/normal or mask maps. Reserve geometry for silhouette and plate edges. A 2K character atlas is a sensible first delivery size, increasing only where actual close-frame texels demand it. Give topology to face, shoulders, hands and bend silhouettes before tiny buckles. Export matching skin/garment weights on one compatible skeleton where practical. Inspect joint deformation in both the DCC viewport and exported GLB.

**Pass criteria**

At frame-0 size the black bob/white lock, bare shoulders and upper thighs, fitted plum torso, black/gold armor, boots and two ornamented tails all read without labels. Elbows, fingers and knees bend without detached-looking parts or garment penetration in guard, casting and one sword sweep. 

**Visible failures**

A detailed texture on the existing Ranger silhouette, another costume hidden by attachments, or gold lines that disappear at gameplay size.

### 2. Replace the soldier's visible body and equipment

This serves all eight references, especially 01, 02 and 08, and uses the heroine's scale and material direction. The current narrow, photograph-textured silhouette needs substantial volume and articulation to read as a braced armored opponent.

Author a closed steel helmet with a readable visor opening and curved crown, a broad fitted breastplate, segmented arm/leg plates, vermilion padded sleeves and short skirt/tabard, belts, a straight slender sword, and a small convex buckler with rim and boss. Model the armor volumes and texture controlled wear and seams. Let scene lighting produce their highlights. Use a normal humanoid rig compatible with the chosen motion source. Retain enough wrist/finger control to close the sword grip and offer a surrender hand.

For reference 08, prepare the approved detachable limb locations as separate skinned pieces with restrained capped cut surfaces and matching detached pieces. Do not use `bone.scale = .001` plus a generic skin-colored capsule as the final appearance. Preserve current gameplay zones and severing conditions. This is an asset/presentation replacement.

**Pass criteria**

Under the same light as the heroine, the soldier reads as helmeted steel/red cloth at normal range. His chest, elbows, knees, grounded feet and buckler remain distinct. Left/right limbs are complete. A crouch and raised sword do not collapse armor. 

**Visible failures**

Improved shading over the same thin silhouette, or armor that reads through the texture but disappears in silhouette.

### 3. Establish materials and light before fine ornament

This establishes the shared treatment across 01–08. Begin once steps 1 and 2 provide representative finished surfaces, before polishing every texture. The references combine broad cel-like shapes with distinct metal, warm skin, cloth and stone responses.

Keep the WebGL renderer. Use restrained stepped diffuse shading for skin, hair and cloth, with painted shadow/highlight design and subtle normal detail. Use a separate steel/gold material response with broad controlled reflections and roughness variation. `MeshStandardMaterial` on metal alongside toon cloth is the simplest initial technique. Use a small, art-directed environment reflection plus the warm key, with broad restrained highlights. Black plate needs a readable edge/specular shape. Sandstone and slate need lower-frequency texture and roughness, never the character's photo noise.

Preserve required maps when converting materials. Base-color/emissive maps are color data. Normal/roughness/AO are data maps. Existing `MeshToonMaterial` supports normal and AO maps as well as its nearest-filtered gradient, so the existing converter can preserve these maps. See [official toon-material documentation](https://threejs.org/docs/pages/MeshToonMaterial.html). Use AO subtly at joints and plate overlaps. Do not bake strong directional light into every texture. Start without a new custom shader framework. If metal/cloth transitions still visibly clash after this slice, add one local stylized shading variant for these assets, preserving skinning and shadow support.

Rebalance the existing hemisphere/key/exposure in `createPresentation`. Current intensities are 2.1/3.6 and exposure is 1.16. Tune their combined result against the finished surfaces. Reduce fill until the heroine has a deliberate light/shadow shape, use apricot key and violet-blue shadow fill, then tune exposure so skin and stone retain color. Restore cobalt above a peach-cloud horizon and dark indigo slate. Use restrained silhouette accents from geometry/paint first. Do not outline every internal edge. Bloom is optional and reserved for compact emissive effects after these surfaces work.

**Pass criteria**

In one still and a short orbit, steel reflects differently from cloth, gold differs from skin, dark armor retains shape, and the floor stays indigo while sandstone reads warm. 

**Visible failures**

Saturation/exposure fixes that wash out skin, posterize every surface alike, or use glow to conceal coarse geometry.

### 4. Author poses, grips and contact as a coordinated action set

Begin with 05, then build 01/02, 03/04/07, 06 and 08. This depends on final limb lengths, hands, equipment pivots and rigs from steps 1 and 2. Authored body language makes each action and its consequences visible.

Create fixed local grip sockets in the authoring scene: right sword grip, left support grip on the hilt, left palm/VFX origin, left pistol grip, pistol muzzle, hip holster, sword base/tip and buckler grip. Apply/export transforms in a known unit system. The current addons use numeric sizes inside imported bone space. Verify the final exported sizes in metres.

Use DCC IK to author arm/leg poses and bake clips. Retarget the useful UAL motion once to the final rigs, correcting rest pose, bone axes and limb lengths. Check end effectors after retargeting. Maintain a fixed weapon-to-hand grasp transform. Aim the shoulder/elbow/wrist chain while preserving the fixed grip transform. A small two-bone arm correction with an elbow pole and joint limits can handle variable aim/contact after animation. Apply it only to residual motion after the authored pose. Keep the left support hand attached to the sword's second grip while in two-handed guard, releasing its constraint for magic/pistol and blending it back afterward.

The current heroine clothing has separate synchronized rigs (`makeSharedMixer`). Any runtime bone correction must affect the equivalent bones on all of them, or the body and outfit will separate. Prefer one shared exported armature for the authored derivative. Do not correct only `model.bones` while leaving the animated outfit on an independent pose. For enemy equipment, either bone-parent the props with fixed grips or copy the complete final hand transform after mixer and IK updates. Position-only copying before later bone changes is insufficient.

Author the following small set, with clear keyed anticipation, action/contact, recovery and settle poses:

| Sequence | Exact visual direction and motion reuse |
| --- | --- |
| Held spell 05 | Edit the spell idle into a three-quarter stance: left elbow away from torso, open cupped palm ahead and below the face, right sword lowered outside the casting silhouette. Keep the orb a few centimetres above a palm socket and visible through fingers. This is the first slice's only new action loop. |
| High/left/right attack, parry and riposte 01/02 | Use UAL sword motion as timing/body foundations, then author three clear line-specific attacks and matching defenses on both rigs in one scene. Plant feet, rotate hips/torso into the attack, cross the two blades at a real reachable contact point, then carry the enemy blade off the threat line while it stays gripped. Open the soldier's center and recover his balance. Author a distinct thrust/riposte. |
| Ward 03 | Separate from `Sword_Block`: right sword remains low in recovery, left palm faces the attacker, elbow braces, shoulder and body absorb the hit. Use open fingers and a stable palm normal. Blend into this upper-body pose without changing the approved cancellation/gameplay timing. |
| Cantrip 04 and counter 06 | Short left-hand extension with a small wrist/finger release while sword remains right. Give the enemy an actual windup/cast and a compact interrupted upper-body reaction. For counter, retain a visible throwing/casting line on both fighters. |
| Pistol 07 | Correct or mirror/retarget the source pistol action to the left arm explicitly. Keep the right hand on its lowered sword. Extend barrel toward the target, close fingers around the stock, add a small wrist/elbow recoil and visible reload handling. Do not assume the source pistol clip is already left-handed. |
| Injury and surrender 08 | Add affected-limb flinch/guarding and a stance that unloads a damaged leg. Author kneel/yield with one grounded knee, torso alive and upright, lowered/dropped weapon and an offered remaining open hand. Blend from the current pose, retain subtle breath, and distinguish this from an inert fallen/dead pose. Use the retained hit/death clips only after fitting them to the limb state. |

Map animation phase landmarks to the existing action phase/elapsed/duration in the presenter. Restart the clip on each new action instance so repeated attacks play correctly. Fit anticipation and recovery around the existing gameplay contact moment. Three.js exposes action time scaling/duration and blending. The current shared mixer wrapper would need only the specific forwarding methods used by this integration. Do not retime combat rules to accommodate a stock animation. [Official animation-action documentation](https://threejs.org/docs/pages/AnimationAction.html).

**Pass criteria**

Inspect a brief normal-input sequence at full speed and a few contact stills: fingers hold weapons, both hands share the guard hilt, weapons never snap away during transitions, attack line agrees with the threat cue, parry blades touch, the enemy visibly deflects, and magic/pistol use the left hand. Feet remain planted through the authored contact. 

**Visible failures**

A static pose that looks right while the weapon or clothing detaches during blending, or particles playing before the visible strike arrives.

### 5. Build the observatory visible in the slice, then extend the ring

This supplies the common setting in all eight references and depends on frame 0 and the scale/material choices in step 3. Grounded architecture and near, middle and distant layers establish the observatory's depth.

First author only the focal sector seen in frame 05: worn indigo slate tiles, thin weathered gold astronomical inlay, a sandstone perimeter and low balustrade, two or three broken Gothic arch bays, left astrolabe, right telescope/dome silhouette, mountains/clouds/castle beyond. Use a tileable stone atlas with broad color variation and restrained seams, a separate gold decal/mask for the astronomical pattern, and actual bevelled geometry at ring edges and near broken masonry. Do not make thick raised cream tubes the floor's dominant structure.

Give the astrolabe a level stone/bronze pedestal grounded on the paving. Keep the support group level and tilt its nested rings/instrument. Make bronze rings thick enough to show front/edge highlights and turquoise patina in recesses. Retain exposed warm bronze edges. Assemble the telescope from tube, collars, eyepiece and a three-legged stand. Break the dome with readable curved ribs and masonry supports. Place their silhouettes visibly within the selected camera sector.

Use small clustered leaf/flower meshes or alpha-tested cards along selected cracks and ledges, with gaps and varied orientation. Replace the circular fence of identical stems. Use layered irregular distant ridge meshes and painted cloud cards/sky texture for the horizon. A simple pale castle silhouette is enough at that distance. Keep these behind the playable ring, with lower contrast than fighters. Do not build a traversable distant world. After the slice passes, repeat and vary the same finite arch/paving kit around the existing arena so circling never exposes an empty rear sector.

**Pass criteria**

The frame reads immediately as a ruined elevated observatory, with left astrolabe/right telescope-dome, open sky and depth. Supports touch paving, ground patterns stay quiet, and no column tangency hides a fighter's head or sword. A short circle preserves that setting. 

**Visible failures**

A detailed floor with floating landmarks, all architecture cropped above the frame, or scenery competing with the contact point.

### 6. Give each combat effect its own size, shape and origin

This serves 01–07 and depends on sockets/poses from step 4 and calibrated exposure from step 3. Distinct effect shapes and origins make each action identifiable.

For the initial held slice, retain the current palm-world-position path and add an explicit palm-local offset. Replace the opaque cyan ball and hard tori with a small bright violet core, two or three tapered translucent spiral ribbons and sparse sparks. Keep the supporting fingers and face visible. The outer swirl may be broad but its filled bright area must stay compact.

For ward, shape a rounded bowed surface or spherical cap ahead of the palm, with a soft violet edge and mostly transparent center. Add sparse rune arcs using a small authored mask, plus a brief radial ripple at the actual hit point. Use `depthWrite: false`, depth testing, restrained additive edge/runes, and normal alpha transparency for the body. Check ordering with the fighters and floor. Avoid full-screen bloom and the current rectangular border.

Give cantrip a much smaller cyan core with a narrow tapered trail and a short local impact. Remove the minimum visual radius shared with larger spells. Draw counter cyan and enemy amber along their own actual trajectories, with a compact white-gold/cyan collision only where the existing intercept event occurs. Do not move projectile visuals off their gameplay path merely to match a concept. If a muzzle/palm socket differs from the simulated origin, use a short launch flash/trail that joins the actual path without implying a different hit trajectory.

Parry sparks originate at blade contact, with a handful of directional white-gold streaks. Reduce their duration/extent enough to leave the two blades visible. A narrow opportunity ring and slowed residual particles can support the existing window without inventing a longer window. Pistol needs a brief warm muzzle flash anchored to the muzzle, a few chalky white smoke billboards expanding downrange, and the authored recoil. The current yellow sphere beside the enemy leaves the firing origin unclear.

**Pass criteria**

Without reading text, a reviewer distinguishes held spell, cantrip, ward, counterbolt and pistol. Cantrip is clearly smaller than composed magic. Effects leave hands, faces and blade paths visible. Ward impact and interception occur at a defensible visible contact point. 

**Visible failures**

Large opaque balls, generic explosions for every event, or correct colors with wrong origins.

### 7. Match the HUD's restraint and support the poses

This serves all eight references, particularly 02, 05, 07 and 08. It depends on final composition and state anchors. The first slice needs mana, runes, aim and ammunition.

Reuse the current DOM state bindings. Replace the large rectangular mana box with an authored circular violet reservoir and thin gold frame. Use fill/intensity to show spending, with rune symbols immediately beside it. Retain accessible numeric/state text even if visually secondary. Replace `FLINTLOCK` text as the primary mark with a small pistol silhouette plus the existing one-charge filled/empty circle. Draw three hollow ivory chevrons around the enemy silhouette, clearly separating selected defense from incoming threat through shape/emphasis as well as color.

Place riposte/counterattack outside the soldier's body with a short connector or safe screen offset, showing actual `X`. Keep the new anatomical aim cue compact and pointer-adjacent, with a fine pip. Do not confuse it with the directional guard. Keep its semantic zone consistent with the current targeting result. Put `G ACCEPT` and `T EXECUTE` at lower center for surrender. Preserve readily accessible control help, but move the dense full list out of the ordinary combat composition using a compact help affordance. Injury prose can remain supplementary. The pose must carry the primary condition.

**Pass criteria**

At 1280×720 all actionable bindings are readable. Prompts and aim labels avoid hands/contact. The center remains clear. Mana, held sequence and spent charge are recognizable without a large panel. No health bar or floating damage numbers. 

**Visible failures**

A decorative HUD that hides the duel, uses the concepts' fictional bindings, or reports injury/surrender without corresponding body language.

## First slice and expansion gates

The smallest convincing high-fidelity slice is **one actual held-combo frame corresponding to 05, plus its short entry/hold/exit in the current browser**. It includes the final visible heroine design, final soldier design in guard, one finished arena sector, the calibrated shared materials/light, correct hand/sword occupancy, a contained held orb, and the small HUD. Finish these at gameplay resolution before adding alternate injuries or polishing all eight action effects. A posed DCC beauty render is useful for authoring but cannot pass this runtime gate.

Build composition 0 → heroine/soldier 1/2 → representative materials/light 3 → held-pose/socket portion of 4 → focal arena 5 → held effect and HUD portions of 6/7 → reference-05 review. Asset work may overlap, but each dependent visual decision uses the same accepted scale, rig and camera.

After 05 passes, build 01 and 02 together as a normal-input parry-to-riposte sequence. Then extend the shared left-hand pose/effect work to 03, 04 and 07. Add both casts and their intersection for 06. Finish injury/surrender presentation for 08. Expand the arena sector around the ring using the already accepted kit. This order prevents repeating finished costume, rig, shader and camera work for every screenshot.

| Gate | Required observable screenshot/short-motion result | Current evidence |
| --- | --- | --- |
| 05 held combo | Recognizable heroine costume/hair/tails. Left palm visibly supports contained violet-blue spell. Sword stays right. Rune sequence and fine aim cue. Enemy beyond reach. Coherent observatory. | Held state and sequence visible. Appearance and palm readability fail. |
| 01 matched-line parry | Incoming lane readable in anticipation. Actual contacting blades above/beside heroine according to lane. Selected defense agrees. Local spark. | Contact frame missing. |
| 02 riposte | Soldier blade still held but displaced. Exposed center and off-balance recovery. Narrow ring and unobstructed actual-binding prompt. Return to normal when window expires. | Prompt shown. Meaningful deflected/open pose not established. |
| 03 recovery ward | Lowered sword, open left palm, bowed shield, one local impact and readable expenditure together. Opponent visible through it. | Mana/shield state shown. Required pose and impact missing. |
| 04 cantrip | Small cyan pulse along visible hand-to-target path and a localized interrupted action/reaction. | Projectile shown. Reaction/contact moment missing. |
| 06 counterspell | Small cyan and amber paths approach a visible point between readable fighters, collide locally and disappear according to the existing event. | Event frame missing. |
| 07 pistol | Left-hand pistol and right-hand sword distinct, muzzle-local flash/smoke, arm recoil, spent indicator. Reload returns charge afterward. | Spent state shown. Muzzle/smoke/recoil frame missing. |
| 08 surrender | Clearly living kneel/yield, remaining open hand, impaired/lost limb visibly consistent, matching detached part and dropped equipment, both actual choices clear. | Event frame missing. Source-only terminal changes are not visual proof. |

Use ordinary Edge captures at the same aspect ratio and known duel distance. Compare each gate side by side with its named reference at equal display size. Assess silhouette, pose/contact, composition, materials/light, then effects/HUD in that order. Record unmet criteria plainly. Capture a short normal-speed sequence for transitions plus the few relevant event instants. Do not build a new validation framework or freeze/alter gameplay to fabricate a passing scene. Transient captures that miss contact remain missing evidence, even when their input assertion passes.

The final review must cover all eight states and at least one close-to-medium approach/circle. The held-spell slice establishes the shared quality standard for the remaining seven states. Judge recognizable characters and place, comparable material and lighting richness, and immediately legible action in actual play. Allow variation in cloud placement and minor ornament that preserves the overall design.
