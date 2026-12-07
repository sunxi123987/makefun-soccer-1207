// CUP FINAL — shots.js
// The screenshot scenes behind ?shot=cover|goal|late|end. Each one plays the
// real match forward from a fresh world for a fixed number of steps, steered
// by the autopilot, so the frame is what a real game looks like and the same
// seed always gives the same frame. The goal scene keeps playing until a goal
// goes in (or, failing that, walks the ball over the line by hand through the
// game's own step), then freezes inside the celebration.

import { PITCH } from './config.js';
import { createWorld, matchClock, pitchCentre, startMatch, stepWorld } from './world.js';
import { autopilotInput } from './autopilot.js';

const STEP = 1 / 60;
const SIM_LIMIT = 60 * 300; // never simulate longer than a full match, plus slack

export function seedFromParams(params, fallback) {
  const s = Number.parseInt(params.get('seed') || '', 10);
  return Number.isFinite(s) ? s : fallback;
}

/** Drive one autopilot step: the autopilot steers the home forward. */
function autopilotStep(world) {
  const controlled = world.players.find((p) => p.team === 'home' && p.role === 'FW')
    || world.players.find((p) => p.team === 'home' && p.role === 'MF');
  const input = autopilotInput(world, controlled);
  stepWorld(world, STEP, {
    player: controlled,
    steer: { x: input.x, y: input.y },
    sprint: input.sprint,
    shoot: input.shoot,
    pass: input.pass,
    shootAt: null,
  });
}

function simulateSeconds(world, seconds, stopWhen) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps && i < SIM_LIMIT; i += 1) {
    autopilotStep(world);
    if (stopWhen && stopWhen(world)) return true;
  }
  return stopWhen ? stopWhen(world) : false;
}

/** Step the celebration forward by hand so confetti is in the air. */
function advanceCelebration(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps && world.phase === 'goal'; i += 1) {
    world.time += STEP;
    world.phaseT += STEP;
    for (let j = world.confetti.length - 1; j >= 0; j -= 1) {
      const cf = world.confetti[j];
      cf.life -= STEP;
      cf.x += cf.vx * STEP;
      cf.y += cf.vy * STEP;
      cf.vy += 420 * STEP;
      cf.rot += cf.vr * STEP;
      if (cf.life <= 0) world.confetti.splice(j, 1);
    }
    world.excitement = Math.max(0, world.excitement - STEP * 0.25);
    if (world.banner) {
      world.banner.t -= STEP;
      if (world.banner.t <= 0) world.banner = null;
    }
  }
}

/**
 * Stage the named scene on a fresh world and return it. The world is left in
 * the phase the screenshot should show: 'play' mid-match, 'goal' mid
 * celebration, 'play' late on, or 'fulltime'.
 */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  startMatch(world);
  if (name === 'cover') {
    // About half an hour in: both teams up the pitch, the score settled.
    simulateSeconds(world, 120, (w) => w.phase === 'play' && matchClock(w).total >= 28);
    world.phase = 'play';
    return world;
  }
  if (name === 'goal') {
    // Play until a goal goes in, then hold the frame inside the celebration.
    const scored = simulateSeconds(world, 175, (w) => w.phase === 'goal');
    if (!scored) {
      // No goal came: walk the ball over the line through the game's own step.
      const c = pitchCentre();
      world.ball.x = PITCH.x + PITCH.width - 60;
      world.ball.y = c.y + 8;
      world.ball.vx = 520;
      world.ball.vy = 0;
      world.ball.lastTouch = 'home';
      world.phase = 'play';
      for (let i = 0; i < 60 && world.phase !== 'goal'; i += 1) autopilotStep(world);
    }
    advanceCelebration(world, 0.8);
    // Keep the GOAL banner up for the shot even if its timer ran out.
    if (!world.banner) {
      world.banner = {
        title: 'GOAL!',
        sub: `Riverside Rovers — ${world.score.home} : ${world.score.away}`,
        t: 3,
      };
    }
    return world;
  }
  if (name === 'late') {
    // Deep into the second half, the clock near the eighties.
    simulateSeconds(world, 200, (w) => w.phase === 'play' && matchClock(w).total >= 82);
    world.phase = 'play';
    return world;
  }
  if (name === 'end') {
    // The whole match, to the final whistle.
    simulateSeconds(world, 280, (w) => w.phase === 'fulltime');
    if (world.phase !== 'fulltime') {
      // The clock must read 90:00 on the full-time screen: keep playing.
      simulateSeconds(world, 120, (w) => w.phase === 'fulltime');
    }
    world.phase = 'fulltime';
    return world;
  }
  // Anything else is the cover.
  simulateSeconds(world, 120, (w) => w.phase === 'play' && matchClock(w).total >= 28);
  world.phase = 'play';
  return world;
}
