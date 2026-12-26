// All sounds, made with Web Audio. Silent until the first press; never throws.
// Every sound is a small recipe: (kit) => length in seconds. renderSound() plays the same recipes offline for the tests.

const FULL = 0.55; // loudness of everything together
/** To make one sound louder or softer, change its number here: 1 = as its recipe is written, 2 = 6 dB louder. */
const VOLUME = { press: 1.75, page: 2.2, sell: 1.3, hook: 1.5 };

function kitFor(ctx, out, at, volume = 1) {
  const noise = kitFor.noise?.sampleRate === ctx.sampleRate ? kitFor.noise : (kitFor.noise = makeNoise(ctx));
  const shape = (gain, start, attack, hold, fall, loud) => {
    const level = loud * volume;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + attack);
    gain.gain.setValueAtTime(level, start + attack + hold);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + hold + fall);
  };
  return {
    /** a tone that may slide */
    tone({ t = 0, from, to = from, type = 'sine', attack = 0.004, hold = 0, fall = 0.2, level = 0.3, slide = fall }) {
      const o = ctx.createOscillator(), g = ctx.createGain(), start = at + t;
      o.type = type; o.frequency.setValueAtTime(from, start); o.frequency.exponentialRampToValueAtTime(to, start + slide);
      shape(g, start, attack, hold, fall, level); o.connect(g); g.connect(out); o.start(start); o.stop(start + attack + hold + fall + 0.02);
    },
    /** filtered noise that may slide */
    wash({ t = 0, from, to = from, type = 'lowpass', q = 0.7, attack = 0.004, hold = 0, fall = 0.2, level = 0.3 }) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), start = at + t, end = start + attack + hold + fall;
      s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, start); f.frequency.exponentialRampToValueAtTime(to, end);
      shape(g, start, attack, hold, fall, level); s.connect(f); f.connect(g); g.connect(out); s.start(start, Math.random()); s.stop(end + 0.02);
    },
  };
}
function makeNoise(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** a soft struck string: a tone with two quiet overtones */
const pluck = (k, t, f, level = 0.2, fall = 0.5) => { k.tone({ t, from: f, type: 'triangle', fall, level }); k.tone({ t, from: f * 2, fall: fall * 0.6, level: level * 0.35 }); k.tone({ t, from: f * 3, fall: fall * 0.3, level: level * 0.12 }); };
const ring = (k, t, f, level, fall) => { for (const [m, l, d] of [[1, 1, 1], [2.01, 0.5, 0.7], [2.76, 0.28, 0.45], [0.5, 0.4, 1.1]]) k.tone({ t, from: f * m, fall: fall * d, level: level * l }); };
const vary = v => 1 + (Math.random() - 0.5) * v;

const SOUNDS = {
  press: k => { k.tone({ from: 300, to: 190, type: 'triangle', fall: 0.09, level: 0.8 }); k.wash({ from: 1400, fall: 0.03, level: 0.4 }); },
  coin: k => { k.tone({ from: 1180, fall: 0.22, level: 0.13 }); k.tone({ t: 0.07, from: 1570, fall: 0.35, level: 0.13 }); k.tone({ t: 0.07, from: 785, type: 'triangle', fall: 0.2, level: 0.08 }); },
  buy: k => { k.tone({ from: 150, to: 85, fall: 0.16, level: 0.9 }); k.wash({ from: 700, to: 300, fall: 0.12, level: 0.6 }); k.tone({ t: 0.1, from: 980, fall: 0.18, level: 0.08 }); },
  sell: k => { for (let i = 0; i < 4; i++) k.tone({ t: i * 0.055, from: [1050, 1320, 1180, 1570][i], fall: 0.2 + i * 0.05, level: 0.09 }); pluck(k, 0.02, 392, 0.12, 0.3); },
  cannon: k => {
    const v = vary(0.22);
    k.tone({ from: 125 * v, to: 34, fall: 0.6, slide: 0.32, level: 1.5, attack: 0.002 });
    k.wash({ from: 2400 * v, to: 110, fall: 0.5, level: 1.1, attack: 0.002 });
    k.wash({ t: 0.09, from: 420, to: 70, fall: 0.95, level: 0.6, attack: 0.05 });
  },
  hit: k => { const v = vary(0.3); k.tone({ from: 190 * v, to: 70, type: 'triangle', fall: 0.16, level: 1 }); k.wash({ from: 1900 * v, to: 380, type: 'bandpass', q: 0.9, fall: 0.14, level: 1.2 }); for (let i = 1; i < 4; i++) k.wash({ t: 0.04 * i * v, from: 1500 - i * 220, type: 'bandpass', q: 3, fall: 0.05, level: 0.8 }); },
  splash: k => { const v = vary(0.3); k.wash({ from: 500, to: 1500 * v, type: 'bandpass', q: 0.6, attack: 0.05, fall: 0.5, level: 0.75 }); k.wash({ t: 0.12, from: 1700 * v, to: 600, type: 'bandpass', q: 0.8, attack: 0.08, fall: 0.45, level: 0.3 }); },
  sail: k => { k.wash({ from: 380, to: 1500, type: 'bandpass', q: 0.8, attack: 0.09, fall: 0.3, level: 0.9 }); k.wash({ t: 0.16, from: 900, to: 260, attack: 0.02, fall: 0.22, level: 0.8 }); },
  bell: k => { ring(k, 0, 523, 0.2, 1.3); ring(k, 0.3, 523, 0.16, 1.5); },
  warn: k => { for (const t of [0, 0.2]) { k.tone({ t, from: 104, to: 70, fall: 0.2, level: 0.55 }); k.wash({ t, from: 520, to: 200, fall: 0.1, level: 0.3 }); } ring(k, 0.4, 392, 0.13, 0.8); },
  fire: k => { const v = vary(0.2); k.wash({ from: 260, to: 1300 * v, type: 'bandpass', q: 0.6, attack: 0.1, hold: 0.1, fall: 0.55, level: 0.8 }); k.tone({ from: 90, to: 48, fall: 0.35, level: 0.4 }); for (let i = 0; i < 7; i++) k.wash({ t: 0.16 + i * 0.09 * v, from: 1900 + (i % 3) * 450, type: 'bandpass', q: 4, attack: 0.002, fall: 0.03, level: 0.5 }); },
  douse: k => { k.wash({ from: 420, to: 1100, type: 'bandpass', q: 0.7, attack: 0.05, fall: 0.3, level: 0.8 }); k.wash({ t: 0.18, from: 2600, to: 900, type: 'bandpass', q: 0.5, attack: 0.05, fall: 0.8, level: 0.35 }); },
  hook: k => { for (const t of [0, 0.13, 0.29]) { k.tone({ t, from: 640, to: 590, type: 'triangle', fall: 0.09, level: 0.2 }); k.tone({ t, from: 1490, fall: 0.07, level: 0.07 }); k.wash({ t, from: 700, to: 300, fall: 0.08, level: 0.7 }); } k.wash({ t: 0.36, from: 300, to: 900, type: 'bandpass', q: 1.6, attack: 0.08, fall: 0.25, level: 0.4 }); },
  page: k => { k.wash({ from: 900, to: 2300, type: 'bandpass', q: 0.8, attack: 0.07, fall: 0.16, level: 0.32 }); k.wash({ t: 0.17, from: 1500, to: 700, type: 'bandpass', q: 0.8, attack: 0.02, fall: 0.12, level: 0.22 }); },
  win: k => { [[0, 392], [0.16, 523], [0.32, 659], [0.52, 784]].forEach(([t, f], i) => pluck(k, t, f, 0.22, i === 3 ? 1.4 : 0.5)); pluck(k, 0.52, 523, 0.14, 1.4); pluck(k, 0.52, 196, 0.2, 1.5); k.tone({ t: 0.52, from: 98, fall: 0.5, level: 0.3 }); },
  lose: k => { [[0, 330], [0.28, 294], [0.56, 247], [0.92, 220]].forEach(([t, f], i) => pluck(k, t, f, 0.2, i === 3 ? 1.5 : 0.6)); pluck(k, 0.92, 131, 0.2, 1.6); k.tone({ t: 0.92, from: 65, fall: 0.8, level: 0.25 }); },
};
export const SOUND_NAMES = Object.keys(SOUNDS);

/** speakers: everything goes through one limiter */
function desk(ctx) {
  const master = ctx.createGain(), limit = ctx.createDynamicsCompressor();
  master.gain.value = FULL;
  limit.threshold.value = -12; limit.knee.value = 6; limit.ratio.value = 16; limit.attack.value = 0.002; limit.release.value = 0.16;
  master.connect(limit); limit.connect(ctx.destination);
  return master;
}

/** For the tests: plays one sound, or several with start times, into a buffer. @param {(string | [string, number])[]} list */
export async function renderSound(list, seconds = 3, rate = 44100) {
  const ctx = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate), out = desk(ctx);
  for (const item of [].concat(list)) { const [name, at] = Array.isArray(item) ? item : [item, 0]; SOUNDS[name](kitFor(ctx, out, at + 0.005, VOLUME[name])); }
  return (await ctx.startRendering()).getChannelData(0);
}

const GAP = 0.045, last = {};
let ctx = null, out = null, muted = false, awake = false; // the press that wakes the sound may already be heard
export const audio = {
  /** Call it from a press. Browsers allow sound only after one. */
  unlock() {
    try {
      if (!ctx) { const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!Context) return; ctx = new Context(); out = desk(ctx); out.gain.value = muted ? 0 : FULL; }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch { ctx = null; }
  },
  /** @param {string} name one of SOUND_NAMES; an unknown name is silent */
  play(name) {
    try {
      if (!ctx || muted || (ctx.state !== 'running' && awake) || !Object.hasOwn(SOUNDS, name) || ctx.currentTime - (last[name] ?? -1) < GAP) return;
      last[name] = ctx.currentTime; awake ||= ctx.state === 'running';
      SOUNDS[name](kitFor(ctx, out, ctx.currentTime + 0.005, VOLUME[name]));
    } catch { /* a game without sound is still a game */ }
  },
  get muted() { return muted; },
  /** the one audio context of the game; the music plays in it too. null before the first press */
  get context() { return ctx; },
  setMuted(value) {
    muted = !!value;
    try { if (out) out.gain.setTargetAtTime(muted ? 0 : FULL, ctx.currentTime, 0.02); } catch { /* silent */ }
  },
};
if (globalThis.document) for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, () => audio.unlock(), { capture: true, passive: true });
