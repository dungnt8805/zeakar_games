// Shared motion, haptics and celebrations. Stream 9. Motion IDs: design/GAME_FEEL.md section 4.
import { draw } from '../art/draw.js';
import { TIER_IDS } from '../core/ids.js';
import { SHIPS, UPGRADES } from '../data/ships.js';
import { RUSH_TIER, TIERS } from '../data/trust.js';
import { audio } from './audio.js';

const OUT = 'cubic-bezier(.22,1,.36,1)', IN = 'cubic-bezier(.55,0,1,.45)', IN_OUT = 'cubic-bezier(.65,0,.35,1)', BACK = 'cubic-bezier(.34,1.56,.64,1)';

const at = (transform, opacity) => ({ ...(transform ? { transform } : {}), ...(opacity === undefined ? {} : { opacity }) });
const bounce = (axis, peak) => [`${axis}(1)`, `${axis}(${peak})`, `${axis}(1)`].map(t => at(t));
/** id -> keyframes, ms, curve, ms of the plain fade when motion is reduced (0 = at once).
 * Others are CSS, a canvas or an input rhythm. */
const MOTIONS = {
  M01: [[at('translateX(16px)', 0), at('none', 1)], 180, OUT, 80],
  M02: [[at('translateX(-16px)', 0), at('none', 1)], 160, OUT, 80],
  M03: [[at('', 0), at('', 1)], 200, OUT, 80],
  M04: [[at('', 1), at('', 0)], 140, IN, 0],
  M05: [[at('scaleX(.92)', 0), at('none', 1)], 220, OUT, 80],
  M06: [[at('', 0), at('', 1)], 100, OUT, 0],
  M12: [[0, -4, 4, -2, 0].map(x => at(`translateX(${x}px)`)), 220, 'linear', 0],
  M13: [[at('translateY(8px)', 0), at('none', 1)], 160, OUT, 0],
  M16: [[at('', 1), at('', 0.4), at('', 1), at('', 0.4), at('', 1), at('', 0.4), at('', 1)], 2100, IN_OUT, 0],
  M17: [[at('', 0), at('', 1)], 160, OUT, 0],
  M21: [bounce('scale', 1.12), 180, BACK, 0],
  M23: [bounce('scaleY', 1.25), 200, BACK, 0],
  M24: [[at('scale(.6)'), at('none')], 260, BACK, 0],
  M25: [[at('translateX(40px)', 0), at('none', 1)], 260, OUT, 120],
  M30: [[at('scale(.7)', 0), at('none', 1)], 160, BACK, 0],
  M32: [[at('rotateY(90deg)', 0), at('none', 1)], 300, OUT, 0],
  M33: [[at('scale(0)', 0), at('none', 1)], 300, BACK, 120, 200],
};
const SHEET = { M03: [at('translateY(24px)'), at('none')], M04: [at('none'), at('translateY(24px)')] };
const FADE = [at('', 0), at('', 1)];

/** @typedef {{finish: () => void, cancel: () => void, done: Promise<void>}} Motion */
/** @type {() => import('../core/types.js').Settings} */
let settings = () => ({ sound: true, haptics: true, reducedMotion: null, shortcuts: true });
let off = false, system = /** @type {MediaQueryList | null} */ (null);
/** Set by the director: texts and state for celebrations. @type {{ctx: import('../core/types.js').Ctx, soundOf: Function, rose: (portId: string) => boolean} | null} */
let link = null;
export function bindFx(next) { link = next; }

const reduced = () => off || (settings().reducedMotion ?? system?.matches ?? true);
const NOTHING = () => ({ finish() {}, cancel() {}, done: Promise.resolve() });

/** @type {Map<Element, Motion & {id: string}>} */
const running = new Map();
/** Runs keyframes on elements together. Never waits for an event of the browser alone: a timer closes it too. @returns {Motion} */
function animate(parts, options) {
  let end = () => {};
  const done = new Promise((/** @type {(value?: any) => void} */ resolve) => { end = resolve; });
  let made;
  try { made = parts.map(([el, frames]) => el.animate(frames, { fill: 'backwards', ...options })); } catch { return NOTHING(); }
  const timer = setTimeout(end, options.duration + (options.delay ?? 0) + 100);
  Promise.allSettled(made.map(a => a.finished)).then(() => { clearTimeout(timer); end(); });
  return { done, finish() { for (const a of made) try { a.finish(); } catch { a.cancel(); } }, cancel() { for (const a of made) a.cancel(); } };
}

/** @returns {Motion} */
function motion(el, id) {
  const row = MOTIONS[id];
  if (!row || off || !el?.animate) return NOTHING();
  const old = running.get(el);
  if (old && id === 'M12' && old.id === 'M12') return old;
  const [moving, ms, easing, fade, delay = 0] = row, still = reduced();
  if (still && !fade) { old?.finish(); return NOTHING(); }
  let frames = still ? FADE : moving;
  // N1: a new motion starts from what is on the screen now.
  if (old && !still) {
    const { opacity, transform } = getComputedStyle(el), first = frames[0];
    frames = [{ ...first, ...('opacity' in first ? { opacity } : {}), ...('transform' in first ? { transform } : {}) }, ...frames.slice(1)];
  }
  old?.cancel();
  const sheet = still || !SHEET[id] ? null : el.querySelector('.sheet') ?? el.firstElementChild;
  const run = animate([[el, frames], ...(sheet ? [[sheet, SHEET[id]]] : [])], { duration: still ? fade : ms, easing: still ? 'linear' : easing, delay: still ? 0 : delay, fill: id === 'M04' ? 'both' : 'backwards' });
  const mine = { ...run, id };
  running.set(el, mine);
  run.done.then(() => { if (running.get(el) === mine) running.delete(el); });
  return mine;
}

/** @type {Map<HTMLElement, {from: number, to: number, start: number, ms: number, shown: number, format: (n: number) => string, timer: ReturnType<typeof setTimeout>}>} */
const counts = new Map();
let countFrame = 0, countedAt = 0;
const easeOut = x => 1 - (1 - x) ** 4;
function endCount(el) {
  const c = counts.get(el);
  if (!c) return;
  clearTimeout(c.timer);
  counts.delete(el);
  el.textContent = c.format(c.to);
}
function count(now) {
  countFrame = 0;
  if (now - countedAt >= 30) {
    countedAt = now;
    for (const [el, c] of counts) {
      const x = Math.max(0, (performance.now() - c.start) / c.ms);
      if (x >= 1 || !el.isConnected) { endCount(el); continue; }
      c.shown = Math.round(c.from + (c.to - c.from) * easeOut(x));
      el.textContent = c.format(c.shown);
    }
  }
  if (counts.size) countFrame = requestAnimationFrame(count);
}
/** The number an element shows now, or null when it cannot be read back (1.2M). */
function readNumber(el, format) {
  const text = el.textContent ?? '', n = Number(text.replace(/\D/g, ''));
  return text && format(n) === text ? n : null;
}
function countTo(el, value, ms, format = /** @type {(n: number) => string} */ (String)) {
  const old = counts.get(el), from = old ? old.shown : readNumber(el, format);
  if (old) { clearTimeout(old.timer); counts.delete(el); }
  if (from === null || from === value || !(ms > 0) || reduced() || document.hidden) { el.textContent = format(value); return; }
  counts.set(el, { from, to: value, start: performance.now(), ms, shown: from, format, timer: setTimeout(() => endCount(el), ms + 100) });
  if (!countFrame) countFrame = requestAnimationFrame(count);
}

// Haptics
const STRONG = new Set(['[25,140,35]', '60']);
let buzzedAt = -1e9;
function vibrate(pattern) {
  try {
    if (off || !settings().haptics || document.hidden || !navigator.vibrate || !matchMedia('(pointer: coarse)').matches) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    const now = performance.now();
    if (now - buzzedAt < 400 && !STRONG.has(JSON.stringify(pattern))) return;
    buzzedAt = now;
    navigator.vibrate(pattern);
  } catch { /* no haptics here */ }
}
/** Settings changed or the tab went away. Running motions jump to their end when motion is reduced now. */
export function settleFx() {
  try { if ((!settings().haptics || document.hidden) && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(0); } catch { /* no haptics here */ }
  if (!reduced()) return;
  for (const m of [...running.values()]) m.finish();
  for (const el of [...counts.keys()]) endCount(el);
  layer?.replaceChildren();
}

// Celebrations. Effect elements live in one layer above the screen and are at most 12, of which 8 coins.
let layer = /** @type {HTMLElement | null} */ (null);
const make = (css, ...children) => {
  const el = document.createElement('span');
  el.style.cssText = css;
  el.append(...children);
  return el;
};
/** Trusted SVG text from art/draw.js. */
const picture = (svg, css) => { const el = make(`display:inline-block;flex:none;${css}`); el.innerHTML = svg; for (const s of el.children) s.setAttribute('style', 'display:block;width:100%;height:100%'); return el; };
function stage() {
  if (!layer?.isConnected) {
    layer = make('position:absolute;inset:0;z-index:55;overflow:hidden;pointer-events:none');
    layer.setAttribute('aria-hidden', 'true');
    document.getElementById('game')?.append(layer);
  }
  return layer;
}
const anchor = name => /** @type {HTMLElement | null} */ (document.querySelector(`[data-tut="${name}"]`));
const seen = el => { const r = el?.getBoundingClientRect(); return r?.width ? r : null; };

/** Small text under an anchor: rises 14 px and leaves; stands still when motion is reduced. */
function chip(text, under, good, hold = 500) {
  const box = seen(under), home = stage();
  if (!box || !home.isConnected || home.childElementCount >= 12) return Promise.resolve();
  const same = [...home.children].find(c => /** @type {HTMLElement} */ (c).dataset.under === under?.dataset.tut);
  same?.remove();
  const el = make(`position:absolute;left:${Math.max(8, box.left)}px;top:${box.bottom - 4}px;padding:1px 8px;border:2px solid currentColor;border-radius:2px 8px;background:var(--panel);font-weight:700;font-variant-numeric:tabular-nums;color:var(--${good ? 'good' : 'bad'})`, text);
  el.dataset.under = under?.dataset.tut;
  home.append(el);
  const still = reduced(), total = still ? Math.max(700, hold) : hold + 200;
  const run = animate([[el, still ? [at('', 1), at('', 1)] : [at('none', 0), { ...at('translateY(-14px)', 1), offset: 0.3 }, { ...at('translateY(-14px)', 1), offset: 0.75 }, at('translateY(-14px)', 0)]]], { duration: total, easing: 'linear' });
  return run.done.then(() => el.remove());
}
const pop = (el, peak = 1.08, delay = 0) => { if (el && !reduced()) animate([[el, bounce('scale', peak)]], { duration: 160, easing: BACK, delay }); };

/** Profit class of a sale (GAME_FEEL 5.1). upkeep of the ship keeps a sale of a few units from being a feast.
 * @param {{profit: number, costBasis: number | null}} event @param {number} [upkeep] @returns {'loss' | 'small' | 'good' | 'great' | 'superb'} */
export function saleTier({ profit, costBasis }, upkeep = 0) {
  if (profit < 0) return 'loss';
  const share = costBasis ? profit / costBasis : 0;
  if (share < 0.15) return 'small';
  return share < 0.45 || profit < 5 * upkeep ? 'good' : share < 0.9 ? 'great' : 'superb';
}
export const upkeepNow = () => SHIPS[link?.ctx.store.getState()?.shipId ?? '']?.upkeep ?? 0;
const SALE = { loss: [220, 0], small: [300, 1], good: [420, 3], great: [600, 5], superb: [750, 8] };

function flyCoins(n, from, to) {
  const a = seen(from), b = seen(to), home = stage();
  if (!a || !b) return;
  const flying = [...home.children].filter(c => /** @type {HTMLElement} */ (c).dataset.coin).length;
  const x = a.left + Math.min(a.width / 2, 60), y = a.top + a.height / 2, dx = b.left + 12 - x, dy = b.top + b.height / 2 - y;
  for (let i = 0; i < Math.min(n, 8 - flying) && home.childElementCount < 12; i++) {
    const el = picture(draw.icon('ico_tide_coin', 20).replace('none', '#F6B23C'), `position:absolute;left:${x - 10}px;top:${y - 10}px;width:20px;height:20px`);
    el.dataset.coin = '1';
    home.append(el);
    const path = Array.from({ length: 9 }, (_, k) => { const p = k / 8; return at(`translate(${dx * p}px,${dy * p - 160 * p * (1 - p)}px) scale(${1 - 0.3 * p})`, k === 8 ? 0.2 : 1); });
    animate([[el, path]], { duration: 380, delay: 40 + 45 * i, easing: IN_OUT, fill: 'both' }).done.then(() => el.remove());
  }
}

const PARTY = {
  goodsBought({ qty, holdUsed, hold }) {
    const pic = anchor('market-row')?.querySelector('.pic'), box = anchor('hold');
    if (pic) motion(pic, 'M21');
    if (holdUsed >= hold && holdUsed - qty < hold) { const bar = /** @type {HTMLElement | null} */ (box?.querySelector('.meter-bar')); if (bar) motion(bar, 'M23'); }
    return chip(link?.ctx.fmt.signed(qty) ?? `+${qty}`, box, true);
  },
  goodsSold(event) {
    const tier = saleTier(event, upkeepNow()), [ms, coins] = SALE[tier], purse = anchor('coins'), row = anchor('market-row'), still = reduced();
    const line = /** @type {HTMLElement | null} */ (document.querySelector('.toasts .toast')), big = tier === 'great' || tier === 'superb';
    for (const [el, c] of counts) if (purse?.contains(el)) { c.ms = ms; clearTimeout(c.timer); c.timer = setTimeout(() => endCount(el), ms + 100); }
    if (row && !still) animate([[row, bounce('scale', 0.98)]], { duration: 120, easing: OUT });
    if (line && big) {
      line.style.position = 'relative';
      [0, 1].slice(0, tier === 'superb' ? 2 : 1).forEach(i => {
        const rule = make(`position:absolute;left:14px;right:14px;bottom:${5 - 4 * i}px;height:2px;background:currentColor;transform-origin:0 50%`);
        line.append(rule);
        if (!still) animate([[rule, [at('scaleX(0)'), at('none')]]], { duration: 220, delay: 300 + 90 * i, easing: OUT });
      });
    }
    if (big) setTimeout(() => vibrate(tier === 'great' ? 12 : [12, 60, 18]), still ? 0 : 300);
    if (!still && coins) { flyCoins(coins, row ?? line, purse); pop(purse, 1.08, 420); }
    return pause(still ? 0 : 420);
  },
  contractCompleted(event) {
    const { portId, rewardCoin } = event, now = performance.now();
    kept = now - keptAt < 1500 ? kept + 1 : 1;
    keptAt = now;
    const nth = kept;
    // A tick later the director knows whether this contract also raised a tier, whose own sound says it all.
    setTimeout(() => { if (nth < 3 && !link?.rose(portId)) say(event); }, 0);
    return rewardCoin ? reward(rewardCoin) : Promise.resolve();
  },
  questStateChanged(event) {
    if (event.state !== 'done' || !event.rewardCoin) return Promise.resolve();
    say(event);
    return reward(event.rewardCoin);
  },
  trustChanged(event) {
    if (event.tierBefore !== event.tierAfter) return tierStrip(event);
    const up = event.after > event.before;
    // A missed promise has already been heard as contractFailed or debtOverdue.
    if (up) setTimeout(() => say(event), reduced() ? 0 : 180); else if (event.cause === 'trade' || event.cause === 'quest') say(event);
    const { fmt } = link?.ctx ?? {};
    return fmt ? chip(`${fmt.name(event.portId)} · ${fmt.name('trust')} ${fmt.signed(event.after - event.before)}`, anchor('wind'), up, reduced() ? 900 : 700) : Promise.resolve();
  },
};
let kept = 0, keptAt = -1e9;
const pause = ms => new Promise(done => { setTimeout(done, ms); });
const say = event => { const sound = link?.soundOf(event); if (sound) audio.play(sound.id, sound.steps); };
const reward = coins => { pop(anchor('coins'), 1.08, 160); return chip(link?.ctx.fmt.signed(coins) ?? `+${coins}`, anchor('coins'), true); };

// The stamp of a new tier: a strip over the content, in the slot of the banners (ui/frame.js), that leaves by itself. It takes no space.
/** From this long on it counts as read, and a change of screen ends it. */
const READ = 1000;
let strip = /** @type {{event: object, el: HTMLElement, stamped: boolean, came: number, stop: () => void} | null} */ (null), held = /** @type {any} */ (null);
/** What a rise from one tier to another opens, in one line. A jump over two tiers names each perk once, at its last level.
 * @param {string} before @param {string} after @param {Pick<import('../core/types.js').Ctx, 't' | 'fmt'>} ctx @returns {string} empty when the tier fell */
export function perksOf(before, after, { t, fmt }) {
  const opened = TIER_IDS.slice(TIER_IDS.indexOf(before) + 1, TIER_IDS.indexOf(after) + 1), { tier } = Object.values(UPGRADES)[0], level = tier.findLastIndex(id => id && opened.includes(id));
  if (!opened.length) return '';
  return [
    opened.includes(RUSH_TIER) && fmt.name('contract_rush'),
    level > 0 && `${fmt.name('shipyard')} ${t('shipyard.level', { n: fmt.num(level), max: fmt.num(tier.length - 1) })}`,
    `${t('market.credit')} \u2264 ${fmt.num(TIERS[after].creditLimit)}`,
  ].filter(Boolean).join(' · ');
}
function tierStrip(event) {
  const home = document.querySelector('.banners'), { ctx } = link ?? {};
  if (!home || !ctx) return Promise.resolve();
  strip?.stop();
  const { fmt } = ctx, still = reduced(), { portId, tierBefore, tierAfter } = event, level = TIER_IDS.indexOf(tierAfter) + 1, up = level > TIER_IDS.indexOf(tierBefore) + 1, opens = perksOf(tierBefore, tierAfter, ctx), perks = make('display:block', opens);
  const el = document.createElement('div'), name = document.createElement('b'), words = make('flex:1;min-width:0'), read = document.createElement('span');
  el.className = `banner is-${up ? 'good' : 'bad'}`;
  el.style.cssText = 'position:relative;min-height:48px;padding-block:6px;cursor:pointer';
  words.setAttribute('aria-hidden', 'true');
  read.className = 'sr';
  read.textContent = `${fmt.name(portId)}, ${fmt.name('trust')}: ${fmt.name(tierAfter)}${opens && `. ${opens}`}`;
  words.append(`${fmt.name(portId)} · ${fmt.name('trust')}: `, name, opens && perks);
  const seal = picture(draw.trust(level), 'width:72px;height:26px;padding:2px 4px;border:3px double currentColor;border-radius:4px;transform:rotate(-6deg)');
  el.append(seal, words, read);
  /** @type {ReturnType<typeof setTimeout>[]} */
  const timers = [];
  let over = () => {};
  const done = new Promise((/** @type {(value?: any) => void} */ resolve) => { over = resolve; });
  const mine = { event, el, stamped: false, came: Infinity, stop() { timers.forEach(clearTimeout); el.remove(); if (strip === mine) strip = null; over(); } };
  const later = (ms, run) => timers.push(setTimeout(run, ms));
  strip = mine;
  /** The slot may be emptied from outside (a new campaign): then nothing more is heard or shown. */
  const gone = () => { if (el.isConnected) return false; mine.stop(); return true; };
  const land = () => {
    if (gone()) return;
    mine.stamped = true;
    say(event);
    if (up) vibrate([25, 140, 35]);
    if (still || !up) return;
    animate([[el, ['none', 'translateY(3px)', 'none'].map(t => at(t))]], { duration: 120, easing: OUT });
    const kin = tierAfter === TIER_IDS.at(-1), n = kin ? 10 : 6;
    for (let i = 0; i < n; i++) {
      const drop = make('position:absolute;left:44px;top:50%;width:5px;height:5px;border-radius:50%;background:currentColor;pointer-events:none'), angle = i / n * 6.283, far = 14 + (i * 7) % 13;
      el.append(drop);
      animate([[drop, [at('none', 1), at(`translate(${far * 2 * Math.cos(angle)}px,${far * Math.sin(angle)}px)`, 0)]]], { duration: 330, easing: OUT }).done.then(() => drop.remove());
    }
    if (kin) {
      const ring = make('position:absolute;left:26px;top:calc(50% - 20px);width:40px;height:40px;border:2px solid currentColor;border-radius:50%;pointer-events:none');
      el.append(ring);
      animate([[ring, [at('scale(.6)', 0.5), at('scale(1.8)', 0)]]], { duration: 700, easing: OUT }).done.then(() => ring.remove());
    }
  };
  const leave = () => { if (gone()) return; if (el.matches(':hover') && matchMedia('(hover: hover)').matches) { later(400, leave); return; } animate([[el, [at('', 1), at('', 0)]]], { duration: still ? 1 : 160, easing: IN, fill: 'both' }).done.then(mine.stop); };
  // Taken away before the press reaches the slot, which then lets neither this press nor a second half of it go on to what lay below.
  el.addEventListener('click', () => mine.stop());
  name.textContent = fmt.name(tierAfter);
  const enter = () => {
    home.append(el);
    mine.came = performance.now();
    animate([[el, FADE]], { duration: 120, easing: 'linear' });
    if (still) { land(); return; }
    if (up) { animate([[seal, [at('scale(1.8) rotate(-14deg)', 0), at('scale(1) rotate(-6deg)', 1)]]], { duration: 120, delay: 150, easing: IN }); later(270, land); animate([[perks, FADE]], { duration: 160, delay: 450, easing: OUT }); } else land();
  };
  if (still) enter(); else later(300, enter);
  later(still ? 4500 : 4000, leave);
  return done;
}
const DOCKED = ['screen_port', 'screen_market', 'screen_guild_hall', 'screen_ledger'];
/** A stamp that was cut off before it landed plays again on the next port screen. @param {string} screenId */
export function fxScreen(screenId) {
  for (const el of layer?.children ?? []) if (/** @type {HTMLElement} */ (el).dataset.coin) el.remove();
  if (screenId === 'screen_title') { held = null; strip?.stop(); return; }
  if (strip && performance.now() - strip.came >= READ) strip.stop();
  if (strip && !strip.stamped && !DOCKED.includes(screenId)) { held = strip.event; strip.stop(); return; }
  if (held && DOCKED.includes(screenId)) { const event = held; held = null; tierStrip(event); }
}

export const fx = {
  /** @param {() => import('../core/types.js').Settings} getSettings @param {{off?: boolean}} [options] off = ?fx=0 */
  init(getSettings, options) {
    settings = getSettings;
    off = Boolean(options?.off);
    system = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    system?.addEventListener?.('change', settleFx);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', settleFx);
  },
  /** Effective reduced motion: setting, or the system when null. @returns {boolean} */ reduced,
  /** M20. @param {HTMLElement} el @param {number} value @param {number} ms @param {(n: number) => string} [format] */
  countTo,
  /** @param {HTMLElement} el @param {string} motionId 'M01'..'M33' @returns {{finish: () => void, cancel: () => void, done: Promise<void>}} */
  motion,
  /** One item of the queue. ui/notices.js keeps the order. @param {string} kind event type @param {object} payload the event @returns {Promise<void>} */
  celebrate(kind, payload) {
    const run = Object.hasOwn(PARTY, kind) ? PARTY[kind] : null;
    if (!run) return Promise.resolve();
    // With ?fx=0 the sound still comes, the pictures do not.
    if (off) { if (['contractCompleted', 'questStateChanged', 'trustChanged'].includes(kind)) say(payload); return Promise.resolve(); }
    try { return Promise.resolve(run(payload)); } catch (error) { console.error(error); return Promise.resolve(); }
  },
  /** @param {number | number[]} pattern AUDIO_DIRECTION section 7 */ vibrate,
};
