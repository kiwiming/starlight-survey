# Starlight Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/kiwiming/starlight-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/kiwiming/starlight-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Pilot the survey ship **SS Kestrel** across the procedurally generated **Veyl Sector**.
Scan nine worlds, log what you find, and bank **220 survey data** before the
five-minute window closes. Distant worlds pay best — but every burn of fuel
is a choice, and two outer worlds bite back with hazards that tax each visit.

## How to play

- **WASD / arrow keys** — thrust (thrust-and-drift flight, no brakes)
- **E** — scan the selected world when in range
- **Space** — land on a nearby world when slow enough (hauls salvage, refuels)
- **Click a world** — select it, and scan at once when in range
- **M** — mute · **R** — restart after the run ends

Scan to reveal a world's resource and richness; land to haul salvage and
refuel. Survey data is the goal — reach 220 before the clock or the fuel
runs out.

## Play it

Serve `game/` with any static server and open `index.html`:

```sh
node serve.ts
# game/ is on http://localhost:8080
```

No build step, no network requests, no external assets — all art is drawn
on canvas and all sound is synthesised with WebAudio.

## Screenshots

`shots.json` lists the reproducible scenes (`?shot=start|play|discovery|victory`
with a fixed seed); the screenshots in `screenshots/` were taken from them.

## Entry

An entry for the [make.fun](https://make.fun) competition
`best-space-exploration-game-20261204-1200`. `main.ts` (Node 22, standard
library only) copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
