# WP-001 — Survive the first night

completed

**Goal**

Play a single dusk-to-dawn encounter as the arcane knight in a local browser using procedural Three.js visuals.

**Done when**

- A player can move and use her sword when she starts with zero mana.
- At sunfall a portal spawns horde beasts. Killing one leaves a soul whose collection provides mana.
- RMB opens the element radial. Sweeping through Water and Cold readies Ice. The player can fire a bolt or preview and paint a temporary wall on the terrain.
- The wall and fixed landscape affect enemy approach. Dawn burns remaining demons and loose souls and begins ice melt. Death and survival each have a clear outcome and allow restart.
- The shipped entry point uses simulation, rendering, and UI through the interfaces in the [architecture](../wiki/architecture.md). The [visual specification](../wiki/visual-spec.md) is checked against browser screenshots by its Astra author.

**Boundaries**

- References are guide images. Generate the runtime assets and effects procedurally. Keep simulation independent of Three.js and browser UI.
- This slice defers camp logistics, golems, turrets, the elite demon, later spells, and general-purpose dismemberment.

**Decisions**

- 2026-11-27. The user authorized the procedural prototype, separated simulation and presentation, Astra planning and screenshot review, and parallel Luna-high implementation ownership.
- 2026-11-27. The user chose the first-night survival slice with sword kill, soul pickup, Water plus Cold, ice bolts, a painted ice wall, and dawn.

**Verification**

- Browser play confirmed sword combat, soul-funded Ice, wall preview and placement, bolt casting, death, survival, and restart. The seeded simulation also exercised both outcomes independently.
- The Astra spec author reviewed the browser captures and directed changes to framing, silhouettes, cliffs, ice, and dawn. The gameplay slice is playable. Reference-level fidelity remains open, especially character proportions and surface detail, individual crystal shapes, and environmental richness.
