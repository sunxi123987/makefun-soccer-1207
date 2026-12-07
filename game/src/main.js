// CUP FINAL — main.js
// Boots the game: reads the seed, wires input and audio, runs a fixed-step
// loop, and owns the title / playing / paused / full-time state machine.
// Screenshot scenes (?shot=) are staged here, frozen on their frame.

import { VIEW } from './config.js';
import { ballCarrier, controlledCandidate, createWorld, startMatch, stepWorld } from './world.js';
import { renderWorld } from './render.js';
import { seedFromParams, stageShot } from './shots.js';
import { autopilotInput } from './autopilot.js';
import {
  attachInput, endFrameInput, keyDown, mousePos, passPressed, shootHeld,
  shootPressed, sprintHeld, steerVector, wasKeyPressed,
} from './input.js';
import { isMuted, playClick, playGoalCheer, playKick, playPass, playWhistle, toggleMute, unlockAudio } from './audio.js';
import { dist } from './random.js';

const STEP = 1 / 60;
const params = new URLSearchParams(window.location.search);
const seed = seedFromParams(params, (Date.now() % 2147483647) | 0);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

attachInput(canvas, unlockAudio);

let world;
let demoWorld = null;
let controlled = null;
let paused = false;

const shotName = params.get('shot');
if (shotName) {
  // A staged screenshot: play the real match forward, freeze the frame.
  world = stageShot(shotName, seed);
  controlled = controlledCandidate(world);
  renderWorld(ctx, world, { controlled, mouse: mousePos(), muted: isMuted(), paused: false });
  exposeDebug();
} else {
  world = createWorld(seed);
  controlled = controlledCandidate(world);
  // The title screen plays a quiet autopilot demo behind its panel.
  demoWorld = createWorld(seed + 1);
  startMatch(demoWorld);
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      tick();
      acc -= STEP;
    }
    const shown = world.phase === 'title' ? demoWorld : world;
    const shownControlled = world.phase === 'title'
      ? demoWorld.players.find((p) => p.team === 'home' && p.role === 'FW')
      : controlled;
    renderWorld(ctx, shown, { controlled: shownControlled, mouse: mousePos(), muted: isMuted(), paused, titleOverlay: world.phase === 'title' });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function exposeDebug() {
  // A small read-only handle for automated play-testing.
  window.__soccer = {
    phase: world.phase,
    score: { ...world.score },
    playSeconds: world.playSeconds,
    ball: { x: world.ball.x, y: world.ball.y, vx: world.ball.vx, vy: world.ball.vy },
    controlledNum: controlled ? controlled.num : null,
    scorers: world.scorers.map((s) => ({ ...s })),
    shots: { ...world.shots },
  };
}

function playEventSounds() {
  for (const e of world.events) {
    if (e.type === 'shoot') playKick(Math.min(1, (e.power || 400) / 560));
    else if (e.type === 'pass') playPass();
    else if (e.type === 'goal') playGoalCheer();
    else if (e.type === 'whistle') playWhistle(false);
    else if (e.type === 'fulltime') playWhistle(true);
  }
}

function switchControl() {
  const next = controlledCandidate(world);
  if (next) controlled = next;
}

function maybeSwitchControl() {
  if (!controlled) return;
  const carrier = ballCarrier(world);
  if (carrier && carrier.team === 'home' && carrier.role !== 'GK' && carrier !== controlled) {
    controlled = carrier;
    return;
  }
  if (!carrier) {
    const nearest = controlledCandidate(world);
    if (nearest && nearest !== controlled) {
      const dMe = dist(controlled.x, controlled.y, world.ball.x, world.ball.y);
      const dNear = dist(nearest.x, nearest.y, world.ball.x, world.ball.y);
      if (dNear + 60 < dMe) controlled = nearest;
    }
  }
}

function tick() {
  // Global keys, whatever the screen.
  if (wasKeyPressed('KeyM')) toggleMute();
  if (wasKeyPressed('KeyR') && world.phase !== 'title') {
    startMatch(world);
    controlled = controlledCandidate(world);
    paused = false;
    playClick();
  }

  if (world.phase === 'title') {
    // The title screen runs a quiet autopilot demo behind the panel.
    const demo = demoWorld.players.find((p) => p.team === 'home' && p.role === 'FW');
    const input = autopilotInput(demoWorld, demo);
    stepWorld(demoWorld, STEP, { player: demo, steer: { x: input.x, y: input.y }, sprint: false, shoot: false, pass: false, shootAt: null });
    if (wasKeyPressed('Enter') || shootPressed()) {
      unlockAudio();
      startMatch(world);
      controlled = world.players.find((p) => p.team === 'home' && p.role === 'FW');
      playClick();
      playWhistle(false);
    }
    endFrameInput();
    exposeDebug();
    return;
  }

  if (wasKeyPressed('KeyP') && (world.phase === 'play' || world.phase === 'kickoff' || world.phase === 'deadball')) {
    paused = !paused;
    playClick();
  }
  if (paused) {
    endFrameInput();
    return;
  }

  if (wasKeyPressed('KeyQ')) switchControl();
  maybeSwitchControl();

  const steer = steerVector();
  const shoot = shootPressed();
  const pass = passPressed();
  // A mouse click shoots toward the clicked point; Space shoots at the goal.
  let shootAt = null;
  if (shoot && !keyDown('Space') && mousePos().moved) shootAt = mousePos();
  stepWorld(world, STEP, {
    player: controlled,
    steer,
    sprint: sprintHeld(),
    shoot,
    pass,
    shootAt,
  });
  playEventSounds();
  endFrameInput();
  exposeDebug();
}
