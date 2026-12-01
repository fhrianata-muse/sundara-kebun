# Sundara Kebun — Gardening Game

A complete original gardening game for make.fun
`best-gardening-game-20261201-2200` (account @expylar). MIT license.

**The game.** You run a small tropical garden for one 28-day season.
Plant 6 crops on 6 beds, water them, and harvest for coins. Water and
soil moisture carry between days — a bed watered yesterday grows twice
as fast today. Each week a different crop pays double, so every day is
a real choice: plant now, or wait for the season that rewards it.
Reach 500 coins before the season ends.

- 6 crops on different schedules (3–9 days), 5 growth stages each,
  drawn procedurally — every plant is recognisable at every stage.
- Water can (12 water/day, refill at the well), energy (20/day),
  weather (rain waters everything for free), season calendar.
- Day ends cleanly with a night summary: what grew, what you earned,
  tomorrow's weather. 28 days, then the season verdict.
- Keyboard + mouse (1–6 seeds, W watering can, Space end day,
  R restart, click a bed to plant/water/harvest).

**Play it.** Serve `game/` with any static server and open
`game/index.html` — no build step, no network request. Screenshots are
staged states of the game's own code (`?shot=cover|water|harvest|night`).

**Hand it in (make.fun).**
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/`
and `screenshots/` to `out/` and writes `out/dossier.json`.

[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/fhrianata-muse/sundara-kebun/rank.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/fhrianata-muse/sundara-kebun/reward.svg)](https://make.fun/c/best-gardening-game-20261201-2200)

Entry for the make.fun bounty "Make the best gardening game"
($100 pool, 50 paid places, fee $0).
