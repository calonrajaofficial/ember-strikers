// ai.js — the brains for everyone the human is not controlling: teammates
// hold their shape and offer for a pass, opponents press the ball carrier and
// cover space, and both goalkeepers track the ball and dive at shots.
// Tackles and interceptions live here too, so both teams play by one rule.

import {
  AI_SPEED, GOALKEEPER_SPEED, BALL_TRAP_RADIUS, BALL_TRAP_MAX_SPEED,
  STEAL_RADIUS, TACKLE_COOLDOWN, TACKLE_LUNGE_SPEED, PLAYER_RADIUS,
} from './config.js';
import {
  PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, anchorToPitch,
  attackDirection, ownGoalLineX, targetGoalLineX,
} from './pitch.js';
import {
  movePlayerToward, distanceToBall, nearestPlayer,
} from './players.js';
import { ballSpeed, kickBall } from './ball.js';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// A player's formation anchor, shifted toward the ball so the team keeps
// its shape while still supporting the play.
export function shiftedHomePosition(player, ball, shift = 0.22) {
  const fx = (player.homeX - PITCH.x0) / (PITCH.x1 - PITCH.x0);
  const fy = (player.homeY - PITCH.y0) / (PITCH.y1 - PITCH.y0);
  const ballFx = (ball.x - PITCH.x0) / (PITCH.x1 - PITCH.x0);
  const ballFy = (ball.y - PITCH.y0) / (PITCH.y1 - PITCH.y0);
  const dir = player.team === 'home' ? 1 : -1;
  const shiftedFx = clamp(fx + (ballFx - 0.5) * shift * dir, 0.03, 0.97);
  const shiftedFy = clamp(fy + (ballFy - 0.5) * shift * 0.8, 0.08, 0.92);
  return anchorToPitch(shiftedFx, shiftedFy);
}

// Teammates without the ball: drift to their shifted spot, and the nearest
// one pushes up as a passing option when a teammate has the ball.
export function updateTeammateAI(player, state, dt) {
  const { ball, controlled } = state;
  if (player === controlled) return;
  if (player.role === 'goalkeeper') {
    updateGoalkeeperAI(player, state, dt);
    return;
  }
  const spot = shiftedHomePosition(player, ball);
  let targetX = spot.x;
  let targetY = spot.y;
  if (ball.owner && ball.owner.team === player.team) {
    const carrier = ball.owner;
    if (player !== carrier) {
      // Offer a lane: stay ahead of the carrier, spread wide of the ball.
      const dir = attackDirection(player.team);
      const ahead = carrier.x + dir * 150;
      const lane = carrier.y + (player.homeY < PITCH_CENTER_Y ? -110 : 110);
      const nearestToBall = nearestPlayer(
        state.squads[player.team].filter((p) => p !== carrier && p.role !== 'goalkeeper'),
        ball,
      );
      if (nearestToBall === player) {
        targetX = clamp(ahead, PITCH.x0 + 40, PITCH.x1 - 40);
        targetY = clamp(lane, PITCH.y0 + 40, PITCH.y1 - 40);
      }
    }
  } else if (!ball.owner) {
    // Chase a loose ball only if this is the closest teammate to it.
    const mates = state.squads[player.team].filter((p) => p.role !== 'goalkeeper');
    if (nearestPlayer(mates, ball) === player && distanceToBall(player, ball) < 260) {
      targetX = ball.x;
      targetY = ball.y;
    }
  }
  movePlayerToward(player, targetX, targetY, AI_SPEED, dt);
}

// Opponents: the two nearest press the carrier, the rest hold a goal-side
// shape; without the ball they close down the loose ball.
export function updateOpponentAI(player, state, dt) {
  const { ball } = state;
  if (player.role === 'goalkeeper') {
    updateGoalkeeperAI(player, state, dt);
    return;
  }
  const foes = state.squads.away.filter((p) => p.role !== 'goalkeeper');
  const ranked = [...foes].sort((a, b) => distanceToBall(a, ball) - distanceToBall(b, ball));
  const pressRank = ranked.indexOf(player);
  if (ball.owner && ball.owner.team === 'home') {
    if (pressRank === 0) {
      // First presser hunts the carrier; tackle when close.
      movePlayerToward(player, ball.x, ball.y, AI_SPEED + 25, dt);
      trySteal(player, state);
    } else if (pressRank === 1) {
      // Second presser cuts the passing lane to the carrier's nearest mate.
      const mate = nearestPlayer(
        state.squads.home.filter((p) => p !== ball.owner && p.role !== 'goalkeeper'),
        ball,
      );
      const laneX = (ball.x + (mate ? mate.x : ball.x)) / 2;
      const laneY = (ball.y + (mate ? mate.y : ball.y)) / 2;
      movePlayerToward(player, laneX, laneY, AI_SPEED, dt);
    } else {
      const spot = shiftedHomePosition(player, ball);
      movePlayerToward(player, spot.x, spot.y, AI_SPEED, dt);
    }
  } else if (!ball.owner) {
    if (pressRank === 0 && distanceToBall(player, ball) < 320) {
      movePlayerToward(player, ball.x, ball.y, AI_SPEED + 15, dt);
    } else {
      const spot = shiftedHomePosition(player, ball);
      movePlayerToward(player, spot.x, spot.y, AI_SPEED, dt);
    }
  } else {
    // Away has the ball: support the carrier with runs, off the ball.
    const spot = shiftedHomePosition(player, ball);
    if (pressRank === 0) {
      movePlayerToward(player, spot.x, clamp(ball.y + 90, PITCH.y0 + 40, PITCH.y1 - 40), AI_SPEED, dt);
    } else {
      movePlayerToward(player, spot.x, spot.y, AI_SPEED, dt);
    }
  }
}

// Either side's ball carrier: dribble toward goal, pass when pressed,
// shoot when in range. Keeps the match alive without the human.
export function updateCarrierAI(carrier, state, dt) {
  const { ball } = state;
  const teamKey = carrier.team;
  const foes = teamKey === 'home' ? state.squads.away : state.squads.home;
  const mates = state.squads[teamKey];
  const goalX = targetGoalLineX(teamKey);
  const goalY = PITCH_CENTER_Y;
  const distToGoal = Math.hypot(goalX - carrier.x, goalY - carrier.y);
  const nearestFoe = nearestPlayer(foes, ball);
  const pressure = nearestFoe ? distanceToBall(nearestFoe, ball) : 999;

  if (distToGoal < 260 && ball.z === 0) {
    // In range: usually shoot, but sometimes dribble closer or slip a pass
    // instead, so attacks do not all look the same.
    const eagerToShoot = Math.random() < 0.55 || distToGoal < 175;
    if (eagerToShoot) {
      // Vary the placement: far corner, near post, or central.
      const placement = Math.random();
      const corner = carrier.y < goalY ? 1 : -1;
      const aimY = placement < 0.2
        ? goalY - corner * 68
        : goalY + corner * 52 + (Math.random() * 24 - 12);
      const angle = Math.atan2(aimY - carrier.y, goalX - carrier.x);
      kickBall(ball, carrier.x, carrier.y, angle, 800 + Math.random() * 140, 100 + Math.random() * 160, teamKey);
      carrier.kickFlash = 0.25;
      state.sounds.kick(0.85);
      if (state.logTest) state.logTest(`AI shot ${teamKey} from ${Math.round(distToGoal)}px`);
      return;
    }
  }
  if (pressure < 55) {
    // Pressed: pass to the most open teammate.
    let bestMate = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      if (mate === carrier || mate.role === 'goalkeeper') continue;
      const openness = Math.min(...foes.map((h) => Math.hypot(h.x - mate.x, h.y - mate.y)));
      const forward = (mate.x - carrier.x) * attackDirection(teamKey);
      const score = openness + forward * 0.6;
      if (score > bestScore) {
        bestScore = score;
        bestMate = mate;
      }
    }
    if (bestMate) {
      const angle = Math.atan2(bestMate.y - carrier.y, bestMate.x - carrier.x);
      const dist = Math.hypot(bestMate.x - carrier.x, bestMate.y - carrier.y);
      kickBall(ball, carrier.x, carrier.y, angle, Math.min(560, 300 + dist * 0.9), 0, teamKey);
      carrier.kickFlash = 0.2;
      state.sounds.passTick();
      return;
    }
  }
  // Dribble up the pitch, veering away from the nearest defender.
  let dirX = attackDirection(teamKey);
  let dirY = 0;
  if (nearestFoe) {
    const awayX = carrier.x - nearestFoe.x;
    const awayY = carrier.y - nearestFoe.y;
    const len = Math.hypot(awayX, awayY) || 1;
    dirX += (awayX / len) * 0.7;
    dirY += (awayY / len) * 0.7;
  }
  // Stay inside the pitch's width.
  if (carrier.y < PITCH.y0 + 70) dirY += 0.8;
  if (carrier.y > PITCH.y1 - 70) dirY -= 0.8;
  const len = Math.hypot(dirX, dirY) || 1;
  movePlayerToward(carrier, carrier.x + (dirX / len) * 60, carrier.y + (dirY / len) * 60, AI_SPEED + 5, dt);
}

// Goalkeeper: shuffle along the goal line tracking the ball, come out for
// close loose balls, and dive across when a fast shot is goal-bound.
export function updateGoalkeeperAI(keeper, state, dt) {
  const { ball } = state;
  // With the ball in hand, distribute quickly to the most open outfield
  // mate instead of standing on the line with it.
  if (ball.owner === keeper) {
    const mates = state.squads[keeper.team].filter((p) => p.role !== 'goalkeeper');
    const foes = keeper.team === 'home' ? state.squads.away : state.squads.home;
    let bestMate = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      const openness = Math.min(...foes.map((f) => Math.hypot(f.x - mate.x, f.y - mate.y)));
      const forward = (mate.x - keeper.x) * attackDirection(keeper.team);
      const score = openness + forward * 0.5;
      if (score > bestScore) {
        bestScore = score;
        bestMate = mate;
      }
    }
    if (bestMate) {
      const angle = Math.atan2(bestMate.y - keeper.y, bestMate.x - keeper.x);
      const dist = Math.hypot(bestMate.x - keeper.x, bestMate.y - keeper.y);
      kickBall(ball, keeper.x, keeper.y, angle, Math.min(520, 280 + dist * 0.8), 0, keeper.team);
      keeper.kickFlash = 0.2;
      state.sounds.passTick();
    }
    return;
  }
  const lineX = ownGoalLineX(keeper.team) + (keeper.team === 'home' ? 16 : -16);
  const ballComing = ball.owner === null && ballSpeed(ball) > 300;
  const towardGoal = ballComing && (
    (keeper.team === 'home' && ball.vx < 0) || (keeper.team === 'away' && ball.vx > 0)
  );
  if (towardGoal) {
    // Dive: sprint to where the ball will cross the line.
    const timeToLine = Math.abs((lineX - ball.x) / (ball.vx || 1));
    const interceptY = clamp(ball.y + ball.vy * timeToLine, PITCH.y0 + 30, PITCH.y1 - 30);
    movePlayerToward(keeper, lineX, interceptY, GOALKEEPER_SPEED + 60, dt);
    return;
  }
  if (!ball.owner && distanceToBall(keeper, ball) < 130 && Math.abs(ball.x - lineX) < 220) {
    movePlayerToward(keeper, ball.x, ball.y, GOALKEEPER_SPEED, dt);
    return;
  }
  // Shuffle on the line, biased toward the ball's height.
  const guardY = clamp(
    PITCH_CENTER_Y + (ball.y - PITCH_CENTER_Y) * 0.32,
    PITCH.y0 + 60,
    PITCH.y1 - 60,
  );
  const guardX = lineX + (keeper.team === 'home' ? 1 : -1) * clamp(Math.abs(ball.x - lineX) * 0.04, 0, 26);
  movePlayerToward(keeper, guardX, guardY, GOALKEEPER_SPEED, dt);
}

// A defender close to the carrier lunges in; if the lunge lands, the ball
// comes loose. The same rule serves the human's tackle key.
export function trySteal(defender, state) {
  const { ball } = state;
  if (!ball.owner || ball.owner.team === defender.team) return;
  if (defender.tackleCooldown > 0) return;
  if (distanceToBall(defender, ball) > STEAL_RADIUS) return;
  defender.tackleCooldown = TACKLE_COOLDOWN;
  defender.tackleFlash = 0.3;
  const carrier = ball.owner;
  const angle = Math.atan2(ball.y - defender.y, ball.x - defender.x);
  ball.owner = null;
  ball.vx = Math.cos(angle) * TACKLE_LUNGE_SPEED * 0.45;
  ball.vy = Math.sin(angle) * TACKLE_LUNGE_SPEED * 0.45;
  ball.vz = 40;
  ball.lastTouch = defender.team;
  carrier.vx *= 0.4;
  carrier.vy *= 0.4;
  state.sounds.tackleThud();
}

// A loose ball slow enough to control is trapped by the first player to
// reach it; a fast ball can only be blocked by the goalkeeper's body.
export function tryTrapBall(state) {
  const { ball } = state;
  if (ball.owner) return;
  if (ball.z > 24) return;
  const speed = ballSpeed(ball);
  for (const player of state.squads.all) {
    const d = distanceToBall(player, ball);
    if (d < BALL_TRAP_RADIUS) {
      const isKeeper = player.role === 'goalkeeper';
      if (speed <= BALL_TRAP_MAX_SPEED || (isKeeper && speed <= 700)) {
        ball.owner = player;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        if (isKeeper && speed > BALL_TRAP_MAX_SPEED) {
          // A parry: the keeper smothers a hard shot, ball drops dead.
          ball.x = player.x + player.faceX * 12;
          ball.y = player.y;
        }
        return;
      }
    }
  }
}

// Keep outfield players from crowding the goalkeeper's box on kickoff.
export function keepPlayersSeparated(squads) {
  const all = squads.all;
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 + 2;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
