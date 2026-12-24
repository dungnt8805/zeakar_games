// Cast off, sail, arrive. Pure. Stream 5. Order of steps: tech/ARCHITECTURE.md section 5.
import { reject } from '../core/actions.js';
import { PORT_IDS } from '../core/ids.js';
import { phaseOf } from './calendar.js';
import { holdUsed } from './cargo.js';
import { settleArrival } from './contracts.js';
import { rollEncounter } from './encounter.js';
import { recordPort } from './ledger.js';
import { neighbors, tripQuote, windByDay } from './routes.js';
import { shipStats } from './ship.js';
import { checkDebts, settleVisit } from './trust.js';

/** @typedef {import('../core/types.js').Voyage} Voyage */
/** The enemy is still ahead: the voyage can neither arrive nor be skipped past it. @param {Voyage} v */
export const enemyAhead = v => v.leg === 'sailing' && v.encounter !== null && v.encounter.outcome === null;
const canArrive = v => v.leg === 'returning' || (v.leg === 'sailing' && !enemyAhead(v));
const canResume = v => v.leg === 'result' && Boolean(v.encounter?.outcome);
/** An action without fields that is possible only when fits(voyage). */
const step = (type, fits, apply) => ({
  check: ({ voyage }) => (voyage && fits(voyage) ? null : reject('invalid')),
  apply: (draft, _, emit) => apply(draft, emit),
  list: ({ voyage }) => (voyage && fits(voyage) ? [{ type }] : []),
});

/** @type {import('../core/types.js').ActionTable} */
export const actions = {
  'voyage.castOff': {
    check: (state, { toPortId }) => (PORT_IDS.includes(toPortId) ? tripQuote(state, toPortId).blocked : reject('invalid')),
    apply(draft, { toPortId }, emit) {
      const { routeId, days, upkeep } = tripQuote(draft, toPortId), fromPortId = draft.portId, phaseId = phaseOf(draft.day);
      if (!routeId) return; // check() has refused this already
      settleVisit(draft, emit);
      draft.voyageIndex += 1;
      draft.coins -= upkeep;
      const encounter = rollEncounter(draft, { routeId, toPortId, phaseId, days });
      draft.voyage = { routeId, fromPortId, toPortId, landPortId: toPortId, days, phaseId, leg: 'sailing', towed: false, turnedBack: false, encounter };
      emit('voyageStarted', {
        routeId, fromPortId, toPortId, days, windByDay: windByDay(draft.day, fromPortId, toPortId, days), upkeep,
        holdUsed: holdUsed(draft), hold: shipStats(draft).hold, encounterDay: encounter?.day ?? null,
      });
    },
    list: state => neighbors(state, state.portId).filter(id => !tripQuote(state, id).blocked).map(toPortId => ({ type: 'voyage.castOff', toPortId })),
  },
  'voyage.meet': step('voyage.meet', enemyAhead, (draft, emit) => {
    const { enemyId, isBoss, day } = draft.voyage.encounter;
    draft.voyage.leg = 'encounter';
    emit('encounterStarted', { enemyId, isBoss, day });
  }),
  'voyage.resume': step('voyage.resume', canResume, (draft, emit) => {
    const v = draft.voyage, { enemyId, isBoss, outcome } = v.encounter, returning = v.landPortId !== v.toPortId;
    v.leg = returning ? 'returning' : 'sailing';
    emit('voyageResumed', { enemyId, isBoss, outcome, returning });
  }),
  'voyage.arrive': step('voyage.arrive', canArrive, (draft, emit) => {
    const { days, landPortId, towed, turnedBack } = draft.voyage;
    draft.day += days;
    draft.portId = landPortId;
    draft.voyage = null;
    emit('arrived', { portId: landPortId, towed, turnedBack, day: draft.day, phaseId: phaseOf(draft.day) });
    settleArrival(draft, emit); // delivers what is due today first, then fails what is late
    checkDebts(draft, emit);
    recordPort(draft);
    draft.rumorHeard = false;
    draft.visitTrade = 0;
  }),
};
