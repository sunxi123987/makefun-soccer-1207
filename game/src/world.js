// CUP FINAL — world.js
// The match itself: players, the ball, the clock, the referee's decisions and
// the AI that plays both sides. No drawing here, no sound here — stepping the
// world returns events, and the caller renders them and plays the sounds.

import { BALL_RADIUS, COLOURS, GOAL, MATCH_MINUTES, MATCH_PLAY_SECONDS, PHYSICS, PITCH, PLAYER_RADIUS, SQUADS, TEAMS, TIMING } from './config.js';
import { clamp, dist, lerp, makeRng, pick, range } from './random.js';

const STEP_EVENTS = [];
const CROWD_COLOURS = ['#e8e8e8', '#f2c14e', '#d95f4b', '#4b7fd9', '#7d4bd9', '#e8a34c', '#c94b7d', '#3aa655', '#222831', '#f5f0e1'];

export function pitchCentre() {
  return { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
}

export function goalCentre(teamKey) {
  // The goal a team attacks: home attacks right, away attacks left.
  const x = TEAMS[teamKey].attack === 1 ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

export function ownGoalCentre(teamKey) {
  return goalCentre(teamKey === 'home' ? 'away' : 'home');
}

function makePlayer(teamKey, spec, rng) {
  return {
    team: teamKey,
    num: spec.num,
    role: spec.role,
    speed: spec.speed * range(rng, 0.95, 1.05),
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    fx: TEAMS[teamKey].attack,
    fy: 0,
    stamina: 100,
    kickCd: 0,
    blockCd: 0,
    tackleCd: 0,
    tackleCharge: 0,
    shootCd: 0,
    passCd: 0,
    baseX: 0,
    baseY: 0,
    weave: range(rng, 0, Math.PI * 2),
  };
}

function makeCrowd(rng) {
  const dots = [];
  const rows = [
    { y0: 54, y1: 70, count: 110 },
    { y0: 462, y1: 476, count: 110 },
  ];
  for (const row of rows) {
    for (let i = 0; i < row.count; i += 1) {
      dots.push({
        x: 24 + rng() * 1232,
        y: range(rng, row.y0, row.y1),
        color: pick(rng, CROWD_COLOURS),
        phase: range(rng, 0, Math.PI * 2),
      });
    }
  }
  return dots;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    rng,
    players: [],
    crowd: makeCrowd(rng),
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, lastTouch: null },
    score: { home: 0, away: 0 },
    scorers: [],
    shots: { home: 0, away: 0 },
    possession: { home: 0, away: 0 },
    playSeconds: 0,
    phase: 'title',
    phaseT: 0,
    kickoffTeam: 'home',
    halfShown: false,
    banner: null,
    confetti: [],
    excitement: 0,
    passTarget: null,
    restartTaker: null,
    restartTeam: null,
    kickoffT: 99,
    events: STEP_EVENTS,
    time: 0,
  };
  for (const teamKey of ['home', 'away']) {
    for (const spec of SQUADS[teamKey]) world.players.push(makePlayer(teamKey, spec, rng));
  }
  resetPositions(world, 'home');
  return world;
}

/** Put both teams in formation for a kick-off; `kickoffTeam` takes the ball. */
export function resetPositions(world, kickoffTeam) {
  const c = pitchCentre();
  for (const p of world.players) {
    const team = TEAMS[p.team];
    const spec = SQUADS[p.team].find((s) => s.num === p.num);
    // Spots are measured from the team's own goal, so away mirrors home.
    const fx = team.attack === 1 ? spec.spot.x : 1 - spec.spot.x;
    p.baseX = PITCH.x + fx * PITCH.width;
    p.baseY = PITCH.y + spec.spot.y * PITCH.height;
    p.x = p.baseX;
    p.y = p.baseY;
    p.vx = 0;
    p.vy = 0;
    p.fx = team.attack;
    p.fy = 0;
    p.kickCd = 0;
    p.blockCd = 0;
  }
  world.ball.x = c.x;
  world.ball.y = c.y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.lastTouch = kickoffTeam;
  world.kickoffTeam = kickoffTeam;
  world.passTarget = null;
  world.restartTaker = null;
  world.restartTeam = null;
  world.kickoffT = 0;
  // The kick-off is taken by the midfielder, behind the ball; the forward
  // starts ahead of it, so a team has to build the move rather than run
  // straight at goal from the whistle.
  const taker = world.players.find((p) => p.team === kickoffTeam && p.role === 'MF');
  if (taker) {
    taker.x = c.x - TEAMS[kickoffTeam].attack * 26;
    taker.y = c.y;
  }
}

export function matchClock(world) {
  const total = (world.playSeconds / MATCH_PLAY_SECONDS) * MATCH_MINUTES;
  const mm = Math.min(90, Math.floor(total));
  const ss = Math.floor((total - Math.floor(total)) * 60);
  return { mm, ss, total };
}

export function clockText(world) {
  const { mm, ss } = matchClock(world);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function halfLabel(world) {
  return matchClock(world).total < 45 ? '1ST HALF' : '2ND HALF';
}

export function controlledCandidate(world) {
  // The outfield player of the home team nearest the ball.
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== 'home' || p.role === 'GK') continue;
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function ballCarrier(world) {
  const b = world.ball;
  if (Math.hypot(b.vx, b.vy) > 320) return null;
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < PHYSICS.dribbleRadius && d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function setBanner(world, title, sub) {
  world.banner = { title, sub, t: TIMING.eventBanner };
}

function spawnConfetti(world, teamKey) {
  const c = goalCentre(teamKey);
  const colours = [TEAMS[teamKey].shirt, '#ffffff', '#f5c542', '#ffd76a'];
  for (let i = 0; i < 130; i += 1) {
    world.confetti.push({
      x: c.x + range(world.rng, -30, 30),
      y: c.y + range(world.rng, -60, 60),
      vx: range(world.rng, -160, 160),
      vy: range(world.rng, -260, -40),
      color: pick(world.rng, colours),
      life: range(world.rng, 1.4, 2.6),
      size: range(world.rng, 3, 7),
      rot: range(world.rng, 0, Math.PI * 2),
      vr: range(world.rng, -6, 6),
    });
  }
}

function doGoal(world, scoringTeam) {
  const other = scoringTeam === 'home' ? 'away' : 'home';
  world.score[scoringTeam] += 1;
  const { mm } = matchClock(world);
  const carrier = ballCarrier(world);
  const scorerNum = carrier && carrier.team === scoringTeam ? carrier.num : (scoringTeam === 'home' ? 9 : 10);
  world.scorers.push({ team: scoringTeam, num: scorerNum, minute: Math.max(1, Math.round(mm)) });
  world.events.push({ type: 'goal', team: scoringTeam });
  setBanner(world, 'GOAL!', `${TEAMS[scoringTeam].full} ${scorerNum}  —  ${world.score.home} : ${world.score.away}`);
  spawnConfetti(world, scoringTeam);
  world.excitement = 1;
  world.phase = 'goal';
  world.phaseT = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
}

function doOutOfBounds(world) {
  const b = world.ball;
  const c = pitchCentre();
  const concededBy = b.lastTouch || 'home';
  const awardedTo = concededBy === 'home' ? 'away' : 'home';
  const isTouchline = b.y < PITCH.y || b.y > PITCH.y + PITCH.height;
  if (isTouchline) {
    // The throw goes in well inside the line, and the taker walks to the
    // ball during the pause, so play restarts instead of going straight out.
    b.x = clamp(b.x, PITCH.x + 60, PITCH.x + PITCH.width - 60);
    b.y = b.y < PITCH.y ? PITCH.y + 45 : PITCH.y + PITCH.height - 45;
    world.events.push({ type: 'throwin', team: awardedTo });
  } else {
    // Over the goal line but outside the mouth: a goal kick to the defence.
    // Home defends the left goal, away defends the right one.
    const defending = b.x < c.x ? 'home' : 'away';
    b.x = defending === 'home' ? PITCH.x + 70 : PITCH.x + PITCH.width - 70;
    b.y = c.y;
    world.ball.lastTouch = defending;
    world.events.push({ type: 'goalkick', team: defending });
    world.phase = 'deadball';
    world.phaseT = 0;
    b.vx = 0;
    b.vy = 0;
    b.z = 0;
    b.vz = 0;
    world.restartTeam = defending;
    world.restartTaker = nearestOfTeam(world, defending, b.x, b.y);
    return;
  }
  b.vx = 0;
  b.vy = 0;
  b.z = 0;
  b.vz = 0;
  world.phase = 'deadball';
  world.phaseT = 0;
  world.restartTeam = awardedTo;
  world.restartTaker = nearestOfTeam(world, awardedTo, b.x, b.y);
}

function nearestOfTeam(world, team, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== team) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function shootBall(world, p, tx, ty, power) {
  const b = world.ball;
  const dx = tx - b.x;
  const dy = ty - b.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = power;
  const aimErr = range(world.rng, -0.05, 0.05);
  const ang = Math.atan2(dy, dx) + aimErr;
  b.vx = Math.cos(ang) * speed;
  b.vy = Math.sin(ang) * speed;
  b.z = 2;
  b.vz = power > 520 ? 150 : 60;
  b.lastTouch = p.team;
  world.shots[p.team] += 1;
  world.events.push({ type: 'shoot', team: p.team, power });
}

function passBall(world, p) {
  // The best team-mate: ahead of the play, in the direction we face, not too far.
  const b = world.ball;
  const mates = world.players.filter((q) => q.team === p.team && q !== p);
  let best = null;
  let bestScore = -Infinity;
  const goal = goalCentre(p.team);
  for (const q of mates) {
    const dx = q.x - b.x;
    const dy = q.y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    const facing = (dx * p.fx + dy * p.fy) / d;
    const forward = (dx * Math.sign(goal.x - b.x)) / d;
    const score = facing * 1.4 + forward * 0.9 - d / 700;
    if (score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  if (!best) return;
  const lead = 0.25;
  const tx = best.x + best.vx * lead;
  const ty = best.y + best.vy * lead;
  const dx = tx - b.x;
  const dy = ty - b.y;
  const d = Math.hypot(dx, dy) || 1;
  // Pace the pass to the distance: a short ball arrives soft and stays in.
  const speed = clamp(d * 1.7, 230, PHYSICS.passSpeed);
  b.vx = (dx / d) * speed;
  b.vy = (dy / d) * speed;
  b.z = 1;
  b.vz = 40;
  b.lastTouch = p.team;
  p.passCd = 0.6;
  // The receiver runs onto the pass instead of waiting for it.
  world.passTarget = { player: best, t: 0 };
  world.events.push({ type: 'pass', team: p.team });
}

/** What the AI wants a player to do this step: steer, and maybe shoot or pass. */
function aiIntent(world, p, dt) {
  const b = world.ball;
  const goal = goalCentre(p.team);
  const ownGoal = ownGoalCentre(p.team);
  const c = pitchCentre();
  const carrier = ballCarrier(world);
  const iAmCarrier = carrier === p;
  const teamHasBall = b.lastTouch === p.team;
  const ballSpeed = Math.hypot(b.vx, b.vy);

  // Goalkeeper: hold the line, track the ball, rush a close ball.
  // With the ball at his feet he clears it upfield to a team-mate.
  if (p.role === 'GK') {
    if (iAmCarrier) {
      return { x: 0, y: 0, sprint: false, shoot: false, pass: true };
    }
    const gx = ownGoal.x + (p.team === 'home' ? 26 : -26);
    const gy = clamp(b.y, c.y - GOAL.mouth / 2 + 12, c.y + GOAL.mouth / 2 - 12);
    const nearGoal = Math.abs(b.x - ownGoal.x) < 230;
    const comingIn = (p.team === 'home' && b.vx < -80) || (p.team === 'away' && b.vx > 80);
    if (nearGoal && (comingIn || ballSpeed < 60)) return { x: (b.x - p.x) / (dist(p.x, p.y, b.x, b.y) || 1), y: (b.y - p.y) / (dist(p.x, p.y, b.x, b.y) || 1), sprint: true, shoot: false, pass: false };
    return { x: (gx - p.x) / (dist(p.x, p.y, gx, gy) || 1), y: (gy - p.y) / (dist(p.x, p.y, gx, gy) || 1), sprint: false, shoot: false, pass: false };
  }

  // I have the ball: drive at goal, shoot in range with room, pass when pressed.
  if (iAmCarrier) {
    const dGoal = dist(p.x, p.y, goal.x, goal.y);
    const nearestFoe = nearestOpponent(world, p);
    const pressed = nearestFoe && nearestFoe.d < 28;
    // Straight from a kick-off, move it on at the first sign of pressure.
    if (world.kickoffT < 2.5 && nearestFoe && nearestFoe.d < 70 && p.passCd <= 0) {
      return { x: 0, y: 0, sprint: false, shoot: false, pass: true };
    }
    if (dGoal < 300 && p.shootCd <= 0 && (!pressed || nearestFoe.d > 28)) {
      return { x: 0, y: 0, sprint: false, shoot: true, pass: false };
    }
    if (pressed && p.passCd <= 0 && world.rng() < 0.55) {
      return { x: 0, y: 0, sprint: false, shoot: false, pass: true };
    }
    // Pressed but keeping it: steer away from the marker as well as at goal.
    const weave = Math.sin(world.time * 2.2 + p.weave) * 0.45;
    let tx = goal.x;
    let ty = clamp(goal.y + weave * 130, PITCH.y + 46, PITCH.y + PITCH.height - 46);
    if (pressed) {
      const away = 1 / (nearestFoe.d || 1);
      tx += (p.x - nearestFoe.player.x) * away * 90;
      ty += (p.y - nearestFoe.player.y) * away * 90;
      ty = clamp(ty, PITCH.y + 46, PITCH.y + PITCH.height - 46);
    }
    const d = dist(p.x, p.y, tx, ty) || 1;
    return { x: (tx - p.x) / d, y: (ty - p.y) / d, sprint: dGoal > 420, shoot: false, pass: false };
  }

  // A pass is coming my way: run onto it, aiming ahead of the ball.
  if (world.passTarget && world.passTarget.player === p && Math.hypot(b.vx, b.vy) > 100) {
    const tx = b.x + b.vx * 0.25;
    const ty = b.y + b.vy * 0.25;
    const d = dist(p.x, p.y, tx, ty) || 1;
    return { x: (tx - p.x) / d, y: (ty - p.y) / d, sprint: true, shoot: false, pass: false };
  }

  // My team has the ball: spread out ahead of it, offer a lane.
  if (teamHasBall) {
    const ahead = p.role === 'FW' ? 0.34 : p.role === 'MF' ? 0.16 : -0.06;
    const dir = Math.sign(goal.x - c.x);
    const tx = clamp(p.baseX + (b.x - c.x) * 0.3 + dir * ahead * PITCH.width * 0.4, PITCH.x + 24, PITCH.x + PITCH.width - 24);
    const ty = clamp(p.baseY + (b.y - c.y) * 0.32, PITCH.y + 24, PITCH.y + PITCH.height - 24);
    const d = dist(p.x, p.y, tx, ty);
    if (d < 8) return { x: 0, y: 0, sprint: false, shoot: false, pass: false };
    return { x: (tx - p.x) / d, y: (ty - p.y) / d, sprint: false, shoot: false, pass: false };
  }

  // They have it (or it is loose): the two nearest press, the rest drop back.
  // A loose ball is chased by the nearest man only, never by a scrum.
  const mates = world.players.filter((q) => q.team === p.team && q.role !== 'GK');
  const sorted = [...mates].sort((a, b2) => dist(a.x, a.y, b.x, b.y) - dist(b2.x, b2.y, b.x, b.y));
  const loose = !carrier;
  const pressing = loose ? sorted[0] === p : sorted[0] === p || sorted[1] === p;
  if (pressing || (!loose && ballSpeed < 40)) {
    const lead = 0.18;
    const tx = b.x + b.vx * lead;
    const ty = b.y + b.vy * lead;
    const d = dist(p.x, p.y, tx, ty) || 1;
    return { x: (tx - p.x) / d, y: (ty - p.y) / d, sprint: true, shoot: false, pass: false };
  }
  const dirBack = Math.sign(ownGoal.x - c.x);
  const tx = clamp(p.baseX + dirBack * 40 + (b.x - c.x) * 0.18, PITCH.x + 24, PITCH.x + PITCH.width - 24);
  const ty = clamp(p.baseY + (b.y - c.y) * 0.3, PITCH.y + 24, PITCH.y + PITCH.height - 24);
  const d = dist(p.x, p.y, tx, ty);
  if (d < 8) return { x: 0, y: 0, sprint: false, shoot: false, pass: false };
  return { x: (tx - p.x) / d, y: (ty - p.y) / d, sprint: false, shoot: false, pass: false };
}

function nearestOpponent(world, p) {
  let best = null;
  let bestD = Infinity;
  for (const q of world.players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return best ? { player: best, d: bestD } : null;
}

function movePlayer(world, p, intent, dt, isControlled) {
  const sprinting = intent.sprint && p.stamina > PHYSICS.staminaMinSprint;
  const max = p.speed * (sprinting ? PHYSICS.sprintMult : 1);
  if (sprinting) p.stamina = Math.max(0, p.stamina - PHYSICS.sprintDrain * dt);
  else p.stamina = Math.min(100, p.stamina + PHYSICS.staminaRegen * dt);
  const tx = intent.x * max;
  const ty = intent.y * max;
  const k = Math.min(1, 9 * dt);
  p.vx = lerp(p.vx, tx, k);
  p.vy = lerp(p.vy, ty, k);
  p.x = clamp(p.x + p.vx * dt, PITCH.x - 14, PITCH.x + PITCH.width + 14);
  p.y = clamp(p.y + p.vy * dt, PITCH.y - 10, PITCH.y + PITCH.height + 10);
  if (Math.hypot(p.vx, p.vy) > 24) {
    const len = Math.hypot(p.vx, p.vy);
    p.fx = p.vx / len;
    p.fy = p.vy / len;
  }
  if (isControlled) {
    // The controlled player steers with the ball glued to his feet when close.
  }
}

function touchBall(world, p, dt) {
  const b = world.ball;
  const d = dist(p.x, p.y, b.x, b.y);
  const speed = Math.hypot(b.vx, b.vy);
  // Goalkeepers reach a little further for a fast ball than outfielders do.
  const reach = p.role === 'GK' ? 30 : PLAYER_RADIUS + BALL_RADIUS + 3;
  if (d > reach) return;
  const carrier = ballCarrier(world);
  // A fast ball only meets an opponent it is actually travelling toward: a
  // pass whistling past a defender's shoulder is a near miss, not a block,
  // and a team-mate receiving a pass never blocks his own team's ball.
  const dx = p.x - b.x;
  const dy = p.y - b.y;
  const closing = d > 0.01 && speed > 0.01 ? (b.vx * dx + b.vy * dy) / (speed * d) : 0;
  if (speed > 300 && closing > 0.6 && b.lastTouch !== p.team) {
    if (p.role === 'GK' && p.blockCd <= 0) {
      const towardOwn = (p.team === 'home' && b.vx < 0) || (p.team === 'away' && b.vx > 0);
      if (towardOwn) {
        // Parry it wide, not back into the six-yard box.
        const cy = PITCH.y + PITCH.height / 2;
        b.vx = -b.vx * 0.45;
        b.vy = Math.sign(b.y - cy || 1) * 200 + range(world.rng, -80, 80);
        b.vz = 90;
        b.lastTouch = p.team;
        p.blockCd = 0.5;
        world.events.push({ type: 'save', team: p.team });
        return;
      }
    }
    if (p.blockCd <= 0) {
      // A block kills the ball dead at the defender's feet; it does not
      // launch it into the stands.
      b.vx *= 0.15;
      b.vy = b.vy * 0.15 + range(world.rng, -60, 60);
      b.vz = 40;
      b.lastTouch = p.team;
      p.blockCd = 0.6;
      world.events.push({ type: 'block', team: p.team });
      return;
    }
  }
  // Only the carrier dribbles the ball: team-mates and opponents running
  // through it no longer shove it around like a pinball.
  if (carrier !== p) {
    // An opponent tight on the carrier wins it with a tackle, but only after
    // staying tight for a beat: the carrier gets a moment to pass or turn.
    if (carrier && p.team !== carrier.team && speed < 320) {
      if (d < 18) {
        p.tackleCharge += dt;
        if (p.tackleCharge >= 0.25 && p.tackleCd <= 0) {
          const ang = Math.atan2(b.y - p.y, b.x - p.x) + range(world.rng, -0.7, 0.7);
          b.vx = Math.cos(ang) * 120;
          b.vy = Math.sin(ang) * 120;
          b.lastTouch = p.team;
          p.tackleCd = 0.8;
          p.tackleCharge = 0;
          world.events.push({ type: 'tackle', team: p.team });
        }
      } else {
        p.tackleCharge = 0;
      }
    }
    return;
  }
  // A slow ball at the carrier's feet: dribble it along in his direction.
  if (speed < 430 && d <= PLAYER_RADIUS + BALL_RADIUS + 3) {
    const push = PHYSICS.dribblePush;
    b.vx = lerp(b.vx, p.vx * 1.18 + p.fx * push, Math.min(1, 14 * dt));
    b.vy = lerp(b.vy, p.vy * 1.18 + p.fy * push, Math.min(1, 14 * dt));
    if (d < PLAYER_RADIUS + BALL_RADIUS - 2) {
      const nx = (b.x - p.x) / (d || 1);
      const ny = (b.y - p.y) / (d || 1);
      b.x = p.x + nx * (PLAYER_RADIUS + BALL_RADIUS - 1);
      b.y = p.y + ny * (PLAYER_RADIUS + BALL_RADIUS - 1);
    }
    b.lastTouch = p.team;
  }
}

function stepBall(world, dt) {
  const b = world.ball;
  const damp = Math.exp(-PHYSICS.ballFriction * dt);
  b.vx *= damp;
  b.vy *= damp;
  if (Math.hypot(b.vx, b.vy) < PHYSICS.ballStop) {
    b.vx = 0;
    b.vy = 0;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.z > 0 || b.vz !== 0) {
    b.z += b.vz * dt;
    b.vz -= 900 * dt;
    if (b.z <= 0) {
      b.z = 0;
      b.vz = 0;
    }
  }
}

function checkLines(world) {
  const b = world.ball;
  const c = pitchCentre();
  const inMouth = Math.abs(b.y - c.y) < GOAL.mouth / 2;
  if (b.x < PITCH.x - 2) {
    if (inMouth) doGoal(world, 'away');
    else doOutOfBounds(world);
    return;
  }
  if (b.x > PITCH.x + PITCH.width + 2) {
    if (inMouth) doGoal(world, 'home');
    else doOutOfBounds(world);
    return;
  }
  if (b.y < PITCH.y - 2 || b.y > PITCH.y + PITCH.height + 2) doOutOfBounds(world);
}

/**
 * Advance the match one fixed step. `control` drives the home player the user
 * controls: { player, steer {x,y}, shoot, pass, sprint, mouse {x,y} }.
 * Returns nothing; events land in world.events for the caller to drain.
 */
export function stepWorld(world, dt, control) {
  world.events.length = 0;
  world.time += dt;
  world.excitement = Math.max(0, world.excitement - dt * 0.25);
  if (world.banner) {
    world.banner.t -= dt;
    if (world.banner.t <= 0) world.banner = null;
  }
  for (let i = world.confetti.length - 1; i >= 0; i -= 1) {
    const cf = world.confetti[i];
    cf.life -= dt;
    cf.x += cf.vx * dt;
    cf.y += cf.vy * dt;
    cf.vy += 420 * dt;
    cf.rot += cf.vr * dt;
    if (cf.life <= 0) world.confetti.splice(i, 1);
  }

  if (world.phase === 'title' || world.phase === 'fulltime') return;

  if (world.phase === 'kickoff' || world.phase === 'deadball') {
    world.phaseT += dt;
    // The restart taker walks to the ball during the pause.
    if (world.phase === 'deadball' && world.restartTaker) {
      const t = world.restartTaker;
      const d = dist(t.x, t.y, world.ball.x, world.ball.y);
      if (d > 20) {
        const step = Math.min(d, 260 * dt);
        t.x += ((world.ball.x - t.x) / d) * step;
        t.y += ((world.ball.y - t.y) / d) * step;
        t.fx = (world.ball.x - t.x) / (d || 1);
        t.fy = (world.ball.y - t.y) / (d || 1);
      }
    }
    const wait = world.phase === 'kickoff' ? TIMING.kickoffPause : TIMING.throwInPause;
    if (world.phaseT >= wait) {
      world.phase = 'play';
      world.phaseT = 0;
      world.restartTaker = null;
      world.events.push({ type: 'whistle' });
    }
    return;
  }

  if (world.phase === 'halftime') {
    world.phaseT += dt;
    if (world.phaseT >= TIMING.halftimePause) {
      world.phase = 'play';
      world.phaseT = 0;
      world.events.push({ type: 'whistle' });
    }
    return;
  }

  if (world.phase === 'goal') {
    world.phaseT += dt;
    if (world.phaseT >= TIMING.goalCelebration) {
      const conceded = world.scorers.length > 0 && world.scorers[world.scorers.length - 1].team === 'home' ? 'away' : 'home';
      resetPositions(world, conceded);
      world.phase = 'kickoff';
      world.phaseT = 0;
    }
    return;
  }

  // Phase 'play': the clock runs, everyone moves, the ball flies.
  world.playSeconds += dt;
  world.kickoffT += dt;
  if (world.playSeconds >= MATCH_PLAY_SECONDS) {
    world.playSeconds = MATCH_PLAY_SECONDS;
    world.phase = 'fulltime';
    world.phaseT = 0;
    world.events.push({ type: 'fulltime' });
    // No banner here: the full-time panel draws its own.
    world.banner = null;
    return;
  }
  if (!world.halfShown && matchClock(world).total >= 45) {
    world.halfShown = true;
    world.phase = 'halftime';
    world.phaseT = 0;
    world.events.push({ type: 'whistle' });
    setBanner(world, 'HALF TIME', `${TEAMS.home.full} ${world.score.home} — ${world.score.away} ${TEAMS.away.full}`);
    return;
  }
  if (world.ball.lastTouch) {
    world.possession[world.ball.lastTouch] += dt;
  }
  if (world.passTarget) {
    world.passTarget.t += dt;
    if (world.passTarget.t > 1.5 || Math.hypot(world.ball.vx, world.ball.vy) < 100) world.passTarget = null;
  }

  for (const p of world.players) {
    p.kickCd = Math.max(0, p.kickCd - dt);
    p.blockCd = Math.max(0, p.blockCd - dt);
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.shootCd = Math.max(0, p.shootCd - dt);
    p.passCd = Math.max(0, p.passCd - dt);
  }

  const carrier = ballCarrier(world);
  for (const p of world.players) {
    const isControlled = control && control.player === p;
    let intent;
    if (isControlled) {
      intent = {
        x: control.steer.x,
        y: control.steer.y,
        sprint: control.sprint,
        shoot: false,
        pass: false,
      };
      if (carrier === p) {
        if (control.shoot) {
          const goal = goalCentre(p.team);
          const dGoal = dist(p.x, p.y, goal.x, goal.y);
          const tx = goal.x;
          const ty = goal.y + range(world.rng, -26, 26);
          shootBall(world, p, tx, ty, dGoal < 300 ? PHYSICS.shootCloseSpeed : PHYSICS.shootSpeed);
          p.shootCd = 0.5;
        } else if (control.pass) {
          passBall(world, p);
        }
      }
    } else {
      intent = aiIntent(world, p, dt);
      if (intent.shoot && carrier === p && p.shootCd <= 0) {
        const goal = goalCentre(p.team);
        const dGoal = dist(p.x, p.y, goal.x, goal.y);
        shootBall(world, p, goal.x, goal.y + range(world.rng, -30, 30), dGoal < 300 ? PHYSICS.shootCloseSpeed : PHYSICS.shootSpeed);
        p.shootCd = 0.9;
      } else if (intent.pass && carrier === p && p.passCd <= 0) {
        passBall(world, p);
      }
    }
    movePlayer(world, p, intent, dt, isControlled);
  }

  // Mouse aim: a click shoots the ball toward the clicked point.
  if (control && control.shootAt && carrier === control.player) {
    const p = control.player;
    const dGoal = dist(p.x, p.y, control.shootAt.x, control.shootAt.y);
    shootBall(world, p, control.shootAt.x, control.shootAt.y, dGoal < 300 ? PHYSICS.shootCloseSpeed : PHYSICS.shootSpeed);
    p.shootCd = 0.5;
    control.shootAt = null;
  }

  for (const p of world.players) touchBall(world, p, dt);
  stepBall(world, dt);
  checkLines(world);
}

/** Start the match from the title screen. */
export function startMatch(world) {
  world.score = { home: 0, away: 0 };
  world.scorers = [];
  world.shots = { home: 0, away: 0 };
  world.possession = { home: 0, away: 0 };
  world.playSeconds = 0;
  world.halfShown = false;
  world.banner = null;
  world.confetti = [];
  world.excitement = 0;
  resetPositions(world, 'home');
  world.phase = 'kickoff';
  world.phaseT = 0;
  world.events.push({ type: 'whistle' });
}
