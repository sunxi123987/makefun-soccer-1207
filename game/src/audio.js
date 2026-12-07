// CUP FINAL — audio.js
// Every sound is synthesised with WebAudio: a boot for a kick, a whistle for
// kick-off and full time, a swelling crowd for a goal. No audio files, so the
// game loads nothing over the network. Audio only starts after the player's
// first key or click, as browsers require.

let ctx = null;
let muted = false;
let noiseBuffer = null;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      const len = ctx.sampleRate;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type, gain, when = 0) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    // Sound is garnish; a failure never stops the game.
  }
}

function noise(dur, gain, filterFreq, when = 0) {
  if (!ctx || muted || !noiseBuffer) return;
  try {
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  } catch {
    // Sound is garnish; a failure never stops the game.
  }
}

/** A short thump when a foot meets the ball; harder kicks sound harder. */
export function playKick(power = 0.5) {
  tone(150 + power * 60, 0.09, 'sine', 0.25 + power * 0.3);
  noise(0.07, 0.12 + power * 0.15, 900);
}

/** A pass is a softer, shorter kick. */
export function playPass() {
  tone(190, 0.06, 'sine', 0.16);
}

/** The referee's whistle: one blast, or two for full time. */
export function playWhistle(double = false) {
  tone(2350, 0.28, 'square', 0.05);
  tone(2480, 0.28, 'square', 0.04);
  if (double) {
    tone(2350, 0.45, 'square', 0.05, 0.4);
    tone(2480, 0.45, 'square', 0.04, 0.4);
  }
}

/** The crowd rises as the ball crosses the line. */
export function playGoalCheer() {
  noise(1.6, 0.22, 1100);
  noise(1.2, 0.12, 2400, 0.1);
  tone(523, 0.5, 'triangle', 0.06, 0.15);
  tone(659, 0.5, 'triangle', 0.06, 0.3);
}

/** A soft click for menus and the kick-off. */
export function playClick() {
  tone(660, 0.05, 'triangle', 0.12);
}
