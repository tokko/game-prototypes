# Necromancer battlefield visual specification

The wizard stands in wet pasture within speaking distance of a sergeant. From this low vantage the battle stretches from a gloved hand, past a broken wall and two ranks of muskets, to a chapel with sky showing through its gable. From above, the wall still divides the same forces and the chapel still overlooks the enemy flank. These relationships give the player their bearings through a camera change. [Concept images and captions](wiki/visual-references.md)

## Ground-level composition

- Put the eyes at standing human height. At the initial command position, frame the sergeant from about the waist up on one side. His chevrons and a small recipient marker identify the unit. Sight along the shoulders of several soldiers to see muskets pointing across open ground toward the enemy. A step sideways should disclose the depth and spacing of the company.
- Give the free hand a dark wool sleeve, brass cuff buttons, a leather glove with a separate thumb and a readable gesture. The sabre has an arched knuckle guard, a gripped hilt and a tapering blade in the same plane as the wrist. At rest these live in the lower corners. Change the arm pose for pointing, pinching a filament, raising a ward and striking. At sword reach leave the attacker's shoulders, hands and weapon visible.
- Dress both armies as black-powder infantry. Tall shakos with peaks, broad pale diagonal belts, coat skirts and boots should identify a soldier even in silhouette. Muted slate blue and oxblood distinguish the coats. Expose a face below the brim at speaking distance. Show hands along the musket stock and a barrel extending beyond them. The mounted silhouette needs reins, rider and a clear gap beneath the horse. A battery should show two spoked wheels, a barrel and crew.
- Use broad silver skylight, soft ground contact and a pale distant ridge. Let rough wool, dark leather, wet mud, dull brass and sharpened steel catch different amounts of light. In the near field, interrupted wheel ruts, pale puddle glints and irregular grass break up the mud. Grass tufts and stones get smaller with distance. Use a run of mossy dry-stone wall below eye height, with broken ends and a traversable sight line. A few branching bare trees frame the field. Keep sky visible through the chapel ruin high on the ridge and recede distant trees in grey haze.

## Seven playable views

| Reference | Read at normal browser size |
| --- | --- |
| [01 Command the line](wiki/images/01-command-the-line.png) | The sergeant can be picked out before reading his prompt. Near and far shoulders overlap in a receding file. A volley lifts short white plumes from the muzzles, leaving a glimpse of the enemy line across the wall. Keep the currently eligible company and its available order together in a small peripheral panel. |
| [02 Ritual artillery](wiki/images/02-isometric-ritual-artillery.png) | Steep oblique orthographic view. The diagonal wall separates the ranks, the chapel shows its open roof or gable and the wizard occupies a small distinct casting site. Lay a faint facing stroke along the **front** of each company. At ordinary zoom the player can distinguish a line from a column, locate their body and see the entire projected impact ring. A ground-hugging ring with contracting timing marks at the chosen site stays distinct from the caster's smaller seal. Command eligibility still follows the wizard. |
| [03 Black Needle](wiki/images/03-black-needle.png) | From behind low cover, the gloved hands pinch a tensioned filament. A narrow thread leads across open ground to the exposed target. The convergence and bright tip show progress against the busy terrain. The target remains visible through wind-up. |
| [04 Funeral Glass](wiki/images/04-funeral-glass-parry.png) | A raised wrist telegraphs cut direction. Enemy blade, ward edge and defensive gesture converge at one position to the side of the attacker's face. A compact fan of translucent, angular shards breaks outward on impact. Recover the sabre into view and preserve a lane around the attacker where a second fighter can approach. |
| [05 Mourning Veil](wiki/images/05-mourning-veil-flank.png) | Low rolling charcoal masses with a ragged boundary drift with the caster. At the edge, read one soldier folding or coughing and another beyond it still aiming. The nearest red coat and distant white friendly volley remain identifiable through gaps. Reserve dense coverage for the interior. |
| [06 Bound souls](wiki/images/06-bound-souls-auto-target.png) | Two ragged, torso-like silhouettes lean into two separate opponents. Anchor the visible end of each trail to the assigned body's chest or shoulder. Give returning siphon energy a travelling pulse into the free hand. A third soldier retains a weapon-ready outline. When targets change, the moving spirit should disclose where its attention went. |
| [07 Last Duty](wiki/images/07-last-duty-line-break.png) | A fallen uniformed body rises low, catches a standing soldier for one short action and drops back into the mud. Preserve a body-width gap between upright coats and the friendly advance visible beyond. Use pose and broken spacing to carry the event, with a brief cold glint on the risen body. |

## Browser presentation

Use the staged Tevy wall, chapel, trees and cannon to establish the battlefield silhouettes. Use the Quaternius rig and its matching animation library for close bodies, and the Vinish musket and sabre for recognizable weapon profiles. Fit uniform pieces to the posed body. A simpler distant rank can share meshes and materials while keeping hat, belt, barrel and leg separation. Use staged wool, leather and terrain maps where the player can resolve their grain. Blend grass and mud at field scale so repeated tiles do not form a grid. Keep attribution with any deployed Vinish derivatives. [Staged files, provenance and licensing](asset-sources/README.md)

Restrict brighter cyan to localized magical edges, put white powder smoke above muzzle height and keep curse fog darker than the ground beneath it. Preserve coat color in shadow. Ivory text on a compact dark backing, a small reticle and one current contextual prompt are sufficient visual anchors. Put longer controls in help. Keep both hands, close enemies and the battlefield center clear of panels.

## Matched review

Capture the live game at its normal desktop viewport. Repeat a camera pose, facing, zoom, HUD state and comparable battle moment across baseline and all nine passes. Compare the full frame with its reference before cropping for detail. For action captures, visible endpoints, participant poses and surrounding threats take priority over matching a particular particle. Record what the capture demonstrates and which moments remain unseen. If a pass makes little visible difference at play size, change the underlying approach for the next pass, such as rebuilding a stiff soldier pose or reframing an occluded front rank. After pass nine, name any remaining reference gaps. [Review sequence](IMPLEMENTATION_PLAN.md)

### Gameplay baseline

In the 1280 × 720 command capture the upright sabre, company marker, blue coats, red rank and low wall establish the encounter. An open order list covers much of the near file. The sergeant's collar and the wizard's sleeve are oversized smooth forms, and the nearest hand largely disappears behind its cuff. Close the menu until requested, expose the hand and sergeant, and frame along the file. A low intact chapel, widely spaced bare trees and an open skyline give the enemy little depth. Break open the chapel gable and layer the opposite ridge. Replace the evenly scattered grey ground patches with rutted pasture and irregular wet reflections. The mounted silhouettes at the right edge need a visible horse beneath the rider.

In the tactical capture the impact ring, firing line, company facing marks and casting origin are distinguishable. The field ends in straight lines against flat grey corners, and a checkered surface covers much of the ground. Extend the field visually through the edges or frame the engaged ranks closer. Suppress the repeating surface pattern. A larger local ritual seal and light along the wall coping would improve separation of caster, troops and cover.

At the red pickets the two pale round spirits overlap above shako height. Their silhouettes give no visible indication of the soldiers they threaten. Lean each spirit toward its assigned victim at chest level, with a tapering arm or trail touching that body. Give the Collector a cyan travelling return into the left palm and give Shadow a darker silhouette at the other soldier's weapon shoulder. Both relationships should remain readable alongside a third armed soldier.

### Visual pass one

Material improvement in the matched command and ritual views. In command, the order grid moved above the front rank, revealing the sergeant and a file of levelled muskets previously covered by the menu. The sleeve receded, the gable now shows a pointed opening against the sky, and a second ridge separates the trees from the clouds. In ritual view the caster's multi-ring seal is distinct at the same zoom. Most of the grey corners and the checkerboard are gone. A large straight grey triangle remains at upper right. The pasture reads as broad blurred patches, and the bright parallel ruts appear painted on the surface.

The spirits capture shows the same two overlapping cyan heads above the red line as baseline. For pass two change their representation: separate idle orbits, then a dark wraith reaching for its assigned weapon shoulder and a pale, tapering Collector contacting its victim, with a visible return to the wizard's palm. Improve close weapon poses and the sergeant's sleeve chevrons. Carry textured pasture beyond the tactical frame and vary the width and highlights of each rut. No parry, Veil or Last Duty action appears in these three captures.

In the final pass-one recapture horses are visible beneath the riders on the right ridge, and mounted companies are recognizable on both flanks from above.

### Visual pass two

Material improvement in spirits and tactical coverage. In the same view of the red pickets the two spirits now differ in value, one dark and one pale, and a white tether reaches the raised casting hand. Both bodies still project above the front rank, and their contact with individual soldiers is ambiguous. The white strip between the Collector and hand looks rigid. In tactical view the remaining grey triangle is gone and terrain texture extends across the full frame. The opening command view shows a clearer musket profile and brass shoulder piece, although the nearest soldiers' matching stiff poses and their oversized smooth sleeves still dominate.

For pass three, place each wraith's grasp visibly on the side of its assigned soldier and show the siphon as thin tapering strands with a travelling bright pulse. Give Veil a low dark bank whose exposed and unaffected soldiers can be seen together at the edge. Give Funeral Glass an angled, short-lived shard fan at the contact between hand and incoming weapon. The three matched frames establish the spirit changes. Separate action frames are needed to judge the ward, Veil, precision cast and corpse action.

### Visual pass three

Seven paired pass-two and pass-three views show a material gain concentrated in Mourning Veil. A dark bank obscures the feet and lower bodies in the foreground, several soldiers dip their muskets, and the back rank remains visible. It still resembles a broad gradient from this angle. The raised Funeral Glass ward has an angled translucent surface where pass two showed a wire polygon. Neither frame catches an incoming blade or a successful impact. In the spirit view the heads sit lower and the thick return ribbon is gone, but the fine return nearly disappears at play size. Command and tactical composition show little change. The Black Needle target point is present while the second hand sits disconnected from the filament. The Last Duty capture shows feet cropped on the left and another prone soldier at distance. A grasp or line break cannot be identified.

For pass four, rebuild the near character presentation. The same smooth sleeves, rounded fingers, blank coats and identical faces occupy the foreground in six views. Fit a shaped glove, wrist and wool cuff, with distinct open and pinching hand poses. Dress the shared close infantry body in a fitted coatee with a continuous crossbelt, visible rank detail and a peaked shako. During Last Duty, show a grounded rise, reach and collapse on the actual corpse and capture the recipient and surrounding rank together.

### Visual pass four

Material gain across the six matched eye-level views. The casting arm has a narrower wrist, a distinct dark cuff with brass and more recognizable fingers. Black Needle now connects the two pinching hands and extends toward the marked red rank. Its progress panel still covers the junction. The nearest blue coats have more continuous pale crossbelts, and hair is visible below the shakos. The sword hand has a loose brown protrusion outside the guard. The tactical composition is similar to pass three.

The matched Last Duty frame still crops the body at left and shows a prone soldier at distance. For pass five, bring the actual corpse and recipient into the same view. Show the hips and feet supporting a brief rise, one arm reaching toward the recipient and the recipient's recoil at contact. Fit the right glove around the sabre grip and clear the Needle thread of the progress panel.

### Visual pass five

The angled Last Duty pair shows a lower, forward-reaching rise. In the additional contact capture the crouched soldier reaches toward a recoiling opponent with one boot raised, while the next soldier remains upright. The on-screen message reads “Last Duty strikes once.” A still establishes the contact pose; the subsequent collapse and advancing line are outside this frame. The Black Needle junction now clears the progress panel. Against pass four the main command, ritual and spirits views show marginal whole-frame change.

For pass six, change the battlefield composition. In both cameras the sparse fork-shaped trees and open plain leave the chapel, troops and near wall looking isolated. Use irregular groves and a paler band of bare woodland up the opposite ridge to describe the valley. Keep the red line visible against an open strip. Set broken masonry into the chapel hill and incorporate the wall base into tufted grass and interrupted wet tracks. Keep the ritual ring and company facing marks readable over the additional terrain detail.

### Visual pass six

The landscape redesign produces a material gain at eye height. A nearby branch enters the command frame, fine bare crowns recede behind the red companies, and clumps of pasture grass separate the wet ruts. The battle now has a foreground and a wooded valley beyond the troops. Tactical gains are smaller. The wall has a heavier footprint, scattered masonry surrounds the chapel, and both casting marks survive. From close to the red pickets the chapel still appears to sit on a raised dark block. The two spirits remain rounded, upright solids among similar pale muzzle flashes.

For pass seven, prioritize a close Funeral Glass duel. Show an identifiable incoming weapon, the threatened side, and fractured glass at a single successful contact while the opponent's face and another attacker remain visible. Distinguish the wraiths' hunched, trailing bodies from the local rising plumes of white musket smoke. The three pass-six comparisons cover command, ritual and spirits.

### Visual pass seven

The three matched core views show marginal improvement. Short muzzle puffs appear above several red coats, although the two wraiths and their victims still overlap in projection. The command frame and the ritual frame retain virtually the same composition as pass six. The tactical ring and seal are clear, but individual soldiers occupy little of the open field.

For pass eight, change the tactical framing itself. Bring the two engaged fronts and casting position closer in the initial orthographic view, with a shallower angle that exposes the depth of a file and an open view along the wall. Mark actual infantry groupings with small raised cloth standards, leaving their facing strokes and gaps visible. Preserve the player's existing ritual reach when viewing farther ground.

The additional close contact frame shows “Funeral Glass shattered,” an enemy gripping a blade near the wizard's hand, and armed soldiers beyond him. The enemy shako fills the center, the blade exits the top of the frame, and the glass reads as a single thin diagonal over the sleeve. The defense is confirmed. The impact point and shard burst remain visually weak. There is no matched earlier contact frame to measure the change.

### Visual pass eight

The closer, lower tactical view is a material gain. Individual files and mounted flanks are easier to distinguish at default size. The central wall gap, wizard's casting seal and full target ring all remain in frame for the same world-space ritual placement. The chapel is clipped at the top and the friendly battery falls behind the lower-center spell panel. Heading strokes and infantry standards are visible. The matched eye-level command and spirits views preserve their earlier composition.

For pass nine, make the actual Funeral Glass break readable at arm's length. Build a compact patch of irregular bright fracture edges near the palm and incoming weapon, with enough persistence to see the action. Keep the attacker's eye line and weapon elbow legible during recoil. Move the tactical progress strip clear of the battery. On close figures, cooler wool shadows, rougher leather, warm skin and a few bright metal edges can give the uniform materials more separation.

### Visual pass nine

The final local portal captures show a small tactical HUD gain. The progress strip moved to the lower right and exposed the battery crew beneath it. The same impact ring, caster and two frontages remain visible. Black Needle keeps its two pinch points and aim thread. The angled Last Duty pair shows the low approach and subsequent contact with a recoiling soldier. The raised Glass ward is a smaller segmented plane over the open hand. The Veil bank darkens a nearby body and leaves the distant soldiers visible.

The pass-nine shatter capture matches the confirmed pass-seven encounter closely. The attacker grips the blade near the casting hand and the HUD confirms the shatter. The thin line across the left sleeve changes angle, but the intended group of shards is still indistinct and the tall shako occupies the center. This final pass is marginal at full-frame scale. The limitation concerns the visible impact at the sampled instant; the stills do not establish the appearance of every frame of the burst.

## Result after nine passes

The clearest improvements over baseline are the visible blue command file, mounted flanks, layered woodland, readable ritual framing, two-handed Needle filament and Last Duty's paired contact. Command, ritual and spirits were repeatedly compared from matched gameplay positions. Additional action images establish the other four spell moments, including separate raised-ward and shatter captures. The screenshot sets do not measure motion quality, combat feel, automatic retargeting over time, frame rate or the subsequent friendly advance through a Last Duty gap.

The visual gap to the paintings remains substantial. Close coats and faces are smooth and repeated, the chapel has a dark plinth, and wet terrain, smoke and local lighting lack the reference's fine variation. The two spirits are distinguishable by value, yet the particular victim of each is hard to identify against the front rank. The nine requested iterations are complete.

**Final pass-nine ward retake.** At the same confirmed shatter, a radial cluster of pale triangular glass facets now meets the incoming blade directly above the raised palm. This is a material gain over the single diagonal visible in the first pass-nine capture. The oversized shako still dominates the close composition, and the still records one instant of the break.

## Field sorcery and Sun Strike

The new effects share the wet pasture, overcast light and smoke of the existing battlefield. Reserve orange coals for Fireball, cool silver fog for concealment, freshly broken soil for physical cover, and gold-white light for Sun Strike. A nearby soldier, an uncovered patch of field and the edge of each effect give the player scale. In either camera, place the visible centers, bounds and timing at their committed world positions.

| Spell | At eye level | From the tactical camera |
| --- | --- | --- |
| Fireball | A bright ember leaves the hand. A dark-orange rim and short backward sparks let the eye follow its arc against both earth and sky. At the actual impact point the light opens outward near the ground, briefly lighting nearby coats before thinning to ash. | The bright head moves independently of its short tail. A brief expanding burst shows where the flight ended. Troops just outside the affected area remain visible. |
| Fog Cloud | Cool silver-grey fog spreads across a placed patch of pasture and rests low around the troops. Bodies lose contrast through its center and regain it at the far edge. Wisps move within the footprint while the bank stays at the cast site as the wizard leaves. Let gaps at its margin show the wall or boots, with denser fog farther inside. | A continuous bank marks the covered ground, with a feathered perimeter and sufficient density to hide details inside. As it expires, the ground and troops emerge again. White musket puffs originate at individual barrels above this layer. Mourning Veil remains the dark bank around the wizard. |
| Earth Wall | Mark the proposed span on the ground, including its ends. From that span, broken turf and stratified earth rise into rough upright cover, with loose soil at the foot and irregular stones along the crest. Place the visible face and crest at the height and footprint that actually block passage and shots. The ends leave the routes around the wall legible. | A narrow light-catching crest and darker soil along its foot reveal orientation. Render the committed segment endpoints and any open gaps. The layered earth should still be distinguishable from the existing line of stacked mossy stones. |
| Sun Strike | At the fixed casting position, a small focusing seal accompanies the wizard. At the chosen ground, a gold corona gathers over the threatened center and strengthens through preparation. At readiness the corona holds steady until the player invokes. On invocation, a gold-white shaft descends onto that point; the outer shock travels briefly across the wider affected zone. Leave the nearby unstruck rank and distant skyline visible. | Keep the caster's seal separate from the target. An inner disk marks the lethal center and sparse outer rays show the wider disruption radius. As charge completes, the inner disk closes and holds, so a player can distinguish readiness from impact. The vertical beam appears only on actual invocation and leaves a brief local scorch at its foot. |

Review Fireball in flight and at impact, Fog Cloud with the wizard beyond the bank, Earth Wall beside a soldier and a clear end, and Sun Strike while charging, held ready and invoked. Use an ordinary gameplay viewport; a spell name or resource bar alone cannot show where the effect lands. A still can establish the shape of the wall or the visible fog boundary. Collision, concealment behavior and manual invocation require gameplay observations.

### Gameplay review

The initial tactical Fog Cloud capture shows a dense silver bank with feathered edges and a clear circular footprint. The nearby caster and wall remain identifiable. The first-person Fireball flight capture shows a small orange head against the red infantry. Its trail is foreshortened. The initial burst frame contains the impact message but no discernible explosion at that instant. The first Earth Wall capture establishes height beside friendly infantry and one open end; the broad smooth brown panels and straight bottom edge obscure the impression of newly broken earth.

The corrected Earth Wall has granular soil on its face and clods along its foot. The full span and both ends are visible beside standing infantry. Fireball's tactical impact pair shows warm sparks and expanding rings close to the blue line, with troops visible outside the burst. Both frames already show impact. Sun Strike's tactical sequence shows the caster seal separately from the marked red rank. A small warm corona brightens during preparation, the ready state offers Invoke, and invocation places a gold-white column inside the marked footprint. Its neighboring ranks remain readable. These images establish visible placement and phase changes; movement collision and concealment through the fog were assessed separately by the runtime owners.

The final Fireball retake follows a diagonal cast across open ground. Its orange head and dotted trail separate cleanly from the caster in `01a-fireball-tactical-flight.png`. The corresponding `01c-fireball-open-ground-impact.png` shows the burst farther along that path near the wall.

## Grave Muster and Death Cloud

Both rituals use the existing fixed-caster seal and explicit Invoke control. Keep the seal smaller than the footprint on the targeted ground. At eye level, a soldier at the footprint's edge gives it scale. From above, keep the target, caster and nearest company visible together when they are in frame.

| Phase | Grave Muster | Death Cloud |
| --- | --- | --- |
| Charging | Broken bone-white grave marks appear around the corpse field. Their tips draw inward and gradually complete the circumference. Leave the bodies and the ground at the center visible. | Trace the breadth and intended heading of the cloud on the ground. Ash begins to gather above its starting edge. Short drifting streaks point down the threatened lane. |
| Ready, awaiting invocation | The last break in the circle closes. The grave marks hold steady and the Invoke prompt appears. Corpses retain their committed poses. | A scalloped front takes shape and holds at its starting point. The Invoke prompt appears. Preserve a clear strip of threatened ground ahead so release will be visible. |
| Invoked | A low, planted circle pulses inward at a steady cadence. Keep its rim and pulse visible when empty, including between successful claims. On an actual claim, draw a brief cold strand to the corpse's torso; its first movement should come from the place where it fell. As it rises, show the bend through hips and knees, the old uniform and a hunched armed or reaching silhouette. A living soldier nearby should remain identifiable. | A broad grey-black bank of corpse ash rolls down the lane. Give the moving lip a ragged crest around soldier height, pale falling flecks and occasional spectral profiles. Let the front obscure one rank while the next remains legible beyond its advancing edge. From above, the footprint should cross a recognizable landmark while clear ground opens behind the trailing edge. |

Grave Muster's sustained rim and individual corpse claims have distinct rhythms. Show a claim cue only for a body the simulation actually claims, and fade the active circle when sustain ends. Fog Cloud stays a pale mound on its placed ground. Mourning Veil remains low and travels with the wizard. Death Cloud's taller advancing front and ash falling across its moving footprint carry its identity in either camera.

For review, capture an active empty circle and a real corpse claim with the body in view during its rise. For Death Cloud, compare two invoked frames from the same camera as the leading edge passes a soldier, wall end or other fixed point. Include the charging and held-ready states so the start of the actual effect can be identified.

### Gameplay review

The tactical Grave Muster pair shows the grave marks brighten between charging and ready. The smaller casting seal stays under the wizard and the ready prompt offers Invoke. At a successful claim, a short pale strand links the ring to a casualty near Blue Line. The counter shows one raised zombie; the overhead angle leaves its posture hard to distinguish from adjacent soldiers. Releasing the circle changes the HUD to a five-second fade in the captured state.

Death Cloud's target lane remains clear during preparation. The ready frame shows a starting footprint and Invoke, and release places a violet-grey ash bank over the wall. In the later frame the same bank has passed the gap and obscures part of the red rank while the wizard's seal stays behind. The eye-level view shows a head-high mass with armed soldiers visible on either side. Its movement and silhouette distinguish it from the stationary silver Fog Cloud and the low Mourning Veil around the wizard.

The empty rear placement visibly retains its broken rim and planted seal while the HUD reads “0/6 zombies” and offers Release circle. The close claim sequence shows a prone blue soldier before invocation, then a cold strand and ash light at that body's torso as it begins to rise. Nearby fallen soldiers remain on the ground. The next frame shows the claimed body's former position clear; a standing rifleman partly obscures the raised figure, limiting inspection of the full upright pose.
