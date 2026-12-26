// Simulated players for the balance of the sea battle. Used by battle.test.mjs; run it alone to print the balance table.
import { pathToFileURL } from 'node:url';
import { command, createBattle, enemy, fighting, refusal, step, summary } from '../../../public/playable/crowns-cargo/sys/battle.js';
import { FOE, TPS, UPGRADES } from '../../../public/playable/crowns-cargo/data/battle.js';

export const FIGHTS = {
  first: [{ id: 'a', nameKey: 'a', sprite: 'sloop', level: 1 }],
  sloop: [{ id: 'a', nameKey: 'a', sprite: 'sloop', level: 2 }],
  brig: [{ id: 'a', nameKey: 'a', sprite: 'brig', level: 2 }],
  two: [{ id: 'a', nameKey: 'a', sprite: 'brig', level: 2 }, { id: 'b', nameKey: 'b', sprite: 'sloop', level: 2 }],
  magpie: [{ id: 'magpie', nameKey: 'a', sprite: 'brig', level: 3 }, { id: 'escort', nameKey: 'b', sprite: 'sloop', level: 2 }],
};
export const setupOf = (seed, fight, guns = 0, hull = 0) => ({
  seed, hintFirst: fight === 'first', enemies: FIGHTS[fight],
  player: { nameKey: 'p', sprite: 'caravel', hull: UPGRADES.hullMax[hull], hullMax: UPGRADES.hullMax[hull], sails: 100, sailsMax: 100, guns: UPGRADES.guns[guns], repairs: 2 },
});

const ANSWER = { ram: 'chain', flee: 'chain', broadside: 'grape' };
const give = (b, kind, id) => { if (!refusal(b, { kind, id })) command(b, { kind, id }); };

/** A steady habit: a main shot, answers to warnings after `react` seconds, repairs, boarding. */
export function habit({ main, answers = true, orders = true, react = 1.2, board = true, patient = FOE.boardAt }) {
  return () => {
    let seen = null, since = 0;
    return b => {
      const plan = b.plan, key = plan ? `${plan.id}${plan.kind}` : null;
      if (key !== seen) { seen = key; since = b.tick; }
      const awake = b.tick - since >= react * TPS, foe = enemy(b, b.target);
      if (orders) {
        const prey = fighting(b).find(e => e.resolve <= FOE.boardAt);
        if (prey && board && prey.resolve <= patient && !(plan && plan.id !== prey.id)) give(b, 'board', prey.id);
        if (b.player.hull < b.player.hullMax * 0.6 && !plan) give(b, 'repair');
        if (b.player.hull < 14 && b.player.repairs === b.player.repairsUsed && !b.player.order) give(b, 'retreat');
      }
      if (plan && answers && awake && plan.got < plan.need) { give(b, 'target', plan.id); give(b, 'shot', ANSWER[plan.kind]); return; }
      if (orders && b.enemies.length > 1 && !plan) { const small = fighting(b).sort((x, y) => x.hull - y.hull)[0]; if (small) give(b, 'target', small.id); }
      give(b, 'shot', main(b, enemy(b, b.target) ?? foe));
    };
  };
}

export const PLAYERS = {
  passive: () => () => {},
  onlyRound: habit({ main: () => 'round', answers: false }),
  onlyChain: habit({ main: () => 'chain', answers: false }),
  onlyGrape: habit({ main: () => 'grape', answers: false }),
  round: habit({ main: () => 'round' }),
  grape: habit({ main: () => 'grape' }),
  /** sinks them: no boarding */
  sinker: habit({ main: () => 'round', board: false }),
  /** boards only when hardly anyone fights back */
  gentle: habit({ main: (b, e) => e.hull > e.hullMax * 0.6 ? 'round' : 'grape', patient: 15 }),
  chainRound: habit({ main: (b, e) => e.sails > 45 ? 'chain' : 'round' }),
  chainGrape: habit({ main: (b, e) => e.sails > 45 ? 'chain' : 'grape' }),
  roundGrape: habit({ main: (b, e) => e.hull > e.hullMax * 0.6 ? 'round' : 'grape' }),
  /** Reads the plate of the enemy and plays what fits it. */
  sensible: habit({ main: (b, e) => ({ rotten: 'round', raw: 'grape', stubborn: 'round', drilled: e.sails > 60 ? 'chain' : 'grape' })[e.trait] ?? (e.hull > e.hullMax * 0.7 ? 'round' : 'grape') }),
};

export function play(setup, player) {
  const b = createBattle(setup), think = player(), log = [];
  while (!b.outcome) {
    think(b);
    for (const e of step(b)) log.push({ ...e, tick: b.tick });
    if (b.tick > 90 * TPS) throw new Error(`no end: ${JSON.stringify(setup)}`);
  }
  return { ...summary(b), exact: b.tick / TPS, log, b };
}

export function series(player, fight, { n = 200, guns = 0, hull = 0, trait } = {}) {
  let won = 0, lost = 0, away = 0, seconds = 0, left = 0, boarded = 0, sunk = 0, max = 0, count = 0, min = 1e9; const times = [];
  for (let seed = 1; count < n; seed++) {
    const setup = setupOf(seed * 7919, fight, guns, hull);
    if (trait && createBattle(setup).enemies[0].trait !== trait) continue;
    const r = play(setup, PLAYERS[player]); count++;
    if (r.outcome === 'won') won++; else if (r.outcome === 'lost') lost++; else away++;
    seconds += r.exact; times.push(r.exact); max = Math.max(max, r.exact); min = Math.min(min, r.exact); left += r.hull + 0; boarded += r.boarded.length; sunk += r.sunk.length;
  }
  times.sort((a, b) => a - b);
  const full = UPGRADES.hullMax[hull];
  return { won: won / n, lost: lost / n, away: away / n, seconds: seconds / n, p10: times[Math.floor(n * .1)], p90: times[Math.floor(n * .9)], min, max, loss: 1 - left / n / full, boarded: boarded / n, sunk: sunk / n };
}

const pc = v => `${Math.round(v * 100)}%`.padStart(5);
export const line = r => `${pc(r.won)} won ${pc(r.lost)} lost ${pc(r.away)} away | ${r.seconds.toFixed(0).padStart(3)} s (${r.p10.toFixed(0)}-${r.p90.toFixed(0)}, max ${r.max.toFixed(0)}) | hull lost ${pc(r.loss)} | prizes ${r.boarded.toFixed(2)} sunk ${r.sunk.toFixed(2)}`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const fight of Object.keys(FIGHTS)) { console.log(`\n${fight}, guns 0, hull 0`); for (const p of Object.keys(PLAYERS)) console.log(p.padEnd(11), line(series(p, fight))); }
  for (const fight of ['sloop', 'brig', 'magpie']) for (const p of ['passive', 'sensible']) { console.log(`\n${fight}, ${p}, by upgrade`); for (let g = 0; g < 3; g++) for (let h = 0; h < 3; h++) console.log(`guns ${g} hull ${h}`, line(series(p, fight, { guns: g, hull: h }))); }
  for (const fight of ['sloop', 'brig']) for (const trait of ['rotten', 'raw', 'stubborn', 'drilled']) { console.log(`\n${fight}, ${trait}`); for (const p of ['round', 'grape', 'roundGrape', 'chainRound', 'chainGrape']) console.log(p.padEnd(11), line(series(p, fight, { trait, n: 120 }))); }
}
