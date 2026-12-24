// Which of the 6 tutorial steps applies now. Pure. Stream 10. Rules: onboarding-tutorial section 3.
import { reject } from '../core/actions.js';
import { DOCK_SCREENS } from '../core/ids.js';

/** Derived every time, never stored. @param {import('../core/types.js').State} state @param {string} screenId @returns {1 | 2 | 3 | 4 | 5 | 6 | null} null = off */
export function tutorialStep(state, screenId) {
  const quest = state.quests.q_ch1_01.state, loaded = Object.keys(state.cargo).length > 0;
  if (state.tutorialOff || quest === 'done') return null;
  if (quest === 'ready') return 6;
  if (loaded && state.portId === 'lotus_float') return 5;
  if (loaded) return screenId === 'screen_sea_map' ? 4 : 3;
  return screenId === 'screen_market' ? 2 : 1;
}
/** Element to point at. @param {number} step @param {string} screenId @param {{goodId?: string | null, portId?: string | null}} selected @returns {string | null} one of TUT_ANCHORS; null = hide the bubble */
export function tutorialAnchor(step, screenId, selected) {
  // The dock is only there in port, and the ledger hides the tutorial like an overlay does.
  if (screenId === 'screen_ledger' || (screenId !== 'screen_port' && !DOCK_SCREENS.includes(screenId))) return null;
  const market = screenId === 'screen_market', map = screenId === 'screen_sea_map';
  switch (step) {
    case 1: return market ? null : 'dock-market';
    case 2: return !market ? null : selected.goodId === 'fish_sauce' ? 'market-action' : 'market-row';
    case 3: return map ? null : 'dock-sail';
    case 4: return !map ? null : selected.portId === 'lotus_float' ? 'map-depart' : 'map-port';
    case 5: return market ? 'market-action' : 'dock-market';
    case 6: return screenId === 'screen_guild_hall' ? null : 'dock-guild';
    default: return null;
  }
}
/** Some texts are only true in one port: fish sauce is cheap at lantern_wharf, Sen waits at lotus_float.
 * @param {number} step @param {string} portId @returns {boolean} */
export const tutorialFits = (step, portId) => (step === 2 ? portId === 'lantern_wharf' : step === 6 ? portId === 'lotus_float' : true);

/** @type {import('../core/types.js').ActionTable} */
export const actions = {
  'tutorial.off': {
    check: state => (state.tutorialOff ? reject('invalid') : null),
    apply(draft) { draft.tutorialOff = true; },
    list: state => (state.tutorialOff ? [] : [{ type: 'tutorial.off' }]),
  },
};
