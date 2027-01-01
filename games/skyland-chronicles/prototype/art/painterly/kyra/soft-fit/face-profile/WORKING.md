# Kyra profile correction

`profile.py` opens `../../style-pass/makeup/Makeup.blend` in Blender
5.3.1 and edits only the existing portrait key on `KyraFit`.
The original bust-support key is retained for the assembly step to
replace with the final soft-fit version. No change to the UVs, weights,
native polygon order, eye inserts, liners, or packed dark glam textures.

The approved side panel in `../../head-fit.png` gives roughly 2.3 px/mm
between the eye and chin. It places the nose 33 mm ahead of the eye,
the upper lip 22 mm, and the chin 13 mm. Measured from the previous
98.6 mm corneal plane, this mesh reads 33.3, 23.1 and 11.2 mm.
The profile correction changes depth across the brow, nasal root,
bridge, tip, lips and chin. It lifts the underside of the jaw and
softens the transition from the cheek to the mandible.

Run `proof.py` in Blender background mode for CPU portraits.
`comparison.html` aligns the two side renders to the reference panel.
The numbers in `Comparison.png` are the nasal root to tip distances
parallel to the forward axis, measured at vertices 133 and 297.
Feature heights are retained for front-view continuity, leaving
the nose and lips slightly higher than in the painted reference.
