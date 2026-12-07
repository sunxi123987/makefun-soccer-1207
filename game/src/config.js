// CUP FINAL — config.js
// One place for every number that shapes the pitch, the teams and the match:
// the field, the kits, the clock, the ball and how fast everyone runs.

export const VIEW = { width: 1280, height: 480 };

export const HUD = { height: 48 };

// The pitch sits between the two stands; the goals hang off its short ends.
export const PITCH = { x: 60, y: 76, width: 1160, height: 372 };
export const GOAL = { mouth: 120, depth: 16 };
export const BALL_RADIUS = 7;
export const PLAYER_RADIUS = 13;

// A full match is 150 real seconds of play: 90 match-minutes on the clock.
export const MATCH_PLAY_SECONDS = 150;
export const MATCH_MINUTES = 90;
export const HALF_MINUTES = 45;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Rovers',
    short: 'ROV',
    full: 'Riverside Rovers',
    shirt: '#d92626',
    shorts: '#ffffff',
    socks: '#d92626',
    attack: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Hawks',
    short: 'HAW',
    full: 'Harbour Hawks',
    shirt: '#2456d8',
    shorts: '#0d1f4d',
    socks: '#2456d8',
    attack: -1, // attacks the left-hand goal
  },
};

// Five a side: goalkeeper, two defenders, a midfielder, a forward.
// Spots are fractions across the pitch, measured from the team's own goal.
const SPOTS = {
  GK: { x: 0.045, y: 0.5 },
  DF: { x: 0.26, y: 0.28 },
  DF2: { x: 0.26, y: 0.72 },
  MF: { x: 0.46, y: 0.5 },
  FW: { x: 0.64, y: 0.5 },
};

export const SQUADS = {
  home: [
    { num: 1, role: 'GK', spot: SPOTS.GK, speed: 250 },
    { num: 4, role: 'DF', spot: SPOTS.DF, speed: 222 },
    { num: 5, role: 'DF', spot: SPOTS.DF2, speed: 222 },
    { num: 8, role: 'MF', spot: SPOTS.MF, speed: 232 },
    { num: 9, role: 'FW', spot: SPOTS.FW, speed: 242 },
  ],
  away: [
    { num: 1, role: 'GK', spot: SPOTS.GK, speed: 250 },
    { num: 2, role: 'DF', spot: SPOTS.DF, speed: 220 },
    { num: 3, role: 'DF', spot: SPOTS.DF2, speed: 220 },
    { num: 6, role: 'MF', spot: SPOTS.MF, speed: 230 },
    { num: 10, role: 'FW', spot: SPOTS.FW, speed: 240 },
  ],
};

export const PHYSICS = {
  playerAccel: 1500,
  playerMax: 235,
  sprintMult: 1.32,
  sprintDrain: 34, // stamina per second while sprinting
  staminaRegen: 16, // stamina per second while not sprinting
  staminaMinSprint: 12,
  ballFriction: 0.85, // per second: ball speed *= exp(-friction * dt)
  ballStop: 6,
  dribbleRadius: 22,
  dribblePush: 46,
  passSpeed: 380,
  shootSpeed: 540,
  shootCloseSpeed: 500,
  goalKickSpeed: 380,
};

export const TIMING = {
  kickoffPause: 1.0,
  goalCelebration: 2.6,
  throwInPause: 0.8,
  halftimePause: 2.2,
  eventBanner: 3.0,
};

export const CROWD = { top: { y: 52, height: 20 }, bottom: { y: 460, height: 18 } };

export const COLOURS = {
  grassA: '#3f9e4d',
  grassB: '#379347',
  line: 'rgba(255,255,255,0.92)',
  surround: '#2c6b34',
  stand: '#1d3a24',
  hud: '#101c2e',
  hudLine: '#233850',
  gold: '#f5c542',
};
