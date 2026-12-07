// ball.js — the ball: position, height above the ground (z), velocity,
// friction, gravity bounces, and the goal-line test. A shot that rises has a
// real z, so its shadow stays on the grass while the ball flies over players.

import {
  BALL_FRICTION, BALL_GRAVITY, BALL_BOUNCE, BALL_RADIUS,
  GOAL_CROSSBAR_Z,
} from './config.js';
import { PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, isInsideGoalMouth } from './pitch.js';

export function createBall() {
  return {
    x: PITCH_CENTER_X,
    y: PITCH_CENTER_Y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // the Player dribbling it, or null while it is loose
    lastTouch: null, // team key of the last player who kicked it
    trail: [], // recent ground positions, for the motion streak
    spin: 0,
  };
}

export function resetBallToCenter(ball) {
  ball.x = PITCH_CENTER_X;
  ball.y = PITCH_CENTER_Y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = null;
  ball.trail.length = 0;
}

export function kickBall(ball, fromX, fromY, angle, speed, rise, teamKey) {
  ball.owner = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = rise;
  ball.lastTouch = teamKey;
  ball.x = fromX + Math.cos(angle) * (BALL_RADIUS + 4);
  ball.y = fromY + Math.sin(angle) * (BALL_RADIUS + 4);
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function updateBall(ball, dt) {
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner's run.
    const owner = ball.owner;
    ball.x = owner.x + owner.faceX * (BALL_RADIUS + 9);
    ball.y = owner.y + owner.faceY * (BALL_RADIUS + 9);
    ball.z = 0;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.trail.length = 0;
    return;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  const drag = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= drag;
  ball.vy *= drag;

  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL_GRAVITY * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 60) {
        ball.vz = -ball.vz * BALL_BOUNCE;
      } else {
        ball.vz = 0;
      }
    }
  }

  // Bounce off the top and bottom touchlines; the end lines are open goals.
  if (ball.y < PITCH.y0 + BALL_RADIUS) {
    ball.y = PITCH.y0 + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.y1 - BALL_RADIUS) {
    ball.y = PITCH.y1 - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }

  // The motion trail only matters while the ball is fast.
  if (ballSpeed(ball) > 260) {
    ball.trail.unshift({ x: ball.x, y: ball.y });
    if (ball.trail.length > 7) ball.trail.pop();
  } else if (ball.trail.length > 0) {
    ball.trail.pop();
  }
  ball.spin += ballSpeed(ball) * dt * 0.02;
}

// Returns 'home' when the home side scored, 'away' when the away side did,
// or null. A ball over the crossbar height flies over the goal instead.
export function checkGoal(ball) {
  if (ball.z >= GOAL_CROSSBAR_Z) return null;
  if (ball.x < PITCH.x0 - 2 && isInsideGoalMouth(ball.y)) return 'away';
  if (ball.x > PITCH.x1 + 2 && isInsideGoalMouth(ball.y)) return 'home';
  return null;
}

// A loose ball that missed the goal or ran dead behind it is a goal kick:
// the defending side restarts from its own box.
export function isOutBehindGoal(ball) {
  if (ball.x < PITCH.x0 - 6 && !isInsideGoalMouth(ball.y)) return 'left';
  if (ball.x > PITCH.x1 + 6 && !isInsideGoalMouth(ball.y)) return 'right';
  return null;
}
