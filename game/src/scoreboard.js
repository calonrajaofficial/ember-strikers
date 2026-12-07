// scoreboard.js — the match itself: score, countdown clock, phases
// (title, kickoff, play, goal celebration, full time) and the kickoff reset
// after every goal. The clock only runs while the ball is in play.

import { MATCH_SECONDS, GOAL_CELEBRATION_SECONDS, KICKOFF_PAUSE_SECONDS } from './config.js';
import { resetBallToCenter } from './ball.js';
import { resetSquadsToFormation } from './players.js';

export function createMatch() {
  return {
    phase: 'title', // title | kickoff | play | goal | fulltime
    phaseTimer: 0,
    clock: MATCH_SECONDS,
    homeGoals: 0,
    awayGoals: 0,
    lastScorer: null,
    goalMessage: '',
    paused: false,
  };
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export function startMatch(match) {
  match.phase = 'kickoff';
  match.phaseTimer = KICKOFF_PAUSE_SECONDS;
  match.clock = MATCH_SECONDS;
  match.homeGoals = 0;
  match.awayGoals = 0;
  match.lastScorer = null;
}

export function kickoffReset(state) {
  resetSquadsToFormation(state.squads);
  resetBallToCenter(state.ball);
  // The team that conceded restarts with the ball at the centre spot.
  const restartTeam = state.match.lastScorer === 'home' ? 'away' : 'home';
  const forward = state.squads[restartTeam].find((p) => p.role === 'forward');
  if (forward) {
    forward.x = state.ball.x + (restartTeam === 'home' ? -22 : 22);
    forward.y = state.ball.y;
    state.ball.owner = forward;
  }
  state.controlled = null;
}

export function registerGoal(state, scoringTeam) {
  const match = state.match;
  if (scoringTeam === 'home') match.homeGoals += 1;
  else match.awayGoals += 1;
  match.lastScorer = scoringTeam;
  match.goalMessage = scoringTeam === 'home'
    ? 'GOAL! Ember Strikers score!'
    : 'GOAL! Azure Tide score!';
  match.phase = 'goal';
  match.phaseTimer = GOAL_CELEBRATION_SECONDS;
  state.ball.owner = null;
}

// Advance the match clock and phase timers; returns true on full time.
export function updateMatch(match, dt) {
  if (match.phase === 'play') {
    match.clock -= dt;
    if (match.clock <= 0) {
      match.clock = 0;
      match.phase = 'fulltime';
      match.phaseTimer = 0;
      return true;
    }
  } else if (match.phase === 'kickoff' || match.phase === 'goal') {
    match.phaseTimer -= dt;
  }
  return false;
}

export function finalResultText(match) {
  if (match.homeGoals > match.awayGoals) return 'Ember Strikers win!';
  if (match.awayGoals > match.homeGoals) return 'Azure Tide win!';
  return 'It ends in a draw!';
}
