# WP-001 — A quarterdeck duel above the mountain

completed

## Goal

Build a playable Three.js skyship duel in this new game folder, authorized by the user on 2026-11-24. The player reads the mountain winds, orders a pass, and deliberately fires a broadside. The eight approved screenshot concepts guide the visual treatment.

## Done when

- A desktop browser opens a complete encounter between a player dirigible and a maneuvering enemy. Hull damage produces a clear victory or defeat and the encounter can restart.
- Fast, Normal, Slow, Drift, and Reverse orders change propulsion with perceptible inertia. A compass accepts heading orders and shows actual heading. An altitude meter accepts continuous altitude orders and shows actual altitude.
- Wind direction and strength vary with altitude. Indicators communicate local wind and expected wind at the ordered altitude. Drift, climb response, and turbulence visibly affect the tactical pass.
- A sunlit mountain shoulder divides a sheltered low canyon route from an exposed higher route with uplift. Terrain blocks passage and obstructs shots. Clouds affect visibility, while wind and turbulence make the routes play differently.
- Port and starboard firing cones follow actual ship orientation and have meaningful vertical limits. The displayed eligible gun count and per-gun hit estimate agree with firing eligibility, distance, turbulence, and obstruction. Player broadsides require an explicit fire action and visibly reload.
- A small embarked aircraft wing can be dispatched to Attack or Defend and recalled. Its visible sorties affect combat, with readable order and availability feedback.
- The player can judge ship heading, relative altitude, terrain clearance, and the next firing opportunity from the camera and HUD. The visual treatment includes striped teal/ivory and red dirigibles, suspended wooden gun decks, brass mechanisms, warm magic lift, saturated alpine scenery, and luminous clouds.
- Astra High reviews screenshots captured from the running game against its visual specification. The coordinator verifies the integrated controls and encounter and handles concrete failures through the owning implementation slice before escalation.

## Decisions

- Human selections on 2026-11-24 establish real-time quarterdeck command, continuous elevation, deliberate firing, engine telegraph, compass orders, altitude orders, altitude-dependent wind, and firing cones with accuracy estimates.
- The planner selects one sunlit alpine shoulder and branching canyon as the bounded battlefield. Aircraft recovery endurance, boarding, musket crews, campaign progression, and fleets remain outside this prototype.
- Start with the user-requested foundation and shared domain contracts. Implementation choices and concrete interfaces belong to the coordinator and implementation owners. Use Luna High for coherent feature ownership and Astra High for planning and visual specification/review as requested.
- Visual references are the eight PNGs in `C:/Users/andre/.codex/visualizations/2026/11/24/01a20cb3-3003-71e3-a7ff-7ab61593cae1/skyship-screenshots/`.

## Execution outcomes and boundaries

1. **Ship command and combat** owns authoritative movement, wind response, enemy decisions, firing eligibility, accuracy, damage, aircraft orders, encounter result, and restart. It consumes the agreed battlefield description and exposes the state required by presentation and controls.
2. **Battlefield and atmosphere** owns the navigable mountain/canyon environment, clouds, lighting, and environmental visual cues. Its terrain and weather appearance agree with the shared battlefield facts used by movement, visibility, and combat.
3. **Ships and battle presentation** owns readable airship and aircraft forms, camera framing, firing cones, cannon effects, and damage feedback. It displays authoritative state and events without independently deciding shot outcomes or navigation.
4. **Quarterdeck instruments and orders** owns the telegraph, heading compass, altitude meter, wind indicators, fire controls, aircraft commands, and encounter feedback. It submits orders and displays authoritative state and shot estimates.

All four outcomes depend on the integrated foundation and agreed shared contracts requested by the user. Once those exist, they can proceed concurrently in coordinator-assigned ownership areas. Integrated verification depends on all four outcomes.

## Protected scope

Changes stay within this new game folder. Existing games, their local work, shared deployment, and site publication remain outside the assignment. No wiki impact.
