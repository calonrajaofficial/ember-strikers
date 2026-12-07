// crowd.js — the stands: a few hundred coloured dots around the pitch, each
// with its own seat and bounce phase. Excitement rises when the ball nears a
// goal and explodes on a goal; the render step turns it into jumping fans,
// a Mexican wave after a goal, and confetti over the pitch.

import { CROWD_COUNT, PITCH, CANVAS_WIDTH, CANVAS_HEIGHT } from './config.js';
import { makeSeededRandom, randomInRange, pickRandom } from './random.js';

const CROWD_COLOURS = [
  '#e63b2e', '#1d6fd1', '#f4f1de', '#ffb703', '#2a9d8f',
  '#f77f00', '#e0aaff', '#90be6d', '#f9c74f', '#577590',
];

export function createCrowd(seed = 7) {
  const rng = makeSeededRandom(seed);
  const fans = [];
  const standTop = 62;
  const standBottom = CANVAS_HEIGHT - 8;
  const standLeft = 8;
  const standRight = CANVAS_WIDTH - 8;
  for (let i = 0; i < CROWD_COUNT; i++) {
    // Place fans in the ring around the pitch: top, bottom, left, right.
    const side = pickRandom(rng, ['top', 'bottom', 'left', 'right', 'top', 'bottom']);
    let x;
    let y;
    if (side === 'top') {
      x = randomInRange(rng, standLeft, standRight);
      y = randomInRange(rng, standTop, PITCH.y0 - 10);
    } else if (side === 'bottom') {
      x = randomInRange(rng, standLeft, standRight);
      y = randomInRange(rng, PITCH.y1 + 10, standBottom);
    } else if (side === 'left') {
      x = randomInRange(rng, standLeft, PITCH.x0 - 12);
      y = randomInRange(rng, PITCH.y0, PITCH.y1);
    } else {
      x = randomInRange(rng, PITCH.x1 + 12, standRight);
      y = randomInRange(rng, PITCH.y0, PITCH.y1);
    }
    fans.push({
      x,
      y,
      colour: pickRandom(rng, CROWD_COLOURS),
      phase: rng() * Math.PI * 2,
      size: randomInRange(rng, 2.2, 4.2),
    });
  }
  return {
    fans,
    excitement: 0.25,
    wavePhase: 0,
    confetti: [],
  };
}

// Excitement follows the play: high near either goal, a spike on a goal.
export function updateCrowdExcitement(crowd, ball, phase, dt) {
  const nearGoal = Math.min(
    Math.abs(ball.x - PITCH.x0),
    Math.abs(ball.x - PITCH.x1),
  );
  let target = 0.22;
  if (nearGoal < 320) target = 0.55;
  if (nearGoal < 160) target = 0.8;
  if (phase === 'goal') target = 1;
  if (phase === 'fulltime') target = 0.7;
  crowd.excitement += (target - crowd.excitement) * Math.min(1, dt * 1.5);
  crowd.wavePhase += dt * (phase === 'goal' ? 3.2 : 1.1);
  for (const piece of crowd.confetti) {
    piece.vy += 140 * dt;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.rot += piece.spin * dt;
    piece.life -= dt;
  }
  crowd.confetti = crowd.confetti.filter((p) => p.life > 0 && p.y < CANVAS_HEIGHT);
}

export function launchGoalConfetti(crowd, scoringTeamKey) {
  const fromLeft = scoringTeamKey === 'home';
  for (let i = 0; i < 160; i++) {
    crowd.confetti.push({
      x: (fromLeft ? PITCH.x1 : PITCH.x0) + (Math.random() - 0.5) * 160,
      y: PITCH.y0 + Math.random() * 120,
      vx: (Math.random() - 0.5) * 160,
      vy: Math.random() * 60,
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 9,
      life: 2.4 + Math.random() * 1.2,
      colour: pickRandom(Math.random, CROWD_COLOURS),
      size: 4 + Math.random() * 4,
    });
  }
}

// How high one fan jumps right now: excitement plus a travelling wave.
export function fanJump(fan, crowd, time) {
  const wave = Math.sin(crowd.wavePhase + fan.x * 0.012 + fan.phase * 0.2);
  const bounce = Math.abs(Math.sin(time * 5 + fan.phase));
  return crowd.excitement * (2 + bounce * 9) + Math.max(0, wave) * crowd.excitement * 7;
}
