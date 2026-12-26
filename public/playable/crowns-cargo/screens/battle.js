// The battle on screen: draws what sys/battle.js decides and hands it the player's orders. One canvas, no per-frame filters.
import { FOE, TPS, VOLLEY } from '../data/battle.js';
import { afloat, answer, boardCost, command, createBattle, enemy, fighting, fleetOf, own as ourShip, refusal, relief, step, summary } from '../sys/battle.js';
import { FORMATIONS, ICONS, ICONS2, SPRITE_SIZE } from '../art/sheets.js';

const ART = new URL('../art/', import.meta.url).href, TICK = 1 / TPS, HORIZON = 215; // y of the horizon in the 1280 x 720 pictures
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, u) => a + (b - a) * u, ease = u => u * u * (3 - 2 * u), rnd = Math.random;
const spread = i => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s); };
const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const icon = name => { const sheet = ICONS.cell[name] ? ICONS : ICONS2, i = el('i', `cb-ic${sheet === ICONS ? '' : ' cb-ic2'}`), [x, y] = sheet.cell[name] ?? sheet.cell.caravel; i.style.cssText = `--x:${x};--y:${y};--cols:${sheet.cols};--rows:${sheet.rows}`; i.setAttribute('aria-hidden', 'true'); return i; };
/** Writes to the page only when something changed. */
const put = (e, key, value) => { const seen = e.cbSeen ??= {}; if (seen[key] === value) return; seen[key] = value; if (key === 'text') e.textContent = value; else if (key === 'hidden') e.hidden = value; else if (key.startsWith('--')) e.style.setProperty(key, value); else e.setAttribute(key, value); };

/** Each picture is loaded once and kept. part = share of it that has arrived, size = its bytes (a guess until the answer comes). */
const files = new Map();
function picture(name) {
  const known = files.get(name); if (known) return known.done;
  const f = { part: 0, size: name === 'sea' ? 380000 : 60000, done: null }; files.set(name, f);
  const show = src => new Promise(done => { const i = new Image(); i.onload = () => (i.decode ? i.decode() : Promise.resolve()).catch(() => {}).then(() => done(i)); i.onerror = () => done(i); i.src = src; });
  f.done = (async () => {
    let src = `${ART}${name}.webp`;
    try {
      const answer = await fetch(src); if (!answer.ok) throw new Error(name);
      f.size = +answer.headers.get('content-length') || f.size; const whole = f.size, parts = [], reader = answer.body.getReader(); let got = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (got > whole) f.size = got * 1.1; f.part = got / f.size; }
      src = URL.createObjectURL(new Blob(parts, { type: 'image/webp' }));
    } catch { /* no progress to show then: load it as a plain picture */ }
    const image = await show(src); if (src.startsWith('blob:')) URL.revokeObjectURL(src); f.part = 1; if (!ready(image)) files.delete(name);
    return image;
  })();
  return f.done;
}
const picturesFor = setup => ['sea', 'smoke', ...new Set([...(setup.fleet ?? [setup.player]), ...setup.enemies].map(s => s.art ?? drawn(s.sprite)))];
/** Loads everything a battle needs. May be called earlier, for example while the player still decides. */
export const preloadBattle = setup => Promise.all([style(), fleet(), ...picturesFor(setup).map(picture)]).then(() => {});
const ready = i => i.naturalWidth > 0;
function fleet() {
  if (window.FLEET) return Promise.resolve();
  return new Promise(done => { const s = document.createElement('script'); s.src = `${ART}fleet.js`; s.onload = s.onerror = () => done(); document.head.append(s); });
}
let sheet = null;
const style = () => sheet ??= new Promise(done => {
  let l = document.querySelector('link[href*="css/battle.css"]'); if (l?.sheet) return done();
  if (!l) { l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/battle.css', import.meta.url).href; document.head.append(l); }
  l.addEventListener('load', () => done()); l.addEventListener('error', () => { sheet = null; done(); });
});

const SHOT = ['round', 'chain', 'grape'];
/** The picture for a ship of the rules. */
const PICTURES = { raider: 'raider-near', fluyt: 'fluyt2', frigate: 'frigate2' }, drawn = sprite => PICTURES[sprite] ?? sprite, HEAVY = ['ram', 'swarm', 'broadside'], AT_FRONT = [...HEAVY, 'fire', 'hook'];

/** music: fx/music.js, or nothing. setup.fleet[].art: another picture for this ship (caravel-hale); the rules only know `sprite`. */
export function openBattle(root, { setup, t, audio, music = null, reducedMotion = false, onEnd, onMuted = setup.onMuted }) {
  const b = createBattle(setup), still = !!reducedMotion, small = Math.min(innerWidth, innerHeight) < 500, LIMIT = small ? 90 : setup.fleet?.length > 1 ? 130 : 170;
  const line = b.mates.length > 0, name = id => { const s = ourShip(b, id) ?? enemy(b, id); return s.name ?? t(s.nameKey); };
  let gone = false, over = false, paused = false, lesson = null, loaded = false, clock = 0, last = 0, owed = 0, frameId = 0, endAt = Infinity;
  let W = 0, H = 0, D = 1, P = null, U = 1, skyY = 0, seaK = 1, shake = 0, dirty = true;
  const timing = { sum: 0, n: 0, max: 0, slow: false, skip: false, all: [] };

  // ---- the page -------------------------------------------------------------------------------------------------
  const game = el('section', 'cb'), scene = el('div', 'cb-scene'), cv = el('canvas'), plates = el('div', 'cb-plates');
  game.dataset.screen = 'battle'; game.setAttribute('aria-label', t('battle.scene'));
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', t('battle.scene'));
  const pause = el('button', 'cb-btn cb-blue cb-pause'), pauseText = el('span'); pause.type = 'button';
  pause.innerHTML = '<svg viewBox="0 0 20 22" fill="currentColor" aria-hidden="true"><path d="M3 2h5v18H3zM12 2h5v18h-5z"/></svg>'; pause.append(pauseText);
  const deck = el('div', 'cb-deck'), deckHide = deck.style;
  const veil = el('div', 'cb-veil'), note = el('p', 'cb-panel'), noteTop = el('b'), noteSub = el('small'); note.append(noteTop, noteSub);
  const bar = el('span', 'cb-progress'), sound = el('button', 'cb-btn cb-sound'); sound.type = 'button'; bar.setAttribute('role', 'progressbar'); bar.append(el('i')); note.append(bar, sound);
  const soundLook = () => { sound.textContent = t(audio.muted ? 'battle.sound.off' : 'battle.sound.on'); sound.setAttribute('aria-pressed', !audio.muted); };
  sound.onclick = () => { const off = !audio.muted; audio.setMuted(off); if (!off) audio.play('press'); soundLook(); onMuted?.(off); }; soundLook();
  // Until the style sheet has arrived, so that nobody looks at an empty page.
  game.style.cssText = 'position:absolute;inset:0;z-index:20;background:#17404f;color:#fff3d6'; veil.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;text-align:center;font:700 21px ' + (document.documentElement.lang === 'en' ? 'Palatino,Georgia,serif' : 'var(--serif)'); bar.style.cssText = 'display:block;width:220px;height:12px;margin:8px auto;background:#2b1a10'; bar.firstChild.style.cssText = 'display:block;height:100%;width:0;background:#d9a441'; pause.style.visibility = deckHide.visibility = 'hidden'; veil.append(note); note.classList.add('cb-note');
  const banner = el('button', 'cb-banner'), bIcon = el('span', 'cb-bicon'), bText = el('span', 'cb-btext'), bTop = el('b'), bSub = el('span'), bBar = el('i', 'cb-bbar'); banner.type = 'button'; bText.append(bTop, bSub); banner.append(bIcon, bText, bBar); banner.hidden = true;
  const live = el('p', 'cb-sr'); live.setAttribute('aria-live', 'polite');
  const coach = el('div', 'cb-coach cb-panel'), coachText = el('p'), coachLine = el('span'), coachPress = el('b'), coachOn = el('button', 'cb-btn'); coachOn.type = 'button'; coachText.append(coachLine, ' ', coachPress); coach.append(coachText, coachOn); coach.hidden = true; coach.setAttribute('role', 'dialog');
  const finale = el('p', 'cb-finale'); finale.hidden = true;
  scene.append(cv, plates, veil, banner, coach, finale, pause, live);

  const gauge = (kind, label, value) => { const row = el('span', `cb-gauge cb-${kind}`), bar = el('i'); row.append(el('span', 'cb-label', label), bar); let num = null; if (value) { num = el('span', 'cb-num'); row.append(num); } bar.append(el('s'), el('u')); return { row, bar, num }; };
  const own = el('div', 'cb-own'), face = el('div', 'cb-face'), figures = el('div', 'cb-figures'), bars = el('div', 'cb-bars'); if (setup.face) face.style.setProperty('--face', `url("${new URL(setup.face, document.baseURI).href}")`); // the medal of the captain
  const ours = { hull: gauge('hull', t('battle.hull'), true), sails: gauge('sails', t('battle.sails'), true), guns: gauge('guns', t('battle.guns')) };
  bars.append(ours.hull.row, ours.sails.row, ours.guns.row); figures.append(el('h2', '', name(b.player.id)), bars);
  // With a fleet, one card for each of our ships. The card is the order: tap it and she takes the front.
  const cards = {};
  if (line) {
    const title = el('h3', '', t('battle.front.title')), row = el('div', 'cb-line'); row.style.setProperty('--n', b.mates.length + 1);
    for (const s of fleetOf(b)) { const q = el('button', 'cb-card'), head = el('span', 'cb-cardtop'), num = el('span', 'cb-num'), state = el('span', 'cb-cardstate'), hull = gauge('hull', ''), sails = gauge('sails', ''), guns = gauge('guns', ''); q.type = 'button'; head.append(icon(s.sprite), num); q.append(el('b', '', name(s.id)), head, hull.bar, sails.bar, guns.bar, state); hull.bar.className = 'cb-hull'; sails.bar.className = 'cb-sails'; guns.bar.className = 'cb-guns'; q.onclick = () => order({ kind: 'front', id: s.id }); row.append(q); cards[s.id] = { q, num, state, hull, sails, guns }; }
    own.append(title, row); own.classList.add('cb-group'); game.classList.add('cb-fleet');
  } else own.append(face, figures);
  const group = (title, cls) => { const g = el('div', 'cb-group'), row = el('div', cls); g.append(el('h3', '', title), row); return [g, row]; };
  const [shotGroup, shotRow] = group(t('battle.load'), 'cb-shots'), [orderGroup, orderRow] = group(t('battle.orders'), 'cb-orders');
  shotRow.setAttribute('role', 'radiogroup'); shotRow.setAttribute('aria-label', t('battle.load'));
  const shots = {}, orders = {}, orderLabel = {};
  SHOT.forEach((id, i) => { const s = shots[id] = el('button', 'cb-shot'), words = el('span'); s.type = 'button'; s.setAttribute('role', 'radio'); s.setAttribute('aria-keyshortcuts', String(i + 1)); words.append(el('b', '', t(`battle.${id}`)), el('span', 'cb-does', t(`battle.${id}.does`))); s.append(icon(id), words); s.onclick = () => order({ kind: 'shot', id }); shotRow.append(s); });
  for (const [id, key] of [['repair', 'R'], ['board', 'B'], ['retreat', 'X']]) { const o = orders[id] = el('button', 'cb-btn cb-order'), words = el('span', 'cb-words'), label = orderLabel[id] = el('span', '', t(`battle.${id}`)); o.type = 'button'; o.setAttribute('aria-keyshortcuts', key); words.append(label); if (id === 'repair') { orderLabel.left = el('small'); words.append(orderLabel.left); } if (id === 'board') { orderLabel.cost = el('small', 'cb-cost'); words.append(orderLabel.cost); } o.append(icon(id), words, el('i', 'cb-fill')); o.onclick = () => order({ kind: id }); orderRow.append(o); }
  deck.append(own, shotGroup, orderGroup); game.append(scene, deck);

  const plate = {};
  for (const e of b.enemies) {
    const p = el('button', 'cb-plate'), row = { hull: gauge('hull', t('battle.hull')), sails: gauge('sails', t('battle.sails')), resolve: gauge('resolve', t('battle.resolve')) }, state = el('span', 'cb-state'), load = el('i', 'cb-load');
    p.type = 'button'; row.resolve.bar.append(el('em')); row.resolve.bar.style.setProperty('--at', `${FOE.boardAt}%`);
    p.append(el('b', '', name(e.id)), row.hull.row, row.sails.row, row.resolve.row, state, load); p.onclick = () => order({ kind: 'target', id: e.id }); p.style.visibility = 'hidden';
    plates.append(p); plate[e.id] = { p, row, state, load, x: -999, y: -999 };
  }
  if (b.enemies.length > 2) plates.dataset.many = 'true';
  root.append(game);

  // ---- orders ---------------------------------------------------------------------------------------------------
  let toast = null;
  const say = (text, kind = '', seconds = 2.6) => { toast = { text, kind, until: clock + seconds }; live.textContent = text; dirty = true; };
  /** What is special about this ship, in a few words. A second press on the same ship explains the mark on Resolve. */
  const told = {}; let introduced = false;
  /** Hooks need a second ship of ours as the answer; one ship alone is rammed instead. */
  const mannerOf = e => (e.manner === 'grappler' && !line ? 'rammer' : e.manner);
  function about(id) { const e = enemy(b, id); if (!e || e.state !== 'fight' || lesson) return; const what = e.manner ? `battle.manner.${mannerOf(e)}` : e.trait ? `battle.trait.${e.trait}` : ''; const n = told[id] = (told[id] ?? 0) + 1; if (what && n % 2) say(`${t(what)}${t('mark.colon')}${t(`${what}.does`)}`, 'info', 4.5); else say(t('battle.mark'), 'info', 4.5); }
  let before = null; // { target, shot } to go back to, once a warning is dealt with; what the player chooses himself is not touched
  let aimed = false, tooLate = null, blow = 0; // was the answer to the running warning on its way? hull lost to the broadside that is landing
  /** Aims at the ship that gave the warning and loads the shot that stops her. The banner, the glowing button and the keys all do this. */
  function answerPlan() {
    const plan = b.plan, { shot, order: act, ship: who } = answer(b);
    if (act) return order({ kind: act, id: who ?? undefined });
    if (b.target !== plan.id && command(b, { kind: 'target', id: plan.id, })) { const q = plate[plan.id].p; q.classList.remove('cb-flash'); void q.offsetWidth; q.classList.add('cb-flash'); }
    command(b, { kind: 'shot', id: shot }); live.textContent = t(`battle.set.${shot}`, { name: name(plan.id) }); dirty = true;
  }
  const keep = () => { if (b.plan && answer(b).shot) { before ??= {}; if (b.target !== b.plan.id) before.target ??= b.target; if (b.shot !== answer(b).shot) before.shot ??= b.shot; } };
  function goBack() {
    const { target, shot } = before; before = null;
    if (target && enemy(b, target)?.state === 'fight') command(b, { kind: 'target', id: target });
    if (shot && shot !== b.shot && command(b, { kind: 'shot', id: shot })) { const again = t('battle.again', { shot: t(`battle.${shot}`) }); if (toast && clock < toast.until) { toast.sub ||= again; toast.until = Math.max(toast.until, clock + 3); } else say(again, 'info'); live.textContent = `${toast.text}${t('mark.stop')}${again}`; dirty = true; }
  }
  /** What a blow cost, and what would have stopped it if nobody tried, or that the right shot came too late. */
  function cost(text, plan) { const missed = aimed ? '' : tooLate ? t('battle.tooLate', { shot: t(`battle.${tooLate}`) }) : t(`battle.missed.${plan}`), mark = aimed ? '' : { ram: 'chain', flee: 'chain', mend: 'round', fire: 'repair', hook: 'sail' }[plan] ?? 'grape'; say(text, 'warn', 5); toast.sub = missed; toast.mark = mark; live.textContent = `${text}${t('mark.stop')}${missed}`; }
  function order(o) {
    if (over || !loaded) return;
    if (o.kind === 'shot') { const a = answer(b); if (a?.possible && a.shot === o.id && !a.set && (b.target === b.plan.id || !refusal(b, { kind: 'target', id: b.plan.id }))) { keep(); audio.play('press'); answerPlan(); if (lesson && (lesson.press?.id === o.id || lesson.any === 'shot')) endLesson(); return; } if (before) before.shot = null; }
    if (o.kind === 'target') { if (before) before.target = null; about(o.id); }
    const no = refusal(b, o), asked = lesson;
    if (no) { if (['resolve', 'none', 'whole', 'weak'].includes(no) && !lesson) { say(t(`battle.no.${no}`), 'info'); audio.play('page'); } return; }
    if (o.kind === 'repair' || o.kind === 'board') audio.play(o.kind === 'board' ? 'bell' : b.plan?.kind === 'fire' ? 'douse' : 'hit'); else if (o.kind === 'retreat' || o.kind === 'front') audio.play('sail'); else audio.play('press');
    command(b, o); if (o.kind === 'front') slots();
    if (asked && (asked.press?.kind === o.kind && (!asked.press.id || asked.press.id === o.id) || asked.any === o.kind)) endLesson();
    dirty = true;
  }
  function setPaused(value) {
    if (over || paused === value) return;
    paused = value; owed = 0; dirty = true; pauseLook();
  }
  function pauseLook() {
    put(pauseText, 'text', t(paused ? 'battle.resume' : 'battle.pause')); pause.setAttribute('aria-pressed', paused); pause.setAttribute('aria-label', t(paused ? 'battle.resume' : 'battle.pause'));
    pause.querySelector('path').setAttribute('d', paused ? 'M4 1l14 10L4 21z' : 'M3 2h5v18H3zM12 2h5v18h-5z');
    game.classList.toggle('cb-paused', paused && !lesson);
  }
  pause.onclick = () => { audio.play('press'); if (lesson) endLesson(); else setPaused(!paused); };
  banner.onclick = () => { const a = answer(b); if (!a?.possible || a.set) return; keep(); if (a.shot) audio.play('press'); answerPlan(); };
  const onHide = () => { if (document.hidden && loaded) setPaused(true); };
  const onKey = e => {
    if (e.code === 'Escape' && loaded && !over) e.stopPropagation(); // Pause, also when it is held down: the page around the game must not leave its full frame
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || !loaded || over) return;
    const inShots = e.target.closest?.('.cb-shots'), code = e.code, digit = /^(?:Digit|Numpad)([123])$/.exec(code), foes = fighting(b);
    if (digit) order({ kind: 'shot', id: SHOT[digit[1] - 1] });
    else if (code === 'KeyR') order({ kind: 'repair' }); else if (code === 'KeyB') order({ kind: 'board' }); else if (code === 'KeyM') sound.click(); else if (code === 'KeyX') order({ kind: 'retreat' });
    else if (code === 'KeyF' && line) { const all = afloat(b); order({ kind: 'front', id: all[(all.findIndex(s => s.id === b.front) + 1) % all.length].id }); }
    else if (code === 'KeyP' || code === 'Escape' || (code === 'Space' && !e.target.closest?.('button, a, input'))) pause.click();
    else if (inShots && /^Arrow/.test(code)) { const i = SHOT.indexOf(b.shot) + (/Right|Down/.test(code) ? 1 : 2), id = SHOT[i % 3]; order({ kind: 'shot', id }); shots[id].focus(); }
    else if (/^Arrow(Left|Right)$/.test(code) && foes.length > 1) order({ kind: 'target', id: foes[(foes.findIndex(f => f.id === b.target) + (code === 'ArrowRight' ? 1 : foes.length - 1)) % foes.length].id });
    else return;
    e.preventDefault();
  };
  cv.onclick = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; for (const s of [...ships].sort((p, q) => q.y - p.y)) if (s.foe ? s.foe.state === 'fight' : line && !s.mine.out && s.id !== b.front) { const [x0, y0] = at(s, [0, 0]); if (x > x0 - 14 && x < x0 + s.f.w * s.k + 14 && y > y0 - 6 && y < y0 + s.f.h * s.k + 18) return order({ kind: s.foe ? 'target' : 'front', id: s.id }); } };

  game.addEventListener('click', e => { if (e.detail) document.activeElement?.blur?.(); }); // after a mouse press, Space still means pause

  // ---- first lessons --------------------------------------------------------------------------------------------
  // Time stands still while a lesson is open, so what it asks for is possible and in time.
  const learned = new Set(setup.hintFirst ? [] : ['round', 'plan-ram', 'plan-broadside', 'plan-flee', 'back', 'board', 'repair', 'target', 'retreat', 'plan-swarm', 'plan-mend']); if (!setup.hintAsia) learned.add('plan-fire').add('plan-hook'); if (!line || !(setup.hintFirst || setup.hintFleet)) learned.add('front');
  function teach(id, key, press, any, words = press && t(`battle.${press.id ?? press.kind}`), glow = null) {
    if (learned.has(id)) return; learned.add(id); if (id === 'plan-ram' || id === 'plan-flee') { learned.add('plan-ram'); learned.add('plan-flee'); }
    lesson = { id, press, any, highlight: glow ?? (press ? (press.kind === 'shot' ? shots[press.id] : orders[press.kind]) : any === 'front' ? own.lastChild : null) };
    coachLine.textContent = t(key); coachPress.textContent = press ? t('battle.learn.press', { name: words }) : ''; coachOn.textContent = t('battle.learn.on'); live.textContent = t(key); coach.hidden = false; lesson.highlight?.classList.add('cb-glow'); game.classList.add('cb-lesson'); audio.play('page'); dirty = true;
  }
  function endLesson() { lesson?.highlight?.classList.remove('cb-glow'); lesson = null; coach.hidden = true; owed = 0; game.classList.remove('cb-lesson'); pauseLook(); dirty = true; }
  coachOn.onclick = () => { audio.play('press'); endLesson(); };
  let brokenAt = -1;
  function lessons() {
    if (lesson || over || learned.size >= 14) return;
    const p = b.player, now = b.tick / TPS, a = answer(b);
    if (now > 1 && !learned.has('round')) return teach('round', 'battle.learn.round');
    if (now > 2 && !learned.has('front') && !b.plan) return teach('front', 'battle.learn.front', null, 'front');
    if (now > 2 && b.enemies.length > 1 && fighting(b).length > 1 && !learned.has('target')) return teach('target', 'battle.learn.target', null, 'target');
    if (b.plan && a.possible && a.order && !learned.has(`plan-${b.plan.kind}`)) return a.order === 'repair' ? teach('plan-fire', 'battle.learn.fire', { kind: 'repair' }, null, t('battle.douse')) : teach('plan-hook', 'battle.learn.hook', { kind: 'front' }, null, name(a.ship), cards[a.ship].q);
    if (b.plan && a.possible && !learned.has(`plan-${b.plan.kind}`)) { if (b.target !== b.plan.id) { keep(); command(b, { kind: 'target', id: b.plan.id }); } return teach(`plan-${b.plan.kind}`, `battle.learn.${b.plan.kind}`, { kind: 'shot', id: a.shot }); }
    if (brokenAt >= 0 && now > brokenAt + 1 && !b.plan && !learned.has('back')) return teach('back', 'battle.learn.back', null, 'shot');
    if (!b.plan && !p.order && !(toast?.kind === 'warn' && clock < toast.until)) { // first the words about the blow
      if (!learned.has('board') && !refusal(b, { kind: 'board' })) return teach('board', 'battle.learn.board', { kind: 'board' });
      if (!learned.has('repair') && p.hull < p.hullMax * 0.7 && !refusal(b, { kind: 'repair' })) return teach('repair', 'battle.learn.repair', { kind: 'repair' });
      if (!learned.has('retreat') && p.hull < p.hullMax * 0.22 && refusal(b, { kind: 'repair' }) === 'none') return teach('retreat', 'battle.learn.retreat', { kind: 'retreat' });
    }
  }

  // ---- the ships ------------------------------------------------------------------------------------------------
  const seaCv = document.createElement('canvas'), pics = {}, ships = [];
  function buildShips() {
    const F = window.FLEET ?? {}, blank = { w: 300, h: 260, o: [140, 235], wl: Array.from({ length: 12 }, (_, i) => [20 + i * 22, 235]), guns: [[100, 225], [140, 225], [180, 225]] };
    const add = (id, kind, foe, mine) => { const sprite = drawn(kind); const f = F[sprite] ?? F[foe ? 'brig' : 'flagship'] ?? blank; ships.push({ id, sprite, foe, mine, f, order: ships.length, x: 0, y: 0, k: 1, hx: 0, hy: 0, roll: 0, spin: 0, dx: 0, dy: 0, dive: 0, list: 0, look: null, lookKey: '', from: foe ? 1 : -1, sink: 0, white: 0, away: 0, glow: 0, fade: 1, end: null }); };
    const own = setup.fleet ?? [setup.player]; fleetOf(b).forEach((s, i) => add(s.id, own[i].art ?? s.sprite, null, s)); for (const e of b.enemies) add(e.id, e.sprite, e); slots();
  }
  const ship = id => ships.find(s => s.id === id), body = s => s.foe ?? s.mine;
  /** Our first place belongs to the ship in front. Two ships change places; when one leaves, the others stay where they are. */
  function slots() {
    const mine = ships.filter(s => s.mine), lead = ship(b.turn?.id ?? b.front); if (!lead) return;
    mine.forEach((s, i) => { s.slot ??= i; }); const old = mine.find(s => s.slot === 0); if (old !== lead) { old.slot = lead.slot; lead.slot = 0; }
    aim();
  }
  /** Where every ship wants to be. On a phone the enemies stand a little lower, to leave room for the banner and the plates. */
  function aim() {
    if (!P) return; const us = P.ours[Math.min(4, b.mates.length + 1)], them = P.foes[Math.min(3, b.enemies.length)];
    for (const s of ships) { const [x, y, z] = s.foe ? them[b.enemies.indexOf(s.foe) % them.length] : us[s.slot]; s.tx = x * W; s.ty = (s.foe && game.dataset.shape === 'tall' ? 0.13 + y * 0.87 : y) * H; s.tk = U * z * (SPRITE_SIZE[s.sprite] ?? 300 / s.f.w); }
  }
  const image = s => pics[s.sprite] && ready(pics[s.sprite]) ? pics[s.sprite] : pics[s.foe ? 'brig' : 'flagship'];
  const at = (s, p) => [s.x + (p[0] - s.f.o[0]) * s.k, s.y + (p[1] - s.f.o[1]) * s.k];

  function layout() {
    const w = scene.clientWidth, h = scene.clientHeight; if (!w || !h) return;
    W = w; H = h; D = Math.max(1, Math.min(small ? 1.5 : 2, devicePixelRatio || 1, Math.sqrt(2.6e6 / (W * H)))); // never more than 2.6 million points
    for (const c of [cv, seaCv]) { c.width = Math.round(W * D); c.height = Math.round(H * D); }
    const kind = W / H < 1.25 ? 'tall' : H < 340 ? 'low' : 'wide'; P = FORMATIONS[kind]; game.dataset.shape = kind;
    U = Math.min(W / P.unit[0], H / P.unit[1]) * (P.scale ?? 1); skyY = Math.round(H * P.sky); seaK = Math.max(W / 1280, (H - skyY) / (720 - HORIZON));
    aim(); for (const s of ships) { s.hx = s.tx; s.hy = s.ty; s.k = s.tk; }
    dirty = true;
  }

  /** Tears and shot holes, painted once each time the damage grows. */
  let painted = false;
  function repaint(s) {
    const img = image(s), hurt = body(s), torn = Math.floor((1 - hurt.sails / hurt.sailsMax) * 12), broken = Math.floor((1 - hurt.hull / hurt.hullMax) * 10), key = `${torn}/${broken}`;
    if (!img || !ready(img)) return null; if (s.lookKey === key || s.look && painted) return s.look; painted = true; // one ship in a frame
    s.lookKey = key; const c = s.look ??= document.createElement('canvas'), g = c.getContext('2d'), z = img.naturalWidth / s.f.w; if (!s.spots) s.spots = findSails(img, s);
    c.width = img.naturalWidth; c.height = img.naturalHeight; g.drawImage(img, 0, 0); g.scale(z, z);
    const count = Math.min(s.spots.length, Math.round(torn * 2.8)); // ragged tears, longer than wide, with a frayed dark rim
    for (let i = 0; i < count; i++) {
      const [x, y] = s.spots[i], r = s.f.w * (0.016 + spread(i + 3) ** 2 * 0.05) * (0.65 + torn / 14), fat = 0.22 + spread(i * 23) * 0.42, lean = (spread(i * 17) - 0.5) * 0.9, n = 7, path = new Path2D();
      for (let j = 0; j < n * 2; j++) { const down = j < n, v = (down ? j : n * 2 - 1 - j) / (n - 1) * 2 - 1, q = (1 - v * v) ** 0.6 * r * fat * (0.55 + spread(i * 13 + j) * 0.9); path[j ? 'lineTo' : 'moveTo'](x + (down ? -q : q) + v * r * lean, y + v * r + (spread(i * 7 + j) - 0.5) * r * 0.3); }
      path.closePath(); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = '#4a2f18bb'; g.lineWidth = 2.2; g.stroke(path); g.globalCompositeOperation = 'destination-out'; g.fill(path);
    }
    g.globalCompositeOperation = 'source-atop'; // shot holes along the side, with soot and pale splinters
    for (let i = 0; i < Math.round(broken * 1.5); i++) {
      const wl = s.f.wl, w = wl[Math.round((0.14 + 0.66 * ((i * 0.382 + s.order * 0.21) % 1)) * (wl.length - 1))], x = w[0], y = w[1] - s.f.h * (0.035 + spread(i * 11 + 5) * 0.075), r = s.f.w * (0.006 + spread(i) * 0.008), gr = g.createRadialGradient(x, y, 0, x, y, r * 3.4);
      gr.addColorStop(0, '#150c07cc'); gr.addColorStop(1, '#1b0f0800'); g.fillStyle = gr; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
      const hole = new Path2D(); for (let j = 0; j < 9; j++) { const a = j / 9 * 6.283, q = r * (0.7 + spread(i * 9 + j) * 0.75); hole[j ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q * 1.25, y + Math.sin(a) * q * 0.85); } hole.closePath(); g.strokeStyle = '#c99a62aa'; g.lineWidth = 1; g.stroke(hole); g.fillStyle = '#0d0705'; g.fill(hole);
    }
    g.globalCompositeOperation = 'source-over'; return c;
  }
  /** Bright points in the upper part of the picture are canvas. */
  function findSails(img, s) {
    const n = 64, m = Math.round(n * s.f.h / s.f.w), c = document.createElement('canvas'), spots = []; c.width = n; c.height = m; let data = null;
    try { const g = c.getContext('2d'); g.drawImage(img, 0, 0, n, m); data = g.getImageData(0, 0, n, m).data; } catch { /* a picture we may not read: guess */ }
    for (let i = 0; i < 700 && spots.length < 34; i++) { const x = spread(i * 3 + 1) * n | 0, y = spread(i * 5 + 2) * m * 0.7 | 0, o = (y * n + x) * 4; if (data && (data[o + 3] < 250 || data[o] + data[o + 1] + data[o + 2] < 270)) continue; const px = (x + 0.5) / n * s.f.w, py = (y + 0.5) / m * s.f.h; if (spots.some(q => Math.hypot(q[0] - px, q[1] - py) < s.f.w * 0.045)) continue; spots.push([px, py]); }
    return spots;
  }

  // ---- drawing --------------------------------------------------------------------------------------------------
  const swell = () => still ? 0 : 1;
  function drawSea(c, time) {
    const SEA = pics.sea; c.setTransform(D, 0, 0, D, 0, 0); c.fillStyle = '#2c6a72'; c.fillRect(0, 0, W, H); if (!SEA || !ready(SEA)) return;
    const k = SEA.naturalWidth / 1280, iw = 1280 * seaK, x0 = (W - iw) / 2, top = skyY - HORIZON * seaK;
    c.drawImage(SEA, 0, 0, SEA.naturalWidth, HORIZON * k, x0, top, iw, HORIZON * seaK + 0.5); if (top > 0) c.drawImage(SEA, 0, 0, SEA.naturalWidth, 2, x0, 0, iw, top + 1);
    const m = swell(), grow = small ? 1.5 : 1;
    for (let y = skyY; y < H;) { const f = (y - skyY) / (H - skyY), h = (1.8 + f * 5.5) * grow, side = m * (Math.sin(time * 0.8 + f * 19) * (0.6 + f * 7) + Math.sin(time * 0.47 + f * 41) * f * 4) * seaK, lift = m * Math.sin(time * 0.9 + f * 15) * (0.3 + f * 4.5), src = clamp((y - top) / seaK + lift, HORIZON, 719 - h / seaK); c.drawImage(SEA, 0, src * k, SEA.naturalWidth, h / seaK * k, x0 + side - 12, y, iw + 24, h + 0.8); y += h; }
  }
  function place(s, time, dt) {
    const go = Math.min(1, dt * 2.1); s.hx += (s.tx - s.hx) * go; s.hy += (s.ty - s.hy) * go; s.k += (s.tk - s.k) * go;
    const m = swell(), i = s.order, n = s.f.w * s.k / 300;
    let gx = 0, gy = 0; const plan = b.plan?.id === s.id ? b.plan : null, o = b.player.order, us = ship(b.front);
    if (plan?.kind === 'ram' || plan?.kind === 'swarm') { const u = (plan.t / plan.total) ** 1.6 * (plan.kind === 'ram' ? 0.62 : 0.4); gx = (us.hx + us.f.w * us.k * 0.42 - s.hx) * u; gy = (us.hy + 6 - s.hy) * u; }
    if (plan?.kind === 'hook') { const u = Math.min(1, plan.t / plan.total) * 0.3; gx = (us.hx + us.f.w * us.k * 0.42 - s.hx) * u; gy = (us.hy - s.hy) * u; }
    if (plan?.kind === 'flee') { const u = (plan.t / plan.total) * 0.3; gx = (W * 1.05 - s.hx) * u; gy = (skyY + 30 - s.hy) * u * 0.6; }
    if (s.id === o?.ship && o.kind === 'board') { const e = ship(o.id), u = ease(clamp(o.t / o.total * 2.2, 0, 1)); gx = (Math.max(s.f.w * s.k * 0.42, e.hx - e.f.w * e.k * 0.42 - s.f.w * s.k * 0.2) - s.hx) * u; gy = (e.hy + 10 * n - s.hy) * u * 0.8; }
    if (s.mine && o?.kind === 'retreat') gx = -W * 0.1 * ease(o.t / o.total);
    s.dx += (gx - s.dx) * Math.min(1, dt * 3.2); s.dy += (gy - s.dy) * Math.min(1, dt * 3.2);
    s.from += (0 - s.from) * Math.min(1, dt * 1.9); if (still) s.from = 0;
    if (s.end === 'sunk' && s.foe) s.sink = Math.min(1, s.sink + dt / 4.2); if (s.end === 'lost') s.sink = Math.min(0.3, s.sink + dt / 12);
    if (s.end === 'escaped') s.away = Math.min(1, s.away + dt / 3); if (s.end === 'retreated' || s.end === 'out') s.away = Math.min(1, s.away + dt / 2.6);
    if (s.end === 'struck' || s.end === 'boarded') s.white = Math.min(1, s.white + dt / 1.3);
    const hurt = 1 - body(s).hull / body(s).hullMax, side = s.foe ? 1 : -1;
    s.spin += (-s.roll * 34 - s.spin * 3.4) * dt; s.roll += s.spin * dt; // a spring: guns and hits push it
    const sink = ease(s.sink);
    s.list = hurt * hurt * 0.05 * side + sink * 0.5 * side;
    s.dive = hurt * hurt * 7 * n + sink * s.f.h * s.k * 0.78;
    s.x = s.hx + s.dx + s.from * W * 0.16 + (s.mine ? -s.away * W * 0.5 : s.away * W * 0.5); s.y = s.hy + s.dy - (s.foe ? s.away * (s.hy - skyY) * 0.55 : 0); s.fade = (s.foe || s.end === 'out') && s.away ? 1 - ease(clamp(s.away * 1.6 - 0.6, 0, 1)) : 1;
    s.bob = m * Math.sin(time * 0.95 + i * 1.9) * 3.4 * n + s.dive; s.turn = m * Math.sin(time * 0.72 + i * 2.3) * 0.016 + s.roll + s.list;
  }
  function drawShip(c, s, time) {
    const pic = repaint(s), f = s.f; if (!pic || s.sink >= 1 || s.fade <= 0.01) return;
    const [x0, y0] = at(s, [0, 0]), w = f.w * s.k, h = f.h * s.k, ks = pic.height / f.h, n = w / 300, m = swell(), torn = 1 - body(s).sails / body(s).sailsMax, few = n < 0.62;
    c.save(); c.globalAlpha = s.fade;
    // reflection, squeezed and broken by the bands of the sea
    c.save(); c.globalAlpha = 0.2 * s.fade * (1 - s.sink); for (let i = 0, by = few ? 2 : 1; i < 16; i += by) c.drawImage(pic, 0, Math.max(0, (f.o[1] - i * 12 - 8) * ks), pic.width, 10 * by * ks, x0 + m * Math.sin(time * 1.6 + i * 0.8) * (1 + i * 0.2) * 2 * n, s.y + 6 * n + i * 3.6 * n, w, 3.7 * n * by); c.restore();
    // the ship: the canvas aloft breathes more than the hull
    c.save(); if (s.sink > 0) { c.beginPath(); c.rect(x0 - w, y0 - h, w * 3, h + f.o[1] * s.k + 7 * n); c.clip(); }
    c.translate(s.x, s.y + s.bob); c.rotate(s.turn); const deckY = f.h * 0.7, N = few ? 11 : 18, sh = deckY / N;
    for (let i = 0; i < N; i++) { const up = 1 - i / N, br = 1 + m * Math.sin(time * 1.5 + i * 3.96 / N + s.order * 2) * (0.006 + torn * 0.008) * up, sway = m * Math.sin(time * 0.72 + s.order * 2) * up * up * 1.8 * n - s.roll * up * up * 30 * n; c.drawImage(pic, 0, i * sh * ks, pic.width, sh * ks + 1, -f.o[0] * s.k * br + sway, (i * sh - f.o[1]) * s.k, w * br, sh * s.k + 0.6); }
    c.drawImage(pic, 0, deckY * ks, pic.width, pic.height - deckY * ks, -f.o[0] * s.k, (deckY - f.o[1]) * s.k, w, h - deckY * s.k);
    if (s.white) whiteFlag(c, s, time, n);
    c.restore();
    if (s.glow > 0.01) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < gunCount(s); i++) { const [x, y] = gun(s, i), r = (9 + 7 * Math.sin(time * 9 + i * 1.7) ** 2) * n * (still ? 1 : 1.15); glowDot(c, x, y, r * 1.5, s.glow); } c.restore(); }
    water(c, s, time, n);
    c.restore();
  }
  function water(c, s, time, n) {
    const m = swell(), pts = s.f.wl.map(p => { const [x, y] = at(s, p); return [x, y + m * (Math.sin(time * 1.7 + x * 0.09) * 1.7 + Math.sin(time * 1.1 - x * 0.045) * 1.5) * n - s.sink * 10 * n]; }).sort((p, q) => p[0] - q[0]), a = pts[0], z = pts[pts.length - 1], low = Math.max(a[1], z[1]) + s.f.h * s.k * 0.3, far = 14 + s.sink * 90 * n;
    c.save(); c.beginPath(); c.moveTo(a[0] - far, a[1] - 1); for (const p of pts) c.lineTo(p[0], p[1]); c.lineTo(z[0] + far, z[1] - 2); c.lineTo(z[0] + far, low); c.lineTo(a[0] - far, low); c.clip();
    const X = Math.max(0, Math.floor((a[0] - far) * D)), Y = Math.max(0, Math.floor((Math.min(a[1], z[1]) - 30) * D)), X2 = Math.min(cv.width, Math.ceil((z[0] + far) * D)), Y2 = Math.min(cv.height, Math.ceil(low * D)); if (X2 > X && Y2 > Y) c.drawImage(seaCv, X, Y, X2 - X, Y2 - Y, X / D, Y / D, (X2 - X) / D, (Y2 - Y) / D);
    if (s.sink < 0.5) { const g = c.createLinearGradient(0, a[1] - 30 * n, 0, low); g.addColorStop(0, '#0b2630'); g.addColorStop(1, '#0b263000'); c.globalAlpha = 0.55 * s.fade * (1 - s.sink * 2); c.fillStyle = g; c.beginPath(); for (const p of pts) c.lineTo(p[0], p[1]); for (let i = pts.length - 1; i >= 0; i--) c.lineTo(pts[i][0] + 5 * n, pts[i][1] + 17 * n); c.fill(); }
    c.restore();
    c.save(); c.fillStyle = '#fbf5e3'; const count = Math.round((z[0] - a[0]) / (line ? (n < 0.62 ? 5 : 3.8) : small ? 3.4 : 2.6)), len = pts.length - 1, wild = 1 + s.sink * 1.6;
    const layers = [0, 1, 2, 3].map(() => new Path2D()); // four strengths of foam, four fills, instead of a fill for each stroke
    for (let i = 0; i < count; i++) {
      const u = i / count * len, k = u | 0, e = u - k, p = pts[k], r = pts[Math.min(len, k + 1)], q = spread(i + s.order * 31), beat = 0.5 + 0.5 * m * Math.sin(time * (1.1 + q * 1.6) + i * 0.37), row = i % 3, x = p[0] + (r[0] - p[0]) * e + (q - 0.5) * 7 * n * wild, y = p[1] + (r[1] - p[1]) * e + (row * 4.2 + q * 3 - 0.5) * n * wild, rx = (3 + q * 6.5) * n * wild * (1 - row * 0.16);
      const layer = layers[clamp((0.92 - row * 0.27) * (0.35 + 0.65 * beat) * 4.3 | 0, 0, 3)]; layer.moveTo(x + rx, y); layer.ellipse(x, y, rx, (1.5 + q * 1.2) * n * wild * (0.5 + beat * 0.5), 0, 0, 6.284);
    }
    layers.forEach((layer, i) => { c.globalAlpha = (0.16 + i * 0.23) * s.fade * (s.sink > 0.75 ? (1 - s.sink) * 4 : 1); c.fill(layer); });
    c.restore();
  }
  function whiteFlag(c, s, time, n) {
    const top = -s.f.o[1] * s.k * 0.9, y = mix(-s.f.h * s.k * 0.2, top, ease(s.white)), w = 46 * n, h = 28 * n, x = 4 * n; c.save(); c.strokeStyle = '#2b1a10'; c.lineWidth = 1.4 * n; c.beginPath(); c.moveTo(x, -s.f.h * s.k * 0.15); c.lineTo(x, top - 4 * n); c.stroke();
    c.beginPath(); c.moveTo(x, y); for (let i = 1; i <= 8; i++) c.lineTo(x + w * i / 8, y + Math.sin(time * 5 * swell() - i * 0.9) * 3 * n * i / 8); for (let i = 8; i >= 0; i--) c.lineTo(x + w * i / 8, y + h + Math.sin(time * 5 * swell() - i * 0.9) * 3 * n * i / 8); c.closePath(); c.fillStyle = '#fbf4e0'; c.fill(); c.strokeStyle = '#5a3d26'; c.stroke(); c.restore();
  }
  function reticle(c, s) {
    const xs = s.f.wl.map(p => at(s, p)[0]), x1 = Math.min(...xs), x2 = Math.max(...xs), x = (x1 + x2) / 2, y = s.y + 8 * s.k, rx = (x2 - x1) * 0.6 + 8, ry = rx * 0.22;
    c.save(); for (const [col, w] of [['#2b1a10aa', 6], ['#ffd978', 3]]) { c.strokeStyle = col; c.lineWidth = w; for (const [a, e] of [[-0.1, 1.36], [1.78, Math.PI + 0.1]]) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, a, e); c.stroke(); } }
    c.fillStyle = '#a82c1a'; c.strokeStyle = '#ffe0a0'; c.lineWidth = 1.5; for (const [dx, dy] of [[-rx, 0], [rx, 0], [0, ry]]) { c.beginPath(); c.moveTo(x + dx, y + dy - 6); c.lineTo(x + dx + 6, y + dy); c.lineTo(x + dx, y + dy + 6); c.lineTo(x + dx - 6, y + dy); c.closePath(); c.fill(); c.stroke(); } c.restore();
  }

  /** A trail of red marks from the ship that plans a heavy blow to the one who will take it. */
  function threat(c) {
    const p = b.plan; if (!p || !HEAVY.includes(p.kind)) return; const e = ship(p.id), us = ship(b.front), a = [e.x - e.f.w * e.k * 0.3, e.y - e.f.h * e.k * 0.1], z = [us.x + us.f.w * us.k * 0.34, us.y - us.f.h * us.k * 0.12], an = Math.atan2(z[1] - a[1], z[0] - a[0]), n = 9, run = still ? 0 : clock * 0.9 % 1;
    c.save(); for (let i = 0; i < n; i++) { const u = (i + run) / n, x = mix(a[0], z[0], u), y = mix(a[1], z[1], u) - Math.sin(u * Math.PI) * 16, r = (small ? 5 : 7.5) * (0.7 + p.t / p.total * 0.5); c.globalAlpha = Math.min(1, u * 5, (1 - u) * 5); c.save(); c.translate(x, y); c.rotate(an); c.beginPath(); c.moveTo(r, 0); c.lineTo(-r * 0.7, r * 0.8); c.lineTo(-r * 0.2, 0); c.lineTo(-r * 0.7, -r * 0.8); c.closePath(); c.fillStyle = '#ff5a36'; c.strokeStyle = '#2b1007'; c.lineWidth = 2.4; c.stroke(); c.fill(); c.restore(); } c.restore();
  }

  // ---- powder, splinters, water ----------------------------------------------------------------------------------
  let puffs = [], bits = [], balls = [], words = [], flashes = [];
  const glowCv = document.createElement('canvas'); { glowCv.width = glowCv.height = 64; const g = glowCv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff6d0'); r.addColorStop(0.28, '#ffbe58dd'); r.addColorStop(0.6, '#ff7a1c55'); r.addColorStop(1, '#ff6a0000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
  const glowDot = (c, x, y, r, a) => { c.globalAlpha = clamp(a, 0, 1); c.drawImage(glowCv, x - r, y - r, r * 2, r * 2); };
  const gunCount = s => body(s).side;
  function gun(s, i) { const g = s.f.guns, n = gunCount(s), j = !s.f.open ? Math.round(n > 1 ? i * (g.length - 1) / (n - 1) : 0) : i % g.length, [x, y] = at(s, g[clamp(j, 0, g.length - 1)]); return [x, y + s.bob * 0.9]; }
  const puff = o => { if (puffs.length < LIMIT) puffs.push({ vx: 0, vy: 0, grow: 10, age: 0, a: 0.9, rot: rnd() * 1.4 - 0.7, cell: rnd() * 6 | 0, delay: 0, ...o }); };
  const bit = o => { if (bits.length < LIMIT * 1.4) bits.push({ age: 0, rot: rnd() * 6, vr: (rnd() - 0.5) * 14, g: 260, ...o }); };

  function fire(e) {
    const from = ship(e.from), to = ship(e.to), [x, y] = gun(from, e.gun), n = from.f.w * from.k / 300, tn = to.f.w * to.k / 300, dir = from.foe ? -1 : 1, big = e.heavy ? 1.5 : 1;
    // The muzzles point at the viewer and to the side; smoke goes the way of the shot.
    flashes.push({ x: x + dir * 9 * n, y: y + 3 * n, r: 62 * n * big, age: 0 });
    const count = gunCount(from) > 5 || line && small ? 2 : small ? 3 : 4; for (let i = 0; i < count; i++) puff({ x: x + dir * (4 + i * 7) * n, y: y + (2 + i * 2) * n, vx: dir * (58 + i * 34) * n * big, vy: (16 - i * 5) * n, r: (9 + i * 3) * n * big, grow: (15 + rnd() * 9) * n, life: 2.6 + rnd() * 1.9, a: 0.95 - i * 0.08, delay: i * 0.03 });
    from.roll += (from.foe ? 0.0035 : -0.006) * big; from.glow *= 0.5;
    const u = 0.12 + spread(e.gun * 5 + b.tick) * 0.6, wl = to.f.wl, spot = at(to, wl[clamp(Math.round(u * (wl.length - 1)), 0, wl.length - 1)]), high = e.shot === 'chain' ? 0.34 + rnd() * 0.3 : e.shot === 'grape' ? 0.13 + rnd() * 0.09 : 0.03 + rnd() * 0.09;
    const tx = e.hit ? spot[0] : spot[0] + (rnd() < 0.5 ? -1 : 1) * to.f.w * to.k * (0.12 + rnd() * 0.25), ty = e.hit ? spot[1] - to.f.h * to.k * high : to.y + (14 + rnd() * 20) * tn;
    balls.push({ from: e.from, to: e.to, gun: e.gun, shot: e.shot, x, y, tx, ty, ox: to.x, oy: to.y, n, tn, age: 0, heavy: e.heavy, arc: (34 + rnd() * 18) * Math.max(0.5, n) });
    audio.play('cannon'); if (!still) shake = Math.min(1, shake + (from.foe ? 0.05 : 0.09) * big);
  }
  function burst(x, y, n, kind, count) {
    for (let i = 0; i < (small ? count * 0.6 : count); i++) { const an = -Math.PI * (0.08 + rnd() * 0.84), v = (50 + rnd() * 120) * n; if (kind === 'wood') bit({ kind, x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, size: (3 + rnd() * 6) * n, life: 0.8 + rnd() * 0.5, c: rnd() < 0.5 ? '#7b4d29' : '#c79a62' }); if (kind === 'cloth') bit({ kind, x: x + (rnd() - 0.5) * 24 * n, y: y + (rnd() - 0.5) * 20 * n, vx: Math.cos(an) * v * 0.55 + 14, vy: Math.sin(an) * v * 0.35, g: 34, size: (4 + rnd() * 7) * n, life: 1.5 + rnd() * 1.1, c: rnd() < 0.7 ? '#efdfb8' : '#cdb684' }); if (kind === 'spark') bit({ kind, x: x + (rnd() - 0.5) * 46 * n, y: y + (rnd() - 0.5) * 16 * n, vx: Math.cos(an) * v * 0.7, vy: Math.sin(an) * v * 0.6, size: (1.5 + rnd() * 2) * n, life: 0.35 + rnd() * 0.3, c: '#ffcf70' }); if (kind === 'drop') bit({ kind, x, y, vx: Math.cos(an) * v * 0.6, vy: Math.sin(an) * v * 1.3, size: (1.5 + rnd() * 2.6) * n, life: 0.7 + rnd() * 0.4, c: '#eef4ea' }); }
  }
  const splash = (x, y, n) => { puff({ x, y: y - 12 * n, r: 13 * n, grow: 24 * n, life: 0.95, cell: 6 + (rnd() < 0.5 ? 0 : 1), a: 1, rot: 0, water: true }); burst(x, y, n, 'drop', 8); };
  const lost = {};
  const rowsOf = (to, sum) => { const rows = [['hull', '#ff9a7c'], ['sails', '#fff3d6'], ['resolve', '#ffd978']].filter(([k]) => Math.round(sum[k]) >= (k === 'hull' ? 1 : 4)).map(([k, c]) => [t(`battle.lost.${k}`, { n: Math.round(sum[k] / (body(to)[`${k}Max`] ?? 100) * 100) }), c]).filter(([w]) => !/\u22120$/.test(w)); return rows.length ? rows : [[t('battle.missed'), '#e6efe9']]; };
  function hit(e) {
    const i = balls.findIndex(q => q.from === e.from && q.gun === e.gun && q.to === e.to), q = i >= 0 ? balls.splice(i, 1)[0] : null, to = ship(e.to), n = to.f.w * to.k / 300, x = q ? q.tx + to.x - q.ox : to.x, y = q ? q.ty + to.y - q.oy + (e.hit ? to.bob : 0) : to.y;
    const pair = `${e.from}>${e.to}`, sum = lost[pair] ??= { hull: 0, sails: 0, resolve: 0, hits: 0 }; sum.hull += e.hull; sum.sails += e.sails; sum.resolve += e.resolve;
    if (e.hit) {
      sum.hits++; to.roll += (to.foe ? 0.006 : -0.006) * (e.heavy ? 2 : 1);
      if (e.shot === 'round') { flashes.push({ x, y, r: 19 * n, age: 0.03 }); burst(x, y, n, 'wood', e.heavy ? 14 : 9); for (let j = 0; j < 2; j++) puff({ x, y, vx: (rnd() - 0.5) * 40 * n, vy: -22 * n, r: 7 * n, grow: 15 * n, life: 1.3, a: 0.7, dark: true }); audio.play('hit'); }
      if (e.shot === 'chain') { burst(x, y, n, 'cloth', 9); burst(x, y, n, 'wood', 3); audio.play('sail'); }
      if (e.shot === 'grape') { burst(x, y, n, 'spark', 10); burst(x, y, n, 'wood', 4); puff({ x, y, r: 6 * n, grow: 12 * n, life: 0.8, a: 0.5 }); audio.play('hit'); }
      if (!still && to.mine) shake = Math.min(1, shake + (e.heavy ? 0.34 : 0.16));
    } else { splash(x, y, n); audio.play('splash'); }
    if (e.last) {
      delete lost[pair]; const seen = words.find(w => w.s === to && w.sum && w.age < 1.2); // volleys of several ships add up to one number
      if (line && seen) { for (const k of ['hull', 'sails', 'resolve']) seen.sum[k] += sum[k]; seen.rows = rowsOf(to, seen.sum); seen.age = Math.min(seen.age, 0.3); } else word(to, rowsOf(to, sum), sum);
    }
  }
  const word = (s, rows, sum = null) => { words = words.filter(w => w.s !== s || w.age > 0.8); for (const w of words) if (w.s === s) w.lift = (w.lift ?? 0) + Math.max(0, w.rows.length * 1.12 - (still ? 0 : 1)); words.push({ s, rows, sum: line ? sum : null, age: 0 }); };

  function drawBalls(c) {
    c.save();
    for (const q of balls) {
      const to = ship(q.to), u = clamp(q.age / VOLLEY.flight, 0, 1), tx = q.tx + to.x - q.ox, ty = q.ty + to.y - q.oy, spot = v => [q.x + (tx - q.x) * v, q.y + (ty - q.y) * v - Math.sin(Math.PI * v) * q.arc], [x, y] = spot(u), r = mix(4.4 * q.n, 3.8 * q.tn, u) * (q.heavy ? 1.3 : 1) + 1.1;
      c.strokeStyle = '#fff3d6'; c.lineCap = 'round'; for (let i = 1; i <= 5; i++) { const [ax, ay] = spot(Math.max(0, u - i * 0.022)), [bx, by] = spot(Math.max(0, u - (i - 1) * 0.022)); c.globalAlpha = 0.42 - i * 0.07; c.lineWidth = r * (1.5 - i * 0.2); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); }
      c.globalAlpha = 1; const dot = (px, py, z) => { c.fillStyle = '#1c1310'; c.beginPath(); c.arc(px, py, z, 0, 7); c.fill(); c.fillStyle = '#d8b98a'; c.beginPath(); c.arc(px - z * 0.3, py - z * 0.35, z * 0.3, 0, 7); c.fill(); };
      if (q.shot === 'round') dot(x, y, r);
      else if (q.shot === 'chain') { const an = q.age * 17, dx = Math.cos(an) * r * 2.3, dy = Math.sin(an) * r * 2.3; c.strokeStyle = '#2b1a10'; c.lineWidth = Math.max(1.4, r * 0.45); c.beginPath(); c.moveTo(x - dx, y - dy); c.lineTo(x + dx, y + dy); c.stroke(); dot(x - dx, y - dy, r * 0.85); dot(x + dx, y + dy, r * 0.85); }
      else for (let i = 0; i < 9; i++) { const w = (3 + u * 15) * q.tn + 2; dot(x + (spread(i + q.gun * 9) - 0.5) * w * 1.5, y + (spread(i * 3 + q.gun) - 0.5) * w, r * 0.45); }
    }
    c.restore();
  }
  function drawPuffs(c) {
    const S = pics.smoke; if (!S || !ready(S)) return; c.save();
    for (const p of puffs) { if (p.age < 0) continue; const u = p.age / p.life, r = p.r + p.grow * p.age * (p.water ? 1 : 0.9 / (1 + p.age * 0.35)), a = p.water ? Math.min(1, p.age * 9) * (1 - u) : p.a * (1 - u) ** 1.15 * Math.min(1, p.age * 14); if (a < 0.015) continue; c.globalAlpha = Math.min(1, a) * (p.dark ? 0.8 : 1); c.setTransform(D, 0, 0, D, (p.x + ox) * D, (p.y + oy) * D); c.rotate(p.rot); c.drawImage(S, (p.cell % 4) * 240, (p.cell / 4 | 0) * 240, 240, 240, -r, -r, r * 2, r * 2); }
    c.restore();
  }
  function drawBits(c) {
    c.save(); for (const p of bits) { const u = p.age / p.life; c.globalAlpha = Math.min(1, (1 - u) * 2); c.fillStyle = p.c; if (p.kind === 'wood') { const dx = Math.cos(p.rot) * p.size, dy = Math.sin(p.rot) * p.size; c.strokeStyle = p.c; c.lineWidth = p.size * 0.45; c.beginPath(); c.moveTo(p.x - dx, p.y - dy); c.lineTo(p.x + dx, p.y + dy); c.stroke(); } else if (p.kind === 'cloth') { const s = p.size, f = Math.cos(p.rot); c.beginPath(); c.moveTo(p.x - s * f, p.y - s * 0.5); c.lineTo(p.x + s * f, p.y - s * 0.7); c.lineTo(p.x + s * f * 0.7, p.y + s * 0.8); c.lineTo(p.x - s * f * 0.8, p.y + s * 0.4); c.fill(); c.strokeStyle = '#6a4a2a88'; c.lineWidth = 0.8; c.stroke(); } else { c.beginPath(); c.arc(p.x, p.y, p.size, 0, 7); c.fill(); } } c.restore();
  }
  function drawWords(c) {
    const size = clamp(W / 52, 16, 23); c.save(); c.textAlign = 'center'; c.lineJoin = 'round'; c.font = `700 ${size}px ${getComputedStyle(document.documentElement).getPropertyValue('--serif')}`;
    for (const w of words) { const s = w.s, u = w.age / 1.9, x = clamp(s.x + (s.foe ? 0 : s.f.w * s.k * 0.1), 60, W - 60), y = s.y - (w.lift ?? 0) * size - s.f.h * s.k * 0.36 - ease(Math.min(1, u * 1.6)) * (still ? 0 : 30); c.globalAlpha = Math.min(1, (1 - u) * 3); w.rows.forEach(([text, col], i) => { const yy = y + i * size * 1.12; c.strokeStyle = '#1d100a'; c.lineWidth = size * 0.26; c.strokeText(text, x, yy); c.fillStyle = col; c.fillText(text, x, yy); }); }
    c.restore();
  }
  function ropes(c) {
    const o = b.player.order; if (o?.kind !== 'board' || o.t / o.total < 0.3) return; const us = ship(o.ship), e = ship(o.id), u = clamp((o.t / o.total - 0.3) * 4, 0, 1), n = us.f.w * us.k / 300; c.save(); c.strokeStyle = '#d9b77a'; c.lineWidth = 1.8 * n + 0.4;
    for (let i = 0; i < 4; i++) { const g = us.f.wl, a = at(us, [g[g.length - 4 - i * 3][0], g[g.length - 4 - i * 3][1] - us.f.h * 0.14]), z = at(e, [e.f.wl[2 + i * 3][0], e.f.wl[2 + i * 3][1] - e.f.h * 0.14]), x = mix(a[0], z[0], u), y = mix(a[1], z[1], u); c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo((a[0] + x) / 2, (a[1] + y) / 2 - 24 * n * (1.4 - u), x, y); c.stroke(); } c.restore();
    if (u >= 1 && rnd() < 0.16 && !paused) { const p = at(e, e.f.wl[3 + rnd() * 14 | 0]); flashes.push({ x: p[0], y: p[1] - e.f.h * e.k * 0.17, r: 13 * n, age: 0.02 }); puff({ x: p[0], y: p[1] - e.f.h * e.k * 0.17, r: 4 * n, grow: 11 * n, life: 0.9, a: 0.8 }); }
  }

  // ---- fire and hooks (the Asian seas) ----------------------------------------------------------------------------
  let thrown = [], held = null; // held: the ropes of a ship that throws hooks: u = how far they are, drop = they fall
  function pots(id) {
    const from = ship(id), to = ship(b.front); audio.play('sail');
    for (let i = 0; i < 4; i++) thrown.push({ from, to, spot: i + (i > 1 ? 1 : 0), age: -0.12 * i, arc: 70 + rnd() * 40 });
  }
  /** Five places along the deck where it can burn. */
  const flameAt = (s, i) => { const wl = s.f.wl, p = wl[Math.round((0.2 + i * 0.15) * (wl.length - 1))], [x, y] = at(s, [p[0], p[1] - s.f.h * (0.13 + spread(i * 7 + 2) * 0.07)]); return [x, y + s.bob]; };
  function flames(c, s) {
    if (!(s.burn > 0.03) || s.sink > 0.5) return; const n = s.f.w * s.k / 300, time = still ? 1 : clock; c.save();
    for (let i = 0; i < 5; i++) {
      const [x, y] = flameAt(s, i), h = (16 + 34 * s.burn) * n * (0.75 + 0.25 * Math.sin(time * 11 + i * 2.1)) * (0.7 + spread(i + 4) * 0.5), w = h * 0.5, lean = Math.sin(time * 7 + i) * w * 0.35 + w * 0.2;
      c.globalCompositeOperation = 'lighter'; glowDot(c, x, y - h * 0.3, h * 1.15, 0.5 * s.burn + 0.2); c.globalCompositeOperation = 'source-over';
      for (const [col, z] of [['#c93a10', 1], ['#ff8a1f', 0.7], ['#ffe08a', 0.38]]) { // a few thin tongues that lean and lick, not one drop
        c.globalAlpha = Math.min(0.92, 0.3 + s.burn); c.fillStyle = col; c.beginPath();
        for (let j = 0; j < 4; j++) { const q = spread(i * 5 + j), tall = h * z * (0.5 + q * 0.6) * (0.8 + 0.2 * Math.sin(time * (9 + j * 3) + i + j * 2)), bx = x + (j - 1.5) * w * 0.52 * z, tw = w * (0.3 + q * 0.18) * z, tip = bx + lean * 1.4 * z + Math.sin(time * 8 + j * 1.7 + i) * w * 0.22; c.moveTo(bx - tw, y + 1); c.bezierCurveTo(bx - tw * 1.3, y - tall * 0.45, tip - tw * 0.5, y - tall * 0.55, tip, y - tall); c.bezierCurveTo(tip + tw * 0.1, y - tall * 0.6, bx + tw * 1.5, y - tall * 0.42, bx + tw, y + 1); c.closePath(); } c.fill();
      }
    }
    c.restore();
  }
  function drawPots(c) {
    c.save(); for (const q of thrown) { if (q.age < 0) continue; const u = q.age / 0.8, [x0, y0] = at(q.from, [q.from.f.o[0] - q.from.f.w * 0.2, q.from.f.o[1] - q.from.f.h * 0.25]), [x1, y1] = flameAt(q.to, q.spot), n = mix(q.from.k, q.to.k, u), spot = v => [mix(x0, x1, v), mix(y0, y1, v) - Math.sin(Math.PI * v) * q.arc * n]; c.globalCompositeOperation = 'lighter'; for (let i = 5; i >= 0; i--) { const [x, y] = spot(Math.max(0, u - i * 0.035)); glowDot(c, x, y, (17 - i * 2) * n + 3, 0.8 - i * 0.12); } c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; const [x, y] = spot(u); c.fillStyle = '#5b2a16'; c.beginPath(); c.arc(x, y, 4.4 * n + 1.2, 0, 7); c.fill(); }
    c.restore();
  }
  function hooks(c) {
    if (!held) return; const e = ship(held.from), us = ship(held.to); if (!e || !us || e.sink > 0.2) { held = null; return; } const n = us.f.w * us.k / 300, u = ease(held.u); c.save(); c.lineCap = 'round'; c.globalAlpha = 1 - ease(clamp(held.drop * 1.6 - 0.6, 0, 1));
    for (let i = 0; i < 4; i++) {
      const g = us.f.wl, w = e.f.wl, p = w[Math.min(w.length - 1, 2 + i * 3)], q = g[Math.max(0, g.length - 3 - i * 3)], a = at(e, [p[0], p[1] - e.f.h * 0.15]), z = at(us, [q[0], q[1] - us.f.h * 0.15]), v = u * (0.9 + spread(i) * 0.1), sag = held.u >= 1 ? 6 : 30, x = mix(a[0], z[0], v), y = mix(a[1], z[1], v) - Math.sin(v * Math.PI) * 26 * n + held.drop * held.drop * 120 * n;
      const line = new Path2D(); line.moveTo(a[0], a[1]); line.quadraticCurveTo((a[0] + x) / 2, (a[1] + y) / 2 + (held.drop ? 40 : -sag * 0.4 + 10) * n, x, y); for (const [col, wide] of [['#2b1a10', 3.4], ['#e0c189', 1.7]]) { c.strokeStyle = col; c.lineWidth = wide * n + 0.5; c.stroke(line); }
      const r = 6.5 * n + 1.5; c.strokeStyle = '#15100d'; c.lineWidth = 2.1 * n + 0.6; c.beginPath(); c.moveTo(x + r * 1.3, y); c.lineTo(x - r * 0.2, y); c.moveTo(x + r * 0.2, y - r); c.quadraticCurveTo(x - r * 1.2, y - r * 0.7, x - r * 0.2, y); c.quadraticCurveTo(x - r * 1.2, y + r * 0.7, x + r * 0.2, y + r); c.stroke();
    }
    c.restore();
  }
  function burnOn(dt) {
    for (const q of thrown) { const before = q.age; q.age += dt; if (before < 0.8 && q.age >= 0.8) { const [x, y] = flameAt(q.to, q.spot); flashes.push({ x, y, r: 44 * q.to.k, age: 0 }); burst(x, y, q.to.k, 'spark', 6); if (!q.spot) audio.play('fire'); q.to.lit = true; } }
    thrown = thrown.filter(q => q.age < 0.8);
    const plan = b.plan?.kind === 'fire' ? b.plan : null, o = b.player.order;
    for (const s of ships) {
      const want = clock < (s.blaze ?? 0) ? 1 : plan?.victim === s.id && s.lit ? (0.25 + 0.5 * Math.min(1, plan.t / plan.total)) * (o?.kind === 'douse' ? 1 - 0.75 * o.t / o.total : 1) : 0; if (!plan) s.lit = false;
      s.burn = (s.burn ?? 0) + (want - (s.burn ?? 0)) * Math.min(1, dt * (want ? 4 : 2.2)); if (s.burn > 0.2 && rnd() < dt * (small ? 4 : 7)) { const [x, y] = flameAt(s, rnd() * 5 | 0); puff({ x, y: y - 14 * s.k, vx: 12, vy: -44 * s.k, r: 7 * s.k, grow: 17 * s.k, life: 1.9, a: 0.55 * s.burn + 0.15, dark: o?.kind !== 'douse' }); }
    }
    if (held) { if (held.drop) { held.drop += dt * 1.5; if (held.drop > 1.2) { const us = ship(held.to); for (let i = 0; i < 3; i++) splash(us.x + us.f.w * us.k * (0.25 + i * 0.14), us.y + 6, us.k * 0.8); audio.play('splash'); held = null; } } else if (b.plan?.kind === 'hook') held.u = Math.min(0.92, b.plan.t / b.plan.total); else if (!(ourShip(b, held.to)?.stun > 0)) held.drop = 0.01; }
  }

  let ox = 0, oy = 0, smoulder = 0;
  function advance(dt) {
    for (const p of puffs) { if (p.delay > 0) { p.delay -= dt; continue; } p.age += dt; const drag = Math.exp(-dt * 2.4); p.vx = p.vx * drag + dt * 7; p.vy = p.vy * drag - dt * (p.water ? -30 : 9); p.x += p.vx * dt; p.y += p.vy * dt; if (!still) p.rot += dt * 0.05; }
    for (const p of bits) { p.age += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt * (p.kind === 'cloth' ? 0.4 : 1); }
    for (const p of balls) p.age += dt; for (const p of flashes) p.age += dt; for (const p of words) p.age += dt;
    puffs = puffs.filter(p => p.age < p.life); bits = bits.filter(p => p.age < p.life); balls = balls.filter(p => p.age < VOLLEY.flight + 0.4); flashes = flashes.filter(p => p.age < 0.2); words = words.filter(p => p.age < 1.9);
    shake = Math.max(0, shake - dt * 1.9); burnOn(dt);
    for (const s of ships) { const want = b.plan?.id === s.id && b.plan.kind === 'broadside' ? 0.35 + 0.55 * b.plan.t / b.plan.total : 0; s.glow += (want - s.glow) * Math.min(1, dt * 5); }
    if ((smoulder -= dt) <= 0) { smoulder = small ? 0.34 : 0.22; for (const s of ships) { const share = body(s).hull / body(s).hullMax; if (share > 0.45 || s.sink > 0.8 || s.away > 0.2 || rnd() < share) continue; const n = s.f.w * s.k / 300, p = at(s, s.f.guns[rnd() * Math.min(3, s.f.guns.length) | 0]); puff({ x: p[0], y: p[1] - 20 * n + s.bob, vx: 8, vy: -34 * n, r: 6 * n, grow: 14 * n, life: 2.3, a: 0.5 + (0.45 - share) * 0.7 }); } }
  }
  function draw() {
    const c = cv.getContext('2d'), g = seaCv.getContext('2d'), time = clock + 2;
    painted = false; drawSea(g, time); const amp = still ? 0 : shake * shake * 13 * Math.min(1, W / 800); ox = Math.sin(clock * 71) * amp; oy = Math.sin(clock * 57 + 1) * amp;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.drawImage(seaCv, 0, 0); c.setTransform(D, 0, 0, D, ox * D, oy * D);
    for (const s of [...ships].sort((p, q) => p.y - q.y)) { drawShip(c, s, time); flames(c, s); if (!over && s.id === b.target && s.foe.state === 'fight') reticle(c, s); }
    if (line && !over) threat(c); ropes(c); hooks(c); drawPots(c); drawBits(c); drawPuffs(c); c.setTransform(D, 0, 0, D, ox * D, oy * D);
    c.save(); if (!still) c.globalCompositeOperation = 'lighter'; for (const f of flashes) glowDot(c, f.x, f.y, f.r * (1 + f.age * 5), (1 - f.age / 0.2) * (still ? 0.7 : 1)); c.restore();
    drawBalls(c); drawWords(c);
  }

  // ---- numbers and words round the picture ----------------------------------------------------------------------
  function hud() {
    const p = b.player, plan = b.plan, share = (v, m) => `${Math.max(0, v / m * 100).toFixed(1)}%`, num = (v, m) => `${v > 0 ? Math.max(1, Math.round(v / m * 100)) : 0}%`;
    put(ours.hull.bar, '--v', share(p.hull, p.hullMax)); put(ours.hull.num, 'text', num(p.hull, p.hullMax)); put(ours.sails.bar, '--v', share(p.sails, p.sailsMax)); put(ours.sails.num, 'text', num(p.sails, p.sailsMax));
    put(ours.guns.bar, '--v', share(p.reloadFull - p.reload, p.reloadFull)); put(ours.hull.row, 'data-low', p.hull < p.hullMax * 0.3);
    const a = answer(b), helps = a && a.possible && !a.set && !lesson, o = over ? null : p.order, help = lesson || !line ? null : relief(b);
    if (line) for (const s of fleetOf(b)) {
      const q = cards[s.id], front = s.id === b.front, turning = b.turn?.id === s.id, state = s.out ? 'out' : o?.ship === s.id ? o.kind : turning ? 'turn' : s.stun > 0 ? (held?.to === s.id ? 'held' : 'stun') : front ? 'front' : 'behind', words = t(`battle.card.${state}`), hull = num(s.hull, s.hullMax).slice(0, -1);
      put(q.hull.bar, '--v', share(s.hull, s.hullMax)); put(q.sails.bar, '--v', share(s.sails, s.sailsMax)); put(q.guns.bar, '--v', s.out ? '0%' : turning ? share(b.turn.t, b.turn.total) : share(s.reloadFull - s.reload, s.reloadFull)); put(q.num, 'text', hull); put(q.state, 'text', words);
      put(q.q, 'aria-pressed', front && !s.out); put(q.q, 'data-state', state); put(q.q, 'data-low', s.hull < s.hullMax * 0.3); put(q.q, 'data-threat', front && !!plan && AT_FRONT.includes(plan.kind)); put(q.q, 'data-help', help === s.id || !!helps && a.ship === s.id); put(q.q, 'aria-disabled', !!refusal(b, { kind: 'front', id: s.id })); put(q.q, 'aria-label', `${name(s.id)}${t('mark.stop')}${t('battle.hull')} ${hull}%. ${words}`);
    }
    for (const id of SHOT) { put(shots[id], 'aria-checked', b.shot === id); put(shots[id], 'tabindex', b.shot === id ? 0 : -1); put(shots[id], 'data-help', !!helps && a.shot === id); }
    for (const id of ['repair', 'board', 'retreat']) { const no = refusal(b, { kind: id }), on = !over && (p.order?.kind === id || id === 'repair' && p.order?.kind === 'douse'); put(orders[id], 'aria-disabled', !!no); put(orders[id], 'data-on', on); put(orders[id].lastChild, '--v', on ? share(p.order.t, p.order.total) : '0%'); }
    const burns = !over && (plan?.kind === 'fire' || p.order?.kind === 'douse'); put(orders.repair, 'data-help', !!helps && a.order === 'repair'); put(orderLabel.repair, 'text', t(burns ? 'battle.douse' : 'battle.repair'));
    const prey = enemy(b, b.target), near = prey?.state === 'fight' && prey.resolve <= FOE.boardAt; put(orderLabel.cost, 'text', near && !o ? t('battle.boardCost', { n: Math.round(boardCost(prey) / ourShip(b, b.front).hullMax * 100) }) : '');
    put(orders.board, 'data-help', !refusal(b, { kind: 'board' }) && !helps); put(orderLabel.retreat, 'text', t(p.order?.kind === 'retreat' && !over ? 'battle.stay' : 'battle.retreat')); put(orderLabel.left, 'text', burns ? t('battle.douse.free') : t('battle.repairs', { n: afloat(b).reduce((n, s) => n + Math.max(0, s.repairs - s.repairsUsed), 0) }));
    for (const e of b.enemies) {
      const q = plate[e.id], s = ship(e.id), mine = plan?.id === e.id, fights = e.state === 'fight';
      put(q.p, 'aria-pressed', fights && b.target === e.id); put(q.p, 'data-state', fights ? (mine ? 'plan' : e.resolve <= FOE.boardAt ? 'ready' : 'fight') : e.state); put(q.p, 'aria-disabled', !fights); q.p.tabIndex = fights ? 0 : -1;
      put(q.row.hull.bar, '--v', share(e.hull, e.hullMax)); put(q.row.sails.bar, '--v', share(e.sails, e.sailsMax)); put(q.row.resolve.bar, '--v', `${e.resolve > FOE.boardAt ? Math.max(e.resolve, FOE.boardAt + 8) : Math.min(e.resolve, FOE.boardAt - 6)}%`); // never level with the mark: above it or below it
      put(q.state, 'text', t(!fights ? `battle.state.${e.state}` : mine ? `battle.state.${plan.kind}` : e.resolve <= FOE.boardAt ? 'battle.state.ready' : e.alone ? 'battle.state.alone' : e.sails <= FOE.crippled ? 'battle.state.crippled' : e.manner ? `battle.manner.${mannerOf(e)}` : e.trait ? `battle.trait.${e.trait}` : 'battle.state.fight'));
      put(q.load, '--v', !fights ? '0%' : mine ? share(plan.t, plan.total) : share(e.reloadFull - e.reload, e.reloadFull));
      if (!s) continue; // pictures are still loading
      put(q.p, 'data-gone', !fights && clock - (s.endAt ?? clock) > 2.4);
    }
    if (ships.length) placePlates();
    let top = '', sub = '', kind = '', mark = '', bar = 0, can = false;
    if (lesson || over) { /* the lesson says it */ }
    else if (plan) { top = t(`battle.warn.${plan.kind}`, { name: name(plan.id) }); kind = 'warn'; mark = a.shot ?? (a.order === 'repair' ? 'repair' : 'sail'); bar = Math.min(1, plan.t / plan.total); if (a.done) { sub = !a.order ? t('battle.coming') : a.order === 'repair' ? t('battle.busy.douse') : t('battle.busy.front', { name: name(b.turn?.id ?? b.front) }); kind = 'set'; } else if (a.possible) { can = !a.set; sub = a.order ? t(`battle.do.${a.order}`, { name: a.ship ? name(a.ship) : '' }) : t(`battle.${a.set ? 'set' : b.shot === a.shot ? 'aim' : 'do'}.${a.shot}`, { name: name(plan.id) }); kind = a.set ? 'set' : 'warn'; } else { sub = help ? t('battle.late.swap', { name: name(help) }) : t(`battle.late.${plan.kind}`); mark = ''; } }
    else if (toast && clock < toast.until) { top = toast.text; sub = toast.sub ?? ''; mark = toast.mark ?? ''; kind = toast.kind || 'info'; }
    else if (p.order) { top = t(`battle.busy.${line && p.order.kind === 'repair' ? 'mend' : p.order.kind}`, { name: p.order.id ? name(p.order.id) : p.order.ship ? name(p.order.ship) : '' }); kind = 'info'; mark = p.order.kind; bar = p.order.t / p.order.total; }
    put(banner, 'hidden', !top); put(bTop, 'text', top); put(bSub, 'text', sub); put(banner, 'data-kind', kind); put(banner, 'aria-disabled', !can); banner.tabIndex = can ? 0 : -1; put(bBar, '--v', `${(bar * 100).toFixed(1)}%`); if (bIcon.cbMark !== mark) { bIcon.cbMark = mark; bIcon.replaceChildren(...(mark ? [icon(mark)] : [])); }
    if (loaded && !over) music?.hush(paused || !!lesson); put(noteTop, 'text', t(loaded ? 'battle.paused' : 'battle.loading')); put(noteSub, 'text', loaded ? t('battle.pausedHint') : '');
  }

  /** Above the masts, inside the picture, clear of the pause button and of each other. Three on a phone stand in one row and point at their ships. */
  function placePlates() {
    const pad = 7, shape = game.dataset.shape, corner = shape !== 'wide' ? 62 : 0, row = shape === 'tall' && b.enemies.length > 1, high = shape === 'tall' ? 74 : 58;
    const spots = b.enemies.map(e => { const q = plate[e.id], s = ship(e.id), w = q.w ??= q.p.offsetWidth, h = q.h ??= q.p.offsetHeight, y = row ? high : clamp(s.y - s.f.o[1] * s.k - h - 11, shape === 'tall' ? high : pad, H - h - 60); return { q, s, w, h, y, x: clamp(s.x - w / 2, y < 56 ? Math.max(pad, corner) : pad, W - w - pad) }; }).sort((p, q) => p.s.tx - q.s.tx);
    if (row) spots.forEach((p, i) => { p.x = (W - spots.length * p.w - (spots.length - 1) * 5) / 2 + i * (p.w + 5); });
    else if (spots.length > 2) { for (let i = spots.length - 2; i >= 0; i--) for (const r of spots.slice(i + 1)) { const l = spots[i]; if (l.y < r.y + r.h + 9 && r.y < l.y + l.h + 9) l.x = Math.max(pad, Math.min(l.x, r.x - l.w - 9)); } } else {
      const [l, r] = spots, over = r && l.y < r.y + r.h + 9 && r.y < l.y + l.h + 9 ? l.x + l.w + 9 - r.x : 0; if (over > 0) { r.x = Math.min(r.x + over, W - r.w - pad); l.x = Math.max(l.y < 56 ? corner : pad, Math.min(l.x, r.x - l.w - 9)); }
    }
    for (const { q, s, x, y, w } of spots) { put(q.p, '--px', `${clamp(s.x - x, 14, w - 14).toFixed(0)}px`); if (Math.abs(x - q.x) + Math.abs(y - q.y) > 0.7) { q.x = x; q.y = y; q.p.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; q.p.style.visibility = ''; } }
  }

  // ---- what the rules report ------------------------------------------------------------------------------------
  const warned = new Set(); let toldGuns = false;
  const lose = (s, e) => word(s, [[t('battle.lost.hull', { n: Math.round(e.hull / body(s).hullMax * 100) }), '#ff9a7c']]);
  function report(e) {
    if (e.type === 'fire') fire(e);
    else if (e.type === 'land') { hit(e); if (e.heavy && ourShip(b, e.to)) { blow += e.hull / ourShip(b, e.to).hullMax * 100; if (e.last) { if (Math.round(blow) && !b.plan) cost(t('battle.cost.broadside', { n: Math.round(blow) }), 'broadside'); blow = 0; } } }
    else if (e.type === 'warn') { audio.play('warn'); toast = null; aimed = false; tooLate = null; const a = answer(b); live.textContent = `${t(`battle.warn.${e.plan}`, { name: name(e.id) })}${t('mark.stop')}${a.order ? t(`battle.do.${a.order}`, { name: a.ship ? name(a.ship) : '' }) : t(`battle.${b.shot === a.shot ? 'aim' : 'do'}.${a.shot}`, { name: name(e.id) })}`; blow = 0; if (e.plan === 'fire') pots(e.id); if (e.plan === 'hook') { held = { from: e.id, to: b.front, u: 0, drop: 0 }; audio.play('hook'); } }
    else if (e.type === 'burned') { const s = ship(e.to); s.blaze = clock + 2.6; audio.play('fire'); s.roll -= 0.02; if (!still) shake = Math.min(1, shake + 0.3); lose(s, e); cost(t('battle.cost.fire', { n: Math.round(e.hull / body(s).hullMax * 100) }), 'fire'); }
    else if (e.type === 'hooked') { const s = ship(e.to); s.roll += 0.05; audio.play('hook'); if (!still) shake = Math.min(1, shake + 0.35); burst(s.x + s.f.w * s.k * 0.3, s.y - 24 * s.k, s.f.w * s.k / 300, 'wood', 14); if (held) held.u = 1; lose(s, e); cost(t('battle.cost.hook', { n: Math.round(e.hull / body(s).hullMax * 100) }), 'hook'); }
    else if (e.type === 'broken') { if (e.plan === 'fire') { const s = ships.find(q => q.burn > 0.05); if (s) for (let i = 0; i < 8; i++) { const [x, y] = flameAt(s, i % 5); puff({ x, y, vx: (rnd() - 0.5) * 30, vy: -46 * s.k, r: 8 * s.k, grow: 26 * s.k, life: 1.5, a: 0.95 }); } } if (e.plan === 'hook' && held) held.drop = 0.01; audio.play('bell'); say(t(`battle.broken.${e.plan}`), 'good', 2.4); brokenAt = b.tick / TPS; ship(e.id).roll += 0.03; }
    else if (e.type === 'rammed' || e.type === 'swarmed') { const s = ship(e.id), us = ship(e.to), n = us.f.w * us.k / 300, x = (s.x - s.f.w * s.k * 0.35 + us.x + us.f.w * us.k * 0.4) / 2, y = us.y - 16 * n; burst(x, y, n * 1.4, 'wood', 26); for (let i = 0; i < 5; i++) splash(x + (rnd() - 0.5) * 90 * n, us.y + 12 * n, n); us.roll -= 0.07; s.roll += 0.05; if (!still) shake = 1; audio.play('hit'); audio.play('cannon'); word(us, [[t('battle.lost.hull', { n: Math.round(e.hull / body(us).hullMax * 100) }), '#ff9a7c']]); cost(e.type === 'swarmed' ? t('battle.swarmed', { name: name(e.to) }) : t('battle.cost.ram', { n: Math.round(e.hull / body(us).hullMax * 100) }), e.type === 'swarmed' ? 'swarm' : 'ram'); }
    else if (e.type === 'repaired') { const s = ship(e.id); audio.play('buy'); word(s, [[t('battle.gain.hull', { n: Math.round(e.hull / body(s).hullMax * 100) }), '#b8f0c4']]); }
    else if (e.type === 'mended') { const s = ship(e.id); audio.play('buy'); word(s, [[t('battle.gain.hull', { n: Math.round(e.hull / s.foe.hullMax * 100) }), '#ffd978']]); cost(t('battle.cost.mend', { n: Math.round(e.hull / s.foe.hullMax * 100) }), 'mend'); }
    else if (e.type === 'front') { slots(); if (line) live.textContent = t('battle.front.now', { name: name(e.id) }); }
    else if (e.type === 'out') { const s = ship(e.id), last = !afloat(b).length; s.endAt = clock; s.end = last ? 'lost' : 'out'; if (!last) { say(t('battle.is.out', { name: name(e.id) }), 'warn', 3.4); audio.play('bell'); } }
    else if (e.type === 'fought') { const s = ship(e.id); word(s, [[t('battle.lost.hull', { n: Math.round(e.hull / body(s).hullMax * 100) }), '#ff9a7c']]); }
    else if (e.type === 'silenced') { const s = ship(e.id), n = s.f.w * s.k / 300; for (let i = 0; i < 3; i++) puff({ x: s.x + (rnd() - 0.5) * 60 * n, y: s.y - 22 * n, vy: -26 * n, r: 8 * n, grow: 16 * n, life: 1.5, a: 0.75, dark: true }); if (!toldGuns && e.shot === 'round' && !b.plan && !setup.hintFirst) { toldGuns = true; say(t('battle.silenced', { name: name(e.id) }), 'good', 3); } }
    else if (e.type === 'afraid') { if (e.alone) say(t('battle.alone', { name: name(e.id) }), 'good', 3.4); word(ship(e.id), [[t('battle.lost.resolve', { n: e.resolve }), '#ffd978']]); }
    else if (e.type === 'drift') say(t('battle.drift'), 'info', 3.4);
    else if (['sunk', 'struck', 'boarded', 'escaped'].includes(e.type)) {
      const s = ship(e.id); s.endAt = clock; s.end = e.type; if (e.type === 'escaped') cost(t('battle.is.escaped', { name: name(e.id) }), 'flee'); else say(t(`battle.is.${e.type}`, { name: name(e.id) }), 'good', 3);
      if (e.type === 'sunk') { const n = s.f.w * s.k / 300; for (let i = 0; i < 9; i++) puff({ x: s.x + (rnd() - 0.5) * 130 * n, y: s.y - rnd() * 60 * n, vx: (rnd() - 0.5) * 70 * n, vy: -40 * n, r: 16 * n, grow: 24 * n, life: 2.2 + rnd(), a: 0.9 }); burst(s.x, s.y - 40 * n, n * 1.3, 'wood', 24); flashes.push({ x: s.x, y: s.y - 30 * n, r: 90 * n, age: 0 }); if (!still) shake = Math.min(1, shake + 0.55); audio.play('cannon'); audio.play('splash'); } else audio.play('bell');
    } else if (e.type === 'end') {
      over = true; endAt = clock + (e.outcome === 'retreated' ? 2.4 : 3.6); if (e.outcome === 'retreated') { for (const s of ships) if (s.mine && !s.mine.out) { s.end = 'retreated'; s.endAt = clock; } } finale.textContent = t(`battle.end.${e.outcome}`); finale.dataset.kind = e.outcome; finale.hidden = false; live.textContent = finale.textContent; game.classList.add('cb-over'); music?.hush(false);
      if (e.outcome === 'retreated' || !music?.audible) audio.play(e.outcome === 'won' ? 'win' : e.outcome === 'lost' ? 'lose' : 'sail'); else music.phrase(e.outcome === 'won' ? 'victory' : 'loss');
    }
    const foe = enemy(b, b.target); // a loaded chain has no work left
    if (e.type === 'land' && e.last && b.shot === 'chain' && !b.plan && !over && foe?.state === 'fight' && foe.sails <= FOE.crippled && !warned.has(foe.id) && !setup.hintFirst) { warned.add(foe.id); say(t('battle.sailsGone'), 'info', 3.4); }
  }

  /** The music follows the fight. Once it is nearly decided it stays so: a mood that jumps to and fro is tiring. */
  let close = false;
  function score() {
    const foes = fighting(b), front = ourShip(b, b.front); close ||= afloat(b).length === 1 && front.hull < front.hullMax * 0.3 || foes.length === 1 && (foes[0].hull < foes[0].hullMax * 0.4 || foes[0].resolve <= FOE.boardAt);
    music.mood(b.plan ? 'warning' : close ? 'end' : 'calm');
  }
  function frame(now) {
    if (gone) return; frameId = requestAnimationFrame(frame);
    if (!loaded || document.hidden) { last = now; return; }
    if (scene.clientWidth !== W || scene.clientHeight !== H) { layout(); for (const q of Object.values(plate)) { q.w = q.h = undefined; } }
    if (timing.slow && (timing.skip = !timing.skip)) return; // a slow machine gets every second frame, whole
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    const stop = paused || !!lesson; if (stop && !dirty) return;
    const began = performance.now();
    if (!stop) {
      const a = setup.hintFirst && b.plan ? answer(b) : null, pace = a?.possible && !a.set ? 0.3 : 1; // in the first battle a warning waits for somebody who still reads; the rules count the same ticks
      clock += dt * pace; owed += dt * pace;
      while (owed >= TICK && !lesson) { owed -= TICK; if (b.plan) { const a = answer(b); if (a.done || !a.set || a.possible) aimed = a.done || a.set; tooLate = !aimed && a.set ? a.shot : null; } for (const e of step(b)) report(e); if (!over) lessons(); }
      if (before && !b.plan && !over) goBack();
      if (music && !over) score();
      if (!introduced && !lesson && !toast && clock > 0.8) { introduced = true; if (!setup.hintFirst) about(b.target); }
      advance(dt * pace); if (clock >= endAt) { finishUp(); return; }
    }
    for (const s of ships) place(s, clock + 2, stop ? 0 : dt);
    draw(); hud(); dirty = false;
    const spent = performance.now() - began; timing.sum += spent; timing.n++; timing.max = Math.max(timing.max, spent); if (timing.all.length < 9000) timing.all.push(spent); if (timing.n % 60 === 0) { timing.slow = timing.sum / 60 > 13; timing.sum = 0; }
  }
  function finishUp() { if (gone) return; const result = summary(b); destroy(); onEnd?.(result); }
  function destroy() {
    if (gone) return; gone = true; cancelAnimationFrame(frameId); document.removeEventListener('visibilitychange', onHide); removeEventListener('keydown', onKey, true); game.remove();
  }
  document.addEventListener('visibilitychange', onHide); addEventListener('keydown', onKey, true); // window, capture phase: Escape stays with us
  pauseLook(); hud(); game.classList.add('cb-loading');
  const wanted = picturesFor(setup), dressed = style().then(() => { for (const e of [game, veil, bar, bar.firstChild]) e.style.cssText = ''; pause.style.visibility = deck.style.visibility = ''; });
  let shown = 0; const watch = setInterval(() => { const all = wanted.map(n => files.get(n)).filter(Boolean), size = all.reduce((n, f) => n + f.size, 0); shown = Math.max(shown, all.reduce((n, f) => n + f.size * f.part, 0) / size || 0); bar.firstChild.style.width = `${(shown * 100).toFixed(0)}%`; bar.setAttribute('aria-valuenow', (shown * 100).toFixed(0)); if (loaded || gone) clearInterval(watch); }, 100);
  Promise.all([dressed, fleet(), ...wanted.map(async n => { pics[n] = await picture(n); })]).then(async () => {
    for (const n of ['brig', 'flagship']) if (Object.values(pics).some(i => !ready(i)) && !pics[n]) pics[n] = await picture(n); // a missing ship gets a stand-in
    if (gone) return; buildShips(); layout(); loaded = true; game.classList.remove('cb-loading'); if (document.hidden) setPaused(true);
  });
  frameId = requestAnimationFrame(frame);
  return { destroy, debug: { b, timing, pause: setPaused, get clock() { return clock; }, get lesson() { return lesson?.id ?? null; }, get ships() { return ships; } } };
}
