// Synthesized card sounds (Web Audio, no files). Never throws; no-op without Web Audio.
// Cards = short filtered noise transients (paper/cardstock), randomized per hit so repeats aren't robotic.
const KEY = 'belot:sound';
let on = true;
try { on = localStorage.getItem(KEY) !== '0'; } catch {}

let ctx, out, noise;
const last = {};

function audio() {
  if (ctx) return ctx;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  out = ctx.createGain();
  out.gain.value = 0.8;
  out.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

// iOS Safari only starts audio from inside a user gesture.
const unlock = () => { try { audio()?.resume(); } catch {} };
if (globalThis.addEventListener) for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, unlock, { passive: true });

const vary = (x, p) => x * (1 + (Math.random() * 2 - 1) * p);

// Gain envelope: linear attack, exponential decay to silence.
function env(t, att, dur, peak) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);
  return g;
}

function filt(type, freq, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  return f;
}

function play(src, t, dur) {
  src.start(t, Math.random() * 0.5, dur + 0.02);
}

// Crisp cardstock snap: noise -> highpass -> bandpass resonance, fast decay.
function snap(t, dur, peak, bp = 4000, q = 1) {
  dur = vary(dur, 0.2);
  const s = ctx.createBufferSource();
  s.buffer = noise;
  s.connect(filt('highpass', vary(2000, 0.15))).connect(filt('bandpass', vary(bp, 0.15), q)).connect(env(t, 0.001, dur, vary(peak, 0.2)));
  play(s, t, dur);
}

// Card sliding over cards/felt: lowpassed noise whose cutoff sweeps down.
function swish(t, dur, peak, from, to) {
  dur = vary(dur, 0.2);
  const s = ctx.createBufferSource(), lp = filt('lowpass', vary(from, 0.15));
  s.buffer = noise;
  lp.frequency.exponentialRampToValueAtTime(to, t + dur);
  s.connect(filt('highpass', 500)).connect(lp).connect(env(t, dur * 0.4, dur, vary(peak, 0.2)));
  play(s, t, dur);
}

// Soft low body of a card landing on the table.
function thump(t, peak = 0.25) {
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(90, t + 0.015);
  o.connect(env(t, 0.002, 0.03, peak));
  o.start(t); o.stop(t + 0.05);
}

// Soft bell / wood-block ping: sine plus a quiet inharmonic partial.
function ping(t, freq, dur, peak) {
  for (const [m, p] of [[1, peak], [2.76, peak * 0.25]]) {
    const o = ctx.createOscillator();
    o.frequency.value = freq * m;
    o.connect(env(t, 0.004, dur / m, p));
    o.start(t); o.stop(t + dur + 0.02);
  }
}

function riffle(t) {
  // 30 tiny clicks, gaps shrinking 30ms -> 10ms as the halves interleave faster.
  const n = 30;
  for (let i = 0; i < n; i++) {
    snap(t, 0.008, 0.35 + 0.25 * i / n, 4500, 1.2);
    t += vary(0.030 - 0.020 * i / n, 0.15);
  }
  // Bridge "brrrt": cards cascading back together.
  swish(t, 0.14, 0.35, 6000, 1500);
  for (let i = 0; i < 10; i++) snap(t + i * 0.012, 0.006, 0.25, 5000, 1.2);
  // Square the deck: two soft taps.
  t += 0.2;
  for (const dt of [0, 0.09]) { snap(t + dt, 0.02, 0.4, 1800, 0.8); thump(t + dt, 0.2); }
}

const SOUNDS = {
  deal: t => { swish(t, 0.08, 0.12, 4000, 1500); snap(t + 0.06, 0.015, 0.45, 4500); },
  play: t => { swish(t, 0.1, 0.18, 4500, 1500); snap(t + 0.09, 0.025, 0.7, 3200, 0.8); thump(t + 0.09); },
  sweep: t => { swish(t, 0.32, 0.3, 5000, 600); for (let i = 0; i < 3; i++) snap(t + 0.04 + Math.random() * 0.2, 0.01, 0.12, 4000); },
  shuffle: riffle,
  turn: t => ping(t, 1320, 0.08, 0.07),
  win: t => [784, 988, 1175].forEach((f, i) => ping(t + i * 0.09, f, 0.22, 0.07)),
  lose: t => [587, 440].forEach((f, i) => ping(t + i * 0.13, f, 0.25, 0.07)),
};

export function sound(name) {
  try {
    if (!on || !SOUNDS[name] || !audio() || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now - (last[name] ?? -1) < 0.03) return; // throttle bursts of the same sound
    last[name] = now;
    SOUNDS[name](now + 0.005);
  } catch {}
}

export const soundOn = () => on;

export function toggleSound() {
  on = !on;
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {}
  if (on) unlock();
  return on;
}
