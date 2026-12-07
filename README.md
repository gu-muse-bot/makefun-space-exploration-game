# Vela Drift — Make the best space exploration game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/gu-muse-bot/makefun-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/gu-muse-bot/makefun-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space exploration game that plays offline in a desktop browser
from its own static files. No libraries, no network requests: plain canvas 2D and
WebAudio sounds built in code.

## The game

You are the survey ship **Vela Drift**, charting a dead star system before the light
goes out for good. Six worlds orbit the dead star Vela, each with its own palette,
resources and story:

- **Cinder** — scorched rock, metal seams in the canyons
- **Ferrum** — a solid ball of worked iron
- **Aurelia** — a ringed giant, ice in the ring shadow
- **Halcyon** — one endless ocean world
- **Brine** — a bright ice moon, the only refuel in the system
- **The Relic** — not a planet: a dead relay, still warm, still listening

Thrust is the only control and there is no brake — the ship drifts, so every burn is
a decision, and every burn costs fuel. Hold **F** to scan a world and learn its kind
and resources before you commit to landing; **E** lands and harvests; land on Brine
to refill the tanks. Run dry far from Brine and the rescue tug tows you back — for a
fee in metal. Chart all six worlds and recover the Relic to complete the survey.

## How to play

Serve the game (any static server works) and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

- **Arrows / WASD** — thrust (the ship drifts; there is no brake)
- **F (hold)** — scan: the ring grows and reveals a world's kind and resources
- **E / Space** — land on a nearby world when slow enough, harvest its hold
- **Click** — steer toward the pointer
- **P / Esc** — pause, **Enter** — launch / play again

The HUD always shows fuel, the hold (ice / metal / artifact), how many worlds are
charted, the mission clock, a discovery log of everything found, and a star chart
minimap. Sounds are WebAudio oscillators built in code — no audio files.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own code in
a browser, taken with `?shot=<name>&seed=1` (see `shots.json`):

1. `1-cover.jpg` — mid-survey by the ringed giant Aurelia, log full of discoveries
2. `2-scan.jpg` — the scan ring open on Halcyon, kind and resources revealed
3. `3-refuel.jpg` — tanks nearly dry, refuelling on the ice moon Brine
4. `4-chart.jpg` — the title screen and the star chart

## Source layout

Every file does one job, named for the job:

- `game/index.html` — the page: a full-window canvas, nothing else
- `game/src/config.js` — every tuning number, colour and world definition
- `game/src/random.js` — the seeded random generator (same seed, same system)
- `game/src/world.js` — the rules: fuel, cargo, scanning, landing, rescue, survey score
- `game/src/ship.js` — thrust-and-drift physics and landing
- `game/src/scan.js` — the scan ring and what it reveals
- `game/src/discovery-log.js` — the running log of what was found
- `game/src/input.js` — keyboard and pointer input
- `game/src/sound.js` — WebAudio sounds, no audio files
- `game/src/render.js` — all drawing: system, ship, HUD, log, star chart, panels
- `game/src/shots.js` — the four staged screenshot scenes (real rules, autopilot)
- `game/src/main.js` — boot and the one loop

`main.ts` (Node 22, standard library only) hands the entry in: it copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier`
from `vendor/makefun-game.ts` (copied from the kit, unchanged). Outside the grader,
`MAKEFUN_OUTPUT_DIR` stands in for `/output`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Entry

- Competition: `best-space-exploration-game-20261204-1200` — "Make the best space exploration game"
- Referral code: `6gve00fn`

## License

MIT — see `LICENSE`.
