// Simulated fleet battles: fleets of about equal worth against suitable enemies. Used by battle.test.mjs; run it alone to print the tables.
import { pathToFileURL } from 'node:url';
import { afloat, command, createBattle, enemy, fighting, mightFor, own, patient, refusal, step, summary } from '../../../public/playable/crowns-cargo/sys/battle.js';
import { FOE, SHIP_TYPES, TPS } from '../../../public/playable/crowns-cargo/data/battle.js';

const foe = (id, sprite, level, more = {}) => ({ id, nameKey: id, sprite, level, ...more });
/** Worth in coins as assumed in SHIP_TYPES. */
export const TIERS = {
  small: { fleets: { caravel2: ['caravel', 'caravel'], caravelPinnace: ['caravel', 'pinnace', 'pinnace'], brigantine: ['brigantine'], fluytPinnace: ['fluyt', 'pinnace'] },
    enemies: [foe('a', 'brig', 2), foe('b', 'sloop', 2)] },
  middle: { fleets: { galleonPinnace: ['galleon', 'pinnace'], frigateBrig: ['frigate', 'brigantine'], frigateFluyt: ['frigate', 'fluyt'], brigs: ['brigantine', 'brigantine', 'caravel'], swarm: ['brigantine', 'pinnace', 'pinnace', 'caravel'], fluyts: ['fluyt', 'fluyt', 'brigantine'] },
    enemies: [foe('a', 'raider', 2), foe('b', 'brig', 2)] },
  large: { fleets: { frigates: ['frigate', 'frigate', 'frigate'], galleons: ['galleon', 'galleon'], mixed: ['frigate', 'galleon', 'pinnace', 'pinnace'], trade: ['frigate', 'fluyt', 'fluyt', 'brigantine'], brigs: ['brigantine', 'brigantine', 'brigantine', 'brigantine'] },
    enemies: [foe('a', 'raider', 2), foe('b', 'raider', 2), foe('c', 'brig', 2)] },
};
export const NAMED = {
  rammer: [foe('n', 'raider', 3, { manner: 'rammer' })], boarder: [foe('n', 'xebec', 3, { manner: 'boarder' })], mender: [foe('n', 'raider', 3, { manner: 'mender' })],
};
/** Everybody in a tier meets the same enemies: fair for the average fleet of the tier. */
export function strengthOf(tier, hard = 1) {
  const { fleets, enemies } = TIERS[tier], all = Object.values(fleets).map(f => mightFor(f.map(t => SHIP_TYPES[t]).map((s, i) => ({ ...s, sprite: f[i] })), enemies));
  return Math.round(all.reduce((a, b) => a + b, 0) / all.length * hard * 100) / 100;
}
export const strong = (enemies, might) => enemies.map(e => ({ ...e, might }));
const DUO = ['frigate', 'brigantine'];
export const namedFoe = (name, types = DUO, hard = 1) => strong(NAMED[name], mightFor(types.map(t => ({ ...SHIP_TYPES[t], sprite: t })), NAMED[name], hard));
export const worth = list => list.reduce((n, t) => n + SHIP_TYPES[t].worth, 0);
export const fleetSetup = (seed, types, enemies, effects) => ({ seed, enemies, effects, fleet: types.map((t, i) => ({ id: `s${i}`, name: t, sprite: t, hull: SHIP_TYPES[t].hull, hullMax: SHIP_TYPES[t].hull, sails: 100, sailsMax: 100, guns: SHIP_TYPES[t].guns, repairs: 2 })) });

const ANSWER = { ram: 'chain', flee: 'chain', broadside: 'grape', swarm: 'grape', mend: 'round' };
const give = (b, kind, id) => !refusal(b, { kind, id }) && command(b, { kind, id });
const part = s => s.hull / s.hullMax;
/** Who should stand in front? */
const FRONTS = {
  stay: () => null,
  /** the healthiest, once the one in front is badly hurt */
  relieve: b => { const now = own(b, b.front), best = afloat(b).sort((x, y) => part(y) * y.hullMax ** 0.3 - part(x) * x.hullMax ** 0.3)[0]; return part(now) < 0.45 && part(best) > part(now) + 0.2 ? best.id : null; },
  /** a frigate or the largest first, then relieve */
  lead: b => { if (b.tick < 5 * TPS) { const best = afloat(b).sort((x, y) => (y.sprite === 'frigate') - (x.sprite === 'frigate') || y.hullMax - x.hullMax)[0]; if (best.id !== b.front) return best.id; } return FRONTS.relieve(b); },
  /** as lead, but the quick pinnace stands in front as long as nothing heavy is coming */
  dance: b => { const alive = afloat(b), quick = alive.find(x => x.sprite === 'pinnace' && part(x) > 0.5), solid = alive.filter(x => x.sprite !== 'pinnace').sort((x, y) => (y.sprite === 'frigate') * part(y) - (x.sprite === 'frigate') * part(x) || y.hull - x.hull)[0]; if (!quick || !solid) return FRONTS.lead(b); const heavy = ['ram', 'swarm', 'broadside'].includes(b.plan?.kind); return heavy ? solid.id : quick.id; },
  /** always the weakest: to show that the choice matters */
  worst: b => afloat(b).sort((x, y) => x.hull - y.hull)[0].id,
};
export const captain = ({ front = 'lead', repair = true, answers = true, main, board = true, retreat = false, slow = 1.2, forgets = 0 } = {}) => () => {
  let seen = null, since = 0, plans = 0;
  return b => {
    const plan = b.plan, key = plan ? `${plan.id}${plan.kind}` : null; if (key !== seen) { seen = key; since = b.tick; if (key) plans++; }
    if (retreat && afloat(b).reduce((n, s) => n + s.hull, 0) < afloat(b).reduce((n, s) => n + s.hullMax, 0) * retreat && b.player.order?.kind !== 'retreat') give(b, 'retreat');
    if (b.player.order?.kind === 'retreat') return;
    const to = FRONTS[front](b); if (to) give(b, 'front', to);
    const prey = fighting(b).find(e => e.resolve <= FOE.boardAt); if (board && prey && (!plan || plan.id === prey.id)) give(b, 'board', prey.id);
    const sick = patient(b); if (repair && sick && part(sick) < 0.5 && !plan) give(b, 'repair');
    if (plan && answers && !(forgets && plans % forgets === 0) && b.tick - since >= slow * TPS && plan.got < plan.need) { if (plan.kind === 'fire') { give(b, 'repair'); return; } if (plan.kind === 'hook') { const n = afloat(b).filter(s => s.id !== b.front).sort((x, y) => y.hull - x.hull)[0]; if (n) give(b, 'front', n.id); return; } give(b, 'target', plan.id); give(b, 'shot', ANSWER[plan.kind]); return; }
    if (!plan) { const small = fighting(b).sort((x, y) => x.hull - y.hull)[0]; if (small) give(b, 'target', small.id); }
    const e = enemy(b, b.target); give(b, 'shot', main ?? { rotten: 'round', raw: 'grape', stubborn: 'round', drilled: 'grape' }[e.trait] ?? (part(e) > 0.65 ? 'round' : 'grape'));
  };
};
export const CAPTAINS = { passive: () => () => {}, sensible: captain(),
  /** a person: slower, misses every third warning, never thinks about the front */
  human: captain({ front: 'stay', slow: 2.2, forgets: 3 }), retreats: captain({ retreat: 0.3 }), relieve: captain({ front: 'relieve' }), stay: captain({ front: 'stay' }), dance: captain({ front: 'dance' }), worstFront: captain({ front: 'worst' }), noRepair: captain({ repair: false }), noAnswers: captain({ answers: false }), onlyRound: captain({ main: 'round', answers: false }), onlyGrape: captain({ main: 'grape', answers: false }), onlyChain: captain({ main: 'chain', answers: false }) };

export function sail(setup, who) {
  const b = createBattle(setup), think = who(), log = [];
  while (!b.outcome) { think(b); for (const e of step(b)) log.push({ ...e, tick: b.tick }); if (b.tick > 121 * TPS) throw new Error('no end'); }
  return { ...summary(b), exact: b.tick / TPS, log, b };
}
export function runs(types, enemies, who, { n = 100, effects } = {}) {
  let won = 0, lost = 0, seconds = 0, max = 0, loss = 0, out = 0, prizes = 0, flag = 0; const all = types.reduce((s, t) => s + SHIP_TYPES[t].hull, 0);
  for (let i = 1; i <= n; i++) { const r = sail(fleetSetup(i * 7919, types, enemies, effects), CAPTAINS[who]); won += r.outcome === 'won'; lost += r.outcome === 'lost'; seconds += r.exact; max = Math.max(max, r.exact); loss += 1 - r.fleet.reduce((s, f) => s + f.hull, 0) / all; out += r.fleet.filter(f => f.out).length; prizes += r.boarded.length; flag += r.fleet[0].out && r.outcome === 'won'; }
  return { won: won / n, lost: lost / n, seconds: seconds / n, max, loss: loss / n, out: out / n, prizes: prizes / n, flag: flag / n };
}
export const row = r => `${(r.won * 100).toFixed(0).padStart(4)}% won ${(r.lost * 100).toFixed(0).padStart(3)}% lost ${r.seconds.toFixed(0).padStart(4)} s (max ${r.max.toFixed(0)}) hull lost ${(r.loss * 100).toFixed(0).padStart(3)}% out ${r.out.toFixed(1)} prizes ${r.prizes.toFixed(1)} won without flagship ${(r.flag * 100).toFixed(0)}%`;
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [tier, { fleets, enemies }] of Object.entries(TIERS)) for (const [name, types] of Object.entries(fleets)) { console.log(`\n${tier}, ${name}, worth ${worth(types)}, might ${strengthOf(tier)}`); for (const who of ['passive', 'human', 'stay', 'sensible', 'dance', 'worstFront', 'noRepair', 'noAnswers', 'onlyRound', 'onlyGrape', 'onlyChain']) console.log(who.padEnd(11), row(runs(types, strong(enemies, strengthOf(tier)), who))); }
  for (const name of Object.keys(NAMED)) { const foes = namedFoe(name); console.log(`\n${name} might ${foes[0].might} against frigate and brigantine`); for (const who of ['passive', 'human', 'sensible', 'noAnswers', 'onlyRound', 'onlyGrape', 'onlyChain']) console.log(who.padEnd(11), row(runs(DUO, foes, who))); }
}
