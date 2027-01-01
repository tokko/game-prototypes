# Licences of the props

`props.glb` holds the geometry, `props_atlas.webp` (beside it, referenced by name) the colour.
Both are rebuilt by `tools/props/build.mjs`.

## Sources

| Nodes in `props.glb` | Source | Licence | What was changed |
| --- | --- | --- | --- |
| `wall_a`, `wall_broken_a`, `wall_broken_b`, `wall_breach_a`, `wall_half_a`, `wall_window_a`, `wall_arch_a`, `pillar_a`, `pillar_broken_a`, `column_a`, `rubble_a`, `rubble_b`, `stairs_a`, `crate`, `barrel`, `banner` | KayKit Dungeon Remastered 1.0 by Kay Lousberg, <https://www.kaylousberg.com> | CC0 1.0 | Weathered, broken and reshaped; loose blocks and a banner rod added; textures replaced |
| `dead_tree`, `dead_tree_lod1`, `brazier` | Leafless tree and bronze tripod brazier by Tevy, <https://tevy.dev/models> | CC0 1.0 | Simplified and resized, the tree's branches rebuilt as tapered tubes; textures replaced |
| `rock_a`, `rock_b`, `rock_c` and their `_lod1` | Rock kit of this repository, `games/halcyon-drift` | Own work of this project | Reshaped and simplified; textures replaced |
| `tent`, `waystone`, `waystone_glow`, `anchor_spike`, `anchor_cage`, `anchor_light`, `banner_pole`, `wall_low_a`, `wall_low_a_lod1`, `rubble_c` | Built by `tools/props/made.py` | Own work of this project | |

`props_atlas.webp` is painted entirely by `tools/props/atlas.py`, including the Ashen emblem and the
waystone carving. No pixel of a source texture is in it.

CC0 1.0: <https://creativecommons.org/publicdomain/zero/1.0/>. It asks for no credit; the game may
credit Kay Lousberg and Tevy all the same.

## Enemy models

The models in `../enemies/` are built by `tools/blender/ashen_model.py` from the Quaternius base
characters and "Modular Character Outfits - Fantasy" (<https://quaternius.com/>), CC0 1.0, reshaped
and with new textures. The Magister starts from `arcane-heroine.glb` in `games/arcane-duel`, which
is built on the same CC0 base.

## Using the nodes

Every piece is a top-level node, in metres, facing +Z, with its origin on the ground (some reach a
little below it so that they sit on uneven terrain). The origin of `banner` is under the middle of
the cloth; its rod is at about 6 m. Both flags have a front and a back, so the plain single-sided
material is right.

`rubble_a` and `rubble_b` are crags 3.5 m high. `rubble_c` is a heap of fallen blocks about 1.1 m
high, 3.8 x 2.2 m, for the foot of a ruined wall.

Glowing parts are child nodes, so that code can switch them:

| Node | Child | Meaning |
| --- | --- | --- |
| `waystone` | `waystone_glow` | Hide it for a waystone that is not lit yet |
| `anchor_spike` | `anchor_cage`, `anchor_light` | The cage and the pale light in it |

Materials: `props` (lit), `props_glow` and `props_light` (emissive). All three use the atlas.
