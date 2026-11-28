# Demon Siege wiki

This wiki describes an original 45° action and settlement-defense prototype. The [Three.js entry point](../prototype/index.html) lives in `../prototype/`. The concept PNGs in `../reference/` are visual guides for the people and agents building it. Runtime models, materials, effects, animation, and interface art are generated in code.

| Start here for | Read |
| --- | --- |
| Player goals, mechanics, and game rules | [Game design](game-design.md) |
| Playable milestones and current scope | [Slices](slices.md) and [packet index](../backlog.md) |
| Domain ownership and public interfaces | [Architecture](architecture.md) |
| Shot targets, silhouettes, materials, and HUD | [Visual specification](visual-spec.md) |

Use the game design for durable rules, the active packet for delivery scope, and the architecture for interface ownership. Put mechanics changes in the relevant source domain and update the corresponding wiki page when a documented rule or interface changes.

From the repository root, run `python -m http.server 8783 --bind 127.0.0.1 --directory games/demon-siege/prototype` and open `http://127.0.0.1:8783/`. The page loads Three.js through the same pinned CDN import pattern used by the repository's static prototypes.
