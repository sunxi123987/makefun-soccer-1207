# CUP FINAL — Riverside Rovers vs Harbour Hawks

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/sunxi123987/makefun-soccer-1207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/sunxi123987/makefun-soccer-1207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**CUP FINAL** — a complete, original five-a-side soccer game built for the [make.fun best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600).

Riverside Rovers (red) meet Harbour Hawks (blue) in the cup final. Five-a-side, 90 minutes squeezed into 150 seconds of play: kick off, build a move, shoot, and lift the cup — or watch the Hawks do it.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts
# then open http://localhost:8080
```

No network requests, no build step — every file the game loads lives under `game/`.

| Control | Action |
| --- | --- |
| WASD / arrows | Move |
| Space | Shoot at goal |
| Mouse click | Shoot toward the point |
| X | Pass to the best team-mate |
| Shift | Sprint (drains stamina) |
| Q | Switch to the team-mate nearest the ball |
| P | Pause |
| M | Sound on/off |
| Enter / R | Kick off / restart |

The scoreboard sits at the top with the clock and the half; the controlled player wears a white ring and a stamina bar. Passing, pressing, shooting and stamina all matter: sprint too much and your legs go, press well and you win the ball back, shape a move and the shot goes in. Goals bring confetti, a bouncing crowd and a "GOAL!" banner; full time shows the scorers, shots and possession.

## Layout

- `game/` — the playable game (static files): `index.html` plus `src/` modules (`config`, `random`, `audio`, `input`, `world`, `render`, `autopilot`, `shots`, `main`).
- `screenshots/` — 4 real renders of the game in a browser (cover, goal, late, full time).
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored `vendor/makefun-game.ts`.
- `serve.ts` — a tiny static server for local play-testing.
- `shots.json` — the four screenshot scenes (`?shot=cover|goal|late|end&seed=20261207`).
