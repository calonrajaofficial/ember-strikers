// config.js — every tunable constant for Ember Strikers: pitch size, teams,
// match length, speeds, stamina and ball physics. One place to tune the game.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch lives inside the crowd stands; the scoreboard bar sits above it.
export const PITCH = {
  x0: 84,
  y0: 104,
  x1: 1196,
  y1: 652,
};
export const PITCH_CENTER_X = (PITCH.x0 + PITCH.x1) / 2;
export const PITCH_CENTER_Y = (PITCH.y0 + PITCH.y1) / 2;
export const PITCH_WIDTH = PITCH.x1 - PITCH.x0;
export const PITCH_HEIGHT = PITCH.y1 - PITCH.y0;

// Goal mouth: centred on each end line, with a shallow net drawn outside.
export const GOAL_MOUTH_HALF = 78;
export const GOAL_DEPTH = 30;
export const GOAL_CROSSBAR_Z = 30;

export const MATCH_SECONDS = 120;
export const GOAL_CELEBRATION_SECONDS = 4;
export const KICKOFF_PAUSE_SECONDS = 1.2;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;

export const RUN_SPEED = 195;
export const SPRINT_SPEED = 285;
export const AI_SPEED = 185;
export const GOALKEEPER_SPEED = 235;

export const STAMINA_MAX = 100;
export const STAMINA_SPRINT_DRAIN = 26;
export const STAMINA_WALK_REGEN = 14;
export const STAMINA_RUN_REGEN = 7;
export const STAMINA_MIN_TO_SPRINT = 15;

export const BALL_FRICTION = 1.15;
export const BALL_GRAVITY = 950;
export const BALL_BOUNCE = 0.42;
export const BALL_TRAP_RADIUS = 17;
export const BALL_TRAP_MAX_SPEED = 600;

export const PASS_MIN_SPEED = 330;
export const PASS_MAX_SPEED = 560;
export const SHOT_MIN_SPEED = 620;
export const SHOT_MAX_SPEED = 980;
export const SHOT_RISE_MAX = 300;
export const TACKLE_LUNGE_SPEED = 420;
export const TACKLE_COOLDOWN = 0.9;
export const STEAL_RADIUS = 24;

// Formation anchors as fractions of the pitch (fx across, fy down).
// Home attacks to the right, away attacks to the left.
export const FORMATION_HOME = [
  { role: 'goalkeeper', fx: 0.045, fy: 0.5, number: 1 },
  { role: 'defender', fx: 0.24, fy: 0.26, number: 2 },
  { role: 'defender', fx: 0.24, fy: 0.74, number: 3 },
  { role: 'midfielder', fx: 0.42, fy: 0.5, number: 8 },
  { role: 'forward', fx: 0.68, fy: 0.5, number: 9 },
];
export const FORMATION_AWAY = [
  { role: 'goalkeeper', fx: 0.955, fy: 0.5, number: 1 },
  { role: 'defender', fx: 0.76, fy: 0.26, number: 4 },
  { role: 'defender', fx: 0.76, fy: 0.74, number: 5 },
  { role: 'midfielder', fx: 0.58, fy: 0.5, number: 6 },
  { role: 'forward', fx: 0.32, fy: 0.5, number: 10 },
];

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Strikers',
    short: 'EMB',
    shirt: '#e63b2e',
    shirtDark: '#a82318',
    shorts: '#ffffff',
    accent: '#ffb703',
  },
  away: {
    key: 'away',
    name: 'Azure Tide',
    short: 'AZU',
    shirt: '#1d6fd1',
    shirtDark: '#124a8f',
    shorts: '#0b2447',
    accent: '#7fd4ff',
  },
};

export const CROWD_COUNT = 620;
