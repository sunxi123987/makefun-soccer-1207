// CUP FINAL — autopilot.js
// A stand-in player for screenshots and the title screen's backdrop: it plays
// the real game through the same inputs a person uses — steers at the ball,
// shoots in range, passes when pressed — so a staged frame is a real frame
// of play, never a posed picture.

import { ballCarrier, goalCentre } from './world.js';
import { clamp, dist } from './random.js';
import { PITCH } from './config.js';

/** The input a decent stand-in would give for `player` this step. */
export function autopilotInput(world, player) {
  const b = world.ball;
  const carrier = ballCarrier(world);
  const goal = goalCentre(player.team);
  const dGoal = dist(player.x, player.y, goal.x, goal.y);

  // With the ball: shoot when close with room, pass when crowded, else drive at goal.
  if (carrier === player) {
    let foeD = Infinity;
    let foe = null;
    for (const q of world.players) {
      if (q.team === player.team) continue;
      const d = dist(player.x, player.y, q.x, q.y);
      if (d < foeD) {
        foeD = d;
        foe = q;
      }
    }
    if (dGoal < 300 && foeD > 24) return { x: 0, y: 0, sprint: false, shoot: true, pass: false, shootAt: null };
    if (foeD < 28 && world.rng() < 0.45) return { x: 0, y: 0, sprint: false, shoot: false, pass: true, shootAt: null };
    const weave = Math.sin(world.time * 2.4 + player.weave) * 0.4;
    let tx = goal.x;
    let ty = clamp(goal.y + weave * 140, PITCH.y + 46, PITCH.y + PITCH.height - 46);
    if (foe && foeD < 40) {
      // Pressed: turn away from the marker as well as at goal.
      const away = 1 / (foeD || 1);
      tx += (player.x - foe.x) * away * 90;
      ty = clamp(ty + (player.y - foe.y) * away * 90, PITCH.y + 46, PITCH.y + PITCH.height - 46);
    }
    const d = dist(player.x, player.y, tx, ty) || 1;
    return { x: (tx - player.x) / d, y: (ty - player.y) / d, sprint: dGoal > 420, shoot: false, pass: false, shootAt: null };
  }

  // Without it: chase it when nearest, else hold a supporting spot.
  const mates = world.players.filter((q) => q.team === player.team && q.role !== 'GK');
  const nearest = mates.reduce((a, q) => (dist(q.x, q.y, b.x, b.y) < dist(a.x, a.y, b.x, b.y) ? q : a), mates[0]);
  let tx;
  let ty;
  if (nearest === player || Math.hypot(b.vx, b.vy) < 40) {
    tx = b.x + b.vx * 0.15;
    ty = b.y + b.vy * 0.15;
  } else {
    const c = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
    tx = clamp(player.baseX + (b.x - c.x) * 0.3, PITCH.x + 24, PITCH.x + PITCH.width - 24);
    ty = clamp(player.baseY + (b.y - c.y) * 0.32, PITCH.y + 24, PITCH.y + PITCH.height - 24);
  }
  const d = dist(player.x, player.y, tx, ty) || 1;
  return { x: (tx - player.x) / d, y: (ty - player.y) / d, sprint: nearest === player, shoot: false, pass: false, shootAt: null };
}
