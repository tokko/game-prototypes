# Plan critique: what was rejected

Two critics, 49 issues (21 on the rules, 28 on the engineering), checked on 2026-12-31. No issue was rejected as a whole. The fixes are in `TECH.md`, `ARCHITECTURE.md` and, for numbers and names, `VISUAL.md`. `DESIGN.md` was not changed; where the build differs from its wording, `TECH.md` 24 says so.

## Rejected in part

| Issue | The part that was not taken | Why |
|---|---|---|
| Afterglow and the matching order | Frost on a Cracked target should only chill | Stone to Frost would then be the one shift of twenty whose sheath causes no reaction. It is a Shatter at the strength of a chilled target (x 1.5) |
| Afterglow and the matching order | `quench` gets priority 95 | It is a fixed first rule instead, followed by Shatter on ice; after them the newest prime decides. If priorities decided before age, an old Wither would take the reaction the player has just set up. In a trial of the matcher in Node all chain lines of `DESIGN.md` come out in 36 of 36 timings, the naga line in 10 of 10 |
| Ice melts under people | a swimmer moves by himself to the nearest shore at 1.5 m/s | Taking control away in a fight feels like a fault. The player steers, at 2.5 m/s; only without input, or under AI, the course is the nearest shore |
| Menu on the phone | a new button beside pause | MAP at (716, 30) becomes MENU while paused: no new position in a row that is already full |
| Clock and pause | the clock also stops while `input.ui.menu` is set | That would be a second kind of pause, unknown to the simulation. Opening a menu sends the `pause` command |
| 150 draw calls on Low | the split 45, 35, 25, 30, 15, and terrain in 8 merged chunks | Blob shadows for enemies need 13 shadow calls, not 25, and effects need 40, not 30. Terrain as instances of three patches is 3 calls. The sum is the same |
