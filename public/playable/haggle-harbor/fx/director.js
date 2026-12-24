// Listens to the bus and plays sound, haptics and motion for rule events. Reads only. Stream 9. Table: AUDIO_DIRECTION section 3.
import { TIER_IDS } from '../core/ids.js';
import { audio } from './audio.js';
import { bindFx, fxScreen, saleTier, settleFx, upkeepNow } from './fx.js';

const coin = (rate, at) => ({ at, rate, only: ['coin', 'ring'] });
const SALE_STEPS = {
  loss: [{ only: ['dull'] }],
  small: [coin(1, 0)],
  good: [coin(1, 0), coin(1.189, 75)],
  great: [coin(1, 0), coin(1.189, 75), coin(1.122, 150), { at: 150, only: ['bloom'] }],
  superb: [coin(1, 0), coin(1.189, 75), coin(1.122, 150), coin(1.498, 225), { at: 225, gain: 1.3, only: ['bloom'] }],
};
/** The sale sound of a profit class; good also greets any other reward. */
export const saleSound = tier => ({ id: 'sfx_sell', steps: SALE_STEPS[tier] });
export const SAIL = Object.freeze({ id: 'sfx_cast_off', steps: [{ rate: 1.12, only: ['sail'] }] });
export const SPLASH = Object.freeze({ id: 'sfx_dock', steps: [{ rate: 0.9, only: ['splash'] }, { at: 110, rate: 0.75, only: ['bump', 'splash'] }] });
const BELL = { rate: 0.75, only: ['bell1', 'bell2'] };
/** Two strokes of the alarm bell: an enemy ahead, and the flagship as its battle begins. */
export const ALARM = Object.freeze({ id: 'sfx_cast_off', steps: [BELL, { ...BELL, at: 260 }] });
const TIER_STEPS = { trust_regular: { rate: 1 }, trust_friend: { rate: 1.122, gain: 1.05 }, trust_kin: { rate: 1.335, gain: 1.15 } };
const HEAD = { fair: 1, cross: 0.94, head: 0.88 };
const PORTS = 5;
const PACT = [
  ...Array.from({ length: PORTS }, (_, i) => ({ at: 170 * i, rate: 1 + 0.06 * i, gain: 0.7, only: ['stamp', 'paper'] })),
  { at: 170 * PORTS - 180, rate: 1.335, only: ['gong1', 'gong2', 'gong3'] },
];
/** Delay from the event to its sound, ms. */
const LATE = { evadeFailed: 220 };

const SOUNDS = {
  goodsBought: e => ({ id: 'sfx_buy', steps: [{ rate: 1.05 - 0.2 * (e.hold > 0 ? Math.min(1, e.holdUsed / e.hold) : 0) }] }),
  goodsSold: (e, upkeep) => saleSound(saleTier(e, upkeep)),
  coinChanged: e => (e.cause === 'debt' ? { id: 'sfx_buy', steps: [{ rate: 1.2, only: ['coin'] }, { at: 80, rate: 1.1, only: ['coin'] }] } : null),
  trustChanged(e) {
    if (e.after <= e.before) return { id: 'sfx_deny', steps: [{ rate: 0.85 }] };
    const rise = TIER_IDS.indexOf(e.tierAfter) > TIER_IDS.indexOf(e.tierBefore);
    return { id: 'sfx_trust', steps: [rise ? TIER_STEPS[e.tierAfter] ?? {} : { rate: 2, gain: 0.5, dur: 0.35, only: ['gong1', 'gong2'] }] };
  },
  contractAccepted: () => ({ id: 'sfx_trust', steps: [{ gain: 0.5, only: ['stamp', 'paper'] }] }),
  contractCompleted: () => ({ id: 'sfx_trust', steps: [{ only: ['stamp', 'paper'] }, { gain: 0.6, dur: 0.5, only: ['gong1', 'gong2'] }] }),
  contractFailed: () => ({ id: 'sfx_deny', steps: [{ rate: 0.85 }] }),
  debtOverdue: () => ({ id: 'sfx_deny', steps: [{ rate: 0.85 }] }),
  upgradeBought: () => ({ id: 'sfx_buy', steps: [{}, { at: 140, rate: 1.15, only: ['crate', 'wood'] }] }),
  voyageStarted({ windByDay: [first] = [] }) {
    return { id: 'sfx_cast_off', steps: [first?.phaseId === 'phase_storm' ? { rate: 0.8, gain: 1.1 } : { rate: HEAD[first?.wind] ?? 1 }] };
  },
  encounterStarted: () => ALARM,
  arrived: () => ({ id: 'sfx_dock', steps: [{}] }),
  cargoJettisoned: () => SPLASH,
  evadeFailed: () => ({ id: 'sfx_hit', steps: [{ rate: 0.85, gain: 1 }] }),
  // Battles are heard in the battle scene; here only what happens without one.
  encounterResolved(e) {
    if (e.outcome === 'settled') return { id: 'sfx_trust', steps: PACT };
    if (e.outcome !== 'passed') return null;
    if (e.choiceId !== 'enc_parley') return SAIL;
    const paid = e.coinDelta < 0 ? [{ rate: 1.2, only: ['coin'] }, { at: 80, rate: 1.1, only: ['coin'] }] : [], gave = e.cargoLost.length ? [{ at: 260, rate: 0.8 }] : [];
    return paid.length + gave.length ? { id: 'sfx_buy', steps: [...paid, ...gave] } : null;
  },
  questProgressed: e => (e.goodId ? { id: 'sfx_buy', steps: [{}] } : null),
  questStateChanged: e => (e.state === 'done' && e.rewardCoin ? saleSound('good') : null),
};
SOUNDS.shipRepaired = SOUNDS.shipChanged = SOUNDS.upgradeBought;

/** Pure: the sound of an event. @param {import('../core/types.js').GameEvent} event @param {number} [upkeep] of the ship in use, for goodsSold
 * @returns {{id: string, steps?: import('./audio.js').SoundStep[]} | null} */
export function soundOf(event, upkeep = 0) { return Object.hasOwn(SOUNDS, event.type) ? SOUNDS[event.type](event, upkeep) : null; }

/** Played elsewhere at their moment: screens/voyage_scene.js (ARCHITECTURE 8.2) and fx.celebrate, when the queue reaches them. */
const ELSEWHERE = new Set(['voyageStarted', 'encounterStarted', 'arrived', 'trustChanged', 'contractCompleted', 'questStateChanged']);

/** On settingsChanged it calls audio.refresh(), and plays sfx_tap when sound was just turned on. Ignores actionRejected.
 * @param {import('../core/types.js').Ctx} ctx @returns {() => void} off */
export function startDirector(ctx) {
  let sound = ctx.settings().sound, sale = { goodId: '', at: -1e9, n: 0, profit: 0, costBasis: /** @type {number | null} */ (0) };
  /** Ports whose tier rose in the last dispatch. */
  let rises = /** @type {Set<string>} */ (new Set()), risesAt = -1e9;
  bindFx({ ctx, soundOf, rose: portId => performance.now() - risesAt < 1000 && rises.has(portId) });

  /** Sales of one good within 600 ms count as one; from the third on one class lower, so that quick presses stay calm. */
  function sell(event) {
    const now = performance.now(), more = sale.goodId === event.goodId && now - sale.at < 600;
    sale = { goodId: event.goodId, at: now, n: more ? sale.n + 1 : 0, profit: event.profit + (more ? sale.profit : 0), costBasis: event.costBasis === null || (more && sale.costBasis === null) ? null : event.costBasis + (more ? sale.costBasis ?? 0 : 0) };
    const tiers = Object.keys(SALE_STEPS), tier = saleTier(sale, upkeepNow());
    return saleSound(sale.n >= 3 && tier !== 'loss' ? tiers[Math.max(1, tiers.indexOf(tier) - 1)] : tier);
  }
  const hear = event => {
    if (event.type === 'trustChanged' && TIER_IDS.indexOf(event.tierAfter) > TIER_IDS.indexOf(event.tierBefore)) {
      if (performance.now() - risesAt > 50) rises = new Set();
      risesAt = performance.now();
      rises.add(event.portId);
    }
    if (event.type === 'screenChanged') { fxScreen(event.screenId); return; }
    if (event.type === 'settingsChanged') {
      const on = event.settings.sound;
      audio.refresh();
      if (on && !sound) audio.play('sfx_tap');
      sound = on;
      settleFx();
      return;
    }
    if (ELSEWHERE.has(event.type)) return;
    const found = event.type === 'goodsSold' ? sell(event) : soundOf(event);
    if (!found) return;
    const settled = event.type === 'encounterResolved' && event.outcome === 'settled', play = () => { audio.play(found.id, found.steps); };
    const wait = settled ? 300 : LATE[event.type] ?? 0;
    if (wait) setTimeout(play, wait); else play();
    if (settled) setTimeout(() => { audio.play('sfx_win', [{ gain: 0.9 }]); }, 1250);
  };
  return ctx.bus.on('*', hear);
}
