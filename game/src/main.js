// main.js — the game loop and match director for Ember Strikers. It wires
// input, AI, physics, crowd and sound together, runs the match phases, and
// honours the ?shot= URL scenes (kickoff, attack, goal, full time) plus a
// ?autotest= mode that plays a whole match with AI on both sides so a
// headless browser can prove a match ends and goals happen.

import {
  CANVAS_WIDTH, CANVAS_HEIGHT, MATCH_SECONDS, PASS_MIN_SPEED,
  PASS_MAX_SPEED, SHOT_MIN_SPEED, SHOT_MAX_SPEED, SHOT_RISE_MAX,
  TACKLE_LUNGE_SPEED, PITCH_CENTER_Y,
} from './config.js';
import { createBall, updateBall, checkGoal, isOutBehindGoal, kickBall, resetBallToCenter } from './ball.js';
import { createSquads, resetSquadsToFormation, updatePlayerStamina, movePlayerByVector, pickControlledPlayer, nearestPlayer, distanceToBall } from './players.js';
import { updateTeammateAI, updateOpponentAI, updateCarrierAI, updateGoalkeeperAI, trySteal, tryTrapBall, keepPlayersSeparated } from './ai.js';
import { createCrowd, updateCrowdExcitement, launchGoalConfetti } from './crowd.js';
import { SoundBank } from './audio.js';
import { InputState } from './input.js';
import { createMatch, startMatch, kickoffReset, registerGoal, updateMatch, formatClock } from './scoreboard.js';
import { renderGame } from './render.js';
import { targetGoalLineX } from './pitch.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7');
const shotMode = params.get('shot');
const autoTest = params.get('autotest') === '1';

// Collect page errors so a headless run can report them through the DOM.
window.__gameErrors = [];
window.addEventListener('error', (event) => {
  window.__gameErrors.push(String(event.message || event.error || 'unknown error'));
});

const state = {
  time: 0,
  squads: createSquads(),
  ball: createBall(),
  crowd: createCrowd(seed),
  match: createMatch(),
  sounds: new SoundBank(),
  input: new InputState(canvas),
  controlled: null,
  autoTest,
  testLog: [],
};
state.input.attach();

const homeOutfield = () => state.squads.home.filter((p) => p.role !== 'goalkeeper');

function logTest(message) {
  state.testLog.push(`${state.time.toFixed(1)}s ${message}`);
}
state.logTest = logTest;

// --- Human actions -------------------------------------------------------

function humanPass() {
  const player = state.controlled;
  const ball = state.ball;
  if (!player || ball.owner !== player) return;
  const dx = state.input.mouseX - player.x;
  const dy = state.input.mouseY - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 4) return;
  const angle = Math.atan2(dy, dx);
  // Power grows with how far the mouse is from the player: near is a short
  // lay-off, far is a long ball up the pitch.
  const power = Math.min(1, len / 420);
  const speed = PASS_MIN_SPEED + (PASS_MAX_SPEED - PASS_MIN_SPEED) * power;
  kickBall(ball, player.x, player.y, angle, speed, 0, 'home');
  player.kickFlash = 0.2;
  state.sounds.passTick();
  logTest(`pass by #${player.number} power ${power.toFixed(2)}`);
}

function humanShoot(power) {
  const player = state.controlled;
  const ball = state.ball;
  if (!player || ball.owner !== player) return;
  const goalX = targetGoalLineX('home');
  const goalY = PITCH_CENTER_Y + (state.input.mouseY < PITCH_CENTER_Y ? 46 : -46);
  const angle = Math.atan2(goalY - player.y, goalX - player.x);
  const speed = SHOT_MIN_SPEED + (SHOT_MAX_SPEED - SHOT_MIN_SPEED) * power;
  const rise = SHOT_RISE_MAX * power;
  kickBall(ball, player.x, player.y, angle, speed, rise, 'home');
  player.kickFlash = 0.25;
  state.sounds.kick(power);
  logTest(`shot by #${player.number} power ${power.toFixed(2)} speed ${Math.round(speed)}`);
}

function humanTackle() {
  const player = state.controlled;
  if (!player || state.ball.owner === player) return;
  if (player.tackleCooldown > 0) return;
  if (distanceToBall(player, state.ball) > 46) return;
  trySteal(player, state);
  const dx = state.ball.x - player.x;
  const dy = state.ball.y - player.y;
  const len = Math.hypot(dx, dy) || 1;
  player.vx = (dx / len) * TACKLE_LUNGE_SPEED;
  player.vy = (dy / len) * TACKLE_LUNGE_SPEED;
  logTest(`tackle by #${player.number}`);
}

// --- Match flow ----------------------------------------------------------

function onGoal(scoringTeam) {
  registerGoal(state, scoringTeam);
  launchGoalConfetti(state.crowd, scoringTeam);
  if (scoringTeam === 'home') state.sounds.crowdCheer(true);
  else state.sounds.crowdGroan();
  state.sounds.whistle(1);
  logTest(`GOAL ${scoringTeam} — ${state.match.homeGoals}-${state.match.awayGoals}`);
}

function onFullTime() {
  state.sounds.whistle(3);
  logTest(`FULL TIME ${state.match.homeGoals}-${state.match.awayGoals}`);
}

function restartMatch() {
  state.squads = createSquads();
  state.ball = createBall();
  state.match = createMatch();
  state.controlled = null;
  startMatch(state.match);
  kickoffReset(state);
  state.sounds.whistle(1);
  logTest('match restarted');
}

// --- Per-frame update ----------------------------------------------------

function update(dt) {
  const { match, ball, input } = state;
  state.time += dt;

  if (match.phase === 'title') {
    updateCrowdExcitement(state.crowd, ball, match.phase, dt);
    return;
  }
  if (match.phase === 'fulltime') {
    updateCrowdExcitement(state.crowd, ball, match.phase, dt);
    return;
  }

  const becameFullTime = updateMatch(match, dt);
  if (becameFullTime) {
    onFullTime();
    return;
  }

  if (match.phase === 'kickoff') {
    if (match.phaseTimer <= 0) {
      match.phase = 'play';
      state.sounds.whistle(1);
    }
  }

  if (match.phase === 'goal') {
    updateCrowdExcitement(state.crowd, ball, match.phase, dt);
    updateBall(ball, dt);
    if (match.phaseTimer <= 0) {
      kickoffReset(state);
      match.phase = 'kickoff';
      match.phaseTimer = 1.2;
    }
    return;
  }

  if (match.phase !== 'play') return;

  // Human input.
  for (const click of input.takeClicks()) {
    state.input.mouseX = click.x;
    state.input.mouseY = click.y;
    if (ball.owner === state.controlled) humanPass();
    else humanTackle();
  }
  const shootPower = input.takeShootPower();
  if (shootPower !== null) humanShoot(shootPower);
  if (input.tacklePressed) humanTackle();

  // The human controls the nearest outfield player to the ball.
  if (!autoTest) {
    if (!state.controlled || ball.owner !== state.controlled) {
      const next = pickControlledPlayer(homeOutfield(), ball);
      if (next !== state.controlled) {
        state.controlled = next;
        logTest(`control switches to #${next.number}`);
      }
    }
    const move = input.moveVector();
    const sprinting = input.sprinting && (move.x !== 0 || move.y !== 0);
    movePlayerByVector(
      state.controlled,
      move.x * 300,
      move.y * 300,
      sprinting,
      dt,
    );
  }

  // AI for everyone else. In autotest the home side is AI-driven too.
  for (const player of state.squads.home) {
    if (player === state.controlled && !autoTest) continue;
    if (player.role === 'goalkeeper') {
      updateGoalkeeperAI(player, state, dt);
      continue;
    }
    if (ball.owner === player) {
      updateCarrierAI(player, state, dt);
      continue;
    }
    updateTeammateAI(player, state, dt);
  }
  for (const player of state.squads.away) {
    if (ball.owner === player) {
      updateCarrierAI(player, state, dt);
      continue;
    }
    updateOpponentAI(player, state, dt);
  }

  for (const player of state.squads.all) updatePlayerStamina(player, dt);
  updateBall(ball, dt);
  tryTrapBall(state);
  keepPlayersSeparated(state.squads);
  updateCrowdExcitement(state.crowd, ball, match.phase, dt);

  // Goal or dead ball behind the goal.
  const scorer = checkGoal(ball);
  if (scorer) {
    onGoal(scorer);
    return;
  }
  const outSide = isOutBehindGoal(ball);
  if (outSide && Math.abs(ball.vx) < 60) {
    // Goal kick: restart from the defending keeper's hands.
    const defending = outSide === 'left' ? 'home' : 'away';
    const keeper = state.squads[defending].find((p) => p.role === 'goalkeeper');
    resetBallToCenter(ball);
    ball.owner = keeper;
    ball.x = keeper.x + (defending === 'home' ? 20 : -20);
    ball.y = keeper.y;
    logTest(`goal kick ${defending}`);
  }
}

// --- Screenshot scenes ---------------------------------------------------
// ?shot=start  kickoff, 0-0, clock 2:00, teams in formation.
// ?shot=play   mid-attack: 1-0, clock 1:12, shot flying at the away goal.
// ?shot=goal   celebration frozen mid-cheer: 2-1, crowd jumping, confetti.
// ?shot=end    full time: 2-1, final whistle, result overlay.

function setupShotScene(mode) {
  startMatch(state.match);
  if (mode === 'start') {
    kickoffReset(state);
    state.match.phase = 'play';
    state.match.clock = MATCH_SECONDS;
    state.match.paused = true;
  } else if (mode === 'play') {
    kickoffReset(state);
    state.match.phase = 'play';
    state.match.clock = 72;
    state.match.homeGoals = 1;
    const forward = state.squads.home.find((p) => p.role === 'forward');
    forward.x = 930;
    forward.y = 330;
    const midfielder = state.squads.home.find((p) => p.role === 'midfielder');
    midfielder.x = 760;
    midfielder.y = 420;
    state.ball.owner = null;
    state.ball.x = 985;
    state.ball.y = 345;
    state.ball.z = 26;
    state.ball.vx = 620;
    state.ball.vy = -40;
    state.ball.vz = 60;
    state.ball.trail = [
      { x: 940, y: 352 }, { x: 905, y: 358 }, { x: 872, y: 363 },
      { x: 840, y: 368 }, { x: 810, y: 372 },
    ];
    const keeper = state.squads.away.find((p) => p.role === 'goalkeeper');
    keeper.x = 1160;
    keeper.y = 400;
    state.crowd.excitement = 0.75;
    state.match.paused = true;
  } else if (mode === 'goal') {
    kickoffReset(state);
    state.match.phase = 'goal';
    state.match.phaseTimer = 2.0;
    state.match.clock = 41;
    state.match.homeGoals = 2;
    state.match.awayGoals = 1;
    state.match.lastScorer = 'home';
    state.match.goalMessage = 'GOAL! Ember Strikers score!';
    state.ball.x = 1170;
    state.ball.y = PITCH_CENTER_Y - 20;
    state.ball.z = 0;
    state.crowd.excitement = 1;
    launchGoalConfetti(state.crowd, 'home');
    state.match.paused = true;
  } else if (mode === 'end') {
    kickoffReset(state);
    state.match.phase = 'fulltime';
    state.match.clock = 0;
    state.match.homeGoals = 2;
    state.match.awayGoals = 1;
    state.crowd.excitement = 0.7;
    state.match.paused = true;
  }
  state.controlled = pickControlledPlayer(homeOutfield(), state.ball);
  // Freeze the scene: one render with a fixed clock so the shot is stable.
  state.time = 12.5;
  renderGame(ctx, state);
  window.__shotReady = true;
}

// --- Autotest ------------------------------------------------------------
// Plays a full match headlessly (both teams AI, 8x speed) and writes the
// result into #probe so a script can read it with --dump-dom.

function runAutotest() {
  startMatch(state.match);
  kickoffReset(state);
  state.match.phase = 'play';
  const step = 1 / 60;
  let frames = 0;
  const maxFrames = 60 * 60 * 8; // plenty of headroom for a 2-minute match
  while (state.match.phase !== 'fulltime' && frames < maxFrames) {
    // 8 simulated steps per real frame.
    for (let i = 0; i < 8; i++) update(step);
    frames++;
  }
  renderGame(ctx, state);
  const probe = document.getElementById('probe');
  const result = {
    finished: state.match.phase === 'fulltime',
    score: `${state.match.homeGoals}-${state.match.awayGoals}`,
    clock: formatClock(state.match.clock),
    frames,
    errors: window.__gameErrors,
    log: state.testLog.slice(-40),
  };
  window.__autotestResult = result;
  if (probe) probe.textContent = JSON.stringify(result);
  document.title = `AUTOTEST ${result.finished ? 'DONE' : 'TIMEOUT'} ${result.score}`;
}

// --- Boot ----------------------------------------------------------------

canvas.addEventListener('mousedown', () => state.sounds.unlock());
window.addEventListener('keydown', (event) => {
  state.sounds.unlock();
  const key = event.key.toLowerCase();
  if (key === 'm') state.sounds.toggleMute();
  if (key === 'r' && state.match.phase === 'fulltime') restartMatch();
  if (state.match.phase === 'title') {
    startMatch(state.match);
    kickoffReset(state);
    state.sounds.whistle(1);
  }
});
canvas.addEventListener('click', () => {
  if (state.match.phase === 'title') {
    startMatch(state.match);
    kickoffReset(state);
    state.sounds.whistle(1);
  } else if (state.match.phase === 'fulltime') {
    restartMatch();
  }
});

if (shotMode) {
  setupShotScene(shotMode);
} else if (autoTest) {
  runAutotest();
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    renderGame(ctx, state);
    requestAnimationFrame(frame);
  }
  renderGame(ctx, state);
  requestAnimationFrame(frame);
}
