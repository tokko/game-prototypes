# The Revenant of Arcanor

A portrait-first Three.js combat prototype set on a terrace and adjoining bridge in upper Arcanor. Silas and Nilia face Ilyan Vask and his sorcerers while Sylvara duels Mercurial. Lirien starts under Vask’s psychic imprint and becomes playable at the start of round three if she survives.

## Play

From this directory, run `python -m http.server 8782` and open [the local game](http://127.0.0.1:8782/). The game needs a WebGL 2 browser and loads Three.js from jsDelivr.

Tap a party member, an action and a destination or target. Check the preview before confirming. You can switch characters any time during the party phase. Each hero spends their own movement, main action and quick action. End the phase to let the enemy act. Cross the stairs to intervene in the other fight.

## Production references

- [Character animation credits](assets/animations/README.md)
- [ImageGen turnaround prompts](reference/turnarounds/image-prompts.md)
- [ImageGen combat reference prompts](reference/combat-feature-prompts.md)

The encounter adapts the post-Anchor confrontation from the Arcanor canon at novel-pipeline revision `95bfc2b9c`. Map geometry, range, action costs, recovery timing and encounter tuning are prototype decisions. The corrected [Lirien](reference/turnarounds/lirien-canon.png) and [Sylvara](reference/turnarounds/sylvara-canon.png) sheets supersede their earlier mockups. Lirien wears a long loincloth, minimal torso clothing and thigh-high heels. Sylvara wears a long loincloth, a crisscross halter, a lace shrug and thigh-high platform heels.
