# BUILD-LOG — Ember Strikers (Best Soccer Game, best-soccer-game-20261207-1600)

Builder session started after the bounty opened (2026-12-07 23:00 WIB).
Game: **Ember Strikers** (red) vs **Azure Tide** (blue), 5-a-side top-down
football, 2:00 match, played with keyboard + mouse in desktop Chrome.

## Files written by this session (all original, from scratch)

- `game/index.html` — page + canvas, module entry `./src/main.js`
- `game/src/config.js` — pitch, teams, speeds, stamina, physics, formations
- `game/src/random.js` — seeded RNG (mulberry32) for reproducible scenes
- `game/src/pitch.js` — pitch geometry, goal mouths, goal-line helpers
- `game/src/ball.js` — ball physics (x/y/z, friction, bounce), goal test
- `game/src/players.js` — footballers, stamina, movement, auto-switch
- `game/src/ai.js` — teammates, opponents, carrier AI, goalkeeper, tackles
- `game/src/crowd.js` — 620 fans, excitement, wave, goal confetti
- `game/src/audio.js` — synthesised whistle/kick/cheer via WebAudio
- `game/src/input.js` — keyboard + mouse, shot charging
- `game/src/scoreboard.js` — score, clock, phases, kick-off reset
- `game/src/render.js` — stands, pitch, players, ball, HUD, banners
- `game/src/main.js` — game loop, match director, `?shot=` scenes, `?autotest=`
- `main.ts` — own code: copies game/ + screenshots/ to output, writes
  dossier.json via vendor/makefun-game.ts
- `vendor/makefun-game.ts` — kit copy, unchanged (sha256 verified identical)
- `README.md` — 3 make.fun badges on top (repo `calonrajaofficial/ember-strikers`)
- `LICENSE` — MIT, Copyright (c) 2026 Calon Raja
- `.makefun/owner.json` — `{"wallet":"32jXGvBUC87f7AxEXH93ao1bt6WqXZ1fBz99tVmrsshx"}`

No starter code was copied. The starter was read only for layout and the
buildDossier API. No other entry's code or site was accessed.

## Fixes found during testing

1. Kickoff press: the away midfielder stood inside the centre circle and
   stole the kick-off instantly every time. Moved midfielders to fx 0.42 /
   0.58 so both stay outside the circle.
2. Goalkeeper with the ball never distributed it (game stalled near goal).
   Keeper now passes to the most open outfield mate.
3. Passes at 330–560 px/s could not be trapped (trap cap was 430). Raised
   `BALL_TRAP_MAX_SPEED` to 600 so passes are receivable; shots (800+)
   still cannot be trapped by outfield players.
4. AI carriers shot the instant they reached 260 px, every attack identical.
   Now 55% shoot at range, otherwise dribble closer or pass; placement
   varies (far corner / near post / central).

## Local playtests (headless Chromium, `?autotest=1`, AI vs AI, 8x speed)

| seed | score | finished | console errors |
| --- | --- | --- | --- |
| 7 | 1-0 | yes | 0 |
| 11 | 1-1 | yes | 0 |
| 23 | 0-2 | yes | 0 |
| 42 | 1-1 | yes | 0 |
| 99 | 1-0 | yes | 0 |
| 123 | 1-0 | yes | 0 |

Every match reached full time (clock 0:00), goals happened in every match,
shots, passes, tackles, goal kicks and keeper distributions all logged.
Zero console errors in all runs.

## Screenshots (real headless-Chrome renders, `?shot=` + `seed=7`)

- `screenshots/1-kickoff.jpg` — 1280x720, 107,139 B — kickoff, 0-0, 2:00
- `screenshots/2-attack.jpg` — 1280x720, 108,539 B — attack, 1-0, 1:12, ball in flight
- `screenshots/3-goal.jpg` — 1280x720, 118,671 B — GOAL! 2-1, confetti, crowd
- `screenshots/4-fulltime.jpg` — 1280x720, 69,302 B — FULL TIME 2-1, result

All ≤256 KiB, long side 1280, short side 720. Visually verified.

## main.ts + kit check

- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` → exit 0,
  dossier.json 613,239 bytes. Second run byte-identical (deterministic).
- `node cli/makefun.mjs check --kit . --repo <build dir> --worktree` →
  5 passed (competition_open, snapshot, license_osi, entrypoint,
  dossier_size), 1 failed: **transcripts_present** (no transcripts exist
  yet — bundling is the submit flow's job, not this build session's),
  15 skipped, 5 checked at submission (repo public / owner / created
  after open / commit in repo / duplicate snapshot — all decided when the
  repo is created and the entry is submitted).

## Still to do (separate flow, NOT this session)

- Create public GitHub repo `calonrajaofficial/ember-strikers` (after opening —
  it is after opening now), one commit, set GitHub About (website on
  make.fun + topic `makefun`).
- Bundle transcripts (top-level agent attaches this subagent's usage rows),
  re-run kit check with `--transcripts`, then submit before
  2026-12-08 23:00 WIB (blind round 1 cutoff 2026-12-08 05:00 WIB).
- Note: kit copy is level 150, site is at level 152 — consider
  re-downloading the kit before submit.
- Local `out/` and `out2/` run outputs were removed from the build dir.
