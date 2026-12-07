// players.js — the footballers: creation from the formation, stamina that
// drains on sprint and recovers while walking, movement with acceleration,
// and the controlled-player switch to whoever is nearest the ball.

import {
  PLAYER_RADIUS, RUN_SPEED, SPRINT_SPEED, STAMINA_MAX,
  STAMINA_SPRINT_DRAIN, STAMINA_WALK_REGEN, STAMINA_RUN_REGEN,
  STAMINA_MIN_TO_SPRINT, FORMATION_HOME, FORMATION_AWAY, TEAMS,
} from './config.js';
import { anchorToPitch, clampToPitch } from './pitch.js';

let nextPlayerId = 1;

export function createPlayer(teamKey, slot) {
  const spot = anchorToPitch(slot.fx, slot.fy);
  return {
    id: nextPlayerId++,
    team: teamKey,
    role: slot.role,
    number: slot.number,
    shirt: TEAMS[teamKey].shirt,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    faceX: teamKey === 'home' ? 1 : -1,
    faceY: 0,
    stamina: STAMINA_MAX,
    sprinting: false,
    tackleCooldown: 0,
    tackleFlash: 0,
    homeX: spot.x,
    homeY: spot.y,
    kickFlash: 0,
  };
}

export function createSquads() {
  const home = FORMATION_HOME.map((slot) => createPlayer('home', slot));
  const away = FORMATION_AWAY.map((slot) => createPlayer('away', slot));
  return { home, away, all: [...home, ...away] };
}

export function resetSquadsToFormation(squads) {
  for (const player of squads.all) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.faceX = player.team === 'home' ? 1 : -1;
    player.faceY = 0;
    player.tackleCooldown = 0;
    player.tackleFlash = 0;
    player.kickFlash = 0;
  }
}

// Move a player toward a target point at up to `speed`, with smooth
// acceleration, and keep them inside the pitch (goalkeepers stay near goal).
export function movePlayerToward(player, targetX, targetY, speed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  const wantX = (dx / dist) * speed;
  const wantY = (dy / dist) * speed;
  const blend = Math.min(1, dt * 8);
  player.vx += (wantX - player.vx) * blend;
  player.vy += (wantY - player.vy) * blend;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (Math.hypot(player.vx, player.vy) > 20) {
    const len = Math.hypot(player.vx, player.vy);
    player.faceX = player.vx / len;
    player.faceY = player.vy / len;
  }
  const clamped = clampToPitch(player.x, player.y, PLAYER_RADIUS);
  player.x = clamped.x;
  player.y = clamped.y;
}

export function movePlayerByVector(player, vx, vy, sprinting, dt) {
  const speed = Math.hypot(vx, vy);
  const maxSpeed = sprinting && player.stamina > STAMINA_MIN_TO_SPRINT
    ? SPRINT_SPEED
    : RUN_SPEED;
  let wantX = vx;
  let wantY = vy;
  if (speed > maxSpeed) {
    wantX = (vx / speed) * maxSpeed;
    wantY = (vy / speed) * maxSpeed;
  }
  const blend = Math.min(1, dt * 10);
  player.vx += (wantX - player.vx) * blend;
  player.vy += (wantY - player.vy) * blend;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.sprinting = sprinting && speed > 10 && player.stamina > 0;
  if (Math.hypot(player.vx, player.vy) > 20) {
    const len = Math.hypot(player.vx, player.vy);
    player.faceX = player.vx / len;
    player.faceY = player.vy / len;
  }
  const clamped = clampToPitch(player.x, player.y, PLAYER_RADIUS);
  player.x = clamped.x;
  player.y = clamped.y;
}

// Stamina: sprinting drains it fast, walking recovers it fastest.
export function updatePlayerStamina(player, dt) {
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - STAMINA_SPRINT_DRAIN * dt);
  } else if (Math.hypot(player.vx, player.vy) < 60) {
    player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_WALK_REGEN * dt);
  } else {
    player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_RUN_REGEN * dt);
  }
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
  if (player.tackleFlash > 0) player.tackleFlash -= dt;
  if (player.kickFlash > 0) player.kickFlash -= dt;
}

export function distanceToBall(player, ball) {
  return Math.hypot(ball.x - player.x, ball.y - player.y);
}

export function nearestPlayer(players, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    const d = distanceToBall(player, ball);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

// The human controls the outfield player nearest the ball; the switch only
// happens when the ball is loose or a pass is travelling, never mid-dribble
// by the same player, so control feels stable.
export function pickControlledPlayer(homeOutfield, ball) {
  return nearestPlayer(homeOutfield, ball);
}
