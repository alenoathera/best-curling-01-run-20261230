[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/alenoathera/best-curling-01-run-20261230/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/alenoathera/best-curling-01-run-20261230/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

# Pebble & Granite

A top-down curling game set inside the **Fjord Hall Rink**, featuring pebbled ice physics, lateral curl from stone rotation, active sweeping, elastic granite collisions, tactical AI, and full 4-end or 8-end matches with hammer tracking.

## How to Play

- **Objective**: Finish each end with your stones closer to the button (center of the house) than your opponent's closest stone. You score 1 point per stone closer than their best stone.
- **Hammer**: The team holding the hammer throws the final stone of the end. Scoring passes the hammer to the other team; a blank end (0-0) keeps the hammer where it is.
- **Hog & Out Lines**: Any delivered stone that fails to cross the far hog line (without hitting an active stone) or exits past the back line or sideboards is removed from play.
- **Sweeping**: Sweeping polishes the ice ahead of your stone, visibly extending its slide distance and reducing lateral curl so you can bend around guards or stretch a light draw into the house.

## Controls

| Action | Mouse | Keyboard |
| --- | --- | --- |
| Aim direction | Move cursor on sheet | `W` / `S` or `Up` / `Down` |
| Set weight (Guard / Draw / Take-out) | Cursor distance from hack (or wheel) | `Left` / `Right` or `-` / `+` |
| Pick turn (`In-Turn` CW / `Out-Turn` CCW) | Click turn toggle button | `A` (Out-Turn) / `D` (In-Turn) |
| Release stone | Click on the ice sheet | `Space` or `Enter` |
| Sweep while stone slides | Hold left mouse button | Hold `Space` |
| Quick match length / Reset / Mute | Click top bar controls | `R` (Restart), `M` (Mute) |

## Project Structure

- `main.ts` — Copies `game/` and `screenshots/` to the output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `serve.ts` — Local static HTTP server for playing `game/` offline.
- `shots.json` — Deterministic screenshot presets (`1-cover.jpg`, `2-aim.jpg`, `3-takeout.jpg`, `4-scoreboard.jpg`).
- `game/index.html` & `game/styles.css` — Static offline shell and typography/layout styling.
- `game/src/config.js` — Rink dimensions, team colors, physics constants, and shot weight zones.
- `game/src/sheet.js` — Procedural pebbled ice texture, arena lighting, spectators, banners, and sheet line geometry.
- `game/src/physics.js` — Stone deceleration, spin-based curl, sweeping friction/curl modifiers, elastic collisions, and trajectory prediction.
- `game/src/ai.js` — Tactical AI skip evaluating guards, draws around blockers, and take-outs using the physics predictor.
- `game/src/match.js` — End progression, hammer rules, stone counting, per-end scoreboard state, and extra-end tiebreakers.
- `game/src/audio.js` — Synthesized WebAudio ice slide, granite collision, brush sweep, and end-chime effects.
- `game/src/input.js` — Mouse and keyboard input mapping for aiming, weight, turn selection, sweeping, and UI buttons.
- `game/src/render.js` — Top-down Canvas 2D renderer for rink, stones, sweep trails, brooms, aiming telemetry, HUD, and scoreboard overlay.
- `game/src/shots.js` — Seeded deterministic `?shot=` scenarios for cover, aiming, take-out collision, and scoreboard views.
- `game/src/main.js` — Main animation loop, state machine, and UI wiring.

## Running Locally

```bash
node serve.ts
```

Then open `http://localhost:8080` in your browser. To generate the submission dossier:

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
