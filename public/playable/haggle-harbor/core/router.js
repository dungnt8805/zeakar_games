// Screens, ledger pushed on top, overlay stack, focus. Stream 1. Table: tech/ARCHITECTURE.md section 7, design/UX_FLOWS.md.
import { DOCK_SCREENS, OVERLAY_IDS } from './ids.js';
import { fx } from '../fx/fx.js';
import { h, newId, reveal } from '../ui/widgets.js';

/**
 * @typedef {object} Router
 * @property {(screenId: string, params?: object) => void} go
 * @property {(overlayId: string, params?: object) => Promise<void>} open resolves when the overlay closes
 * @property {(id?: string) => void} close top overlay when no id is given; 'screen_ledger', or no id with no overlay open, closes the ledger
 * @property {() => string} screen id of the visible screen; screen_ledger while it is open
 * @property {() => string | null} overlay id of the top overlay that blocks input; overlay_tutorial does not count
 * @property {() => boolean} paused true while a blocking overlay is open or the tab is hidden
 * For core/ and ui/ only:
 * @property {(state: import('./types.js').State | null, events: import('./types.js').GameEvent[]) => void} sync after an accepted action: update, wait, navigate, notices
 * @property {() => void} refresh redraw from the real state after a refused action
 * @property {() => boolean} escape the four Escape cases of UI_COMPONENTS section 4; false = let the site have the key
 * @property {() => (import('./types.js').ScreenInstance | null)} instance what has the keyboard now
 * @property {() => void} focusScreen
 */
const LEGS = { sailing: 'screen_voyage', returning: 'screen_voyage', encounter: 'screen_encounter', battle: 'screen_battle', result: 'screen_result' };
const OUTSIDE = ['screen_title', 'screen_captain_select'];
const WAIT_MS = 4000;
const isDocked = id => id === 'screen_port' || DOCK_SCREENS.includes(id);
/** Overlays that leave the game below usable. */
const isLight = id => id === 'overlay_tutorial';
const LAYERS = ['overlay_tutorial', 'overlay_dialogue', 'overlay_almanac', 'overlay_settings'];

/**
 * Screen that a state must be on. Pure.
 * @param {import('./types.js').State | null} state
 * @returns {string | null} null = any docked screen is fine; without a campaign screen_captain_select is as good as screen_title
 */
export const requiredScreen = state => (state ? LEGS[state.voyage?.leg] ?? null : 'screen_title');

/**
 * The router creates one element per screen and overlay, sets data-screen or data-overlay on it and passes it to mount() as root.
 * Params: screen_market {goodId?}, screen_ledger {tab?}, screen_sea_map {portId?}, overlay_dialogue {questId, scene}.
 * @param {{root: HTMLElement, screens: Record<string, import('./types.js').ScreenModule>, ctx: () => import('./types.js').Ctx, frame: () => import('../ui/frame.js').Frame}} deps
 *   root: the game element, watched for the first touch; screens: screens and overlays in one table
 * @returns {Router}
 */
export function createRouter({ root, screens, ctx, frame }) {
  /** @typedef {{id: string, el: HTMLElement, inst: import('./types.js').ScreenInstance, opener?: Element | null, done?: () => void}} Layer */
  let current = null, ledger = null, turn = 0, pending = [], touched = false;
  /** @type {Layer[]} */
  const overlays = [];
  // Nothing takes the focus before the first press, so a page that holds the game in an iframe does not jump.
  const touch = () => { touched = true; };
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, touch, true);

  const state = () => ctx().store.getState();
  const visible = () => ledger ?? current;
  const top = () => overlays.findLast(o => !isLight(o.id)) ?? null;
  /** Screens belong to other streams: a failing one is reported and the shell goes on. */
  const guard = (run, fallback) => { try { return run(); } catch (error) { console.error(error); return fallback; } };

  function mount(id, params, tag) {
    const overlay = OVERLAY_IDS.includes(id), el = h(tag, { class: overlay ? 'overlay' : 'screen', [overlay ? 'data-overlay' : 'data-screen']: id });
    (overlay ? frame().overlays : frame().content).append(el);
    const nothing = { update() {}, focusTarget: () => null, destroy() {} };
    const inst = guard(() => screens[id].mount(el, ctx(), params), nothing) ?? nothing;
    // A screen that is still a contract stub holds only its heading.
    if (el.childElementCount === 1 && el.firstElementChild?.tagName === 'H1') el.classList.add('is-placeholder');
    const title = el.querySelector('h1, h2');
    if (title && !isLight(id) && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) {
      title.id ||= newId();
      el.setAttribute('aria-labelledby', title.id);
    }
    return { id, el, inst };
  }
  function drop(layer) {
    guard(() => layer.inst.destroy());
    layer.el.remove();
  }

  const focus = el => { if (touched && el) { el.focus({ preventScroll: true }); reveal(el); } };
  function focusLayer(layer) {
    const heading = layer.el.querySelector('h1, h2');
    if (heading && !heading.hasAttribute('tabindex')) heading.tabIndex = -1;
    focus(guard(() => layer.inst.focusTarget(), null) ?? heading);
  }
  /** Back to the element that opened a layer; when it is gone, to the heading of the screen. */
  function giveBack(opener) {
    if (opener?.isConnected && opener !== document.body && !opener.closest('[inert]') && opener.getClientRects().length) {
      if (document.activeElement !== opener) opener.focus({ preventScroll: true });
    } else if (!top()) {
      const heading = visible().el.querySelector('h1');
      if (heading) { heading.tabIndex = -1; focus(heading); } else focusLayer(visible());
    }
  }

  /** Everything below the top blocking overlay is inert. */
  function layer() {
    const blocking = top();
    frame().main.inert = Boolean(blocking);
    overlays.forEach(o => { o.el.inert = Boolean(blocking) && o !== blocking; });
  }
  const tellScreen = () => ctx().bus.emit({ type: 'screenChanged', screenId: visible().id });
  const tellOverlay = () => ctx().bus.emit({ type: 'overlayChanged', overlayId: top()?.id ?? null });

  function closeLedger(giveFocus = true) {
    if (!ledger) return;
    const { opener } = ledger;
    drop(ledger);
    ledger = null;
    current.el.inert = false;
    current.el.classList.remove('is-under');
    guard(() => current.inst.resume?.());
    if (!giveFocus) return;
    frame().update(state(), current.id);
    giveBack(opener);
    tellScreen();
  }

  function show(id, params = {}, events = []) {
    const from = visible()?.id, plain = !Object.keys(params).length;
    if (plain && current?.id === id) {
      closeLedger();
      return;
    }
    const opener = document.activeElement;
    let motion = 'M01';
    if (id === 'screen_ledger') {
      if (ledger && plain) return;
      const first = ledger?.opener ?? opener;
      if (ledger) drop(ledger); else guard(() => current.inst.pause?.());
      current.el.inert = true;
      current.el.classList.add('is-under');
      ledger = { ...mount(id, params, 'section'), opener: first };
      motion = 'M05';
    } else {
      closeLedger(false);
      if (current) drop(current);
      current = mount(id, params, 'section');
      if (id === 'screen_port' && isDocked(from)) motion = 'M02';
      else if (isDocked(id) && isDocked(from) && from !== 'screen_port') motion = 'M06';
    }
    frame().update(state(), id);
    guard(() => visible().inst.update(state(), events));
    guard(() => fx.motion(visible().el, motion));
    if (!top()) focusLayer(visible());
    tellScreen();
  }

  /** After the screen has shown the result of an action. */
  function settle() {
    const events = pending, now = state(), id = current.id;
    pending = [];
    const landed = events.some(e => e.type === 'arrived' || e.type === 'campaignStarted');
    const target = requiredScreen(now) ?? (landed || !isDocked(id) ? 'screen_port' : id);
    if (target !== id && !(target === 'screen_title' && OUTSIDE.includes(id))) show(target, {}, events);
    ctx().notices.play(events);
  }

  function close(id = top()?.id ?? 'screen_ledger') {
    if (id === 'screen_ledger') { closeLedger(); return; }
    const at = overlays.findIndex(o => o.id === id);
    if (at < 0) return;
    const [gone] = overlays.splice(at, 1), { el } = gone;
    const had = el.contains(document.activeElement) || document.activeElement === document.body;
    guard(() => gone.inst.destroy());
    layer();
    if (had && !isLight(id)) giveBack(gone.opener);
    el.inert = true;
    // The element leaves after M04, or after 300 ms if that motion never reports back.
    const leave = () => el.remove();
    Promise.race([guard(() => fx.motion(el, 'M04')?.done), new Promise(done => { setTimeout(done, 300); })]).then(leave, leave);
    tellOverlay();
    gone.done?.();
  }
  const closeAll = () => { while (overlays.length) close(overlays[overlays.length - 1].id); };

  function open(id, params = {}) {
    if (overlays.some(o => o.id === id)) close(id);
    const opener = document.activeElement;
    return new Promise((/** @type {(value?: any) => void} */ done) => {
      /** @type {Layer} */
      const made = { ...mount(id, params, 'div'), opener, done };
      const { el } = made;
      overlays.push(made);
      overlays.sort((a, b) => LAYERS.indexOf(a.id) - LAYERS.indexOf(b.id));
      if (!isLight(id)) {
        if (!el.querySelector('[role="dialog"]')) { el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); }
        // Pressing the dark area closes almanac and settings, but in battle a slip must not restart the fight.
        el.addEventListener('click', event => {
          const outside = event.target === el && ['overlay_almanac', 'overlay_settings'].includes(id) && current.id !== 'screen_battle';
          if (outside || el.classList.contains('is-placeholder')) close(id);
        });
      }
      layer();
      guard(() => made.inst.update(state(), []));
      if (!isLight(id)) {
        guard(() => fx.motion(el, 'M03'));
        if (top() === made) focusLayer(made);
      }
      tellOverlay();
    });
  }

  return {
    go(id, params) {
      if (id === 'screen_title') { closeAll(); ctx().notices.reset(); }
      show(id, params);
    },
    open, close,
    screen: () => visible()?.id ?? 'screen_title',
    overlay: () => top()?.id ?? null,
    paused: () => Boolean(top()) || document.hidden,
    sync(now, events) {
      if (!current) return;
      if (events.some(e => e.type === 'campaignStarted')) { closeAll(); ctx().notices.reset(); }
      pending.push(...events);
      const mine = ++turn;
      frame().update(now, visible().id);
      for (const o of overlays) guard(() => o.inst.update(now, events));
      if (ledger) guard(() => ledger.inst.update(now, events));
      const shown = guard(() => current.inst.update(now, events));
      if (typeof shown?.then !== 'function') { settle(); return; }
      const go = () => { if (mine === turn) settle(); };
      const limit = new Promise(done => { setTimeout(done, WAIT_MS); });
      Promise.race([shown, limit]).then(go, error => { console.error(error); go(); });
    },
    refresh() {
      if (!current) return;
      frame().update(state(), visible().id);
      guard(() => visible().inst.update(state(), []));
    },
    escape() {
      const over = top();
      if (over) {
        if (!guard(() => over.inst.onEscape?.(), false)) close(over.id);
        return true;
      }
      if (guard(() => visible().inst.onEscape?.(), false)) return true;
      const { id } = visible();
      if (id === 'screen_title') return false;
      if (ledger) closeLedger();
      else if (DOCK_SCREENS.includes(id)) show('screen_port');
      else if (id === 'screen_captain_select') show('screen_title');
      else open('overlay_settings');
      return true;
    },
    instance: () => (top() ?? visible())?.inst ?? null,
    focusScreen: () => { if (current && !top()) focusLayer(visible()); },
  };
}
