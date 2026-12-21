// Synthesized card sounds (Web Audio, no files). Never throws; no-op without Web Audio.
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
  out.gain.value = 0.35;
  out.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

// iOS Safari only starts audio from inside a user gesture.
const unlock = () => { try { audio()?.resume(); } catch {} };
if (globalThis.addEventListener) for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, unlock, { passive: true });

const env = (t, dur, peak) => {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.008, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);
  return g;
};

function flick(t, dur, freq, peak, q = 1) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise;
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  s.connect(f).connect(env(t, dur, peak));
  s.start(t, Math.random() * 0.5, dur + 0.02);
}

function tone(t, freq, dur, peak, type = 'sine') {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.value = freq;
  o.connect(env(t, dur, peak));
  o.start(t); o.stop(t + dur + 0.02);
}

const SOUNDS = {
  deal: t => flick(t, 0.05, 3200, 0.5, 1.2),
  play: t => { flick(t, 0.08, 1800, 0.8, 0.8); flick(t, 0.04, 400, 0.4, 1); },
  sweep: t => flick(t, 0.35, 1200, 0.35, 0.5),
  shuffle: t => { for (let i = 0; i < 12; i++) flick(t + i * 0.05 + Math.random() * 0.01, 0.035, 2500 + Math.random() * 1500, 0.35, 1.2); },
  turn: t => { tone(t, 880, 0.18, 0.12); tone(t + 0.1, 1175, 0.25, 0.1); },
  win: t => [523, 659, 784].forEach((f, i) => tone(t + i * 0.12, f, 0.35, 0.14, 'triangle')),
  lose: t => [392, 311].forEach((f, i) => tone(t + i * 0.18, f, 0.4, 0.14, 'triangle')),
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
