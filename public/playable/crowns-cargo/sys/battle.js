// The rules of the sea battle. Pure and deterministic: no DOM, no clock, no Math.random. 20 ticks a second.
// A battle is plain data (JSON-safe). step() returns what happened in this tick, for the screen and the sounds.
import { DRIFT, DRIFT_FLEET, EFFECTS, FAIR, FOE, FOES, LEVELS, LINE, MANNERS, MIGHT, ORDERS, PACK, PACK3, PLANS, PLAYER, ROLES, SAME_AS, SHOTS, TPS, TRAITS, VOLLEY } from '../data/battle.js';

const ticks = seconds => Math.max(1, Math.round(seconds * TPS));
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

/** mulberry32; the state lives in the battle */
function random(b) {
  b.rng = (b.rng + 0x6d2b79f5) >>> 0;
  let t = b.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const ownShip = (p, id, late = 0) => ({
  id, name: p.name, nameKey: p.nameKey, sprite: p.sprite, hull: clamp(p.hull, 1, p.hullMax), hullMax: p.hullMax,
  sails: clamp(p.sails, 0, p.sailsMax), sailsMax: p.sailsMax, guns: p.guns, side: Math.max(1, Math.ceil(p.guns / 2)), repairs: p.repairs, repairsUsed: 0,
  reload: ticks(PLAYER.firstVolley + late), reloadFull: ticks(PLAYER.firstVolley + late), stun: 0, out: false,
});

/**
 * @param {{seed: number, player?: object, fleet?: object[], enemies: object[], effects?: object, hintFirst?: boolean}} setup see STEP2.md and STEP3.md
 * Our ships are b.player (the flagship; she also carries the running order) and b.mates. b.front is the id of the ship in front.
 */
export function createBattle(setup) {
  const fleet = setup.fleet ?? [setup.player], many = setup.enemies.length, pack = many > 2 ? PACK3 : many > 1 ? PACK : { hull: 1, crew: 1, damage: 1 };
  const player = { ...ownShip(fleet[0], setup.fleet ? fleet[0].id : 'player'), order: null };
  const b = {
    tick: 0, rng: setup.seed >>> 0, first: !!setup.hintFirst, shot: 'round', target: null, outcome: null, drift: 1,
    long: fleet.length > 1 || many > 2 || setup.enemies.some(e => e.manner || (e.might ?? 1) > 1.25),
    player, mates: fleet.slice(1).map((p, i) => ownShip(p, p.id, 0.55 * (i + 1))), front: player.id, turn: null, effects: { ...EFFECTS, ...setup.effects },
    enemies: [], shots: [], blows: {}, plan: null, planAt: ticks(PLANS.first), planned: 0,
  };
  const traits = Object.keys(TRAITS);
  setup.enemies.forEach((e, i) => {
    const kind = SAME_AS[e.sprite] ?? (Object.hasOwn(FOES, e.sprite) ? e.sprite : 'sloop'), base = FOES[kind], rank = clamp(e.level | 0, 1, 3), level = LEVELS[rank], manner = MANNERS[e.manner];
    const might = e.might ?? 1, blow = level.damage * (e.might ? pack.mighty ?? pack.damage : pack.damage) * might ** MIGHT.damage, hull = Math.round(base.hull * level.hull * pack.hull * might);
    const reload = ticks(FOE.firstVolley + i * 1.7 + random(b) * 0.6), pick = traits[Math.floor(random(b) * traits.length)];
    b.enemies.push({
      id: e.id, name: e.name, nameKey: e.nameKey, sprite: e.sprite, kind, level: rank, manner: manner ? e.manner : null, trait: level.traits && !b.first && !manner ? pick : null,
      hull, hullMax: hull, sails: 100, sailsMax: 100, resolve: 100, side: base.guns, guns: base.guns, grit: base.crew * pack.crew * (manner?.crew ?? 1) * Math.sqrt(might), crew: base.crew * pack.crew * might * (manner?.crew ?? 1), damage: base.damage * blow, ram: base.ram * blow * (manner?.ram ?? 1), ...(e.mends && { mends: e.mends }),
      reload, reloadFull: reload, state: 'fight', calm: 0, fleeAt: 0, plans: 0,
    });
  });
  b.target = b.enemies[0]?.id ?? null;
  return b;
}

export const enemy = (b, id) => b.enemies.find(e => e.id === id);
export const fighting = b => b.enemies.filter(e => e.state === 'fight');
export const fleetOf = b => [b.player, ...b.mates];
export const afloat = b => fleetOf(b).filter(s => !s.out);
export const own = (b, id) => fleetOf(b).find(s => s.id === id);
const role = s => ROLES[s.sprite] ?? ROLES.caravel;
const share = s => s.hull / s.hullMax;
/** Whom Repair would mend: the worst hull among the ships that still have timber. null when nobody can be mended. */
export const patient = b => afloat(b).filter(s => s.repairs > s.repairsUsed && s.hull < s.hullMax).sort((x, y) => share(x) - share(y))[0] ?? null;

const aimOf = (b, s) => (s.id === b.front ? PLAYER.accuracy : role(s).behind ?? LINE.behind) * b.effects.aim;
/** Busy with an order, or out of the fight: her guns do not even load. */
const silent = (b, s) => s.out || b.player.order?.kind === 'retreat' || b.player.order?.ship === s.id;
const turnLeft = (b, s) => (b.turn?.id === s.id ? b.turn.total - b.turn.t : 0);
const gapOf = side => Math.min(VOLLEY.gap, 0.9 / side); // a long side fires quicker, so that it is done within a second
/** Balls of one volley that are certain to hit. */
const sureHits = (b, s) => Math.max(b.mates.length ? 0 : 1, Math.floor(s.side * Math.min(1, aimOf(b, s))));

/**
 * The `might` that makes these enemies a fair fight for this fleet (about a minute). hard: 1 = usual, 0.7 = easy, 1.25 = dangerous.
 * It weighs their hulls against our guns.
 */
export function mightFor(fleet, enemies, hard = 1) {
  const pack = enemies.length > 2 ? PACK3 : enemies.length > 1 ? PACK : { hull: 1 }, side = s => Math.ceil(s.guns / 2) / FAIR.side / (role(s).reload ?? 1);
  const guns = fleet.reduce((n, s, i) => n + side(s) * (i ? (role(s).behind ?? LINE.behind) / PLAYER.accuracy : 1), 0);
  const hulls = enemies.reduce((n, e) => n + (FOES[SAME_AS[e.sprite] ?? e.sprite] ?? FOES.sloop).hull * LEVELS[clamp(e.level | 0, 1, 3)].hull * pack.hull, 0);
  return Math.round(clamp(FAIR.hull * guns / hulls * hard, 0.8, 9) * 100) / 100;
}

/** Seconds a retreat would take now. The slowest of us and the quickest of them decide. */
export function retreatSeconds(b) {
  const r = ORDERS.retreat, chase = Math.max(0, ...fighting(b).map(e => e.sails / e.sailsMax)), sails = Math.min(...afloat(b).map(s => s.sails / s.sailsMax));
  return (r.time + r.slow * (1 - sails) - r.chase * (1 - chase)) * b.effects.retreat;
}
/** Seconds this ship needs to take the front. */
export const turnSeconds = (b, s) => (role(s).turn ?? LINE.turn) * b.effects.turn;

/** Is this command possible now? null when it is, otherwise the reason. */
export function refusal(b, { kind, id }) {
  const o = b.player.order, foe = enemy(b, id ?? b.target);
  if (b.outcome) return 'over';
  if (kind === 'shot') return Object.hasOwn(SHOTS, id) ? null : 'unknown';
  if (kind === 'target') return foe?.state !== 'fight' ? 'gone' : o?.kind === 'board' && !b.mates.length ? 'busy' : null;
  if (kind === 'front') {
    const s = own(b, id);
    return !s || s.out ? 'gone' : b.front === id ? 'front' : b.turn || o?.kind === 'retreat' || (o?.ship && [id, b.front].includes(o.ship)) ? 'busy' : null;
  }
  if (kind === 'retreat') return o && o.kind !== 'retreat' ? 'busy' : null;
  if (o) return 'busy';
  if (kind === 'repair' && b.plan?.kind === 'fire') return null; // Douse: always possible, also while a ship changes places
  if (kind === 'repair') return patient(b) ? null : afloat(b).every(s => s.repairs <= s.repairsUsed) ? 'none' : afloat(b).every(s => s.hull >= s.hullMax) ? 'whole' : 'none';
  if (kind === 'board') return foe?.state !== 'fight' ? 'gone' : foe.resolve > FOE.boardAt ? 'resolve' : b.turn ? 'busy' : boardCost(foe) >= own(b, b.front).hull ? 'weak' : null;
  return 'unknown';
}

/** What breaks the running plan: a `shot`, or an `order` ('repair' puts out a fire, 'front' escapes the hooks), and whether it can still be done in time. null without a plan. */
export function answer(b) {
  const plan = b.plan;
  if (!plan) return null;
  const left = plan.total - plan.t;
  if (plan.kind === 'fire') { const done = b.player.order?.kind === 'douse'; return { order: 'repair', done, set: done, possible: !done && !refusal(b, { kind: 'repair' }) && ticks(PLANS.fire.douse * b.effects.repairTime) <= left }; }
  if (plan.kind === 'hook') { // `ship`: the soundest one that can still be in front in time
    const done = !!b.turn, sound = s => s.hull / (role(s).hurt ?? 1) / (role(s).guard ?? 1), able = done ? [] : afloat(b).filter(s => !refusal(b, { kind: 'front', id: s.id }) && ticks(turnSeconds(b, s)) <= left).sort((x, y) => sound(y) - sound(x));
    return { order: 'front', ship: able[0]?.id ?? null, done, set: done, possible: able.length > 0 };
  }
  const shot = Object.keys(SHOTS).find(s => SHOTS[s].answers.includes(plan.kind));
  const done = b.shots.filter(s => s.to === plan.id && s.shot === shot && s.hit).length + plan.got >= plan.need;
  let hits = 0;
  for (const s of afloat(b)) if (!silent(b, s) && s.reload + s.stun + turnLeft(b, s) + ticks(2 * gapOf(s.side) + VOLLEY.flight) <= left) hits += sureHits(b, s);
  return { shot, done, set: b.shot === shot && b.target === plan.id, possible: !done && hits >= plan.need };
}

/** Who should take a blow that can no longer be stopped: a much sounder ship that can still be in front in time, or null. */
export function relief(b) {
  const plan = b.plan, a = answer(b), front = own(b, b.front), sound = s => s.hull / (role(s).hurt ?? 1) / (role(s).guard ?? 1);
  if (!plan || a.possible || a.done || !['ram', 'swarm', 'broadside'].includes(plan.kind)) return null;
  const all = afloat(b).filter(s => !refusal(b, { kind: 'front', id: s.id }) && ticks(turnSeconds(b, s)) + ticks(0.8) <= plan.total - plan.t).sort((x, y) => sound(y) - sound(x));
  return all[0] && sound(all[0]) > sound(front) * 1.4 ? all[0].id : null;
}

/** Guns a side she can still fire: Round shot silences them one by one. */
const gunsLeft = e => Math.max(1, Math.round(e.guns * (FOE.gunsStay + (1 - FOE.gunsStay) * share(e))));
/** Hull it costs to board this ship now: the more heart her crew has left, the harder they fight. */
export const boardCost = e => Math.round(ORDERS.board.hull + ORDERS.board.fight * e.resolve / FOE.boardAt * e.grit);

/** Gives an order. Returns true when it was taken. A second `retreat` takes the first one back. */
export function command(b, order) {
  if (refusal(b, order)) return false;
  const p = b.player, { kind, id } = order;
  if (kind === 'shot') b.shot = id;
  else if (kind === 'target') b.target = id ?? b.target;
  else if (kind === 'front') b.turn = { id, t: 0, total: ticks(turnSeconds(b, own(b, id))) };
  else if (kind === 'retreat' && p.order) p.order = null;
  else if (kind === 'retreat') { p.order = { kind, t: 0, total: ticks(retreatSeconds(b)), id: null, ship: null }; b.turn = null; }
  else if (kind === 'repair' && b.plan?.kind === 'fire') p.order = { kind: 'douse', t: 0, total: ticks(PLANS.fire.douse * b.effects.repairTime), id: null, ship: b.plan.victim };
  else if (kind === 'repair') { const ship = patient(b); ship.repairsUsed++; p.order = { kind, t: 0, total: ticks(ORDERS.repair.time * b.effects.repairTime), id: null, ship: ship.id }; }
  else {
    if (id) b.target = id;
    p.order = { kind, t: 0, total: ticks(ORDERS.board.time * b.effects.board), id: b.target, ship: b.front, cost: boardCost(enemy(b, b.target)) };
    if (b.plan?.id === b.target) { b.plan = null; nextPlan(b); } // grappled ships have no plans
  }
  return true;
}

/** Fires one side. Which guns hit is known now; what it does happens when each ball lands. */
function volley(b, from, to, shot, guns, accuracy, damage, heavy, out) {
  const want = guns * Math.min(1, accuracy), count = Math.min(guns, Math.floor(want) + (random(b) < want % 1 ? 1 : 0)), order = [...Array(guns).keys()], gap = gapOf(guns);
  for (let i = guns - 1; i > 0; i--) { const j = Math.floor(random(b) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const hits = new Set(order.slice(0, count));
  for (let gun = 0; gun < guns; gun++) {
    const fire = b.tick + Math.round(gun * gap * TPS);
    b.shots.push({ from, to, shot, gun, hit: hits.has(gun), damage, heavy, fire, land: fire + ticks(VOLLEY.flight), last: gun === guns - 1 });
  }
  out.push({ type: 'volley', from, to, shot, guns, heavy });
}

const reloadOf = (b, s) => ticks(PLAYER.reload * (role(s).reload ?? 1) * b.effects.reload * (1 + PLAYER.slow * (1 - s.sails / s.sailsMax)));
const foeReload = (b, e) => ticks(FOES[e.kind].reload * (TRAITS[e.trait]?.reload ?? 1) * (1 + FOE.slow * (1 - e.sails / e.sailsMax)) * (0.94 + random(b) * 0.12));
const heartOf = e => (e.alone ? FOE.aloneHeart : 100) * (1 - FOE.heart * (1 - share(e)));
const endOf = b => (b.long ? DRIFT_FLEET : DRIFT).end;

function finish(b, outcome, out) {
  b.outcome = outcome;
  b.plan = null;
  out.push({ type: 'end', outcome });
}

function leave(b, e, state, out) {
  const o = b.player.order;
  e.state = state;
  if (b.plan?.id === e.id) { b.plan = null; nextPlan(b); }
  if (o?.kind === 'douse' && !b.plan) b.player.order = null;
  if (o?.kind === 'board' && o.id === e.id) b.player.order = null;
  out.push({ type: state, id: e.id });
  const rest = fighting(b);
  for (const x of rest) { // the others see it: a sinking ship frightens them, and the last one alone soon gives up
    const fear = (state === 'sunk' ? FOE.fear : 0) + (rest.length === 1 ? FOE.alone : 0);
    x.resolve = Math.max(1, x.resolve - fear); if (rest.length === 1) x.alone = true; if (fear) out.push({ type: 'afraid', id: x.id, resolve: fear, alone: rest.length === 1 });
  }
  const next = rest[0];
  if (b.target === e.id && next) { b.target = next.id; out.push({ type: 'target', id: next.id }); }
}

/** Remembers the blows that she announced, by kind and by ship, for the word after a lost battle. */
function blow(b, kind, s, hull) { const at = b.blows[`${kind} ${s.id}`] ??= { all: 0, now: 0, one: 0 }, part = Math.min(hull, s.hull) / s.hullMax; at.all += part; at.now = kind === 'broadside' ? at.now + part : part; at.one = Math.max(at.one, at.now); }

/** How hard a blow lands on this ship of ours. */
const weight = (b, s) => (role(s).hurt ?? 1) * (s.id === b.front ? role(s).guard ?? 1 : 1) * b.effects.hurt;

/** Damage to one of ours. Without hull she leaves the fight; without any ship the battle is lost. */
function hurt(b, s, hull, sails, out) {
  s.hull = Math.max(0, s.hull - hull);
  s.sails = Math.max(0, s.sails - sails);
  if (s.hull > 0 || s.out || b.outcome) return;
  s.out = true;
  if (b.player.order?.ship === s.id) b.player.order = null;
  if (b.turn?.id === s.id) b.turn = null;
  out.push({ type: 'out', id: s.id });
  const rest = afloat(b).sort((x, y) => y.hull - x.hull);
  if (!rest.length) finish(b, 'lost', out);
  else if (b.front === s.id) { b.front = b.turn?.id ?? rest[0].id; b.turn = null; out.push({ type: 'front', id: b.front }); }
}

function land(b, s, out) {
  const event = { type: 'land', from: s.from, to: s.to, shot: s.shot, gun: s.gun, hit: s.hit, heavy: s.heavy, last: s.last, hull: 0, sails: 0, resolve: 0 }, ours = own(b, s.to);
  out.push(event);
  if (ours) {
    if (ours.out) event.hit = false;
    if (!event.hit) return;
    event.hull = s.damage * b.drift * weight(b, ours); event.sails = event.hull * PLAYER.sailShare * b.effects.sails;
    if (s.heavy) blow(b, 'broadside', ours, event.hull);
    hurt(b, ours, event.hull, event.sails, out);
    return;
  }
  const e = enemy(b, s.to), kind = SHOTS[s.shot];
  if (e.state !== 'fight') event.hit = false;
  if (!event.hit) return;
  const k = (TRAITS[e.trait]?.[s.shot] ?? 1) * b.drift * b.effects[s.shot], shaken = s.shot === 'grape' ? 1 + FOE.shaken * (1 - e.hull / e.hullMax) : 1, { hull, sails, resolve } = e;
  e.hull = Math.max(0, hull - kind.hull * k); const side = gunsLeft(e); if (side < e.side && e.hull > 0) out.push({ type: 'silenced', id: e.id, guns: e.side - side, shot: s.shot }); e.side = Math.min(e.side, side);
  e.sails = Math.max(0, sails - kind.sails * k);
  e.resolve = Math.max(0, Math.min(resolve - kind.resolve * k * shaken / e.crew, heartOf(e)));
  if (s.shot === 'grape') e.calm = ticks(FOE.calm);
  event.hull = hull - e.hull; event.sails = sails - e.sails; event.resolve = resolve - e.resolve;
  if (b.plan?.id === e.id && kind.answers.includes(b.plan.kind) && ++b.plan.got >= b.plan.need) breakPlan(b, e, s.shot, out);
  if (e.hull <= 0) leave(b, e, 'sunk', out);
  else if (e.resolve <= 0) leave(b, e, 'struck', out);
}

function breakPlan(b, e, shot, out) {
  out.push({ type: 'broken', id: e.id, plan: b.plan.kind, shot });
  if (b.plan.kind === 'flee') e.fleeAt = b.tick + ticks(PLANS.flee.again);
  b.plan = null;
  e.reload = e.reloadFull = foeReload(b, e) + ticks(PLANS.stun);
  nextPlan(b);
}

function nextPlan(b) {
  const [low, high] = PLANS.every, haste = Math.min(1, ...fighting(b).map(e => MANNERS[e.manner]?.every ?? 1));
  b.planAt = b.tick + ticks((low + random(b) * (high - low)) * haste);
}

/** Whom a volley is meant for: the ship in front with this chance, otherwise one behind her. */
function pickOurs(b, atFront) {
  const behind = afloat(b).filter(s => s.id !== b.front);
  if (!behind.length || random(b) < atFront) return b.front;
  return behind[Math.floor(random(b) * behind.length)].id;
}

/** Chooses who tries what. Never while the player is busy with an order: then an answer could be impossible. */
function startPlan(b, out) {
  const foes = fighting(b), able = e => e.sails > FOE.crippled;
  if (b.player.order || !foes.length || (b.turn && foes.some(e => e.manner === 'grappler')) || b.tick > ticks(endOf(b) - 8)) return;
  const scared = foes.find(e => LEVELS[e.level].flees && !e.manner && able(e) && b.tick >= e.fleeAt && e.hull / e.hullMax <= PLANS.flee.below && e.resolve > FOE.boardAt);
  let e = scared, kind = 'flee';
  if (!scared) {
    if (b.tick < b.planAt) return;
    e = foes[b.planned % foes.length];
    const plans = (MANNERS[e.manner] ?? FOES[e.kind]).plans.filter(k => (k !== 'ram' || able(e)) && (k !== 'mend' || share(e) < PLANS.mend.below) && (k !== 'hook' || (afloat(b).length > 1 && !b.turn)));
    kind = plans.length ? plans[e.plans % plans.length] : 'broadside';
    e.plans++; b.planned++;
  }
  if (kind === 'fire' || kind === 'hook') {
    const time = kind === 'fire' ? PLANS.fire.douse * b.effects.repairTime : Math.max(...afloat(b).filter(s => s.id !== b.front).map(s => turnSeconds(b, s)));
    b.plan = { id: e.id, kind, t: 0, total: ticks(PLANS.react + time + PLANS[kind].spare), got: 0, need: 1, victim: b.front };
    out.push({ type: 'warn', id: e.id, plan: kind, seconds: b.plan.total / TPS }); return;
  }
  // The answer: the volleys that start after the player had time to read and press, until enough of them have landed.
  const react = ticks(PLANS.react), ships = afloat(b), sure = ships.reduce((n, s) => n + sureHits(b, s), 0);
  const want = b.mates.length ? Math.max(PLANS.need, Math.ceil(PLANS.fleetNeed * sure)) : Math.min(PLANS.need, sure);
  const volleys = ships.flatMap(s => {
    const full = reloadOf(b, s), at = s.reload + s.stun + turnLeft(b, s), wait = at >= react ? at : at + full;
    return [0, 1, 2].map(n => ({ s, wait: wait + n * full }));
  }).sort((x, y) => x.wait - y.wait);
  let hits = 0, total = 0;
  for (const { s, wait } of volleys) {
    hits += sureHits(b, s); total = Math.max(total, wait + ticks(s.side * gapOf(s.side) + VOLLEY.flight + (b.mates.length ? PLANS.spareFleet : PLANS.spare)));
    if (hits >= want) break;
  }
  b.plan = { id: e.id, kind, t: 0, total, got: 0, need: clamp(hits, 1, want) };
  out.push({ type: 'warn', id: e.id, plan: kind, seconds: total / TPS });
}

function runPlan(b, out) {
  const plan = b.plan, e = enemy(b, plan.id);
  if (['ram', 'flee'].includes(plan.kind) && e.sails <= FOE.crippled) { breakPlan(b, e, 'chain', out); return; }
  // With a fleet, whoever aims the right shot within the reading time is sure to be in time, even if a hit has slowed our loading.
  if (b.mates.length && plan.t <= ticks(PLANS.react) && b.target === plan.id && SHOTS[b.shot].answers.includes(plan.kind)) plan.sure = true;
  if (plan.kind === 'fire' && own(b, plan.victim).out) { b.plan = null; nextPlan(b); if (b.player.order?.kind === 'douse') b.player.order = null; return; }
  if (plan.kind === 'hook' && b.front !== plan.victim) { breakPlan(b, e, 'front', out); return; }
  if (++plan.t < plan.total) return;
  if (plan.kind === 'fire' && b.player.order?.kind === 'douse' || plan.kind === 'hook' && b.turn) return; // the answer is under way
  if (plan.sure && plan.t < plan.total + ticks(PLANS.grace) && b.target === plan.id && SHOTS[b.shot].answers.includes(plan.kind)) return;
  // An answer that is already in the air still counts.
  if (b.shots.some(s => s.to === e.id && s.hit && SHOTS[s.shot].answers.includes(plan.kind))) return;
  b.plan = null;
  const victim = own(b, plan.kind === 'fire' ? plan.victim : b.front); // every announced blow strikes the ship that stands in front when it falls; only a fire stays where it burns
  if (plan.kind === 'broadside') for (const at of Object.values(b.blows)) at.now = 0; // the balls of one broadside are one blow
  if (plan.kind === 'broadside') volley(b, e.id, victim.id, 'round', e.side, FOES[e.kind].accuracy, e.damage * PLANS.broadside.factor, true, out);
  if (plan.kind === 'ram') {
    const hull = e.ram * b.drift * weight(b, victim);
    e.hull = Math.max(1, e.hull - PLANS.ram.self);
    out.push({ type: 'rammed', id: e.id, to: victim.id, hull });
    blow(b, 'ram', victim, hull);
    hurt(b, victim, hull, PLANS.ram.sails * b.effects.sails, out);
  }
  if (plan.kind === 'swarm') {
    const hull = e.ram * PLANS.swarm.hull * b.drift * weight(b, victim);
    e.resolve = Math.min(heartOf(e), e.resolve + PLANS.swarm.heart); victim.stun = ticks(PLANS.swarm.stun);
    out.push({ type: 'swarmed', id: e.id, to: victim.id, hull });
    blow(b, 'swarm', victim, hull);
    hurt(b, victim, hull, 0, out);
  }
  if (plan.kind === 'fire' || plan.kind === 'hook') {
    const how = PLANS[plan.kind], hull = Math.min(victim.hullMax * how.most, e.ram * how.hull * b.drift * weight(b, victim)); blow(b, plan.kind, victim, hull); out.push({ type: plan.kind === 'fire' ? 'burned' : 'hooked', id: e.id, to: victim.id, hull });
    if (how.stun) { victim.stun = ticks(how.stun); e.resolve = Math.min(heartOf(e), e.resolve + how.heart); }
    hurt(b, victim, hull, how.sails * b.effects.sails, out);
  }
  if (plan.kind === 'mend') {
    const hull = Math.min(e.hullMax - e.hull, e.hullMax * PLANS.mend.hull * (e.mends ?? 1)); // mends: a single captain may mend more than others
    e.hull += hull; e.side = gunsLeft(e); e.sails = Math.min(e.sailsMax, e.sails + PLANS.mend.sails);
    out.push({ type: 'mended', id: e.id, hull });
  }
  if (b.outcome) return;
  e.reload = e.reloadFull = foeReload(b, e) + ticks(1);
  nextPlan(b);
  if (plan.kind === 'flee') leave(b, e, 'escaped', out);
}

function runOrder(b, out) {
  const p = b.player, o = p.order, ship = o.ship && own(b, o.ship);
  if (++o.t === 1) out.push({ type: 'order', kind: o.kind, id: o.id, ship: o.ship, seconds: o.total / TPS });
  if (o.t < o.total) return;
  p.order = null;
  if (o.kind === 'douse') { if (b.plan?.kind === 'fire') breakPlan(b, enemy(b, b.plan.id), 'douse', out); return; }
  if (o.kind === 'repair') {
    const hull = Math.min(ship.hullMax - ship.hull, ship.hullMax * ORDERS.repair.hull * b.effects.repair);
    ship.hull += hull; ship.sails = Math.min(ship.sailsMax, ship.sails + ship.sailsMax * ORDERS.repair.sails * b.effects.repair);
    out.push({ type: 'repaired', id: ship.id, hull });
  } else if (o.kind === 'board') {
    ship.hull = Math.max(1, ship.hull - o.cost); out.push({ type: 'fought', id: ship.id, hull: o.cost });
    leave(b, enemy(b, o.id), 'boarded', out);
  } else finish(b, 'retreated', out);
}

/** Loading and firing on our side. */
function ourGuns(b, out) {
  if (b.turn && ++b.turn.t >= b.turn.total) { b.front = b.turn.id; b.turn = null; out.push({ type: 'front', id: b.front }); }
  const o = b.player.order;
  for (const s of afloat(b)) {
    if (silent(b, s) || b.turn?.id === s.id) continue;
    if (s.stun > 0) { s.stun--; continue; }
    if (--s.reload > 0) continue;
    // While one of us boards the target, the others look for another ship.
    const mark = o?.kind === 'board' && o.id === b.target ? fighting(b).find(e => e.id !== b.target) : enemy(b, b.target);
    if (mark?.state !== 'fight') continue;
    volley(b, s.id, mark.id, b.shot, s.side, aimOf(b, s) * (1 + FOE.sitting * (1 - mark.sails / mark.sailsMax)), 1, false, out);
    s.reload = s.reloadFull = reloadOf(b, s);
  }
}

/** One tick. Returns the events of this tick. */
export function step(b) {
  const out = [];
  if (b.outcome) return out;
  b.tick++;
  const drift = b.long ? DRIFT_FLEET : DRIFT, late = b.tick / TPS - drift.from;
  if (late > 0) { if (b.drift === 1) out.push({ type: 'drift' }); b.drift = 1 + late * drift.grow; }

  const due = b.shots.filter(s => s.land <= b.tick);
  if (due.length) {
    b.shots = b.shots.filter(s => s.land > b.tick);
    for (const s of due) { land(b, s, out); if (b.outcome) return out; }
  }

  ourGuns(b, out);
  if (b.player.order) runOrder(b, out);
  if (b.outcome) return out;

  const o = b.player.order;
  for (const e of fighting(b)) {
    if (e.calm > 0) e.calm--;
    else e.resolve = Math.min(heartOf(e), e.resolve + FOE.resolveBack / TPS);
    if (b.plan?.id === e.id || (o?.kind === 'board' && o.id === e.id)) continue; // busy: no ordinary volley
    if (--e.reload <= 0) {
      const to = own(b, pickOurs(b, LINE.front)), dodge = (role(to).dodge ?? 1) * (to.id === b.front ? 1 : LINE.hidden);
      volley(b, e.id, to.id, 'round', e.side, FOES[e.kind].accuracy * dodge, e.damage, false, out);
      e.reload = e.reloadFull = foeReload(b, e);
    }
  }
  if (b.plan) runPlan(b, out); else startPlan(b, out);
  if (b.outcome) return out;
  for (const s of b.shots) if (s.fire === b.tick) out.push({ type: 'fire', from: s.from, to: s.to, shot: s.shot, gun: s.gun, hit: s.hit, heavy: s.heavy });
  if (!fighting(b).length) finish(b, 'won', out);
  else if (b.tick >= ticks(endOf(b))) finish(b, 'retreated', out);
  return out;
}

/** The result in the shape that onEnd() hands over: hull, sails and repairsUsed are the flagship's, `fleet` has every ship, `worst` is the kind of announced blow that cost us most, with the share of the hull that the hardest single one took, or null. `escaped` pirates bring no cargo. */
export function summary(b) {
  const [kind, { one: share } = {}] = Object.entries(b.blows).sort(([, x], [, y]) => y.all - x.all)[0] ?? [];
  const p = b.player, ids = (...states) => b.enemies.filter(e => states.includes(e.state)).map(e => e.id);
  return {
    outcome: b.outcome, hull: Math.round(p.hull), sails: Math.round(p.sails), repairsUsed: p.repairsUsed,
    sunk: ids('sunk'), boarded: ids('boarded', 'struck'), escaped: ids('escaped'), seconds: Math.round(b.tick / TPS), worst: kind ? { kind: kind.split(' ')[0], share: Math.min(1, share) } : null,
    fleet: fleetOf(b).map(s => ({ id: s.id, hull: Math.round(s.hull), sails: Math.round(s.sails), repairsUsed: s.repairsUsed, out: s.out })),
  };
}
