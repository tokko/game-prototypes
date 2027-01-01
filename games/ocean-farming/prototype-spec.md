# Ocean Farming: prototype design specification

Visual references: [original concept images and contact sheet](reference/README.md). These are visual guidance, not runtime assets or implementation evidence.

## Status and source of truth

The beach-to-sunset implementation now has a [playable entry point and run instructions](README.md). This specification records the design checkpoint that preceded it.

This checkpoint records the confirmed first-slice design and the open choices at the time. The original image session ended at screenshot feedback.

Source: original local Codex thread `01a289a3-7720-77c1-aca7-f8570c108d72`, recorded in `C:/Users/andre/.codex/sessions/2026/12/18/rollout-2026-12-18T15-52-01-01a289a3-7720-77c1-aca7-f8570c108d72.jsonl`. The original concept was sourced from its user messages and completed assistant text; later direct instructions from Andreas establish the revised first slice and later Understone integration below. User choices take precedence; assistant interpretation and unanswered questions do not establish approval. No transcript or images are imported here.

The owning desktop's native `codex_app.read_thread` / `codex_app.send_message_to_thread` tools were not exposed to this continuation. This file is the requested documentation fallback. The original thread was not messaged or resumed; its writer lock was not touched. Repository-local `.agents/skills/threejs-prototype/SKILL.md` informed the proposed slice and acceptance structure. No applicable repository `AGENTS.md` was found in the project or its relevant ancestor paths.

## Confirmed concept and player experience

- First-person aquaculture and fishing in an ocean-focused sandbox. Grow seaweed and raise fish and shellfish in the water. Swim, dive, gather and build around those farms, with floating and underwater infrastructure supporting cultivation, harvest and processing. Land crops and hydroponic vegetables are possible later additions.
- The surface is realistic, vivid, beautiful and cozy, with calming rod fishing and vistas. Depth changes the mood to dark, oppressive, claustrophobic caves and thalassophobia. Extensive interconnected caves/tunnels and several large leviathans are part of the intended game.
- Most wildlife is passive. Some predators threaten the player. Harpooning medium/large fish supplies commissions; smaller surface fish suit a rod. Shellfish traps for crayfish, lobster and crab should be worthwhile investments.
- This is base building and survival with automation elements. Automation supports the player's time and exploration rather than becoming the whole game. Food and water matter. Using the sleeping bag at camp is optional and skips to dawn. Desalination and power generation support ocean operations. Irrigation is a consideration for a later land-farming system.
- Early fishing work is manual: catching, dressing, descaling, gutting and filleting. Ice and salt matter before refrigeration. Advanced processing machines free time to gather, fish, explore and take more commissions.
- Build mainly on pontoons or underwater, with windows onto reefs and fish. Deep processing bases support fish that cannot survive depressurization: process/can under pressure and bring products up in pressurized containers.
- Vehicles and equipment support deeper work: submarines, trawlers, motorized swimming aids, dive suits, oxygen tanks, rebreathers, flippers, knives and guns. Large passages accommodate a sub; other routes require disembarking and swimming.

## Confirmed economy and progression

Standing orders require a specified quantity, species/product, processing method and delivery interval. The user's examples are processed seaweed by mass per several days, and a bonus commission for one salted swordfish; these are examples, not tuned starting contracts.

Deliveries earn money and money buys technology. The user described quota-based unlocks, but the exact relationship between quotas, cash and access to tech remains open. Loans charge interest and influence whether an investment is worthwhile. A more advanced contract can justify breaking an earlier contract and repurposing infrastructure, for example redirecting seaweed into a more profitable complex product instead of duplicating a supply line. Penalty formulas and rates are unspecified.

Caves may contain rare fish or materials for one-off auctions or sales to luxury retailers/restaurants. The player can instead mark a discovery and return later conservatively. Exploration also discovers locations for further farms. Once a farm runs, the sandbox allows continued farming/fishing, exploration and expansion; exploration for rare finds and expansion sites is expected to attract much of the freed time.

If a leviathan eats the sub, the sub is lost and its cargo is gone. The player may be stranded deep with limited oxygen. Immediate survival and breathable air take priority; financial consequences follow naturally. Do not replace that loss with an automatic safe return, cargo refund or a debt-only penalty. The precise escape, death and recovery rules remain unresolved.

## Assumptions and interpretations, not confirmed requirements

- Charging money for building was proposed tentatively by the user. Construction prices, material costs and financing details need a decision.
- Forest hunting and trapping were suggested as possible complements, not a committed first-slice system.
- The completed assistant interpretation that a cave can become the next farm site is consistent with the user's expansion intent; exact site selection and settlement rules are undesigned.
- The assistant's forested island, warm wood and orange float visual continuity are concept-image choices awaiting feedback. They are not approved visual constraints.
- Visible concept-screen interest rates, exit fees, quantities and gauge readings are illustrative, not authoritative balance data or interface requirements.
- Andreas confirmed the revised first-slice sequence and soft-lock guidance. The current target is desktop, with touch playtests during travel. Control tuning is provisional.

## Confirmed first slice: beach, reef and sunset

Spawn on land at a beach. A trial order for dried wild kelp gives the player a reason to visit the reef on the first dive. The dive reveals the reef and offers an optional kelp harvest. After it, scavenge bait for the first fish catch. The fishing pole is the first catch method, and bait type determines which fish can bite. Catch one fish, prepare it, grill it over a fire, and eat while watching the sunset. A plastic solar still supplies fresh water.

Include a distant predatory leviathan sighting that evokes thalassophobia through scale and depth. A separate whale is calm ambient wildlife. The predator passes offshore beyond the reef during the first dive. The player can watch from the reef and continue straight back to the beach.

**Platform and controls**. The release targets desktop. The Three.js prototype supports touch playtests during travel. Use a left movement stick and a right stick for continuous yaw and pitch. Tap its centre to level the view or drag the scene for free look. Swimming forward follows the view outside a small level zone. Dive, Surface and low-air recovery override pitch steering. Tapping the objective diamond faces the destination on foot or while swimming. Keep soft-lock guidance for nearby land interactions. Tuning remains provisional. Auto aim must not bypass bait eligibility or turn the exploratory dive into the first catch. No speargun or dive harvesting supplies the initial fish.

### Starting resources and complete sequence

Keep fishing and camp work on the beach. The shallow reef leads out to a deeper wild kelp shelf about 1 km offshore. The player can drive the skiff in third person or skip the crossing in either direction, and the intervening reef and coast are open to exploration. The beach spawn and sequence above are confirmed; starting inventory and resource distribution below are provisional implementation choices to ensure the loop can be completed without a prior economy.

1. **Beach start:** orient on land, learn navigation/look, and enter the water. Provide or make locally obtainable the means needed for the first dive, pole fishing, preparation, fire and fresh-water procurement without requiring money, contracts, a farm or a cave unlock. Exact equipment, how it is acquired, starting quantities and oxygen system are open. Do not silently start the player with a caught fish or already obtained drinking water as substitutes for these actions.
2. **Reef reveal:** take the skiff or swim to the outer reef, dive through the reef and follow the drop-off to the giant kelp forest, then return to camp. Terrain tiles generate seeded coral, vegetation and shoals. Fish alter course to give approaching divers room. Harvesting wild kelp supplies the trial order and yields seed. The player can leave it for a later trip. The calm whale, distant hunter and crab-squid leviathan pass separately, and the first fish still comes from pole fishing after the dive.
3. **First mission after the dive:** prompt the player to scavenge bait, obtain it through an actual interaction, and make the selected bait type legible. Exact bait species, location and scavenging method are open; do not decide that bait must be dive-harvested. Enough eligible bait must be obtainable from the beach-start loop without a purchase or circular prerequisite.
4. **First catch, with a pole:** choose/equip bait and fish with the pole. A bite can come only from fish eligible for that bait type. Communicate cast/bite/catch states and the caught fish. Time the cast, watch the float, hook on a bite and reel in bursts to manage tension. Show the fish clearing the water before awarding it. The prototype keeps bait after a miss or broken line. Species and balance remain open. A bounded test setup may expose at least two bait types with differing bite-eligible fish sets to prove the rule; those types and fish identities are candidates, not new confirmed species.
5. **Prepare and grill:** prepare the caught fish, then grill it over an actual fire. Show distinct caught, prepared, cooking and edible states. Exact preparation steps, tool interactions, fire-making/fuel, cook time and burn mechanics are open. The first slice must include preparation and fire cooking, without requiring the full later descaling/gutting/filleting simulation.
6. **Fresh water.** The player can set up the plastic solar still before the first dive. Each batch needs a bucket filled at the shore and poured into the tray. The trial balance is 90 seconds of daylight per drink and one portion of salt. Store up to six salt portions for curing. The still pauses at night. Drinking the first batch unlocks the sunset meal once the fish is grilled.
7. **Sunset meal:** eat the grilled fish while watching the sunset from land. A safe framing that leaves the sunset visible during the eat action is a provisional presentation target. The fish is consumed once, and the player receives clear eating/completion feedback. Whether time advances naturally, is paced by progression, or waits at sunset is open; the essential meal must not become impossible because the player explored slowly.

### Success, recoverable failure and restart

Success is the complete beach-to-reef-to-bait-to-pole-catch-to-preparation-to-fire-grilling-to-sunset-meal sequence, with fresh water procured during the slice and the distant leviathan sighting included. These are observable slice milestones, not a final sandbox victory condition. The first dive and first catch remain distinct activities.

Unsuccessful fishing must not award a fish; ineligible bait/fish pairings cannot produce a bite. Exact scarcity, hunger/thirst penalties, drowning, lost catch, burning and recovery rules remain open. A failed attempt must have an accessible way to retry rather than requiring an unavailable first resource. Do not inherit Understone's pool teleport or invent a leviathan attack as the opening failure case.

Proposed review Restart resets to the beach, initial inventory/resources, mission order, selected bait, fish/food states, water-procurement progress, time/sunset pacing and encounter/sighting state, clearing held input and unfinished interactions. It must permit the whole sequence again without duplicate food, rewards or spawns. This is a provisional prototype reset contract, not a decision about the final game's saves, death or rescue.

## First-slice state, resources and feedback

| Area | Required observable behavior | Open detail / limit |
| --- | --- | --- |
| Beach/reef traversal | Land spawn, walk/swim/dive, reef reveal, return onto land | Dive equipment, depth controls, breath budget and danger tuning |
| Mission order | First post-dive mission is scavenging bait; catch follows separately | Exact prompts and progression triggers |
| Bait and fish | Scavenged bait is selectable; type controls bite eligibility; pole yields first catch | Types, species, quantities, consumption and bite/reeling rules |
| Food and fire | The same catch progresses through preparation, grilling over fire, and eating | Tool, fuel, cooking gestures/timing and hunger model |
| Fresh water | Player procures usable fresh water during the slice | Source, method, equipment and timing |
| Leviathan | Distant visible scale/depth cue that evokes dread, without combat or pursuit | Appearance, distance, timing and location |
| Mobile input | Twin virtual sticks permit navigation/look; soft-lock auto aim assists aiming | Gestures, target rules, tuning and exact layout |
| Outcome/reset | Clear completed meal/water progress and repeatable beach restart | Final save/death policy remains undecided |

Provide readable prompts and feedback for bait identity/eligibility, bites, catch inventory, preparation/cooking/eating, usable water and completion. Visually distinguish an interaction target from decorative reef life. Actions with unmet prerequisites explain why and do not partially consume resources. Keep touch controls readable and reachable without covering the fish, interaction target or sunset. No opening HUD/control should imply that unavailable farm, cave-building, speargun or submarine systems can already be used.

## Observable acceptance checks for the first slice

These are intended checks, not executed gameplay results.

1. **Full loop:** from a fresh mobile start on land, complete the reef exploration and return before receiving the bait-scavenging mission; scavenge bait, catch one fish with a pole, prepare it, grill over fire and eat while the sunset is visible. No dive catch, speargun, farm payment or cave route upgrade substitutes for a step.
2. **Bait-dependent bites:** using a declared provisional eligibility table with at least two differing bait types, verify eligible fish can bite and ineligible fish cannot. Observe a successful pole catch; a failed/ineligible attempt must not grant a fish. Use controlled rule cases as well as ordinary play rather than relying on a short random wait. Soft lock must not override bait rules.
3. **Food continuity:** follow the caught item through distinct prepared, grilling, edible and consumed states. Reject eating uncooked/ineligible items under the selected rules; verify one consumption and no duplicate fish. This does not require a full anatomy simulation.
4. **Fresh water:** starting with the slice's stated resources, reach and perform the chosen procurement method and observe usable fresh water obtained. Record its still-provisional source/method/timing before testing; do not claim an undecided method implemented.
5. **Distant leviathan:** observe a visible distant creature with legible scale and separation from the safe route. Confirm no fight, chase, forced damage or vehicle-loss beat is triggered and the player can finish the opening. Review whether the framing actually evokes dread; a hidden spawn flag is insufficient.
6. **Touch**. On a physical mobile device, including both Pixel 9 Pro Fold layouts when available, hold the right stick to turn continuously and aim up or down. Swim forward with the left stick and check that depth follows the view. Test a centre tap to level, a free-look swipe, manual depth overrides, simultaneous sticks, release, loss of focus and resizing. Exercise soft-lock guidance, fishing, preparation, fire, water and eating without a mouse. Check prompt readability and usable action targets. Tuning remains provisional. No device frame rate is claimed from this document.
7. **Recovery and restart:** retry an unsuccessful fishing attempt without a soft lock, then complete the loop; restart from the meal and verify a fresh beach sequence with no stale inventory, held input or duplicated resources. Test slow exploration against the chosen sunset timing policy so completion remains reachable.

## Understone cave network: later prototype phase

Andreas's cave integration direction remains: explore and sketch an unfamiliar route, hunt/collect darkness flora/fauna for immediate returns or farm cultivation, then blaze trails/build infrastructure for faster, safer repeat visits while preserving frontier risk. It follows the confirmed beach/reef/first-meal slice; it is not the opening mission or its prerequisite.

The [Understone source index and reuse plan](understone-reuse-plan.md) retains code research, exact repo-relative paths/symbols and the later proposed one-resource/one-route-upgrade proof. Its source and reference checkout stay intact. Fixed authored guide ropes/shortcuts are not already player-built infrastructure; route-constrained movement, terminal Sunwell freeze, pool retry and notebook-only persistence need adaptation. Glowcaps, exact species/gear, unlock costs and tuning remain candidates. No integrated cave behavior is verified.

## Later design retained, former first-slice milestones deferred

The superseded opening proposed a pontoon, a powered processing upgrade, and cave discovery, marking and a one-off sale. Retain those as later farm-economy and cave candidates. Loan interest, breaking or repurposing contracts, selling or cultivating rare finds, and route construction remain part of later design exploration.

After the opening, the core farming progression adds seaweed cultivation, fish and shellfish farming, and more marine species. Other later systems include harpoons, shellfish traps, detailed dressing/descaling/gutting/filleting, salt/ice/refrigeration, utility networks/desalination infrastructure, auctions/luxury buyers, additional farms, forest activities, vehicle/equipment progression, deep pressure processing and extended cave ecology. The opening includes fresh-water procurement, simple fish preparation, fire grilling and the distant leviathan sighting.

Predator combat, leviathan pursuit, submarine damage/destruction and loss of cargo are not in this first slice. The previously confirmed later consequence remains: a consumed sub and cargo are gone, survival/air comes first and debt remains afterward. Test that in its later vehicle/deep-water milestone, not in the reef introduction.

## First aquaculture slice

The trial asks for two dried kelp. Cut the wild stand by the reef for a fresh batch and seed. Gather driftwood and strip flax into cord. Place a drying rack on clear sand, hang the fresh kelp, collect it after dawn and deliver it at the order board. The trial pays six coins and unlocks the shallow kelp bed, purchased materials and finished builds. Accept the recurring order at the board when ready.

The workshop guides the player to free renewable local materials. A translucent ghost follows the player's aim and can be rotated. A valid placement consumes the supplies or kit price and builds instantly. Materials can also be bought individually after the trial. A later solar cabinet can be assembled with gathered supplies and paid electronics or bought ready-made. Costs are provisional.

Anchor a bed in the shallows near camp and tie the wild seed to the first rope. Each cut leaves it growing for the next batch. After the first repeat delivery, a second wild seed can start the other rope. Each gives two fresh kelp. An early cut leaves the younger rope growing and a full cut synchronizes both. The recurring order pays eight coins per batch, with a 30-second pickup interval after each accepted delivery. Kelp on the open rack finishes at the next dawn. Bed growth takes 24 seconds. The powered drying cabinet and red dulse use their own timers. After the sunset meal, the player can stay out after dark or sleep in the camp bag until dawn. Overnight time advances kelp growth, drying, wild regrowth and the pickup interval.

The [aquaculture concept screenshots](reference/README.md#aquaculture-concepts) guide the kelp, bed and rack.

## Oyster baskets and bream pen

The oyster kit costs four coins after the kelp trial and the first sunset meal. Set three mesh baskets in the protected bay and stock them with starter spat. A batch of four market oysters grows in 46 seconds and sells for ten coins. Harvest leaves broodstock and starts the next batch. Sleeping advances growth, alongside kelp and rack timers.

The first oyster sale opens an eight-coin bream pen kit. Moor the pen and stock it from the surface. Feed two fresh kelp once per batch, then net three market bream after 63 seconds of growth. The fish buyer pays 14 coins, and the remaining fry stay in the pen for the next ration.

## Pontoon and mixed seafood order

The first bream sale unlocks a 12-coin pontoon. The ramp and deck are walkable. The cooler packs four oysters and three bream into one order. After 12 seconds of chilling, collect the box and bring it to the shellfish buyer for 30 coins. The cooler can finish the job overnight. The first mixed delivery unlocks the diver’s bunk.

## Automation slice — first employee

After the beach-to-sunset opening, the player can hire employees to handle recurring aquaculture, harvest and processing work while they explore. Employees have ongoing wages and need housing and supplies. Recruitable characters can draw from the adults in the trailer, with distinct specialties, routines and personalities.

The [employee concept screenshots](reference/README.md#employee-automation-concepts) show the hiring interaction, oyster harvest and crew quarters.

The first hire is an oyster diver. Build her bunk for nine coins, hire and assign her at the crew board, then stock shared food and fresh water. Each 16-second shift costs two coins, one meal, and one water. A four-coin bundle stocks three of each provision. She lifts four market oysters from the same baskets the player uses, leaves broodstock and brings the harvest back to the crew crate. She waits if the baskets are empty, if the crate holds eight oysters, or if wages or provisions run short.

The board and Farm panel can pause or reassign the diver after the current trip. She can also lift four mussel clusters in 27 seconds or cut a full shallow kelp crop in 20 seconds for the same cost. The eight-item crate holds all three harvest types. A solar cabinet set to kelp uses spare kelp from the crate first, keeping a two-kelp reserve for a stocked pen. The same costs, storage and battery limits apply overnight. Later roles and housing expansion remain open.

## Open decisions

- Fresh-water source, procurement method, necessary equipment and timing within this slice.
- Bait species/types, fish eligibility sets, bait consumption, bite timing, catch interaction and preparation/fire/cooking detail.
- Initial equipment distribution, diving/air model, survival pressure, failed-attempt recovery, and sunset/time pacing.
- Touch layout, vertical dive gestures, action gestures, soft-lock targets, aim tuning and final desktop bindings.
- Future refinements to the offshore leviathan appearance and staging.
- Later economy: whether auctions alone sustain a business or standing orders gate tech, construction costs, contract penalties, interest and repayment/default rules.
- Later cave/farm species and equipment, world persistence/pause rules, death/rescue/cargo recovery and bankruptcy policy.
- Image feedback, achieved visual fidelity and multiplayer. The larger world and cave development are reserved for Unreal.

## Verification status

Verified in documentation work: the project, original session text, repo-local prototype skill and existing references were checked; the spec and Understone reuse note were updated/read back. Understone's earlier code research and narrow route-rule probes remain documented in its reuse note; they do not validate this beach/reef/fishing/cooking loop.

The verification above describes the design checkpoint. Runtime checks and any remaining gaps belong to the playable iteration.
