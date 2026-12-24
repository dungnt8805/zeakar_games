// Synthesised sound. Stream 9. Code and recipes: design/AUDIO_DIRECTION.md sections 4-6. Creates no AudioContext on import.

/** @typedef {{at?: number, rate?: number, gain?: number, dur?: number, only?: string[]}} SoundStep */
const LOW = 'lowpass', BAND = 'bandpass', HIGH = 'highpass';
/** priority, voices at once, ms between two starts, layers. A layer: wave or noise filter, Hz from and to, ms of start, attack, hold and decay, peak, Q of the filter. */
const RECIPES = {
  sfx_tap: [1, 2, 40, {
    knock: ['triangle', 620, 520, 0, 2, 0, 45, 0.16],
    tick: [BAND, 2400, 2400, 0, 1, 0, 18, 0.1, 1.2] }],
  sfx_buy: [2, 2, 70, {
    crate: ['sine', 190, 95, 0, 3, 0, 110, 0.34],
    wood: [BAND, 900, 700, 0, 1, 0, 45, 0.22, 1],
    coin: ['triangle', 1760, 1760, 60, 2, 0, 90, 0.07] }],
  sfx_sell: [4, 5, 60, {
    coin: ['sine', 1568, 1568, 0, 2, 0, 170, 0.17],
    ring: ['sine', 4327, 4327, 0, 1, 0, 70, 0.04],
    bloom: ['sine', 392, 392, 0, 20, 40, 420, 0.15],
    dull: ['triangle', 330, 262, 0, 4, 0, 160, 0.2] }],
  sfx_trust: [5, 1, 120, {
    stamp: ['sine', 130, 58, 0, 2, 0, 220, 0.5],
    paper: [LOW, 700, 400, 0, 1, 0, 90, 0.3, 0.7],
    gong1: ['sine', 220, 219, 180, 8, 0, 1400, 0.24],
    gong2: ['sine', 326, 325, 180, 6, 0, 900, 0.12],
    gong3: ['sine', 530, 528, 180, 4, 0, 500, 0.06] }],
  sfx_cast_off: [3, 1, 300, {
    bell1: ['sine', 784, 782, 0, 2, 0, 700, 0.2],
    bell2: ['sine', 1882, 1878, 0, 1, 0, 260, 0.07],
    sail: [BAND, 350, 1100, 120, 260, 60, 420, 0.3, 0.8] }],
  sfx_dock: [3, 1, 200, {
    bump: ['sine', 150, 80, 0, 3, 0, 160, 0.36],
    splash: [LOW, 1800, 400, 0, 30, 0, 420, 0.26, 0.7],
    rope: ['triangle', 180, 230, 140, 60, 0, 160, 0.06] }],
  sfx_cannon: [3, 3, 90, {
    blast: [LOW, 1400, 180, 0, 2, 0, 320, 0.55, 0.7],
    boom: ['sine', 120, 42, 0, 2, 0, 260, 0.5],
    crack: [HIGH, 2500, 2500, 0, 1, 0, 40, 0.08, 0.7] }],
  sfx_hit: [4, 2, 80, {
    split: [BAND, 1500, 500, 0, 1, 0, 130, 0.5, 1.4],
    knock: ['triangle', 240, 90, 0, 2, 0, 150, 0.32] }],
  sfx_skill: [4, 1, 150, {
    air: [BAND, 500, 2200, 0, 120, 0, 220, 0.28, 2],
    rise: ['triangle', 330, 660, 0, 30, 0, 300, 0.18],
    glint: ['sine', 990, 990, 160, 4, 0, 260, 0.08] }],
  sfx_win: [5, 1, 500, {
    drum1: ['sine', 140, 70, 0, 2, 0, 240, 0.42],
    drum2: ['sine', 140, 70, 240, 2, 0, 240, 0.42],
    low: ['triangle', 293.66, 293.66, 240, 20, 120, 700, 0.15],
    mid: ['triangle', 440, 440, 240, 20, 120, 700, 0.12],
    top: ['triangle', 587.33, 587.33, 380, 20, 80, 760, 0.11] }],
  sfx_lose: [5, 1, 500, {
    sigh: ['triangle', 220, 165, 0, 40, 100, 600, 0.22],
    deep: ['sine', 110, 82, 0, 40, 100, 700, 0.24],
    wave: [LOW, 500, 300, 200, 300, 0, 700, 0.3, 0.7] }],
  sfx_deny: [2, 1, 150, {
    no1: ['triangle', 196, 194, 0, 3, 0, 90, 0.24],
    no2: ['triangle', 185, 180, 110, 3, 0, 120, 0.24] }],
};
/** @type {any} */
const made = Object.fromEntries(Object.entries(RECIPES).map(([id, [prio, max, gapMs, rows]]) => [id, { prio, max, gapMs, layers: Object.fromEntries(Object.entries(rows).map(([name, [src, f0, f1, at, a, h, d, peak, q]]) =>
  [name, { ...(q ? { src: 'noise', ft: src, q } : { src }), f0, f1, at, a, h, d, peak }])) }]));
/** @type {Record<string, {prio: number, max: number, gapMs: number, layers: Record<string, {src: string, f0: number, f1: number, at: number, a: number, h: number, d: number, peak: number, ft?: string, q?: number}>}>} */
export const SFX = made;

const MAX_VOICES = 8, SILENCE = 0.0001;
/** Small changes of pitch keep these from sounding mechanical. sfx_sell and sfx_trust stay exact: players learn them by pitch. */
const VARIED = new Set(['sfx_tap', 'sfx_cannon', 'sfx_hit']);

/** One second of noise per context. @type {WeakMap<BaseAudioContext, AudioBuffer>} */
const noises = new WeakMap();
/** @param {BaseAudioContext} context @returns {AudioBuffer} */
function noiseOf(context) {
  const known = noises.get(context);
  if (known) return known;
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  noises.set(context, buffer);
  return buffer;
}

/**
 * Plays one recipe on any BaseAudioContext, live or offline (TR-15). No settings, no limits, no globals.
 * @param {BaseAudioContext} context @param {AudioNode} destination @param {string} id @param {SoundStep[]} [steps] @param {number} [when] context time in seconds
 * @returns {number} end time in seconds
 */
export function renderSound(context, destination, id, steps = [{}], when = 0) {
  if (!Object.hasOwn(SFX, id)) return when;
  let end = when;
  for (const { at = 0, rate = 1, gain = 1, dur = 1, only } of steps) {
    for (const [name, layer] of Object.entries(SFX[id].layers)) {
      if (only && !only.includes(name)) continue;
      const start = when + (at + layer.at) / 1000, top = start + layer.a / 1000, fall = top + layer.h / 1000, stop = fall + layer.d * dur / 1000;
      const level = Math.max(SILENCE, layer.peak * gain), envelope = context.createGain();
      envelope.gain.setValueAtTime(SILENCE, start);
      envelope.gain.linearRampToValueAtTime(level, top);
      envelope.gain.setValueAtTime(level, fall);
      envelope.gain.exponentialRampToValueAtTime(SILENCE, stop);
      let source, pitch;
      if (layer.src === 'noise') {
        source = context.createBufferSource();
        source.buffer = noiseOf(context);
        source.loop = true;
        const filter = context.createBiquadFilter();
        filter.type = /** @type {BiquadFilterType} */ (layer.ft);
        filter.Q.value = layer.q ?? 1;
        source.connect(filter);
        filter.connect(envelope);
        pitch = filter.frequency;
      } else {
        source = context.createOscillator();
        source.type = /** @type {OscillatorType} */ (layer.src);
        source.connect(envelope);
        pitch = source.frequency;
      }
      pitch.setValueAtTime(layer.f0 * rate, start);
      pitch.exponentialRampToValueAtTime(layer.f1 * rate, stop);
      envelope.connect(destination);
      source.onended = () => envelope.disconnect();
      source.start(start);
      source.stop(stop + 0.01);
      end = Math.max(end, stop);
    }
  }
  return end;
}

/** Bus, compressor, master volume and an analyser behind them. @param {BaseAudioContext} context @param {AudioNode} destination */
export function makeOutput(context, destination) {
  const bus = context.createGain(), squeeze = context.createDynamicsCompressor(), master = context.createGain(), tap = context.createAnalyser();
  squeeze.threshold.value = -14;
  squeeze.knee.value = 8;
  squeeze.ratio.value = 6;
  squeeze.attack.value = 0.004;
  squeeze.release.value = 0.16;
  bus.connect(squeeze);
  squeeze.connect(master);
  master.connect(tap);
  tap.connect(destination);
  return { bus, master, tap };
}

const browserContext = () => {
  const Context = globalThis.AudioContext ?? /** @type {any} */ (globalThis).webkitAudioContext;
  return Context ? new Context() : null;
};
const hidden = () => Boolean(globalThis.document?.hidden);

/**
 * @param {{getSettings: () => {soundOn: boolean, volume: number}, createContext?: () => AudioContext | null}} deps
 * @returns {{unlock: () => void, play: (id: string, steps?: SoundStep[]) => boolean, refresh: () => void, tap: () => AnalyserNode | null, state: () => string, liveCount: () => number}}
 *   Volume is fixed at 1 in the MVP; audio.init maps Settings to {soundOn: settings.sound, volume: 1}.
 *   tap: analyser on the master output, after gain and compressor; null before the first unlock (TR-15). state: 'none' or AudioContext.state
 */
export function createAudioEngine({ getSettings, createContext = browserContext }) {
  /** @type {AudioContext | null} */
  let context = null;
  /** @type {ReturnType<typeof makeOutput> | null} */
  let out = null;
  /** @type {{id: string, prio: number, end: number, gain: GainNode}[]} */
  let live = [];
  let askedAt = -1e9, calmUntil = -1e9, broken = false;
  /** @type {Record<string, number>} */
  const last = {};
  const level = () => { const { soundOn, volume } = getSettings(); return soundOn ? 0.8 * volume * volume : 0; };
  const silent = () => level() === 0 || hidden();
  const wake = () => {
    if (!context || context.state === 'running') return;
    askedAt = performance.now();
    context.resume()?.catch?.(() => {});
  };
  const drop = (voice, now) => {
    voice.gain.gain.setTargetAtTime(0, now, 0.008);
    live = live.filter(v => v !== voice);
  };

  function unlock() {
    if (broken || silent()) return;
    try {
      if (!context) {
        const made = createContext();
        if (!made) { broken = true; return; }
        out = makeOutput(made, made.destination);
        out.master.gain.value = level();
        noiseOf(made);
        context = made;
      }
      wake();
    } catch { broken = true; context = out = null; }
  }

  function start(id, steps) {
    if (!context || !out || silent() || !Object.hasOwn(SFX, id)) return false;
    const wall = performance.now(), recipe = SFX[id], now = context.currentTime;
    live = live.filter(v => v.end > now);
    // While the context wakes up one sound may wait for it; older ones are never made up for.
    if (context.state !== 'running' && (wall - askedAt > 300 || live.length > 0)) return false;
    if (wall - (last[id] ?? -1e9) < recipe.gapMs || (id === 'sfx_tap' && wall < calmUntil)) return false;
    const same = live.filter(v => v.id === id);
    if (same.length >= recipe.max) drop(same[0], now);
    if (live.length >= MAX_VOICES) {
      const weakest = live.reduce((a, b) => (b.prio < a.prio ? b : a));
      if (weakest.prio > recipe.prio) return false;
      drop(weakest, now);
    }
    last[id] = wall;
    // A new tier rings out undisturbed.
    if (id === 'sfx_trust' && steps.some(s => !s.only)) calmUntil = wall + 1200;
    const gain = context.createGain(), wobble = VARIED.has(id) ? 0.96 + Math.random() * 0.08 : 1;
    gain.connect(out.bus);
    const end = renderSound(context, gain, id, wobble === 1 ? steps : steps.map(s => ({ ...s, rate: (s.rate ?? 1) * wobble })), now + 0.01);
    live.push({ id, prio: recipe.prio, end, gain });
    setTimeout(() => gain.disconnect(), (end - now) * 1000 + 400);
    return true;
  }

  function refresh() {
    // Sound switched on by the press that is being handled now.
    if (!context) { if (globalThis.navigator?.userActivation?.isActive) unlock(); return; }
    try {
      out?.master.gain.setTargetAtTime(level(), context.currentTime, 0.01);
      if (!silent()) { wake(); return; }
      // Fade what is ringing, so that nothing old goes on when the context wakes up again.
      for (const voice of live) drop(voice, context.currentTime);
      setTimeout(() => { if (silent()) context?.suspend()?.catch?.(() => {}); }, 80);
    } catch { /* a closed context stays silent */ }
  }

  return {
    unlock, refresh,
    play(id, steps = [{}]) { try { return start(id, steps); } catch { return false; } },
    tap: () => out?.tap ?? null,
    state: () => context?.state ?? 'none',
    liveCount: () => { const now = context?.currentTime ?? 0; return live.filter(v => v.end > now).length; },
  };
}

const LOG_MAX = 2000;
/** @type {ReturnType<typeof createAudioEngine> | null} */
let engine = null;
let logging = false;

/** Shared instance used by every stream. play() never throws and returns whether a sound started. log is filled only in debug mode. */
export const audio = {
  /** Also attaches unlock (pointerup, click, keydown, capture phase, whole session) and refresh (visibilitychange) to the window. */
  /** @param {() => import('../core/types.js').Settings} getSettings @param {{log?: boolean}} [options] */
  init(getSettings, { log = false } = {}) {
    const first = !engine;
    engine = createAudioEngine({ getSettings: () => ({ soundOn: getSettings().sound, volume: 1 }) });
    logging = log;
    if (!first || typeof window === 'undefined') return;
    for (const type of ['pointerup', 'click', 'keydown']) window.addEventListener(type, () => audio.unlock(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => audio.refresh());
  },
  unlock() { engine?.unlock(); },
  /** @param {string} id sfx_* @param {SoundStep[]} [steps] @returns {boolean} */
  play(id, steps = [{}]) {
    const started = engine?.play(id, steps) ?? false;
    if (logging) { if (audio.log.length >= LOG_MAX) audio.log.shift(); audio.log.push({ id, steps, started }); }
    return started;
  },
  refresh() { engine?.refresh(); },
  /** @returns {AnalyserNode | null} */ tap: () => engine?.tap() ?? null,
  /** @type {{id: string, steps: SoundStep[], started: boolean}[]} */ log: [],
};
