[![Ember Strikers on make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/calonrajaofficial/ember-strikers/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/calonrajaofficial/ember-strikers/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

# Ember Strikers — Top-Down Football

A complete 2D top-down football game that runs in a desktop browser from
static files — no build step, no network requests. Built for the make.fun
**Best Soccer Game** bounty.

**Ember Strikers** (red) take on **Azure Tide** (blue) in a fast 2:00 match:
five-a-side, auto-switching control, mouse-aimed passing, charged shots that
rise off the turf, sprint stamina, tackles, a diving goalkeeper, and a crowd
that erupts — confetti, cheers and a flashing GOAL! banner — every time the
ball crosses the line. The clock runs down, the referee blows full time, and
the final score stands on the screen.

## Play it

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No install, no network.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move the controlled player |
| Shift | Sprint — drains stamina, recovers while walking |
| Mouse | Aim (pass direction and shot target) |
| Left click | Pass toward the mouse (near = short lay-off, far = long ball); tackle when defending |
| Hold Space or right click, release | Charge a shot — longer hold, harder and higher |
| X | Tackle / lunge for the ball |
| M | Mute |
| R | Play again after full time |

The game auto-switches control to the teammate nearest the ball, so you are
always in the play. Teammates hold their shape and offer passing lanes;
opponents press the carrier, cut lanes, and shoot when they get in range.

## What is in the game

- **A full match that ends**: 2:00 countdown clock, kick-off after every
  goal, goal kicks, full-time whistle and a result screen.
- **Real football mechanics**: short and long passing, charged rising shots,
  stamina, tackles and steals, goalkeeper positioning and diving saves,
  interceptions and parries.
- **A living stadium**: 620 fans around the pitch who jump and wave as the
  play heats up, confetti on every goal, advertising boards, striped mowing
  and fully marked areas (boxes, spots, arcs, corners).
- **Synthesised sound**: whistle, kick thump, tackle thud and crowd cheers
  are all generated in code with WebAudio — no audio files.
- **Original everything**: team names, colours, art and sounds are our own.

## Source layout

```
game/
  index.html            page and canvas
  src/
    config.js           pitch, teams, speeds, stamina, physics
    random.js           seeded RNG for reproducible scenes
    pitch.js            pitch geometry, goals, goal mouths
    ball.js             ball physics, height, goals, goal kicks
    players.js          footballers, stamina, movement, auto-switch
    ai.js               teammates, opponents, carrier, goalkeeper, tackles
    crowd.js            fans, excitement, wave, confetti
    audio.js            synthesised whistle, kicks and crowd (WebAudio)
    input.js            keyboard and mouse, shot charging
    scoreboard.js       score, clock, match phases, kick-off reset
    render.js           stands, pitch, players, ball, HUD, banners
    main.js             game loop, match director, shot scenes, autotest
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored `vendor/makefun-game.ts` library.
Screenshots are real renders of this code in a headless browser
(`?shot=start|play|goal|end` freeze each scene).

## License

MIT — see [LICENSE](LICENSE).
