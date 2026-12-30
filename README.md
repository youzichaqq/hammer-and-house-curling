# Hammer & House — Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/youzichaqq/hammer-and-house-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/youzichaqq/hammer-and-house-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

An original browser curling match: draws, guards, takeouts, sweeping and the
hammer, played on a lantern-lit sheet against a rival skip who simulates
candidate shots with the real physics before choosing one.

## Play

Serve the static game and open it in a desktop browser:

```sh
node serve.ts
# then open http://localhost:8080/
```

No build step, no network requests: everything the game loads lives under
`game/`.

## How to play

- Aim with the mouse. The dotted line is the true path, curl included; the
  dashed ring is where the stone stops at the shown weight.
- `A` / `D` choose the turn. The stone bends toward the curl late in its
  slide, so aim off-line and let it swing in behind guards.
- Hold `SPACE` or the mouse to charge the weight, release to deliver.
- While your stone slides, hold again to sweep: farther and straighter.
- Closest stone to the button scores, one point per stone closer than the
  rival's best. The scoring team gives up the hammer (last stone); a blank
  end keeps it where it is.
- Five-rock rule: guards cannot be removed early in the end. A stone that
  stops short of the hog line untouched is hogged and removed.
- `H` help · `M` sound · `R` restart.

Three rival strengths (Club Night, Bonspiel Pro, Champion) and 4, 8 or 10
ends, with an extra end if the match is tied.

## Layout

- `game/` — the static game (`index.html`, `styles.css`, `src/` modules:
  config, physics, AI, audio, rendering, match rules, input, screenshot
  scenes).
- `screenshots/` — four renders of the game itself.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `serve.ts` — tiny local static server for play-testing.

MIT licensed; see `LICENSE`.
