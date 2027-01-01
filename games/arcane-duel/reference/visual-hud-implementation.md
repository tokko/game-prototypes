# Arcane Duel HUD implementation

Implemented the HUD treatment in `../index.html` and `../style.css` against [the visual specification](../visual-spec.md) and [WP-002](../packets/WP-002-reference-quality-visuals.md).

- Reframed mana as a violet and gold circular dial with the existing live numeric readout and meter. The meter continues to expose its native accessible value and visibly shows spending beneath the number. Prepared runes remain bound to the existing `#runes` state.
- Replaced the pistol wordmark's primary role with a small inline flintlock silhouette and kept the existing dynamic loaded/spent `#pistol-charge` indicator.
- Styled the existing left, high, and right guard spans as small outlined indicators. Existing `selected` and `threat` classes now use separate gold and red cues.
- Moved the full binding list into a closed native `<details>` control. Keyboard and screen reader users can open the list. A single summary remains visible in play.
- Kept all JavaScript-bound IDs: `#mana`, `#mana-value`, `#runes`, `#status`, `#aim-zone`, `#prompt`, `#pistol-charge`, `#result`, `#result-text`, and `#restart`. Combat state and input bindings were not changed.

The external screenshot comparison against the eight game references belongs to WP-002's Astra High presentation review. The visual dial is a frame treatment. The existing linear `<meter>` remains the exact live mana fill because the bounded task owns markup and CSS, not the JavaScript state binding.
