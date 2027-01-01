# Arcane Duel development visual review

Reviewer: Astra High. Date: 2026-11-24. Pass 1, normal Edge runtime screenshots.

## Evidence and verdict

Inspected all eight numbered concept PNGs in this directory and `../visual-spec.md`, then compared these actual runtime captures:

- `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-browser/01-live-arena.png`
- `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-browser/02-live-ward.png`
- `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-browser/03-live-held-spell.png`

The current appearance does not meet the supplied visual target. The indigo/gold floor, plum heroine, red soldier accents, turquoise observatory metal, and violet ward establish a useful palette. However, the figures and environment read as a primitive blockout, not the specified articulated anime duel. This is a substantial silhouette, composition, and effect-design gap, not a small lighting discrepancy.

## Four prioritized changes

1. **Make both fighters read as continuous bodies with held weapons.** All three live frames show isolated rounded armor pieces, large apparent gaps between limb segments, oversized shoulder masses, and poorly legible legs and hands. The soldier's bright central geometry does not read as the closed dark helmet and steel breastplate in references 01–08. The heroine's two robe tails read as rigid rectangular slabs and conceal most of her lower-body pose; her white forelock and gold ornament are not readable from this view. Repair visible body/armor continuity and weapon-grip alignment first, establish a bent-knee guard with distinct feet, and shape the two tails so their separation reveals the legs. Restore the strongest identity cues: black bob with white forelock, fitted plum torso, bare shoulders and upper thighs, dark/gold armor, and the soldier's helmet/red sleeves/buckler. A clean normal-range frame must make both fighters' shoulders, elbows, hands, knees, feet, and weapons individually understandable before decorative detail is added.

2. **Move the camera to the specified shoulder composition and preserve the combat gap.** In `01-live-arena.png`, the heroine sits near screen center rather than the left third; in `02` and `03`, the enemy is directly behind her silhouette and becomes heavily obscured. The steep downward view spends much of the screen on oversized floor lines. Shift the framing laterally and lower the viewing angle enough to retain the heroine's hands and legs while placing the soldier center-right, with an open wedge of ground between them. The reference-05 comparison needs a genuine beyond-sword-reach frame. At close range, both the threatening blade and defending hand must remain visible; increasing distance alone does not solve the overlapping view.

3. **Replace the ward's wire cage with a localized curved shield, and make magic state visible.** `02-live-ward.png` shows a dense pink triangular mesh enclosing much of the heroine and crossing the enemy silhouette. Reference 03 instead shows a translucent surface immediately ahead of an extended open palm, with sparse rune lines and a local impact. Keep the lowered sword distinct, put the curved surface in front of the casting hand, remove the dense mesh pattern, and reserve brighter marks for the rim and impact. The frame named `03-live-held-spell.png` contains no clearly readable palm projectile or rune sequence; mana reads 91, but that alone cannot identify the active state. Capture a confirmed held state and ensure its compact violet-blue orb, left-hand pose, rune sequence, and fine aim pip read together. The present rectangular numeric mana panel also differs from the required small violet circular reservoir.

4. **Ground the observatory backdrop and reduce floor competition.** Across these frames, sandstone pieces and flower stems appear suspended against a flat blue void, with no readable continuous perimeter paving or low balustrade. The partial astrolabe supplies color but little architectural anchoring. Establish a connected sandstone edge and supported arches first, then a simple layered mountain/cloud horizon and recognizable right-side telescope/dome silhouette. Thin and subdue the thick cream floor lines so feet and weapon paths dominate. Warm sunlight and cool shadows should separate steel, skin, cloth, and sandstone once the geometry reads coherently. Fine ivy, engraving, or texture work is lower value than these large structural fixes.

## Coverage and limits

| Reference | What these captures establish |
| --- | --- |
| 01 matched-line parry | No captured blade contact or clearly active defense/threat pair. Event remains unobserved. |
| 02 riposte window | No captured deflection, exposed opening, opportunity ring, or contextual prompt. Event remains unobserved. |
| 03 recovery ward | Violet shield is visible; shape and visual density differ materially. Recovery transition, impact, and expenditure are not established by this still. |
| 04 cantrip interrupt | No identifiable cyan cast or interruption frame. Event remains unobserved. |
| 05 held combo | Filename identifies intended state, but the image does not visibly establish its orb, rune sequence, or safe casting distance. |
| 06 counterspell intercept | No opposed projectile paths or collision captured. Event remains unobserved. |
| 07 off-hand pistol | No identifiable firing frame, recoil, smoke, or loaded/spent glyph captured. Event remains unobserved. |
| 08 surrender after injury | No injury/yield frame captured. Event remains unobserved. |

Static captures cannot validate animation continuity, cancellation timing, interception accuracy, blood-loss attrition, delayed death, or double death. Absence from this three-frame sample is not evidence that those mechanics are absent or broken. Additional event captures should extend this review without replacing these observations.

## Pass 2: final development captures

Reviewer: Astra High. Date: 2026-11-24. Inspected six additional normal Edge captures under `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-browser/`: `16-arena-final.png`, `17-cantrip-final.png`, `18-ward-final.png`, `19-held-spell-final.png`, `20-pistol-final.png`, and `21-riposte-final.png`. Comparison remains against references 01–08 and the visual specification.

**Verdict: visibly improved and more readable, but still substantially below the concept target.** Camera separation, visible legs, grounded arches, a mountain horizon, thinner floor ornament, reduced ward clutter, and explicit held-combo/riposte feedback address several first-pass issues. These are meaningful prototype improvements. The remaining character and presentation differences are too large to call reference fidelity achieved through minor finishing fixes.

The coordinator reports normal-input assertions passed for guard, cantrip, ward absorption, three-rune hold/release, pistol spent/reload, and riposte prompt/X. Those results establish mechanical coverage separately; this review assesses only the supplied images and does not independently verify those assertions.

### Visible changes and remaining limitations

| Capture | Screenshot finding |
| --- | --- |
| `16-arena-final.png` | Both fighters are separated, and the heroine's bent legs and feet are visible. Arches connect to the surrounding ground and mountains replace the empty horizon. The heroine remains small and side-on relative to the intended close shoulder composition. Her white forelock, plum bodice, exposed-shoulder silhouette, and long ornate split tails are not clearly realized. The soldier looks thin and mannequin-like, with a narrow textured head/torso, flat red waist pieces, an oversized pale sword, and a simple grey disc shield; the required closed steel helmet and broad armored silhouette remain absent visually. |
| `17-cantrip-final.png` | A cyan projectile and mana 97 now visibly identify a magic action. Its solid circular core and wide translucent halo read more like a floating ball than the compact pulse in reference 04. The still does not show a clear enemy interruption reaction. |
| `18-ward-final.png` | The enclosing mesh cage is gone, and the enemy stays visible. The replacement reads as a very faint, nearly rectangular pane rather than the curved violet force shield in reference 03. The free arm trails backward while the sword arm reaches forward; an open palm visibly supporting the shield, sparse runes, and a local impact ripple are not established. Mana 89 is readable. |
| `19-held-spell-final.png` | A cyan/violet effect and the readable `HOLD · SPARK ◆ FORCE ◆ FROST` sequence now establish a held combo, with useful distance to the soldier. The effect sits beside the heroine's head rather than visibly in an extended left palm; both hand placement and spell ownership remain ambiguous. The numeric rectangular mana panel still differs from the specified circular violet reservoir. |
| `20-pistol-final.png` | The heroine has a raised firing-like arm pose and a warm yellow burst appears near the enemy. The tiny brown pistol shape is difficult to distinguish from the sword/hand cluster. This still does not establish a muzzle-local flash, chalky smoke, or recoil, and the lower-right `FLINTLOCK` indicator is textual rather than the reference pistol glyph. Loaded/spent transition cannot be judged from this single capture. |
| `21-riposte-final.png` | The contextual `X RIPOSTE` prompt is present and uses the reported actual binding. It crosses the soldier/weapon silhouette; no narrow opportunity ring or strongly exposed, deflected enemy pose is apparent. The weapon-arm injury banner reports condition, but this still alone does not establish a corresponding impaired-limb pose. |

### Remaining priorities, in order

1. **Character silhouette and weapon pose:** the soldier's helmet/body proportions, oversized sword, and unclear braced stance are the largest remaining readability defects. The heroine needs the recognizable costume/hair/tail silhouette and clearly occupied hands. Treat this as substantial remaining visual work, not completed fidelity.
2. **Hand-linked magic:** align the ward with an extended open left palm and a lowered sword; visibly seat the held orb in that palm. Preserve the improved transparency, using a curved violet rim and compact impact detail instead of a faint box.
3. **Event emphasis:** place the riposte prompt clear of the enemy body and support it with visible deflection/opening; keep cantrip size below composed-spell size and make pistol effects originate at the muzzle. These changes improve identification without requiring more HUD prose.
4. **Arena treatment:** the perimeter is more coherent, but the suspended astrolabe base, sparse repeated flower stems, missing readable balustrade/right telescope/dome composition, flat mountain triangles, and washed mauve sky/floor remain far from the warm sandstone/cobalt-sky/indigo-floor reference. Large silhouette and palette corrections matter more than small ornament.

### Still missing from screenshot evidence

Reference 01 has no unmistakable matched-line blade-contact frame. Reference 02 now has a prompt but no clear deflection/opening frame. Reference 03 lacks a clearly captured shield impact and open-palm recovery pose. Reference 04 lacks an unmistakable interrupted reaction. Reference 06 has no opposing-projectile interception frame. Reference 07 lacks a clear muzzle-flash/smoke frame. Reference 08 has no injured, living surrender pose with dropped equipment and both choices. Held-spell release travel is also not shown here.

These are evidence gaps or visible presentation limitations, not claims that the corresponding mechanics failed. Animation continuity and the timing-dependent life/combat behaviors remain outside this static review. No runtime files were edited by the reviewer.

## Final addendum: bilateral repair and tighter framing

Astra High, 2026-11-24. Reviewed [arena](development/arena.png), [ward](development/ward.png), [held spell](development/held-spell.png), [pistol](development/pistol.png), and [riposte window](development/riposte-window.png). Paths are relative to this review.

The tighter framing makes the fighters and actions easier to inspect while retaining their separation. Both soldier legs and a more continuous bilateral body are now visible. The pistol capture shows an empty `FLINTLOCK` circle, supporting a visibly spent state; the held-combo sequence and `X RIPOSTE` prompt remain readable.

**The reference screenshot goal is not met.** These captures demonstrate a functional prototype presentation, but retain substantial silhouette, pose, and treatment differences: the soldier lacks the reference's convincing steel helmet and braced armored stance; the heroine's white forelock, plum costume, and long ornate tails are not readable; the held effect sits beside her face without clear palm support; the ward is a faint angular pane with the free arm behind her. The riposte prompt overlaps the soldier, and the pale simplified observatory remains far from the saturated, detailed reference setting. This verdict concerns appearance, not the separately reported passing gameplay checks.

Missing visual evidence remains: matched-line blade contact, a clearly deflected riposte opening, ward impact, cantrip interruption, counterspell interception, held-spell release travel, pistol muzzle flash/smoke, and injured living surrender with both choices. The reported subsequent limb-sever/terminal-pose changes and small aim-zone cue are not represented by these screenshots and are not visually verified here. This addendum requests no further runtime changes and does not infer an additional v1 gameplay blocker from static images.
