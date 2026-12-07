// pitch.js — pitch geometry: where the lines, boxes, goals and kickoff spots
// are, plus helpers to clamp a position inside the pitch and to test whether
// a point is inside a goal mouth.

import { PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, GOAL_MOUTH_HALF, GOAL_DEPTH } from './config.js';

export function goalMouthTop() {
  return PITCH_CENTER_Y - GOAL_MOUTH_HALF;
}

export function goalMouthBottom() {
  return PITCH_CENTER_Y + GOAL_MOUTH_HALF;
}

export function isInsideGoalMouth(y) {
  return y >= goalMouthTop() && y <= goalMouthBottom();
}

export function clampToPitch(x, y, margin = 0) {
  return {
    x: Math.min(PITCH.x1 - margin, Math.max(PITCH.x0 + margin, x)),
    y: Math.min(PITCH.y1 - margin, Math.max(PITCH.y0 + margin, y)),
  };
}

export function anchorToPitch(fx, fy) {
  return {
    x: PITCH.x0 + fx * (PITCH.x1 - PITCH.x0),
    y: PITCH.y0 + fy * (PITCH.y1 - PITCH.y0),
  };
}

// Home attacks right (+x), away attacks left (-x). Each side's goal line.
export function attackDirection(teamKey) {
  return teamKey === 'home' ? 1 : -1;
}

export function ownGoalLineX(teamKey) {
  return teamKey === 'home' ? PITCH.x0 : PITCH.x1;
}

export function targetGoalLineX(teamKey) {
  return teamKey === 'home' ? PITCH.x1 : PITCH.x0;
}

export function goalNetRect(side) {
  // side: 'left' or 'right'. The net box drawn just outside the pitch.
  if (side === 'left') {
    return { x: PITCH.x0 - GOAL_DEPTH, y: goalMouthTop(), w: GOAL_DEPTH, h: GOAL_MOUTH_HALF * 2 };
  }
  return { x: PITCH.x1, y: goalMouthTop(), w: GOAL_DEPTH, h: GOAL_MOUTH_HALF * 2 };
}

export { PITCH, PITCH_CENTER_X, PITCH_CENTER_Y };
