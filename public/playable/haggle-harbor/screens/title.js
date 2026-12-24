// screen_title. Stream 2. Layout: design/SCREEN_SPECS.md section 1.
import { draw } from '../art/draw.js';
import { button, h, svg } from '../ui/widgets.js';

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'screen_title', dock: false,
  mount(root, ctx) {
    const { t, fmt, store, router } = ctx;
    const resume = button({ label: t('common.continue'), action: 'continue', kind: 'primary', onPress: () => { if (store.continueSave()) router.go('screen_port'); else update(); } });
    const fresh = button({ label: t('shell.new_game'), action: 'new-game', onPress: () => router.go('screen_captain_select') });
    const gear = button({ label: t('name.overlay_settings'), action: 'settings', kind: 'icon', icon: 'ico_menu', onPress: () => router.open('overlay_settings') });
    const broken = h('p', { class: 'title-broken' }, t('shell.save_broken')), best = h('p', { class: 'title-best' });
    const boat = svg(draw.ship('reed_skiff'));
    boat.classList.add('title-boat');
    root.append(
      h('div', { class: 'title-scene', 'aria-hidden': true }, svg(draw.port('lantern_wharf', 'phase_south_wind')), boat),
      h('div', { class: 'title-panel' },
        h('div', { class: 'title-head' }, svg(draw.logo()), h('div', null, h('h1', { lang: 'en' }, t('name.game_title')), h('p', null, t('shell.tagline')))),
        h('div', { class: 'title-actions' }, broken, resume.el, fresh.el, best)),
      gear.el);

    function update() {
      const { status, state } = store.peekSave(), saved = status === 'ok' && state, top = store.best();
      resume.el.hidden = !saved;
      if (saved) resume.set({ sub: `${fmt.name(state.portId)} · ${t('common.day', { n: fmt.num(state.day) })}` });
      // Only a readable save is worth a second press: a broken one cannot be continued anyway.
      fresh.set({ kind: saved ? 'plain' : 'primary', confirm: saved ? t('shell.new_game_warn') : undefined });
      broken.hidden = status !== 'broken';
      best.hidden = top <= 0;
      best.textContent = t('common.best_worth', { n: fmt.num(top) });
    }
    return { update, focusTarget: () => (resume.el.hidden ? fresh.el : resume.el), destroy() {} };
  },
};
