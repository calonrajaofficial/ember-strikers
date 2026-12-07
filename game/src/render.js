// render.js — everything the eye sees: the stands and crowd, the striped
// pitch with its marked areas, both goals, the players and the ball (with its
// shadow and speed trail), the scoreboard, and the goal / full-time banners.
// All drawing is plain canvas 2D, no images.

import {
  CANVAS_WIDTH, CANVAS_HEIGHT, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y,
  PLAYER_RADIUS, BALL_RADIUS, GOAL_DEPTH, TEAMS, MATCH_SECONDS,
} from './config.js';
import { goalMouthTop, goalMouthBottom, goalNetRect } from './pitch.js';
import { fanJump } from './crowd.js';
import { formatClock, finalResultText } from './scoreboard.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, crowd, time) {
  ctx.fillStyle = '#1c2433';
  ctx.fillRect(0, 56, CANVAS_WIDTH, CANVAS_HEIGHT - 56);
  for (const fan of crowd.fans) {
    const jump = fanJump(fan, crowd, time);
    ctx.fillStyle = fan.colour;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, fan.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between the stands and the pitch, drawn over the
  // crowd on a solid strip so the text stays readable.
  ctx.fillStyle = '#0e1420';
  ctx.fillRect(0, 74, CANVAS_WIDTH, 24);
  const boardTexts = ['EMBER STRIKERS', 'MAKE.FUN CUP', 'AZURE TIDE', 'TOP-DOWN FOOTBALL', 'EMBER STRIKERS', 'MAKE.FUN CUP'];
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  boardTexts.forEach((text, i) => {
    const x = 110 + i * 215;
    ctx.fillStyle = i % 2 === 0 ? '#ffb703' : '#7fd4ff';
    ctx.fillText(text, x, 86);
  });
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3c';
    ctx.fillRect(
      PITCH.x0 + (i * (PITCH.x1 - PITCH.x0)) / stripes,
      PITCH.y0,
      (PITCH.x1 - PITCH.x0) / stripes + 1,
      PITCH.y1 - PITCH.y0,
    );
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x0, PITCH.y0, PITCH.x1 - PITCH.x0, PITCH.y1 - PITCH.y0);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER_X, PITCH.y0);
  ctx.lineTo(PITCH_CENTER_X, PITCH.y1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const boxW = 150;
    const boxH = 300;
    const sixW = 70;
    const sixH = 170;
    const boxX = left ? PITCH.x0 : PITCH.x1 - boxW;
    const sixX = left ? PITCH.x0 : PITCH.x1 - sixW;
    ctx.strokeRect(boxX, PITCH_CENTER_Y - boxH / 2, boxW, boxH);
    ctx.strokeRect(sixX, PITCH_CENTER_Y - sixH / 2, sixW, sixH);
    // Penalty spot and arc.
    const spotX = left ? PITCH.x0 + 108 : PITCH.x1 - 108;
    ctx.beginPath();
    ctx.arc(spotX, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, PITCH_CENTER_Y, 62, left ? -0.9 : Math.PI - 0.9, left ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  ctx.lineWidth = 2;
  for (const [cx, cy, start] of [
    [PITCH.x0, PITCH.y0, 0],
    [PITCH.x1, PITCH.y0, Math.PI / 2],
    [PITCH.x1, PITCH.y1, Math.PI],
    [PITCH.x0, PITCH.y1, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of ['left', 'right']) {
    const net = goalNetRect(side);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(net.x, net.y, net.w, net.h);
    ctx.strokeStyle = '#d7d7d7';
    ctx.lineWidth = 1;
    for (let gx = net.x + 6; gx < net.x + net.w; gx += 6) {
      ctx.beginPath();
      ctx.moveTo(gx, net.y);
      ctx.lineTo(gx, net.y + net.h);
      ctx.stroke();
    }
    for (let gy = net.y + 6; gy < net.y + net.h; gy += 6) {
      ctx.beginPath();
      ctx.moveTo(net.x, gy);
      ctx.lineTo(net.x + net.w, gy);
      ctx.stroke();
    }
    // Goal posts.
    ctx.fillStyle = '#ffffff';
    const postX = side === 'left' ? PITCH.x0 - 4 : PITCH.x1;
    ctx.fillRect(postX, goalMouthTop() - 4, 5, 8);
    ctx.fillRect(postX, goalMouthBottom() - 4, 5, 8);
  }
}

function drawPlayers(ctx, state) {
  for (const player of state.squads.all) {
    const isControlled = player === state.controlled;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(player.x + 2, player.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Control ring and tackle flash.
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (player.tackleFlash > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_RADIUS + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Body: shirt circle with a darker ring, shorts arc, number.
    ctx.fillStyle = player.shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.faceX * (PLAYER_RADIUS + 3), player.y + player.faceY * (PLAYER_RADIUS + 3));
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    // Stamina bar under the controlled player.
    if (isControlled) {
      const barW = 44;
      const barX = player.x - barW / 2;
      const barY = player.y + PLAYER_RADIUS + 8;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, barX - 1, barY - 1, barW + 2, 7, 3);
      ctx.fill();
      ctx.fillStyle = player.stamina > 30 ? '#7CFC66' : '#ffb703';
      roundRect(ctx, barX, barY, barW * (player.stamina / 100), 5, 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText('YOU', player.x, barY + 16);
    }
    // Kick flash.
    if (player.kickFlash > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${player.kickFlash * 2.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_RADIUS + 4 + (0.25 - player.kickFlash) * 30, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawBall(ctx, ball) {
  // Motion trail while the ball is fast.
  if (ball.trail.length > 1) {
    for (let i = 0; i < ball.trail.length; i++) {
      const point = ball.trail[i];
      const alpha = 0.35 * (1 - i / ball.trail.length);
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y, BALL_RADIUS * (1 - i / (ball.trail.length + 2)), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const drawY = ball.y - ball.z;
  // Ground shadow shrinks as the ball rises.
  const shadowScale = Math.max(0.35, 1 - ball.z / 320);
  ctx.fillStyle = `rgba(0,0,0,${0.3 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, BALL_RADIUS * shadowScale, (BALL_RADIUS * 0.55) * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // White ball with a black pentagon patch that spins, so it reads at speed.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, drawY, BALL_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x + Math.cos(ball.spin) * 3, drawY + Math.sin(ball.spin) * 3, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x - Math.cos(ball.spin + 1.4) * 4, drawY - Math.sin(ball.spin + 1.4) * 4, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawAim(ctx, state) {
  if (state.match.phase !== 'play' || !state.controlled) return;
  const player = state.controlled;
  const hasBall = state.ball.owner === player;
  const dx = state.input.mouseX - player.x;
  const dy = state.input.mouseY - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 8) return;
  const nx = dx / len;
  const ny = dy / len;
  ctx.strokeStyle = hasBall ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(player.x + nx * (PLAYER_RADIUS + 8), player.y + ny * (PLAYER_RADIUS + 8));
  ctx.lineTo(player.x + nx * 52, player.y + ny * 52);
  ctx.stroke();
  ctx.setLineDash([]);
  // Arrowhead.
  ctx.fillStyle = hasBall ? '#ffffff' : 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.moveTo(player.x + nx * 60, player.y + ny * 60);
  ctx.lineTo(player.x + nx * 48 - ny * 6, player.y + ny * 48 + nx * 6);
  ctx.lineTo(player.x + nx * 48 + ny * 6, player.y + ny * 48 - nx * 6);
  ctx.closePath();
  ctx.fill();
}

function drawConfetti(ctx, crowd) {
  for (const piece of crowd.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rot);
    ctx.fillStyle = piece.colour;
    ctx.globalAlpha = Math.min(1, piece.life);
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, state) {
  const { match } = state;
  ctx.fillStyle = '#10151f';
  ctx.fillRect(0, 0, CANVAS_WIDTH, 56);
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillRect(0, 52, CANVAS_WIDTH / 2, 4);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillRect(CANVAS_WIDTH / 2, 52, CANVAS_WIDTH / 2, 4);

  ctx.textBaseline = 'middle';
  // Home side.
  ctx.fillStyle = TEAMS.home.shirt;
  roundRect(ctx, 24, 8, 300, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER STRIKERS', 40, 29);
  // Away side.
  ctx.fillStyle = TEAMS.away.shirt;
  roundRect(ctx, CANVAS_WIDTH - 324, 8, 300, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText('AZURE TIDE', CANVAS_WIDTH - 40, 29);

  // Score in the middle.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.homeGoals}  -  ${match.awayGoals}`, CANVAS_WIDTH / 2, 24);
  // Clock under the score.
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = match.clock <= 15 && match.phase === 'play' ? '#ff5a5a' : '#ffffff';
  ctx.fillText(formatClock(match.clock), CANVAS_WIDTH / 2, 45);
  // Phase label.
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#aab4c4';
  ctx.textAlign = 'left';
  const phaseLabel = match.phase === 'play' ? 'LIVE'
    : match.phase === 'goal' ? 'GOAL!'
    : match.phase === 'fulltime' ? 'FULL TIME'
    : match.phase === 'kickoff' ? 'KICK OFF'
    : 'READY';
  ctx.fillText(phaseLabel, 344, 29);
  ctx.textAlign = 'right';
  ctx.fillText(`MAKE.FUN CUP  •  ${MATCH_SECONDS / 60}:00 MATCH`, CANVAS_WIDTH - 344, 29);
}

function drawBanners(ctx, state) {
  const { match } = state;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (match.phase === 'goal') {
    const pulse = 1 + Math.sin(state.time * 6) * 0.04;
    ctx.save();
    ctx.translate(CANVAS_WIDTH / 2, 190);
    ctx.scale(pulse, pulse);
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText('GOAL!', 0, 0);
    ctx.fillStyle = '#ffb703';
    ctx.fillText('GOAL!', 0, 0);
    ctx.restore();
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText(match.goalMessage, CANVAS_WIDTH / 2, 245);
    ctx.fillText(match.goalMessage, CANVAS_WIDTH / 2, 245);
  }
  if (match.phase === 'title') {
    ctx.fillStyle = 'rgba(10,14,22,0.72)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('EMBER STRIKERS', CANVAS_WIDTH / 2, 250);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffb703';
    ctx.fillText('Top-down football  •  Make.fun Cup', CANVAS_WIDTH / 2, 300);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#dfe6ef';
    ctx.fillText('WASD / arrows to move  •  Shift to sprint (stamina)  •  Mouse to aim', CANVAS_WIDTH / 2, 350);
    ctx.fillText('Left click: pass toward mouse  •  Hold Space or right click: charge a shot', CANVAS_WIDTH / 2, 378);
    ctx.fillText('X: tackle when defending  •  M: mute  •  R: restart after full time', CANVAS_WIDTH / 2, 406);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    const blink = Math.sin(state.time * 4) > 0 ? 1 : 0.35;
    ctx.globalAlpha = blink;
    ctx.fillText('Click anywhere to kick off — 2:00 on the clock', CANVAS_WIDTH / 2, 470);
    ctx.globalAlpha = 1;
  }
  if (match.phase === 'kickoff') {
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText('KICK OFF', CANVAS_WIDTH / 2, 190);
    ctx.fillText('KICK OFF', CANVAS_WIDTH / 2, 190);
  }
  if (match.phase === 'fulltime') {
    ctx.fillStyle = 'rgba(10,14,22,0.78)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('FULL TIME', CANVAS_WIDTH / 2, 240);
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillStyle = '#ffb703';
    ctx.fillText(`Ember Strikers ${match.homeGoals} - ${match.awayGoals} Azure Tide`, CANVAS_WIDTH / 2, 300);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(finalResultText(match), CANVAS_WIDTH / 2, 350);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#dfe6ef';
    ctx.fillText('Press R or click to play again', CANVAS_WIDTH / 2, 400);
  }
}

function drawHelpLine(ctx, state) {
  if (state.match.phase !== 'play') return;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tip = state.ball.owner === state.controlled
    ? 'Click: pass  •  Hold Space / right-click: charge shot  •  Shift: sprint'
    : 'Chase the ball — auto-switch picks the nearest player  •  X: tackle';
  ctx.fillText(tip, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 16);
}

export function renderGame(ctx, state) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawStands(ctx, state.crowd, state.time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, state);
  drawBall(ctx, state.ball);
  drawAim(ctx, state);
  drawConfetti(ctx, state.crowd);
  drawScoreboard(ctx, state);
  drawBanners(ctx, state);
  drawHelpLine(ctx, state);
}
