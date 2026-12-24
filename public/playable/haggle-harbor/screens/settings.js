// overlay_settings. Stream 2. Layout: design/SCREEN_SPECS.md section 16.
import { moved } from '../ui/frame.js';
import { button, h, toggle } from '../ui/widgets.js';

/** Number keys of the screen below. Pure. @param {string} screenId @returns {string} */
export const digitKeys = screenId => ({ screen_encounter: '1–3', screen_battle: '1–6' }[screenId] ?? '1–5');

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'overlay_settings', dock: false,
  mount(root, ctx) {
    const { t, fmt, store, router } = ctx, close = () => router.close('overlay_settings');
    const flip = (key, field) => toggle({ label: t(`shell.${key}`), value: false, action: key, onChange: on => { ctx.setSettings({ [field]: on }); update(); } });
    const sound = flip('sound', 'sound'), haptics = flip('haptics', 'haptics'), motion = flip('reduced_motion', 'reducedMotion'), shortcuts = flip('shortcuts', 'shortcuts');
    haptics.el.hidden = typeof navigator.vibrate !== 'function';
    const system = matchMedia('(prefers-reduced-motion: reduce)');

    const row = (keys, text) => h('div', null, h('dt', null, keys.map(k => h('kbd', null, k))), h('dd', null, text));
    const keys = h('dl', { class: 'key-list', 'aria-label': t('shell.shortcuts') }, row([digitKeys(router.screen())], t('shell.key_choose')), row(['L'], fmt.name('ledger')), row(['W'], fmt.name('overlay_almanac')),
      row(['J'], fmt.name('jettison')), row(['F'], t('battle.speed_up')), row(['Esc', 'P'], t('shell.key_back')));

    const saved = h('p', { class: 'saved' });
    const go = button({ label: '', action: 'continue', kind: 'primary', back: true, onPress: close });
    const quit = button({ label: t('shell.to_title'), action: 'to-title', onPress: () => { store.close(); router.go('screen_title'); } });
    const shut = button({ label: t('common.close'), action: 'close', kind: 'icon', icon: 'ico_close', back: true, onPress: close });
    root.append(h('div', { class: 'sheet' }, h('div', { class: 'sheet-top' }, h('h2', null, fmt.name('overlay_settings')), shut.el),
      h('div', { class: 'sheet-body' }, sound.el, haptics.el, motion.el, shortcuts.el, keys), saved, h('div', { class: 'sheet-go' }, go.el, quit.el)));

    function update() {
      const now = ctx.settings(), playing = store.getState() !== null, failed = !store.saveOk(), found = playing && !failed ? store.peekSave().state : null;
      sound.set({ value: now.sound });
      haptics.set({ value: now.haptics });
      motion.set({ value: now.reducedMotion ?? system.matches });
      shortcuts.set({ value: now.shortcuts });
      // The key list changes the height of the centred sheet, which can bring another switch under the pointer.
      if (keys.hidden === now.shortcuts) { keys.hidden = !now.shortcuts; moved(); }
      go.set({ label: t(playing ? 'common.continue' : 'common.close') });
      quit.el.hidden = !playing;
      saved.hidden = !playing || !(failed || found);
      saved.classList.toggle('is-failed', failed);
      saved.textContent = failed ? t('common.save_failed') : found ? t('shell.saved', { n: fmt.num(found.day) }) : '';
    }
    system.addEventListener('change', update);
    return { update, focusTarget: () => go.el, destroy() { system.removeEventListener('change', update); } };
  },
};
