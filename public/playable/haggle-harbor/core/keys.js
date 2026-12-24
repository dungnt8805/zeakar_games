// Keyboard (UI_COMPONENTS section 4). Compares event.code. Stream 1.
import { DOCK_SCREENS } from './ids.js';
import { disarm } from '../ui/widgets.js';

/**
 * Pure part, for tests: what a key means now.
 * @param {string} code event.code
 * @param {{screenId: string, overlayId: string | null, dock: boolean, shortcuts: boolean}} where
 * @returns {{kind: 'dock' | 'pick' | 'ledger' | 'almanac' | 'settings' | 'escape' | 'jettison' | 'speed', index?: number} | null}
 */
export function keyMeaning(code, { screenId, overlayId, dock, shortcuts }) {
  if (code === 'Escape') return { kind: 'escape' };
  if (!shortcuts) return null;
  const title = screenId === 'screen_title', battle = screenId === 'screen_battle', encounter = screenId === 'screen_encounter';
  if (code === 'KeyP') return title && !overlayId ? null : { kind: 'settings' };
  if (code === 'KeyW') {
    if (overlayId) return overlayId === 'overlay_almanac' ? { kind: 'almanac' } : null;
    return title || battle || screenId === 'screen_captain_select' ? null : { kind: 'almanac' };
  }
  if (overlayId) return null;
  if (code === 'KeyL') return dock ? { kind: 'ledger' } : null;
  if (code === 'KeyJ') return battle || encounter ? { kind: 'jettison' } : null;
  if (code === 'KeyF') return battle ? { kind: 'speed' } : null;
  const digit = Number(/^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1] ?? 0);
  if (digit && digit <= (battle ? 6 : encounter ? 3 : dock ? 5 : 0)) return { kind: dock ? 'dock' : 'pick', index: digit - 1 };
  return null;
}

/** One-character keys, which the shortcuts switch turns off (WCAG 2.1.4). */
const CHARACTER = /^(Digit|Key|Numpad\d)/;
const ANCHORS = ['dock-market', 'dock-guild', 'dock-shipyard', 'dock-ledger', 'dock-sail'];
/** Shortcuts press the real button, so sound, reasons and focus return stay in one place. It takes the focus first, as with a mouse,
 * so that whatever it opens gives the focus back to it. @returns {boolean} false when the button is not on the screen */
function press(selector) {
  const el = /** @type {HTMLElement | null} */ (document.querySelector(selector));
  if (!el?.getClientRects().length) return false;
  el.focus({ preventScroll: true });
  el.click();
  return true;
}
const anchor = name => `[data-tut="${name}"]`;

/**
 * Listens on window in the capture phase, ahead of the site's Escape listener on this document (UI_COMPONENTS section 4).
 * Order: Escape; then onKey of the top overlay or the screen; then the shared meaning. pick, jettison and speed have no shared
 * action: the screen handles them in its onKey, which never sees a character key while shortcuts are off.
 * @param {import('./types.js').Ctx} ctx @returns {() => void} off
 */
export function bindKeys(ctx) {
  const { router } = ctx;
  const listen = event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    document.documentElement.dataset.keys = '1';
    const { code } = event, shortcuts = ctx.settings().shortcuts, screenId = router.screen(), overlayId = router.overlay();
    const take = () => { event.preventDefault(); event.stopPropagation(); };
    if (code === 'Escape') {
      if (disarm() || router.escape()) take();
      return;
    }
    if (CHARACTER.test(code) && (!shortcuts || event.target.closest?.('[role="spinbutton"]'))) return;
    if (router.instance()?.onKey?.(code, event)) { take(); return; }
    const dock = screenId === 'screen_port' || DOCK_SCREENS.includes(screenId);
    const meaning = event.repeat ? null : keyMeaning(code, { screenId, overlayId, dock, shortcuts });
    if (!meaning) return;
    if (meaning.kind === 'dock') press(anchor(ANCHORS[meaning.index ?? 0]));
    else if (meaning.kind === 'ledger') press(anchor('dock-ledger'));
    else if (meaning.kind === 'almanac') { if (overlayId) router.close(overlayId); else press(anchor('wind')); }
    else if (meaning.kind === 'settings') {
      // Over another overlay the button below is inert, and captain select has no status bar.
      if (overlayId === 'overlay_settings') router.close(overlayId);
      else if (overlayId || !press('[data-action="settings"]')) router.open('overlay_settings');
    }
    else return;
    take();
  };
  window.addEventListener('keydown', listen, true);
  return () => window.removeEventListener('keydown', listen, true);
}
