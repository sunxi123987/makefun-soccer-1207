// CUP FINAL — render.js
// Everything the eye sees, drawn on one canvas: the stands and crowd, the
// striped pitch and its markings, both goals, two kits, the ball, the
// scoreboard and clock, the goal confetti and the title / pause / full-time
// screens. No images anywhere — every pixel is code.

import { BALL_RADIUS, COLOURS, GOAL, HUD, PITCH, PLAYER_RADIUS, TEAMS, VIEW } from './config.js';
import { ballCarrier, clockText, halfLabel, pitchCentre } from './world.js';

const FONT = 'Arial, Helvetica, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, world, time) {
  for (const dot of world.crowd) {
    const bounce = world.excitement > 0 ? Math.abs(Math.sin(time * 9 + dot.phase)) * 5 * world.excitement : 0;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 10;
  const sw = PITCH.width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLOURS.grassA : COLOURS.grassB;
    ctx.fillRect(PITCH.x + i * sw, PITCH.y, sw + 1, PITCH.height);
  }
  const c = pitchCentre();
  ctx.strokeStyle = COLOURS.line;
  ctx.lineWidth = 2;
  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(c.x, PITCH.y);
  ctx.lineTo(c.x, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.x, c.y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLOURS.line;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 3, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas, spots and arcs, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const bx = left ? PITCH.x : PITCH.x + PITCH.width - 150;
    ctx.strokeRect(bx, c.y - 110, 150, 220);
    const gx = left ? PITCH.x : PITCH.x + PITCH.width - 62;
    ctx.strokeRect(gx, c.y - 72, 62, 144);
    const px = left ? PITCH.x + 104 : PITCH.x + PITCH.width - 104;
    ctx.beginPath();
    ctx.arc(px, c.y, 3, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(px, c.y, 58, left ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, left ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
      ctx.beginPath();
      ctx.arc(left ? PITCH.x : PITCH.x + PITCH.width, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const c = pitchCentre();
  for (const side of [0, 1]) {
    const left = side === 0;
    const gx = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
    const gy = c.y - GOAL.mouth / 2;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, gy, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx + (GOAL.depth / 4) * i, gy);
      ctx.lineTo(gx + (GOAL.depth / 4) * i, gy + GOAL.mouth);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (GOAL.mouth / 6) * i);
      ctx.lineTo(gx + GOAL.depth, gy + (GOAL.mouth / 6) * i);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(left ? PITCH.x : PITCH.x + PITCH.width, gy);
    ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, gy + GOAL.mouth);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, gy);
    ctx.moveTo(gx, gy + GOAL.mouth);
    ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, gy + GOAL.mouth);
    ctx.stroke();
  }
}

function drawPlayers(ctx, world, controlled) {
  // Keepers and defenders first so forwards draw on top.
  const ordered = [...world.players].sort((a, b) => (a.role === 'GK' ? -1 : 0) - (b.role === 'GK' ? -1 : 0));
  for (const p of ordered) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player: white ring and a marker above.
    if (p === controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 16);
      ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 24);
      ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 24);
      ctx.closePath();
      ctx.fill();
    }
    // Shirt.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.fx * (PLAYER_RADIUS + 4), p.y + p.fy * (PLAYER_RADIUS + 4));
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // Stamina bar over the controlled player.
    if (p === controlled) {
      const w = 36;
      const x = p.x - w / 2;
      const y = p.y - PLAYER_RADIUS - 30;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 1, y - 1, w + 2, 6);
      ctx.fillStyle = p.stamina < 20 ? '#ff5a4e' : p.stamina < 50 ? '#f5c542' : '#7ee081';
      ctx.fillRect(x, y, w * (p.stamina / 100), 4);
    }
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  const scale = 1 + b.z / 320;
  // Shadow stays on the grass; the ball lifts off it when it rises.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + BALL_RADIUS, BALL_RADIUS * 0.9, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - b.z * 0.45;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_RADIUS * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Pentagon dots so the ball reads at speed.
  ctx.fillStyle = '#1a1a1a';
  const r = BALL_RADIUS * scale;
  ctx.beginPath();
  ctx.arc(b.x, by, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * r * 0.68, by + Math.sin(a) * r * 0.68, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Speed trail.
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 380) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x, by);
    ctx.lineTo(b.x - (b.vx / speed) * 26, by - (b.vy / speed) * 26);
    ctx.stroke();
  }
}

function drawConfetti(ctx, world) {
  for (const cf of world.confetti) {
    ctx.save();
    ctx.translate(cf.x, cf.y);
    ctx.rotate(cf.rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, cf.life));
    ctx.fillStyle = cf.color;
    ctx.fillRect(-cf.size / 2, -cf.size / 4, cf.size, cf.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, world, muted) {
  ctx.fillStyle = COLOURS.hud;
  ctx.fillRect(0, 0, VIEW.width, HUD.height);
  ctx.fillStyle = COLOURS.hudLine;
  ctx.fillRect(0, HUD.height - 2, VIEW.width, 2);
  // Left: competition label.
  ctx.fillStyle = '#9fb4d8';
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CUP FINAL', 24, HUD.height / 2 - 8);
  ctx.fillStyle = '#5f7ba3';
  ctx.font = `400 11px ${FONT}`;
  ctx.fillText(muted ? 'M — sound off' : 'M — sound on', 24, HUD.height / 2 + 10);
  // Centre: the scoreboard.
  const cx = VIEW.width / 2;
  const chips = [
    { team: TEAMS.home, score: world.score.home, x: cx - 118 },
    { team: TEAMS.away, score: world.score.away, x: cx + 44 },
  ];
  for (const chip of chips) {
    ctx.fillStyle = chip.team.shirt;
    roundRect(ctx, chip.x, 9, 74, 30, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(chip.team.short, chip.x + 37, 25);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score.home}  :  ${world.score.away}`, cx, 25);
  // Right: the clock and the half.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText(clockText(world), VIEW.width - 24, 22);
  ctx.fillStyle = COLOURS.gold;
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText(halfLabel(world), VIEW.width - 24, 40);
}

function drawAim(ctx, world, controlled, mouse) {
  if (!controlled || !mouse.moved) return;
  const carrier = ballCarrier(world);
  if (carrier !== controlled) return;
  const b = world.ball;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(mouse.x, mouse.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const c = pitchCentre();
  ctx.fillStyle = 'rgba(10,20,35,0.82)';
  roundRect(ctx, c.x - 260, c.y - 58, 520, 116, 12);
  ctx.fill();
  ctx.strokeStyle = COLOURS.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = COLOURS.gold;
  ctx.font = `700 44px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.banner.title, c.x, c.y - 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = `400 17px ${FONT}`;
  ctx.fillText(world.banner.sub, c.x, c.y + 26);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8,16,28,0.72)';
  ctx.fillRect(0, HUD.height, VIEW.width, VIEW.height - HUD.height);
  const c = pitchCentre();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 54px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CUP FINAL', c.x, c.y - 118);
  ctx.fillStyle = COLOURS.gold;
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText('Riverside Rovers  vs  Harbour Hawks', c.x, c.y - 76);
  ctx.fillStyle = '#dbe7f5';
  ctx.font = `400 16px ${FONT}`;
  ctx.fillText('Five-a-side. 90 minutes in 150 seconds. Most goals wins the cup.', c.x, c.y - 44);
  ctx.font = `400 15px ${FONT}`;
  const lines = [
    'WASD / arrows — move      Space — shoot      X — pass      Shift — sprint',
    'Mouse click — shoot at the point      Q — switch player      P — pause      M — sound',
    'Sprint drains stamina — ease off to get it back. Pressing wins the ball back.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, c.x, c.y - 6 + i * 24));
  ctx.fillStyle = COLOURS.gold;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText('Press ENTER or click to kick off', c.x, c.y + 96);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(8,16,28,0.78)';
  ctx.fillRect(0, HUD.height, VIEW.width, VIEW.height - HUD.height);
  const c = pitchCentre();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 46px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FULL TIME', c.x, c.y - 110);
  ctx.font = `700 40px ${FONT}`;
  ctx.fillText(`${TEAMS.home.short}  ${world.score.home} — ${world.score.away}  ${TEAMS.away.short}`, c.x, c.y - 58);
  const winner = world.score.home === world.score.away
    ? 'Honours even — a draw after ninety minutes.'
    : `${world.score.home > world.score.away ? TEAMS.home.full : TEAMS.away.full} lift the cup!`;
  ctx.fillStyle = COLOURS.gold;
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText(winner, c.x, c.y - 16);
  ctx.fillStyle = '#dbe7f5';
  ctx.font = `400 15px ${FONT}`;
  const scorers = world.scorers.length > 0
    ? `Goals: ${world.scorers.map((s) => `${TEAMS[s.team].short} #${s.num} ${s.minute}'`).join('   ')}`
    : 'No goals — a goalless cup final.';
  ctx.fillText(scorers, c.x, c.y + 16);
  const totalPoss = world.possession.home + world.possession.away || 1;
  const possHome = Math.round((world.possession.home / totalPoss) * 100);
  ctx.fillText(
    `Shots  ${world.shots.home} — ${world.shots.away}      Possession  ${possHome}% — ${100 - possHome}%`,
    c.x, c.y + 44,
  );
  ctx.fillStyle = COLOURS.gold;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('Press R for a rematch', c.x, c.y + 92);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,16,28,0.66)';
  ctx.fillRect(0, HUD.height, VIEW.width, VIEW.height - HUD.height);
  const c = pitchCentre();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 40px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', c.x, c.y - 10);
  ctx.fillStyle = '#dbe7f5';
  ctx.font = `400 16px ${FONT}`;
  ctx.fillText('Press P to resume', c.x, c.y + 28);
}

/**
 * Draw one frame. `ui` carries what the world does not own: the controlled
 * player, the mouse position and whether the game is paused.
 */
export function renderWorld(ctx, world, ui) {
  const time = world.time;
  ctx.fillStyle = COLOURS.surround;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stands.
  ctx.fillStyle = COLOURS.stand;
  ctx.fillRect(0, HUD.height, VIEW.width, PITCH.y - HUD.height);
  ctx.fillRect(0, PITCH.y + PITCH.height, VIEW.width, VIEW.height - (PITCH.y + PITCH.height));
  drawCrowd(ctx, world, time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world, ui.controlled);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  drawAim(ctx, world, ui.controlled, ui.mouse);
  drawHud(ctx, world, ui.muted);
  drawBanner(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'fulltime') drawFullTime(ctx, world);
  if (ui.paused) drawPaused(ctx);
  if (ui.titleOverlay) drawTitle(ctx, world);
}
