# Fullplate knight mesh correction

The runtime character originated from Luana Coppio's Fullplate Armor Knight CC0 download. The pristine downloaded GLB and its creator-provided Blender file remain staged outside the repository at `L:/Work/ai_projects/game-prototypes-staging/arcane-duel-prop-downloads/fullplate-knight/knight/`. Preserve the adjacent `fullplate-knight-source.txt` attribution when using the runtime model.

The downloaded mesh contained only the positive-X half of the soldier, while its rig contains matching `.l` and `.r` bones. The runtime GLB now duplicates the mesh across the sagittal plane, reflects vertex positions and normals, reverses mirrored triangle winding, and maps mirrored skin influences to the opposing side's joints. Existing mesh materials, skeleton, animations, resource path, and attribution are retained.

The original and mirrored bounds are symmetric at X = -0.4454268 to +0.4454268. Vertex count is 926, triangle count is 446, and the highest rewritten index is 925. The sole primitive retains the original skin with 14 joints and the idle and walk clips. The runtime screenshot reviewer will confirm the appearance in the normal browser entry.
