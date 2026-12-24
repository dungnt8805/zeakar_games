// Canvas scene of screen_battle. Stream 9. Timing: design/COMBAT_PRESENTATION.md. Owns no rules and no random numbers of the rules.
import { draw, scenery } from '../art/draw.js';
import { BOSS_ID } from '../core/ids.js';
import { SKILLS } from '../data/skills.js';
import { audio } from './audio.js';
import { ALARM, SAIL, SPLASH, saleSound } from './director.js';
import { fx } from './fx.js';

const INK = '#16233F', SHELL = '#F6FAF4', GOLD = '#F6B23C', WOOD = '#A8623A', COPPER = '#DE8E52', RED = '#D8402A';
/** Water line and gun in the units of each drawing (ASSET_LIST section 3). */
const SPOTS = { reed_skiff: [96, 118, 84], swallow_runner: [94, 122, 86], whale_barge: [99, 118, 82], reef_raider: [96, 104, 92], black_wave_cutter: [96, 118, 88], copper_star_enforcer: [96, 98, 83], black_wave_flagship: [146, 160, 122] };
/** x of the own ship, flight of a ball in ms, lean in degrees, pitch of the tap. */
const STANCE = { stance_close: [0.42, 200, 3, 1.2], stance_range: [0.25, 300, 0, 1], stance_withdraw: [0.17, 380, -2, 0.8] };
const SKILL_SOUND = {
  skill_volley: { rate: 0.75 }, skill_quick_patch: { rate: 1 }, skill_smoke_veil: { rate: 0.6, dur: 1.5, only: ['air'] },
  skill_golden_shot: { rate: 1.335, gain: 1.2 }, skill_borrow_wind: { rate: 0.85, dur: 1.4, only: ['air', 'rise'] },
};
export const LIMITS = Object.freeze({ bits: 80, balls: 6, numbers: 4 });
const { sin, cos, min, max, abs, PI, random } = Math;
const LINE = x => x, OUT = x => 1 - (1 - x) ** 4, IN = x => x ** 3, IN_OUT = x => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2), BACK = x => 1 + 2.56 * (x - 1) ** 3 + 1.56 * (x - 1) ** 2;
const spread = n => (random() - 0.5) * 2 * n;

/** Goods that really change hands at the end, for the crates of the last scene. leftBehind = units that found no room.
 * @typedef {{gained: {id: string, qty: number}[], lost: {id: string, qty: number}[], leftBehind: number}} Goods */
/** Also for the opening stance, which is no event. */
export const stanceSound = id => { audio.play('sfx_tap', [{ rate: STANCE[id][3], gain: 1.2 }]); };
let paid = false, thrown = /** @type {{goodId: string, qty: number}[]} */ ([]);
/** True once after the rout scene has played the coins; screen_result then stays quiet. */
export const takePaid = () => { const was = paid; paid = false; return was; };
/** Goods the player threw overboard in the last battle. After a reload the list is empty. */
export const takeThrown = () => { const was = thrown; thrown = []; return was; };

/**
 *   name = text of a skill; onReady = a drawing has loaded, draw again
 * @returns {{push: (events: object[], battle: import('../core/types.js').Battle, goods?: Goods) => void, frame: (dtMs: number, battle: import('../core/types.js').Battle, speed: 1 | 2) => void, resize: () => void, ended: () => Promise<void>, destroy: () => void, open: () => void, settle: () => void, skip: () => void, hull: () => {me: number, you: number}, stats: () => {bits: number, balls: number, numbers: number, trauma: number, busy: boolean, x: number, flying: string[]}}} */
export function createBattleScene(canvas, { phaseId, shipId, enemyId, reduced, name = _ => '', onReady }) {
  const g = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')), boss = enemyId === BOSS_ID, storm = phaseId === 'phase_storm';
  const { sky, band, disc, sea, deep } = scenery.phase[phaseId] ?? scenery.phase.phase_south_wind, css = getComputedStyle(canvas);
  const [TEXT, BAD, GOOD, EDGE, FONT] = ['text', 'bad', 'good', 'bg2', 'font'].map(k => css.getPropertyValue(`--${k}`));
  // T runs with the battle (twice as fast at 2x, still during a hit-stop), R with the player.
  let W = 360, H = 200, u = 1, dpr = 1, water = 136, T = 0, R = 0, pace = 1, frozen = 0, stoppedAt = -1e9, trauma = 0, flashes = [], calm = 1, quality = 0, frames = 0, spent = 0;
  let stance = 'stance_range', goldAt = 0, lastLand = 0, over = 0, gone = false, last = /** @type {any} */ (null), finish = () => {};
  const done = new Promise((/** @type {(value?: any) => void} */ resolve) => { finish = resolve; }), backdrop = document.createElement('canvas');
  const play = (id, steps, soft = 1) => { audio.play(id, steps.map(s => ({ ...s, gain: (s.gain ?? 1) * soft }))); };
  const shotGain = () => (pace > 1 ? 0.8 : 1);

  const loaded = (text, w, h) => { const img = new Image(w, h); img.onload = () => { if (!gone) onReady?.(); }; img.src = `data:image/svg+xml,${encodeURIComponent(text.replace('<svg ', `<svg width="${w}" height="${h}" `))}`; return img; };
  const art = {}, pic = (kind, id) => (art[kind + id] ??= loaded(kind === 'icon' ? draw.icon(id).replace('currentColor', INK).replace('none', GOLD).replace(' width="24" height="24"', '') : draw[kind](id), 64, kind === 'ship' ? 48 : 64));
  const vessel = (id, x, flip) => {
    const big = id === BOSS_ID, w = big ? 240 : 160, h = big ? 180 : 120;
    return { id, x, flip, w, h, spot: SPOTS[id] ?? SPOTS.reed_skiff, k: (big ? 138 : 92) / w, img: loaded(draw.ship(id, storm), w * 2, h * 2), tint: /** @type {any} */ (null), tilt: 0, sail: 1, hoist: 1, push: 0, lift: 0, sink: 2, gun: 0, alpha: 1, flash: 0, edge: 0, hull: 0, wait: 0, reload: 25, was: 0 };
  };
  const me = vessel(shipId, STANCE.stance_range[0], 1), you = vessel(enemyId, 0.76, -1), all = { smoke: 0, wind: 0, gather: 0, plank: 0, plates: 0, flag: 0, wave: 0, white: 0, mist: 0, tow: 0 };
  let goods = /** @type {Goods} */ ({ gained: [], lost: [], leftBehind: 0 }), mode = 'normal', span = 1, fume = false;

  // Tweens and timers share the clock T. A new tween of the same value starts from where it is (N1).
  let tweens = /** @type {any[]} */ ([]), timers = /** @type {any[]} */ ([]), balls = /** @type {any[]} */ ([]), flyers = /** @type {any[]} */ ([]), numbers = /** @type {any[]} */ ([]);
  const at = (ms, run) => { if (ms > 0) timers.push({ t: T + ms, run }); else run(); };
  const to = (o, next, ms, ease = OUT) => {
    for (const [k, value] of Object.entries(next)) {
      tweens = tweens.filter(w => w.o !== o || w.k !== k);
      if (ms > 0 && !reduced()) tweens.push({ o, k, from: o[k], value, t: T, ms, ease }); else o[k] = value;
    }
  };
  const nudge = (o, k, value, up, down, ease) => { to(o, { [k]: value }, up); at(up, () => to(o, { [k]: 0 }, down, ease)); };
  const X = s => s.x * W, middle = /** @type {(s: any) => [number, number]} */ (s => [X(s), water - 14 * u]), muzzle = ({ spot, w, k, flip, x }) => [x * W + (spot[1] - w / 2) * k * u * flip, water + (spot[2] - spot[0]) * k * u];

  /** Particles from a fixed pool. kind: 0 round, 1 chip, 2 streak. */
  const bits = Array.from({ length: LIMITS.bits }, () => ({ life: 0, full: 1, x: 0, y: 0, vx: 0, vy: 0, fall: 0, r: 1, kind: 0, col: '' }));
  const burst = (n, make) => { for (let i = reduced() ? 0 : quality ? Math.ceil(n / 2) : n; i > 0; i--) { const b = bits.find(p => p.life <= 0); if (b) { Object.assign(b, { fall: 0, kind: 0, col: SHELL }, make(i)); b.full = b.life; } } };
  const puff = (x, y, n, r = 5, life = 500, col = SHELL) => burst(n, () => ({ x: x + spread(6), y: y + spread(4), vx: spread(18), vy: -14 - random() * 16, life, r, col }));
  const chips = (x, y, n, col = WOOD) => burst(n, () => { const a = -PI * random(), v = 60 + random() * 80; return { x, y, vx: cos(a) * v, vy: sin(a) * v, life: 450, r: 2.5, col, fall: 320, kind: 1 }; });
  const splash = (x, high) => burst(5, () => ({ x: x + spread(5), y: water, vx: spread(16), vy: -high * (4 + random() * 3), life: 260, r: 3, fall: high * 50 }));
  const silk = () => burst(12, i => ({ x: W * random(), y: -30 * random(), vx: spread(12), vy: H * 0.7 / u, life: 1200, r: 5, col: [RED, GOLD, SHELL][i % 3], kind: 1 }));
  /** A drawing that sails in an arc to its place, where it floats for a while. */
  const fly = (kind, id, [x0, y0], [x1, y1], delay, ms, { arc = 20, float = 0, ease = LINE, px = 18 } = {}) => {
    const still = reduced();
    if (flyers.length < 12 && (float || !still)) flyers.push({ kind, id, x0, y0, x1, y1, t: T + (still ? 0 : delay), ms: still ? 1 : ms, arc, float, ease, px });
  };
  const coins = (n, from, target, delay) => { for (let i = 0; i < n; i++) fly('icon', 'ico_tide_coin', from, target, delay + 50 * i, 300, { arc: 30, px: 12 }); };

  function number(side, value, sign, px = 18, hold = 600) {
    const old = numbers.find(n => n.side === side && n.sign === sign && R - n.born < 250);
    if (old) { old.value += value; old.born = R; old.px = max(old.px, px); return; }
    if (numbers.length >= LIMITS.numbers) numbers.shift();
    numbers.push({ side, value, sign, px, hold: reduced() ? 700 : hold, born: R });
  }
  const freeze = ms => { if (reduced() || pace > 1 || (R >= frozen && R - stoppedAt < 500)) return; stoppedAt = R; frozen = max(frozen, R + ms); };
  const shake = n => { if (!reduced() && quality < 3) trauma = min(0.8, trauma + n); };
  /** Shown hull = the true one plus what is still in the air. It only rises when a repair lands. */
  const settle = (s, up = false) => {
    if (!last) return;
    const [now, full] = s === me ? [last.hull, last.hullMax] : [last.eHull, last.eHullMax], target = max(0, min(now + s.wait, full));
    s.hull = up ? target : min(s.hull, target);
  };

  function hit(s, dmg, { heavy, gold, volley, shown }) {
    s.wait -= dmg;
    settle(s);
    const mine = s === me, soft = volley && !shown, big = heavy || gold, deepCut = mine && (heavy || dmg >= last.hullMax * 0.1);
    play('sfx_hit', [mine ? { rate: 0.85, gain: 1 } : { rate: 1.25, gain: soft ? 0.5 : 0.7 }], shotGain());
    chips(...middle(s), soft ? 3 : gold ? 14 : heavy ? 12 : 6);
    if (soft) return;
    number(s, shown, '-', gold ? 26 : heavy ? 24 : volley ? 22 : 18, gold ? 900 : 600);
    if (deepCut) fx.vibrate(20);
    if (reduced()) { s.edge = T + (big ? 300 : 200); return; }
    freeze(big ? 70 : volley ? 60 : mine ? 50 : 40);
    shake(gold ? 0.6 : deepCut ? 0.55 : mine ? 0.35 : 0.2);
    flashes = flashes.filter(t => R - t < 1000);
    if (flashes.length < 2) { flashes.push(R); s.flash = T + 70; }
    nudge(s, 'push', mine ? -5 : 5, 60, 220, BACK);
    if (gold) balls.push({ ring: s, t: T, ms: 300 });
  }

  function shot({ from, hit: hits, dmg, heavy, skill }) {
    const mine = from === 'player', a = mine ? me : you, b = mine ? you : me, gold = skill === 'skill_golden_shot', volley = skill === 'skill_volley', still = reduced(), big = gold || heavy;
    const F = STANCE[stance][1] * (gold ? 0.75 : 1), start = gold && !still ? 200 : 0, ms = still ? (big ? 160 : 120) : F, n = volley ? 3 : 1, side = mine ? -1 : 1;
    b.wait += dmg;
    lastLand = max(lastLand, T + start + ms + (n - 1) * 120);
    if (gold) goldAt = T + start + ms;
    at(start, () => play('sfx_cannon', volley ? [{ rate: 1.05, gain: 0.6 }, { at: 120, rate: 1, gain: 0.6 }, { at: 240, rate: 0.95, gain: 0.75 }]
      : [gold ? { rate: 0.9, gain: 1 } : mine ? { rate: 1.05, gain: 0.7 } : heavy ? { rate: 0.65, gain: 0.85 } : { rate: boss ? 0.75 : 0.85, gain: 0.55 }], shotGain()));
    for (let i = 0; i < n; i++) at(start + i * 120, () => {
      const third = Math.floor(dmg / 3), end = i === n - 1, away = (16 + (volley ? i * 12 : 0)) * side;
      const land = () => {
        if (hits) { hit(b, !volley ? dmg : end ? dmg - 2 * third : third, { heavy, gold, volley, shown: end ? dmg : 0 }); return; }
        if (!mine && all.smoke) puff(X(me) + 30 * u, water - 20 * u, 3, 7, 240);
        splash(X(b) + away * u, heavy ? 32 : 18);
        if (end) play('sfx_dock', [{ rate: 1.4, gain: 0.35, dur: 0.5, only: ['splash'] }]);
      };
      if (balls.length >= LIMITS.balls) { land(); return; }
      const [x, y] = muzzle(a);
      balls.push({ b, x: x + (volley ? 14 - i * 14 : 0) * u, y, t: T, ms, arc: gold ? 4 : 18 + F / 12, r: big ? 5.5 : 3.5, tail: gold ? 40 : heavy ? 26 : 14, col: gold ? GOLD : INK, away: hits ? 0 : away, still: still && (big ? 4 : 1.5), land });
      if (still) return;
      if (mine) shake(0.12);
      nudge(a, 'push', (heavy ? -8 : -4) * a.flip, 50, 180);
      puff(x, y, 4);
      if (heavy && stance === 'stance_withdraw') at(F - 120, () => splash(X(me) + 26 * u, 24));
    });
  }

  function setStance(id) {
    const moves = [stance, id], ms = moves.includes('stance_withdraw') ? (moves.includes('stance_close') ? 520 : 360) : 420, [x, , lean] = STANCE[id], dir = Math.sign(x - me.x), here = () => stance === id;
    stance = id;
    to(me, { x }, ms, IN_OUT);
    to(me, { flip: id === 'stance_withdraw' ? -1 : 1, sail: id === 'stance_close' ? 1.08 : 1 }, 160, IN_OUT);
    if (reduced()) { me.tilt = lean; me.alpha = 0.3; at(120, () => { me.alpha = 1; }); return; }
    to(me, { tilt: 4 * dir }, ms / 2);
    at(ms / 2, () => { if (here()) to(me, { tilt: lean }, ms / 2); });
    at(ms, () => { if (here()) splash(X(me) + 40 * u * me.flip, 10); });
  }
  /** Opening (COMBAT_PRESENTATION 9): it runs beside the first ticks and holds nothing back. The flagship's name lies lower, clear of its flag. */
  const BERTH = you.x, OUTSIDE = 0.94;
  let opening = false;
  function endOpening() {
    if (!opening) return;
    opening = false;
    numbers = numbers.filter(n => !n.opening);
    to(you, { x: BERTH }, 0);
    to(all, { wave: 0 }, 0);
  }
  function open() {
    opening = true;
    numbers.push({ side: you, label: name(enemyId), px: 15, hold: 900, born: R, opening: true });
    at(900, () => { opening = false; });
    if (!boss) return;
    play(ALARM.id, ALARM.steps);
    if (reduced()) return;
    to(you, { x: BERTH }, 700, OUT);
    to(all, { wave: 1 }, 700, LINE);
  }
  const roar = () => play('sfx_skill', [{ rate: 0.55, gain: 0.8, only: ['air'] }]);
  const HEAR = {
    shot,
    stance({ id }) { play('sfx_tap', [{ rate: STANCE[id][3], gain: 1.2 }]); setStance(id); },
    skill({ id, healed }) {
      play('sfx_skill', [SKILL_SOUND[id]]);
      numbers = numbers.filter(n => !n.label);
      numbers.push({ side: me, label: name(id), px: 13, hold: 700, born: R });
      if (id === 'skill_volley') nudge(me, 'gun', 3, 100, 300);
      if (id === 'skill_golden_shot') { all.gather = 1; to(all, { gather: 0 }, 200, IN); }
      if (id === 'skill_smoke_veil') { to(all, { smoke: 1 }, 400); puff(X(me) + 30 * u, water - 16 * u, 12, 9); }
      if (id === 'skill_borrow_wind') {
        burst(10, () => ({ x: W * random() * 0.4, y: water - 100 * u * random(), vx: 320, vy: 0, life: 500, r: 1.5, kind: 2 }));
        at(120, () => { to(me, { sail: 1.12 }, 200, BACK); nudge(me, 'lift', 3, 150, 150); to(all, { wind: 1 }, 300); });
      }
      if (id !== 'skill_quick_patch') return;
      me.wait -= healed;
      to(all, { plank: 1 }, 270, IN);
      at(270, () => { me.wait += healed; settle(me, true); number(me, healed, '+'); if (healed) burst(5, () => ({ x: X(me) + spread(24), y: water - 10 * u, vx: 0, vy: -32, life: 500, r: 2.5, col: GOLD })); });
      at(900, () => to(all, { plank: 0 }, 200));
    },
    mode(e) {
      // A golden shot that breaks a heavy shot is seen to land first.
      at(goldAt - T, () => {
        if (over) return;
        mode = e.mode;
        span = e.ticks;
        to(you, { tilt: { charging: -3, exposed: 6 }[mode] ?? 0, sail: mode === 'exposed' ? 0.5 : 1, gun: mode === 'charging' ? 5 : 0 }, 200);
        if (mode === 'charging') play('sfx_cast_off', [{ rate: 0.75, gain: 0.7, only: ['bell1', 'bell2'] }]);
        if (mode === 'exposed') { if (goldAt) chips(...muzzle(you), 6, GOLD); puff(X(you), water - 40 * u, 3, 7, 700); }
        if (enemyId === 'copper_star_enforcer') to(all, { plates: mode === 'exposed' ? 1 : 0 }, 200);
        goldAt = 0;
      });
    },
    rage() { roar(); fume = true; to(you, { sail: 1.12 }, 150); at(150, () => to(you, { sail: 1 }, 150)); },
    phase2() { roar(); to(all, { flag: 1 }, 500); calm = 1.2; },
    jettison({ units, items }) {
      thrown = items;
      play(SPLASH.id, SPLASH.steps);
      const { goodId } = items.reduce((a, b) => (b.qty > a.qty ? b : a)), x = X(me);
      for (let i = 0; i < min(4, max(1, Math.ceil(units / 4))); i++) { const x1 = x + (26 + 13 * i) * u; fly('good', goodId, middle(me), [x1, water + 6 * u], 80 * i, 300, { float: 960 }); at(80 * i + 300, () => splash(x1, 12)); }
    },
    end: e => close(e.outcome),
  };

  /** One scene per ending, returns its length in ms. Time 0 is when the last ball has landed (COMBAT_PRESENTATION 10, 11). gone x keeps a leaving ship in the still picture. */
  const out = (x, still) => (reduced() ? still : x);
  const ENDINGS = {
    win() {
      freeze(70);
      shake(0.5);
      at(70, () => { to(you, { hoist: 0.3, tilt: 8 }, 530); to(all, boss ? { flag: -1 } : { white: 1 }, 530); puff(X(you), water - 30 * u, 5, 7, 800); });
      at(250, () => { play('sfx_win', [{ gain: 0.9 }]); fx.vibrate([20, 220, 30]); });
      if (boss) { at(900, silk); return 2200; }
      coins(5, middle(you), middle(me), 400);
      // One crate per unit, at most four in all; what found no room stays on the water. The event does not name goods of which nothing fitted, so those are plain crates.
      const won = goods.gained.flatMap(({ id, qty }) => Array(qty).fill(id)), rest = Math.min(2, goods.leftBehind), here = won.slice(0, 4 - rest), [x, y] = middle(me);
      here.forEach((id, i) => fly('good', id, middle(you), [x + out(0, (i * 18 - 27) * u), y], 400 + 90 * i, 420, { ease: IN_OUT, float: out(0, 2000) }));
      for (let i = 0; i < rest; i++) fly(won.length ? 'good' : 'icon', won[0] ?? 'ico_hold', middle(you), [X(you) - (34 + 20 * i) * u, water + 6 * u], 400 + 90 * (here.length + i), 420, { float: 2000 });
      return 1200;
    },
    rout() {
      const spot = /** @type {[number, number]} */ ([W * 0.55, water]);
      to(you, { flip: 1 }, 200, IN_OUT);
      at(150, () => play('sfx_win', [{ gain: 0.6, only: ['drum1', 'drum2', 'low'] }]));
      at(200, () => to(you, { x: out(1.3, 0.9) }, 600, IN));
      fly('icon', 'ico_tide_coin', middle(you), spot, 200, 400, { arc: 24, float: out(1, 2000), px: 26 });
      at(600, () => fly('icon', 'ico_tide_coin', spot, middle(me), 0, 300, { ease: IN_OUT, px: 26 }));
      at(900, () => { coins(3, middle(me), [X(me), water - 34 * u], 0); const { id, steps } = saleSound('good'); play(id, steps); paid = true; });
      return 1200;
    },
    escape() { play(SAIL.id, SAIL.steps); to(me, { flip: -1 }, 160); to(me, { x: out(-0.25, 0.12) }, 650, IN); to(you, { k: you.k * out(0.8, 0.6) }, 650); return 850; },
    timeout() {
      for (const s of [me, you]) to(s, { sail: 0.6, gun: 0, tilt: 0 }, 300);
      at(200, () => play(SAIL.id, SAIL.steps, 0.7));
      at(300, () => { to(me, { x: 0.1 }, 700, IN_OUT); to(you, { x: 0.9 }, 700, IN_OUT); to(all, { mist: 1 }, 700); });
      return 1100;
    },
    lose() {
      play('sfx_lose', [{ gain: 0.75 }]);
      to(me, { hoist: 0.25, tilt: 5, x: max(me.x, 0.42) }, 600);
      if (boss) at(200, () => to(you, { flip: 1 }, 300));
      const [, y] = middle(you), enemyX = out(X(you), 0.88 * W);
      goods.lost.toSorted((a, b) => b.qty - a.qty).slice(0, 3).forEach(({ id }, i) => fly('good', id, middle(me), [enemyX - out(0, (30 - i * 18) * u), y], 200 + 90 * i, 320, { ease: IN_OUT, float: out(0, 2000) }));
      at(500, () => to(you, { x: out(1.3, 0.88) }, 500, IN));
      at(600, () => { to(all, { tow: 1 }, 400); fx.vibrate(60); });
      at(1200, () => to(me, { x: 0.34 }, 400, IN_OUT));
      return 1600;
    },
  };
  function close(outcome) {
    if (over || !Object.hasOwn(ENDINGS, outcome)) return;
    endOpening();
    over = R || 1;
    to(all, { smoke: 0, wind: 0, plank: 0, plates: 0 }, 150);
    at(min(650, lastLand - T), () => {
      const ms = ENDINGS[outcome](), still = reduced();
      // The standing picture is complete within a second and is then held long enough to be read.
      if (still) canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], 120);
      at(still ? (boss ? 1200 : 900) + 300 : ms, finish);
    });
  }

  // Drawing
  /** Polygon from flat coordinates, or a line when it has no fill. */
  const shape = (c, pts, fill, stroke, width = 2) => {
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    if (fill) { c.closePath(); c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  };
  const box = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
  const dot = (c, x, y, r, col, alpha = 1, ry = r) => { c.globalAlpha = max(0, alpha); c.fillStyle = col; c.beginPath(); c.ellipse(x, y, max(0, r), max(0, ry), 0, 0, 7); c.fill(); c.globalAlpha = 1; };
  const ring = (x, y, r, share, width, col, dash = []) => { g.strokeStyle = col; g.lineWidth = width * u; g.setLineDash(dash); g.beginPath(); g.arc(x, y, r * u, -PI / 2, -PI / 2 + 2 * PI * share); g.stroke(); g.setLineDash([]); };
  const image = (kind, id, x, y, px, alpha = 1, high = 1) => { const img = pic(kind, id); if (!img.naturalWidth || alpha <= 0) return; g.globalAlpha = min(1, alpha); g.drawImage(img, x - px / 2, y - px * high / 2, px, px * high); g.globalAlpha = 1; };

  function resize() {
    W = canvas.clientWidth || W;
    H = canvas.clientHeight || H;
    u = min(2, max(0.75, min(W / 360, H / 200)));
    dpr = quality > 1 ? 1 : min(devicePixelRatio || 1, 2);
    water = H * 0.68;
    for (const b of bits) b.life = 0;
    for (const c of [canvas, backdrop]) { c.width = W * dpr; c.height = H * dpr; }
    const c = /** @type {CanvasRenderingContext2D} */ (backdrop.getContext('2d')), x = W * 0.55;
    c.scale(dpr, dpr);
    shape(c, box(0, 0, W, H), sky);
    dot(c, x, water - 62 * u, 20 * u, disc);
    for (let i = 0; i < 3; i++) shape(c, box(x - (34 - i * 9) * u, water - (70 - i * 10) * u, 60 * u, 3 * u), band);
    shape(c, box(0, water - 26 * u, W, 40 * u), band);
    for (let i = 0; i < 6; i++) { dot(c, W * (0.05 + i * 0.2), water - 28 * u, (34 + (i % 3) * 12) * u, band, 1, (8 + (i % 2) * 6) * u); if (storm) dot(c, W * i / 5, 0, 60 * u, deep, 1, 16 * u); }
  }
  function wave(y, high, col, speed) {
    const pts = [0, H];
    for (let x = 0; x <= W + 12; x += 12) pts.push(x, y + sin(x / (26 * u) + (reduced() ? 0 : T / speed)) * high * u * calm);
    shape(g, [...pts, W + 12, H], col);
  }
  /** The ship in one colour, for the flash and the outline of a hit. */
  function tintOf(s) {
    if (s.tint || !s.img.naturalWidth) return s.tint;
    s.tint = Object.assign(document.createElement('canvas'), { width: s.w, height: s.h });
    const c = s.tint.getContext('2d');
    c.drawImage(s.img, 0, 0, s.w, s.h);
    c.globalCompositeOperation = 'source-in';
    shape(c, box(0, 0, s.w, s.h), TEXT);
    return s.tint;
  }
  function sail(s, full) {
    const mine = s === me, still = reduced(), weak = full > 0 && s.hull < full * 0.35, { w, h, k, spot, img } = s, [line, gx, gy] = spot;
    const y = water + ((still ? 0 : sin(T * 2 * PI / (mine ? 2000 + 1400 * (last?.load ?? 0) : 2400) + (mine ? 0 : 1)) * 2 * calm) + s.sink - s.lift) * u;
    g.save();
    g.translate(X(s) + s.push * u, y);
    g.scale(s.flip * k * u, k * u);
    g.rotate(s.tilt * PI / 180);
    // Sails are the upper part of the drawing: they fill and sag around the mast and drop onto the hull.
    const part = (from, dx = 0, dy = 0) => {
      const cut = h * 0.6, f = (from.naturalWidth || from.width) / w;
      g.drawImage(from, 0, 0, w * f, cut * f, dx - w / 2 * s.sail, dy - line + cut * (1 - s.hoist), w * s.sail, cut * s.hoist + 0.5);
      g.drawImage(from, 0, cut * f, w * f, (h - cut) * f, dx - w / 2, dy - line + cut, w, h - cut);
    };
    const tint = tintOf(s);
    if (s.gun > 0) shape(g, box(gx - w / 2, gy - line - 3, 4 + s.gun / k, 6), INK);
    g.globalAlpha = s.alpha;
    if (tint && T < s.edge) for (const d of [-4, 4]) { part(tint, d); part(tint, 0, d); }
    if (img.naturalWidth) part(img);
    if (tint && T < s.flash) { g.globalAlpha = 0.45; part(tint); }
    g.globalAlpha = 1;
    if (weak) shape(g, [-14, -14, -6, -5, -12, 0, -3, 9], '', INK, 3);
    if (mine && all.plank) for (const i of [0, 1]) shape(g, box(-26 + 24 * i, -10 + 8 * i - 24 * (1 - all.plank), 28, 8), WOOD, INK);
    if (!mine && all.plates) for (let i = 0; i < 4; i++) shape(g, box(-46 + 24 * i, -20 - 14 * all.plates * (1 + i % 2), 12, 12), COPPER, INK);
    g.restore();
    const smoke = (n, col) => { for (let i = 0; i < n; i++) { const p = still ? 0.4 + i * 0.2 : (T / 1400 + i / n) % 1; dot(g, X(s) - (10 + 22 * p) * s.flip * u, y - (24 + 30 * p) * u, (3 + 5 * p) * u, col, 0.6 * (1 - p)); } };
    if (weak) smoke(2, storm ? SHELL : deep);
    if (!mine && fume) smoke(3, INK);
  }

  /** What only means something while the battle runs: distance, wakes, loading, the enemy's intent, time left of an effect. */
  function signs(b) {
    const x = X(me), ex = X(you), still = reduced(), wake = 60 + (b.escape < 50 ? 0 : 40) + 40 * all.wind;
    if (stance === 'stance_range') { g.setLineDash([5, 6]); shape(g, [x + 48 * u, water + 8 * u, ex - 48 * u, water + 8 * u], '', SHELL); g.setLineDash([]); }
    if (stance === 'stance_withdraw') for (const i of [0, 1]) shape(g, [x + (34 + 4 * i) * u, water + (8 + 5 * i) * u, x + (34 + wake - 12 * i) * u, water + (11 + 5 * i) * u], '', SHELL, 2 * u);
    if (stance === 'stance_close') for (let i = 0; i < 3; i++) { g.lineWidth = 2 * u; g.strokeStyle = SHELL; g.beginPath(); g.arc((x + ex) / 2, water + (12 + i * 5) * u, (6 + i * 5) * u, PI * 1.15, PI * 1.85); g.stroke(); }
    for (const [s, left] of [[me, b.shotIn], [you, b.mode === 'normal' && b.eShotIn]]) if (left !== false) { ring(X(s), water + 30 * u, 7, 1, 1, SHELL); ring(X(s), water + 30 * u, 7, min(1, 1 - max(0, left) / s.reload), 2.5, storm ? GOLD : INK); }
    if (mode === 'charging') { const [mx, my] = muzzle(you); ring(mx, my, 15, 1, 1, SHELL); ring(mx, my, 15, 1 - max(0, b.modeLeft) / span, b.modeLeft <= 6 ? 6 : 3, RED); }
    if (mode === 'exposed') { g.save(); g.translate(ex, water - 22 * u); if (!still) g.rotate(T / 1500); ring(0, 0, boss ? 62 : 48, 1, 2.5, SHELL, [9, 9]); g.restore(); }
    for (const [left, id] of [[b.smokeLeft, 'skill_smoke_veil'], [b.windLeft, 'skill_borrow_wind']]) if (left > 0) { shape(g, box(x - 21 * u, water + 42 * u, 42 * u, 5 * u), INK); shape(g, box(x - 20 * u, water + 43 * u, 40 * u * max(0, left) / SKILLS[id].duration, 3 * u), GOLD); }
  }

  function paint(b) {
    const still = reduced(), x = X(me), ex = X(you), off = 6 * trauma * trauma, top = water - (boss ? 78 : 60) * u;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.drawImage(backdrop, 0, 0, W, H);
    if (off) g.translate(off * sin(R * 0.0691), off * sin(R * 0.088 + 1));
    wave(water - 4 * u, 3, band, 900);
    sail(you, b?.eHullMax);
    sail(me, b?.hullMax);
    if (boss) {
      // Waved once as the flagship comes in.
      g.save();
      g.translate(ex - 14 * u, top + (all.flag < 0 ? -30 : 0) * all.flag * u);
      g.rotate(0.5 * sin(all.wave * 4 * PI) * (1 - all.wave));
      image('badge', 'black_wave_band', 0, 0, (18 + 14 * sin(all.wave * PI)) * u, 1 + all.flag);
      g.restore();
      image('badge', 'black_wave_band', ex + 22 * u, top + (26 - 20 * all.flag) * u, 18 * u, all.flag);
    }
    if (all.white) { const y = water - (30 + 26 * all.white) * u; shape(g, [ex, y, ex, water - 20 * u], '', INK); shape(g, box(ex, y, 22 * u, 14 * u), SHELL, INK); }
    if (all.tow) {
      const tx = -30 * u + (x - 52 * u) * all.tow, y = water - 12 * u;
      shape(g, [tx + 16 * u, water, (tx + x) / 2, water + 4 * u, x - 36 * u, water - 4 * u], '', WOOD, 2 * u);
      image('ship', 'reed_skiff', tx, y, 46 * u, 1, 0.75);
      dot(g, tx - 18 * u, y - 16 * u, 6 * u, INK);
      dot(g, tx - 18 * u, y - 16 * u, 4.5 * u, GOLD);
    }
    wave(water + 5 * u, 2.5, sea, -700); // hides what is below the water line
    wave(water + 22 * u, 3, deep, 1100);
    if (b?.stance && !over) signs(b);
    if (all.smoke) for (let i = 0; i < 12; i++) dot(g, x + (22 + (i % 4) * 11 + (still ? 0 : T * 0.006 % 8)) * u, water - (4 + (i % 3) * 14 + (i % 2) * 6) * u, (12 + i % 3 * 3) * u * (0.4 + 0.6 * all.smoke), SHELL, 0.35 * all.smoke);
    if (all.wind) for (let i = 0; i < 4; i++) { const f = me.flip * u, wx = x - (70 - 50 * (still ? 0.5 : (T / 700 + i * 0.27) % 1)) * f, y = water - (14 + i * 13) * u; g.globalAlpha = all.wind; shape(g, [wx, y, wx + 18 * f, y, wx + 12 * f, y - 4 * u], '', SHELL, 2 * u); g.globalAlpha = 1; }
    if (all.gather > 0) for (let i = 0; i < 8; i++) { const [mx, my] = muzzle(me), r = 26 * all.gather * u; dot(g, mx + cos(i * PI / 4) * r, my + sin(i * PI / 4) * r, 2.5 * u, GOLD); }
    if (all.mist) for (let i = 0; i < 5; i++) dot(g, W * (0.5 + (i - 2) * 0.09 * all.mist), water - (30 + (i % 2) * 14) * u, W * 0.14 * all.mist, SHELL, 0.6, 11 * u);
    for (const f of flyers) if (T >= f.t) {
      const p = min(1, (T - f.t) / f.ms), q = f.ease(p), after = max(0, T - f.t - f.ms);
      image(f.kind, f.id, f.x0 + (f.x1 - f.x0) * q + after * 0.02 * u, f.y0 + (f.y1 - f.y0) * q - f.arc * u * 4 * p * (1 - p), f.px * u, f.float ? 1 - after / f.float : 1);
    }
    for (const c of balls) {
      const p = min(1, (T - c.t) / c.ms);
      if (c.ring) { g.globalAlpha = 1 - p; ring(...middle(c.ring), 40 * (0.3 + 1.3 * OUT(p)), 1, 3, GOLD); g.globalAlpha = 1; continue; }
      const x1 = X(c.b) + c.away * u, y1 = c.away ? water : water - 14 * u, spot = q => [c.x + (x1 - c.x) * q, c.y + (y1 - c.y) * q - c.arc * u * 4 * q * (1 - q)], col = c.col === INK ? SHELL : GOLD;
      g.globalAlpha = 0.6 * (c.still ? 1 - p : 1);
      shape(g, c.still ? [c.x, c.y, x1, y1] : [...spot(max(0, p - c.tail * u / abs(x1 - c.x || 1))), ...spot(p)], '', col, (c.still || c.r) * u);
      g.globalAlpha = 1;
      if (c.still) continue;
      if (T - c.t < 90) shape(g, Array.from({ length: 20 }, (_, i) => (i % 2 ? c.y + sin((i - 1) * PI / 10) * 14 * u * (i % 4 === 1 ? 1 : 0.4) : c.x + cos(i * PI / 10) * 14 * u * (i % 4 ? 0.4 : 1))), GOLD);
      dot(g, ...spot(p), (c.r + 1.5) * u, SHELL);
      dot(g, ...spot(p), c.r * u, c.col);
    }
    for (const p of bits) if (p.life > 0) {
      const a = p.life / p.full;
      if (!p.kind) { dot(g, p.x, p.y, p.r * (1.6 - a * 0.8) * u, p.col, a * 0.85); continue; }
      g.globalAlpha = min(1, a * 2);
      shape(g, p.kind > 1 ? box(p.x, p.y, 34 * u, p.r) : box(p.x, p.y, 2 * p.r * u * abs(cos(a * 9)), p.r * u * 1.4), p.col);
      g.globalAlpha = 1;
    }
    for (const n of numbers) {
      const age = R - n.born, minus = n.sign === '-', pair = !n.label && numbers.some(m => m !== n && !m.label && m.side === n.side), y = n.opening && boss ? 34 : n.label ? 84 : 40 + (still ? 0 : 22 * OUT(min(1, age / 600)));
      const words = n.label ?? `${minus ? (n.side === me ? '\u2212' : '') : '+'}${n.value}`, nx = X(n.side) + (pair ? (minus ? -20 : 20) : 0);
      g.globalAlpha = max(0, min(1, (n.hold - age) / 200));
      g.font = `700 ${n.px}px ${FONT}`;
      g.textAlign = 'center';
      g.lineJoin = 'round';
      const wide = g.measureText(words).width / 2 + 4, tx = min(W - wide, max(wide, nx));
      g.lineWidth = 3;
      g.strokeStyle = EDGE;
      // Never under the names and bars at the top.
      const ty = max(n.label ? 92 : 0, water - y * u);
      g.strokeText(words, tx, ty);
      g.fillStyle = n.label || (minus && n.side === you) ? TEXT : minus ? BAD : GOOD;
      g.fillText(words, tx, ty);
      g.globalAlpha = 1;
    }
  }

  function advance(ms) {
    T += ms;
    for (const w of tweens) { const p = min(1, (T - w.t) / w.ms); w.o[w.k] = p < 1 ? w.from + (w.value - w.from) * w.ease(p) : w.value; w.done = p >= 1; }
    tweens = tweens.filter(w => !w.done);
    for (const b of bits) if (b.life > 0) { const s = ms / 1000; b.life -= ms; b.vy += b.fall * s; b.x += b.vx * s * u; b.y += b.vy * s * u; }
    const landed = balls.filter(c => T - c.t >= c.ms), due = timers.filter(t => t.t <= T).sort((a, b) => a.t - b.t);
    balls = balls.filter(c => T - c.t < c.ms);
    timers = timers.filter(t => t.t > T);
    flyers = flyers.filter(f => T - f.t < f.ms + f.float);
    for (const c of landed) c.land?.();
    for (const t of due) t.run();
  }
  const know = battle => {
    if (!last) { me.hull = battle.hull; you.hull = battle.eHull; }
    last = battle;
  };

  thrown = [];
  if (boss && !reduced()) you.x = OUTSIDE;
  resize();
  return {
    push(events, battle, real) {
      if (real) goods = real;
      know(battle);
      if (battle.t < 1 && battle.stance && battle.stance !== stance) setStance(battle.stance);
      for (const e of events) if (Object.hasOwn(HEAR, e.type)) HEAR[e.type](e);
    },
    frame(dtMs, battle, speed) {
      if (gone) return;
      know(battle);
      pace = over ? 1 : speed;
      if (dtMs > 0 && dtMs < 200) { spent += dtMs; if (++frames === 60) { if (spent > 1200 && quality < 3 && ++quality === 2) resize(); frames = spent = 0; } }
      for (let left = min(500, dtMs); left > 0; left -= 25) {
        const step = min(25, left);
        R += step;
        trauma = max(0, trauma - 0.0018 * step);
        if (R >= frozen || pace > 1) advance(step * pace);
      }
      numbers = numbers.filter(n => R - n.born < n.hold);
      for (const [s, left] of /** @type {[typeof me, number][]} */ ([[me, battle.shotIn], [you, battle.eShotIn]])) { if (left > s.was) s.reload = left; s.was = left; }
      if (!over) {
        if (all.smoke === 1 && battle.smokeLeft <= 0) to(all, { smoke: 0 }, 350);
        if (all.wind === 1 && battle.windLeft <= 0) { to(all, { wind: 0 }, 240); to(me, { sail: 1 }, 240); }
        if (storm && dtMs) burst(1, () => ({ x: W * random() * 1.2, y: 0, vx: -60, vy: 420, life: 500, r: 1 }));
      }
      const sink = 2 + 12 * battle.load;
      if (abs(me.sink - sink) > 0.01 && !tweens.some(w => w.k === 'sink')) to(me, { sink }, T ? 400 : 0, BACK);
      for (const s of [me, you]) if (!s.wait) settle(s);
      paint(battle);
    },
    open, settle: endOpening, resize, ended: () => done,
    skip() { if (over && R - over > 250) finish(); },
    hull: () => ({ me: me.hull, you: you.hull }),
    stats: () => ({ bits: bits.filter(b => b.life > 0).length, balls: balls.length, numbers: numbers.length, trauma, busy: timers.length + tweens.length + balls.length > 0, x: me.x, flying: flyers.filter(f => f.id !== 'ico_tide_coin').map(f => f.id) }),
    destroy() { gone = true; tweens = []; timers = []; balls = []; flyers = []; numbers = []; trauma = 0; for (const b of bits) b.life = 0; finish(); },
  };
}
