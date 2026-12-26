// Who sails. A state without `captain` is a voyage from before the four captains: Inês, without any advantage.
import { CAPTAINS } from '../data/captains.js';
import { LIN } from '../data/asia.js';

const NOBODY = { near: [], speed: 1 };
export const captainOf = state => CAPTAINS[state.captain] ?? NOBODY;
/** The port that a captain calls home; an old voyage without `captain` is Inês. */
export const homeOf = state => (CAPTAINS[state.captain] ?? CAPTAINS.ines).home;
export const paceOf = state => captainOf(state).speed ?? 1;
export const foresees = state => !!captainOf(state).foresight;
/** Does the money for this trade pass through Lin Shouyi's hands? */
export const throughLin = (state, port = state.at) => port === LIN.port && !captainOf(state).enters?.includes(port);
/** Factor on the coins of a trade; 1 for everybody who pays and gets the plain price. */
export const termsFor = (state, port, side) => (side === 'buy' ? captainOf(state).buy ?? 1 : throughLin(state, port) ? 1 - LIN.share : 1);
/** In Nagasaki we lie behind the islands: the houses ashore stay shut for whoever trades through Lin Shouyi. The warehouse opens as long as goods of ours lie in it. */
export const linShut = (state, id) => throughLin(state) && (id === 'warehouse' ? !Object.keys(state.stores[state.at]?.goods ?? {}).length : id === 'tavern' || id === 'money');
/** Is this door open before the end of the first chapter? Annika has her warehouse. */
export const ownDoor = (state, place) => place === 'warehouse' && !!captainOf(state).store && state.at === captainOf(state).home;
