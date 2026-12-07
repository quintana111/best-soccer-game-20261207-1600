# Harbor League — Dermaga FC ⚽

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/quintana111/best-soccer-game-20261207-1600/rank.svg?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/quintana111/best-soccer-game-20261207-1600/reward.svg?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete, original top-down 2D soccer game for the [make.fun "Best Soccer Game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600). No libraries, no image assets, no network requests — procedural art on canvas and WebAudio synth sounds, all in static files.

## The match

**Harbor Gulls** (teal/white) vs **Dockside Rovers** (amber/black) — two fictional
harbor clubs in a 5v5, 2-minute match on a fully marked pitch: centre circle,
penalty boxes, six-yard boxes, penalty arcs and corner arcs, with a crowd ring
that jumps and cheers when a goal goes in.

- **You control one outfielder** — auto-switch follows the ball, `Tab`/`Q` cycles players.
- **Pass** with `X` or by clicking a teammate; **shoot** by holding `Space` to charge and releasing — charged shots rise off the grass.
- **Sprint** with `Shift`, but stamina drains and must refill — shaping a move beats chasing the ball.
- **AI teammates** spread out to offer passing lanes; **AI opponents** press the carrier and tackle; **AI keepers** shadow the ball on their line and dive at close shots.
- Scoreboard (teams, score, countdown clock) top-centre, `GOAL!` banner + crowd roar, full-time whistle and a result screen — press `R` to play again.

## Play it

Serve `game/` with any static server and open `game/index.html`, e.g.:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080/index.html
```

Keyboard: `WASD`/arrows move, `X` pass, `Space` shoot, `Shift` sprint,
`Tab`/`Q` switch player, `R` restart after full-time, `M` mute.

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` | Page shell, canvas, control hints |
| `game/src/config.js` | Teams, pitch, tuning numbers |
| `game/src/input.js` | Keyboard + mouse state |
| `game/src/world.js` | Pitch, teams, ball physics, goals, kick-offs |
| `game/src/ai.js` | Teammates, pressing, tackling, goalkeeping |
| `game/src/render.js` | Canvas drawing: pitch, crowd, players, ball, HUD |
| `game/src/audio.js` | WebAudio synth: whistle, kick, crowd cheer |
| `game/src/main.js` | Match loop, clock, control, shooting, goals |
| `game/src/shots.js` | Fixed `?shot=` poses for the entry screenshots |
| `main.ts` | Entrypoint: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` |
| `vendor/makefun-game.ts` | make.fun dossier library, unchanged from the kit |

## Screenshots

`1-kickoff.png` kick-off 0-0 · `2-midplay.png` pass in flight, stamina + shot-power meters ·
`3-goal.png` GOAL! banner, 2-1 · `4-fulltime.png` full-time, Harbor Gulls 3-1.

## License

MIT — see [LICENSE](LICENSE).
