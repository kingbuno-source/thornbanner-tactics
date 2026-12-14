# Thornbanner Tactics

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kingbuno-source/thornbanner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kingbuno-source/thornbanner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics game in the browser, built for the
[make.fun](https://make.fun) "best turn-based tactics game" bounty:
https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

Lead Mara Vane's Thornbanner company against Ghorza the Thorn Tyrant across
**6 campaign missions + skirmish mode**, with **8 hero classes**, **9 enemy
kinds** (including the boss), **14 abilities**, **7 terrain types** and
**3 difficulties**.

- Initiative turn order — every unit activates once per round, fastest first.
- Translucent blue move wash with a dotted path (cost at the destination),
  red-corner weapon-range overlay that never hides the board, and a full
  damage forecast (hit%, damage, crit, counterattack, terrain modifiers)
  before you commit to a blow. Misses explain themselves in the battle log.
- Flanking and telegraphed intent: pin a foe with an ally beside it and the
  next strike flanks for +15% hit and +2 damage; every enemy wears an
  intent tag (⚔ strike, ⚓ root, » charge, ✚ mend) naming its target, so
  you position against a visible threat.
- Terrain that changes the plan: thornwood cover, hilltop range, slow rivers,
  bridges, healing forts, walls that block shots.
- Abilities that combine: root a brute, rally the line, veil in smoke,
  shield-wall a bridge, backstab a flanked foe, volley a packed bank.
- Enemy AI that mends its wounded, roots your chargers, charges your soft
  heroes and hunts the weakest target it can reach.
- Win by rout, by seizing the banner tile, or by felling the boss.
- Mouse + keyboard (arrows/WASD, Enter, 1-2, Space, E, T, Esc, M).
  Static files only, no network, no assets — serve `game/` and play.

## Layout

- `game/index.html` + `game/src/` — the game, one job per file
  (terrain/class/ability/enemy/mission tables, pathfinding, combat forecast,
  turn order, enemy AI, battle state, board/unit/HUD renderers, input).
- `screenshots/` — four real renders of the game.
- `main.ts` — copies `game/` and `screenshots/` to the output directory and
  writes `dossier.json` via `vendor/makefun-game.ts`.
- `LICENSE` — MIT.
