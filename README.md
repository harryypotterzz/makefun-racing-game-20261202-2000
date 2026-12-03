[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/harryypotterzz/makefun-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/harryypotterzz/makefun-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Lantern Loop Rally

A 3-lap dusk circuit race for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).
Race the Lantern Loop — a hand-built circuit strung with lanterns — against three
rival drivers (Mira, Kiko and Bram), each with their own pace, braking point and
racing line. Brake early for the west hairpin, drift the northern esses with the
handbrake, and stay on the asphalt: the grass is slow and dusty.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static server)
and click **START RACE** (or press Enter).

- **↑ / W** — accelerate
- **↓ / S** — brake / reverse
- **← / →** — steer
- **Space** — handbrake drift
- **R** — reset to the road
- **P** — pause, **M** — mute

3 laps, 4 cars, live lap counter, speed readout, race position, timer and a
minimap. First across the line after lap 3 wins; the results board shows every
driver's time and your best lap.

## What's inside

- `game/` — the game, plain static files, no network requests, no libraries:
  - `index.html` + `style.css` — page and HUD
  - `src/track.js` — the Lantern Loop circuit (Catmull-Rom centreline, checkpoints, lanterns, trees)
  - `src/car.js` — arcade car physics with drift and off-road grip
  - `src/ai.js` — rival drivers with their own character and rubber-banding
  - `src/race.js` — countdown, laps, positions, timing, finish
  - `src/render.js` — canvas drawing, skid marks, minimap, title/countdown/finish screens
  - `src/audio.js` — synthesised WebAudio engine, skid, beeps and fanfare
  - `src/input.js` — keyboard + mouse
  - `src/main.js` — game loop and wiring
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output` and
  writes `/output/dossier.json` (Node 22, stdlib only)
- `screenshots/` — real renders of the game in Chrome (first by name is the cover)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Build the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`out/` then holds `game/`, `screenshots/` and `dossier.json`.

## License

MIT — see [LICENSE](LICENSE).
