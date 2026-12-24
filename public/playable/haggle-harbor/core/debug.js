// ?debug=1 (TR-07..09, TR-15). main.js imports it statically for parseFlags and calls installDebug only when the flag is set. Stream 1.
import { EVENTS, UI_EVENTS, eventProblems } from './events.js';
import { OVERLAY_IDS, SCREEN_IDS } from './ids.js';
import { audio } from '../fx/audio.js';

/** @param {string} search location.search @returns {{debug: boolean, seed: number | null, pseudo: boolean, fxOff: boolean}} all off unless debug=1 */
export function parseFlags(search) {
  const q = new URLSearchParams(search), debug = q.get('debug') === '1', raw = q.get('seed') ?? '', seed = Number(raw);
  return {
    debug, seed: debug && /^\d{1,10}$/.test(raw) && seed <= 0xffffffff ? seed : null,
    pseudo: debug && q.get('pseudo') === '1', fxOff: debug && q.get('fx') === '0',
  };
}

/**
 * Puts window.__hh = { ready, getState, setState, dispatch, goTo, openOverlay, events, stepBattle, audioLog, tapAudio }.
 * setState takes a state or its JSON and moves to the screen it needs. stepBattle(n) feeds n ticks of 100 ms to the frame loop.
 * goTo and openOverlay only change the view, so sea screens still need a state with a voyage.
 * @param {import('./types.js').Ctx} ctx
 * @param {Promise<void>} ready
 */
export function installDebug(ctx, ready) {
  const { store, router, loop, bus } = ctx, events = [];
  bus.on('*', event => {
    events.push(event);
    const problems = eventProblems(event, { ...EVENTS, ...UI_EVENTS });
    if (problems.length) console.error(`malformed event: ${problems.join(', ')}`);
  });
  Object.assign(window, { __hh: {
    ready, events,
    getState: store.getState, dispatch: store.dispatch,
    setState: next => store.replaceState(typeof next === 'string' ? JSON.parse(next) : structuredClone(next)),
    goTo: (id, params) => router.go(id, params),
    openOverlay: (id, params) => router.open(id, params),
    stepBattle(n = 1) { for (let i = 0; i < n; i++) loop.advance(100); },
    get audioLog() { return audio.log; },
    tapAudio: () => audio.tap(),
  } });
}

/** A trip from lantern_wharf to lotus_float that has just met a raider.
 * @param {import('./types.js').Voyage['leg']} leg @returns {import('./types.js').Voyage} */
const sampleVoyage = leg => ({
  routeId: 'lantern_wharf__lotus_float', fromPortId: 'lantern_wharf', toPortId: 'lotus_float', landPortId: 'lotus_float', days: 3, phaseId: 'phase_south_wind',
  leg, towed: false, turnedBack: false,
  encounter: { enemyId: 'reef_raider', isBoss: false, script: null, hullMul: 1, day: 2, droppedSlots: 0, choiceId: leg === 'encounter' ? null : 'enc_fight', outcome: leg === 'result' ? 'win' : null },
});

/**
 * ?debug=1&screen=<id>&overlay=<id>: starts a campaign and opens that view at once, so one stream can work on its screen alone.
 * @param {import('./types.js').Ctx} ctx @param {string} search
 */
export function openView(ctx, search) {
  const q = new URLSearchParams(search), screen = q.get('screen') ?? '', overlay = q.get('overlay') ?? '';
  const known = SCREEN_IDS.includes(screen), { store, router } = ctx;
  if (known && !['screen_title', 'screen_captain_select'].includes(screen)) {
    store.dispatch({ type: 'campaign.start', captainId: 'captain_mai', seed: ctx.newSeed() });
    router.close('overlay_dialogue');
    /** @type {Record<string, import('./types.js').Voyage['leg']>} */
    const legs = { screen_voyage: 'sailing', screen_encounter: 'encounter', screen_battle: 'battle', screen_result: 'result' };
    const now = store.getState(), leg = legs[screen];
    if (leg && now) store.replaceState({ ...now, voyage: sampleVoyage(leg) });
  }
  if (known) router.go(screen);
  if (OVERLAY_IDS.includes(overlay)) router.open(overlay, overlay === 'overlay_dialogue' ? { questId: 'q_ch1_01', scene: 'start' } : {});
}
