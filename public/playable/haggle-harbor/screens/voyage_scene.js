// Canvas scene of screen_voyage and its three sounds. Stream 5. GAME_FEEL section 6, ART_DIRECTION sections 3, 4.
import { draw, scenery } from '../art/draw.js';
import { clamp } from '../core/round.js';
import { audio } from '../fx/audio.js';
import { holdUsed } from '../sys/cargo.js';
import { windByDay } from '../sys/routes.js';
import { shipStats } from '../sys/ship.js';
import { enemyAhead } from '../sys/voyage.js';

/** Plan of one leg in ms. castOffMs is 0 after an encounter; touchMs = the ship meets the pier; at() = share of the whole trip.
 * @param {import('../core/types.js').Voyage} voyage @param {boolean} reduced */
export function legPlan(voyage, reduced) {
  const { days, encounter: e } = voyage, launch = reduced ? 200 : 600, dockMs = reduced ? 200 : 500, from = e?.outcome ? e.day - 0.5 : 0;
  const whole = (reduced ? clamp(700 + 150 * days, 1000, 1800) : clamp(1800 + 300 * days, 2400, 4200)) - launch - dockMs, day = whole / days;
  const castOffMs = from ? 0 : launch, sailMs = from ? Math.max(700, (days - from) * day) : whole, totalMs = castOffMs + sailMs + dockMs;
  const sailed = ms => from + clamp((ms - castOffMs) / sailMs, 0, 1) * (days - from);
  return {
    totalMs, castOffMs, sailMs, dockMs, touchMs: totalMs - (reduced ? 200 : 180), meetAtMs: e && enemyAhead(voyage) ? castOffMs + (e.day - 0.5) * day : null,
    dayAt: ms => (ms < castOffMs ? 0 : Math.min(days, Math.floor(sailed(ms)) + 1)), at: ms => sailed(ms) / days,
  };
}
/** What the screen shows; the fee only right after casting off. @param {import('../core/types.js').State} state @param {import('../core/types.js').GameEvent[]} events */
export function voyageFacts(state, events) {
  const { fromPortId, toPortId, days } = /** @type {import('../core/types.js').Voyage} */ (state.voyage);
  return { upkeep: events.find(e => e.type === 'voyageStarted')?.upkeep ?? null, winds: windByDay(state.day, fromPortId, toPortId, days), used: holdUsed(state), hold: shipStats(state).hold };
}
/** Weight of the hold: px, degrees, ms, px, px, boxes. @param {number} used @param {number} hold */
export function loadLook(used, hold) {
  const load = hold > 0 ? clamp(used / hold, 0, 1) : 0;
  return { load, sink: 2 + 12 * load, tilt: (16 - 10 * load) / 5, period: 2000 + 1400 * load, wake: 24 + 44 * load, thick: 2 + 3 * load, crates: Math.ceil(4 * load) };
}

const INK = '#16233F', SHELL = '#F6FAF4', WOOD = '#A8623A', TURN = Math.PI * 2;
/** Angle, px/s and number of wind marks, px/s of the sea, fullness of the sails. */
const WIND = { fair: [0, 220, 10, 130, 1], cross: [Math.PI / 3, 150, 8, 95, 0.7], head: [Math.PI, 220, 10, 60, 0.45] };
/** On draw.ship, 160x120: mast x, water level, place of the boxes, outline of the sails. */
const RIGS = {
  reed_skiff: [92, 96, 82, 86, 'M56 0H132V70H79L74 53H56Z'], swallow_runner: [91, 94, 56, 88, 'M26 0H140V58L126 78L31 79Z'],
  whale_barge: [84, 99, 90, 76, 'M44 0H136V50L123 59L80 60V50H60L54 58H44Z'],
};
const out = t => { const r = 1 - clamp(t, 0, 1); return 1 - r * r * r; };
const back = t => { const r = clamp(t, 0, 1) - 1; return 1 + 2.4 * r * r * r + 1.4 * r * r; };

/** frame(ms) draws the moment ms of the leg; sounds play when ms passes them. @param {HTMLCanvasElement} canvas
 * @param {{voyage: import('../core/types.js').Voyage, plan: ReturnType<typeof legPlan>, facts: ReturnType<typeof voyageFacts>, shipId: string, reduced: boolean}} options */
export function createVoyageScene(canvas, { voyage, plan, facts, shipId, reduced }) {
  const { meetAtMs, castOffMs, touchMs } = plan, look = loadLook(facts.used, facts.hold), [mast, level, boxX, boxY, sails] = RIGS[shipId], live = reduced ? 0 : 1;
  const spots = Array.from({ length: 34 }, (_, i) => ({ x: (i * 0.37) % 1, y: (i * 0.61 + 0.08) % 1 })); // 10 wind marks, 24 rain drops
  const sheets = new Map(), main = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  let g = main, W = 0, H = 0, unit = 1, zoom = 1, dpr = 1, x0 = 0, water = 0, horizon = 0, last = -1, clock = 0, scroll = 0, drift = 0, angle = NaN, swell = 0, shown = '', less = 0, slow = 0, frames = 0;

  const fill = (color, path, line = 0) => { g.beginPath(); path(); g.fillStyle = color; g.fill(); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); } };
  const put = (x, y, paint) => { g.save(); g.translate(x, y); paint(); g.restore(); };
  /** Carved mark with two pointed ends: cloud, hill, crest, foam. */
  const lens = (x, y, long, up, down) => { g.moveTo(x, y); g.quadraticCurveTo(x + long * 0.45, y - up * 2, x + long, y); g.quadraticCurveTo(x + long * 0.55, y + down * 2, x, y); };
  const block = (color, x, y, w, h) => fill(color, () => g.rect(x, y, w, h), 2 * zoom);
  /** Paints once on a canvas of its own. */
  function bake(key, w, h, scale, paint) {
    const el = Object.assign(document.createElement('canvas'), { width: w * scale, height: h * scale });
    g = /** @type {CanvasRenderingContext2D} */ (el.getContext('2d'));
    g.scale(scale, scale);
    paint();
    g = main;
    sheets.set(key, [el, w, h]);
  }
  /** A ship is kept as sails and the rest, since only the sails swell. */
  function load(key, text) {
    const [w, h] = (/viewBox="\S+ \S+ (\S+ \S+)"/.exec(text)?.[1] ?? '160 120').split(' ').map(Number), img = new Image();
    img.onload = () => {
      const part = (name, area) => bake(name, w, h, 4, () => { if (area) g.clip(new Path2D(area), 'evenodd'); g.drawImage(img, 0, 0, w, h); });
      if (key.startsWith('ship')) { part(`${key}sails`, sails); part(key, `${sails}M0 0H160V120H0Z`); } else part(key);
      shown = '';
      if (last >= 0) paint(last, 0);
    };
    img.src = `data:image/svg+xml,${encodeURIComponent(text.replace('<svg ', `<svg width="${w * 4}" height="${h * 4}" `))}`;
  }
  for (const dark of new Set(facts.winds.map(w => w.phaseId === 'phase_storm'))) {
    load(`ship${dark}`, draw.ship(shipId, dark));
    if (voyage.encounter && meetAtMs !== null) load(`foe${dark}`, draw.ship(voyage.encounter.enemyId, dark));
  }
  load('from', draw.mark(voyage.fromPortId));
  load('land', draw.mark(voyage.landPortId));
  /** Puts unit (ax, ay) of a drawing on the origin. */
  const picture = (key, size, ax, ay) => { const [el, w, h] = sheets.get(key) ?? []; if (el) g.drawImage(el, -ax * size, -ay * size, w * size, h * size); };

  function sky(phaseId, c) {
    const r = Math.min(H * 0.15, 64), x = W * 0.66, y = H * 0.24, haze = horizon - H * 0.1;
    const band = (color, top) => { g.fillStyle = color; g.fillRect(0, top, W, H); };
    const cloud = (color, cx, cy, half, thick) => fill(color, () => lens(cx - half * r, cy, half * 2 * r, thick * r, thick * r * 0.4));
    band(c.sky, 0); band(c.band, haze);
    for (let at = 0; at < W + r; at += r * 2.4) cloud(c.band, at, haze, 1.7, 0.4);
    fill(c.disc, () => g.arc(x, y, r, 0, 7), 2.2);
    if (phaseId === 'phase_south_wind') for (const dy of [-0.35, 0.1, 0.55]) cloud(c.sky, x + r * (0.3 - Math.abs(dy)), y + r * dy, 1.25, 0.12);
    if (phaseId === 'phase_storm') { cloud(INK, x - r * 0.2, y + r * 0.6, 2.3, 0.6); cloud(c.band, x + r * 1.2, y + r, 1.9, 0.4); cloud(INK, W * 0.16, H * 0.15, 2, 0.4); }
    band(INK, horizon - 1); band(c.sea, horizon + 1);
  }
  /** One mark repeated along a line that passes at `speed` times the scroll. */
  const row = (gap, speed, mark) => { for (let x = -((scroll * (less > 2 && speed < 1 ? 0 : speed)) % gap) - gap; x < W + gap; x += gap) mark(x); };
  /** Wind marks, shell on an ink edge to read on any sky, then rain. */
  function weather(speed, count, storm, dt) {
    const size = clamp(H / 260, 0.6, 1.3), dx = Math.cos(angle), part = less ? 0.5 : 1, wrap = v => ((v + 0.12) % 1.24 + 1.24) % 1.24 - 0.12;
    const move = (s, mx, my) => { s.x = wrap(s.x + mx * unit * dt / 1000 / W); s.y = wrap(s.y + my * unit * dt / 1000 / H); };
    const line = (color, width) => { g.strokeStyle = color; g.lineWidth = width; g.stroke(); };
    g.lineCap = g.lineJoin = 'round';
    for (let i = 0; i < (reduced ? 3 : count * part); i++) {
      const s = spots[i], long = 38 + (i * 23) % 34;
      move(s, dx * speed, Math.sin(angle) * speed);
      put(reduced ? W * (0.3 + 0.26 * i) : s.x * W, reduced ? H * 0.28 : s.y * water, () => {
        g.rotate(angle); g.scale(size, size);
        g.beginPath(); g.moveTo(-long, 0); g.quadraticCurveTo(-long * 0.6, -4, -long * 0.3, 0); g.lineTo(0, 0); g.moveTo(-7, -5); g.lineTo(0, 0); g.lineTo(-7, 5);
        line(INK, 5); line(SHELL, 2.6);
      });
    }
    if (!storm || reduced) return;
    g.beginPath();
    for (let i = 10; i < 10 + 24 * part; i++) { const s = spots[i]; move(s, dx * 230, 460); g.moveTo(s.x * W, s.y * H); g.lineTo(s.x * W + dx * 8, s.y * H + 16); }
    line(SHELL, 1.6);
  }

  function paint(ms, dt) {
    if (!W) return;
    const { phaseId, wind } = facts.winds[Math.max(0, plan.dayAt(ms) - 1)], [way, speed, count, pace, full] = WIND[wind], storm = phaseId === 'phase_storm', c = scenery.phase[phaseId];
    const met = meetAtMs === null ? -1 : ms - meetAtMs, docking = ms - plan.totalMs + plan.dockMs, big = Math.max(unit, zoom), still = `${phaseId}${met < 0 ? '' : Math.min(1, met / 120)}${docking > 0}`;
    if (reduced && still === shown) return;
    shown = still;
    const near = clamp(dt / 130, 0, 1), brake = 1 - (met >= 0 ? out(met / 250) : out(docking / 320));
    drift += ((ms < castOffMs ? 0 : pace) - drift) * near;
    scroll += drift * brake * unit * dt / 1000 * live;
    angle = reduced || Number.isNaN(angle) ? way : angle + (way - angle) * near;
    swell = reduced || (!dt && !castOffMs) ? full : ms < castOffMs ? full * (wind === 'fair' ? back : out)((ms - 120) / 480) : swell + (full + (wind === 'head' ? 0.08 * Math.sin(clock / 90) : 0) - swell) * near;

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!sheets.has(phaseId)) bake(phaseId, W, H, dpr, () => sky(phaseId, c));
    picture(phaseId, 1, 0, 0);
    fill(c.deep, () => row(Math.max(W, 420) * 0.55, 0.2, x => { lens(x, horizon, H * 0.42, H * 0.06, 0); lens(x + H * 0.26, horizon, H * 0.5, H * 0.035, 0); }), 1.6);
    fill(c.deep, () => { for (let i = 1; i < 5; i++) row(58 + 19 * i, 0.5, x => lens(x + i * 31, horizon + (water - horizon) * (0.24 * i - 0.08), 26 + 9 * i, 1.5 + 1.2 * i, -0.6 * i)); });

    const island = (key, x) => put(x, water + 4 * unit, () => picture(key, zoom * 1.35, 44, 58));
    if (castOffMs && !reduced) island('from', W * 0.05 - scroll);
    if (docking > 0) {
      const away = (W * 0.6 + 80 * zoom) * (1 - out(docking / 400)) * live, to = Math.max(W * 0.86, x0 + 118 * zoom) + away, x = x0 + 58 * zoom + away, y = water - 15 * zoom;
      for (let post = x + 8 * zoom; post < to; post += 22 * zoom) block(WOOD, post, y, 5 * zoom, 30 * zoom);
      block(WOOD, x, y, to - x, 7 * zoom);
      island('land', to);
    }
    if (met >= 250 * live) {
      const [, w, h] = sheets.get(`foe${storm}`) ?? [0, 0, 0];
      put(W * 0.8 + (W * 0.3 + 90 * zoom) * (1 - out((met - 250) / 350)) * live, water + 4 * unit, () => { if (reduced) g.globalAlpha = Math.min(1, met / 120); g.scale(-1, 1); picture(`foe${storm}`, zoom * 0.86, w / 2, h > 120 ? 146 : 96); });
    }
    const tide = clock / look.period * TURN, bump = Math.sin(clamp((ms - touchMs) / 160, 0, 1) * Math.PI), dip = ms < castOffMs ? 3 * (1 - out(ms / 250)) : 0;
    put(x0 - 3 * bump * live, water + look.sink * zoom * 0.8 + (Math.sin(tide * 0.7) * (storm ? 3.5 : 2.2) * unit + dip) * live, () => {
      g.rotate(Math.sin(tide) * look.tilt * TURN / 360 * live);
      put(0, 0, () => { g.scale(0.66 + 0.4 * swell, 1); picture(`ship${storm}sails`, zoom, mast, level); });
      for (let i = 0; i < look.crates; i++) block(i % 2 ? '#F6B23C' : WOOD, (boxX - mast + (i < 3 ? i * 13 : 6.5)) * zoom, (boxY - level - (i < 3 ? 11 : 22)) * zoom, 12 * zoom, 11 * zoom);
      picture(`ship${storm}`, zoom, mast, level);
    });

    // The wave in front of every hull, then foam and wake.
    const wave = Math.max(unit, zoom * 0.8), gap = 54 * wave, high = 5 * wave * (storm ? 1.6 : 1), top = water + Math.sin(clock / 700) * high * 0.3;
    fill(c.deep, () => { g.moveTo(-gap * 3, H + 9); row(gap, 1, x => { g.lineTo(x, top); g.quadraticCurveTo(x + gap * 0.5, top + high * 1.7, x + gap, top); }); g.lineTo(W + gap * 3, H + 9); }, 2.2 * wave);
    fill(SHELL, () => {
      row(gap * 2, 1, x => lens(x, top + high * 2.6, gap * 0.7, high * 0.3, high * 0.25));
      const long = look.wake * big * (reduced ? 1 : drift / 130 * brake);
      for (let i = 0; i < 3; i++) lens(x0 - (mast - 24 + i * 9) * zoom, water + (7 + i * 7) * big, -long * (1 - i * 0.22), look.thick * big * 0.5, look.thick * big * 0.3);
    });
    weather(speed, count, storm, dt);
  }

  function resize() {
    ({ width: W, height: H } = canvas.getBoundingClientRect());
    if (!W || !H) return;
    dpr = less > 1 ? 1 : Math.min(devicePixelRatio || 1, 2);
    unit = H < 160 ? H / 200 : 1; horizon = H * 0.55; water = H * 0.76; zoom = Math.min(H * 0.66, 300, W * 0.35) / 120; x0 = W * (reduced && meetAtMs === null ? 0.46 : 0.36);
    canvas.width = W * dpr; canvas.height = H * dpr;
    for (const { phaseId } of facts.winds) sheets.delete(phaseId);
    shown = '';
    if (last >= 0) paint(last, 0);
  }

  const { phaseId, wind } = facts.winds[0], bell = { rate: 0.75, only: ['bell1', 'bell2'] };
  /** @type {[number, string, object[] | undefined][]} */
  const cues = [meetAtMs === null ? [touchMs, 'sfx_dock', undefined] : [meetAtMs, 'sfx_cast_off', [bell, { ...bell, at: 260 }]]];
  if (castOffMs) cues.push([0, 'sfx_cast_off', [phaseId === 'phase_storm' ? { rate: 0.8, gain: 1.1 } : { rate: { fair: 1, cross: 0.94, head: 0.88 }[wind] }]]);
  resize();
  return {
    /** @param {number} ms */
    frame(ms) {
      const took = last < 0 ? 0 : ms - last, dt = clamp(took, 0, 50);
      for (const [at, id, steps] of cues) if (last < at && ms >= at) audio.play(id, steps);
      clock += dt;
      paint(ms, dt);
      last = ms;
      // GAME_FEEL 7: fewer marks, then a coarser canvas, then no parallax; never back up.
      slow += took;
      if (++frames < 60) return;
      if (slow > 1200 && ++less === 2) resize();
      slow = frames = 0;
    },
    resize,
    destroy() { W = 0; sheets.clear(); canvas.width = 0; },
  };
}
