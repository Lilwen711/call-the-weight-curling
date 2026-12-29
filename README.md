# CALL THE WEIGHT — night curling where you name the shot before you throw it

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Lilwen711/call-the-weight-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Lilwen711/call-the-weight-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Built for the [make.fun curling bounty](https://make.fun/bounty/best-curling-game-20261228-2125).

A complete curling game on a night sheet: deep blue ice inside warm cedar
boards, red against yellow granite, and one rule that changes every stone.
Before each delivery you **call the shot** — DRAW, GUARD or TAKEOUT. Make
your call and your sweepers earn a **Second Broom** on the next throw:
stronger sweeping that carries the stone farther and holds its line. Miss,
and it costs nothing but pride. The opposing skip calls its shots too, out
loud, and means them.

![Cover](screenshots/1-cover.jpg)

## The match

- Four ends, six stones a side, extra end if tied. Hammer goes to the team
  that did not score; a blank end keeps it.
- Real scoring: the team owning the stone nearest the button scores one
  for each stone nearer than the opponent's best.
- Hog line enforced — a stone short of it that touches nothing comes off.
  Guards are protected while the first four stones of an end are thrown
  (free-guard zone); knocking one out restores the sheet.
- Physics at 120 Hz: friction that grabs as the stone slows, curl that
  hooks late, granite collisions with momentum, sweeping that eases
  friction and straightens the line, leaving a frosted brush trail.
- The AI skip plans through the same physics stepper — draws, guards and
  takeouts read off the actual sheet, with release wobble by difficulty
  (Club / Skip / Champion). It sweeps its own stones and calls honestly.
- Two players can share the sheet instead. Procedural WebAudio throughout:
  stone rumble, broom swish, the clack, the scoring bell. No audio files.

## Throwing a stone

1. **Call it** — keys `1`/`2`/`3` or the buttons: Draw, Guard, Takeout.
2. **Aim** — mouse; the dotted line is the path untouched. The skip's
   broom marks your line at the house.
3. **Turn** — `A`/`D` sets the handle turn; the stone bends that way,
   harder as it slows.
4. **Weight** — hold mouse or `Space`, release at the called weight. The
   meter marks where guard, draw and takeout weight land.
5. **Sweep** — hold while your stone runs and wiggle across its path to
   work the brooms harder.

`P` pause · `M` sound · `R` restart · `H` help. `?seed=N` replays the
same AI wobble; `?shot=cover|play|draw|score` stages the screenshot scenes.

## Running it

Static files, no build step, no network requests. Serve `game/` with any
static server and open `index.html`, or run `node serve.ts` here and open
http://localhost:8080.

`main.ts` (Node 22, standard library only) hands the entry in: it copies
`game/` and `screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and
writes the judge's `dossier.json` with the vendored make.fun library.

## Layout

- `game/index.html` — shell
- `game/src/ice.js` — sheet geometry, stone physics, rules, call judging
- `game/src/ai.js` — the opposing skip: candidate shots simulated, best read wins
- `game/src/paint.js` — the night rink: boards, lamps, ice, figures, HUD
- `game/src/sound.js` — procedural rink sound
- `game/src/app.js` — match flow, input, screenshot staging
- `vendor/makefun-game.ts` — vendored dossier library, byte-identical to the kit
- `screenshots/` — cover, called takeout, called draw, end scoring

MIT licensed; see `LICENSE`.
