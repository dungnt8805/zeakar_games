// screen_captain_select. Stream 2. Layout: design/SCREEN_SPECS.md section 2.
import { draw } from '../art/draw.js';
import { CAPTAIN_IDS } from '../core/ids.js';
import { CAPTAINS } from '../data/captains.js';
import { moved } from '../ui/frame.js';
import { announce, button, h, segment } from '../ui/widgets.js';

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'screen_captain_select', dock: false,
  mount(root, ctx) {
    const { t, fmt, store, router } = ctx, title = t('name.screen_captain_select');
    let chosen = CAPTAIN_IDS[0];
    const words = id => {
      const { percent, skillId } = CAPTAINS[id];
      return { strength: t(`story.captain.${id}`, { n: fmt.num(percent) }), skill: fmt.name(skillId), effect: t(`story.skill.${skillId}`) };
    };
    const back = button({ label: t('shell.to_title'), action: 'to-title', kind: 'icon', back: true, onPress: () => router.go('screen_title') });
    const faces = segment({ label: title, items: CAPTAIN_IDS.map(id => ({ id, label: fmt.name(id), icon: draw.face(id) })), value: chosen, onChange: id => choose(id, true) });
    const radio = id => /** @type {HTMLElement} */ (faces.el.querySelector(`[data-value="${id}"]`));
    // Every captain has a sheet; the tall layouts show the chosen one, the wide layout all three.
    const sheets = CAPTAIN_IDS.map(id => {
      const { strength, skill, effect } = words(id);
      return { id, el: h('article', { class: 'captain', onclick: () => radio(id).click() }, h('h2', null, fmt.name(id)),
        h('h3', null, t('story.strength')), h('p', null, strength), h('h3', null, t('story.signature')), h('p', null, h('b', null, skill)), h('p', null, effect)) };
    });
    const begin = button({ label: '', action: 'begin', kind: 'primary', onPress: () => store.dispatch({ type: 'campaign.start', captainId: chosen, seed: ctx.newSeed() }) });
    root.append(h('div', { class: 'captain-top' }, back.el, h('h1', null, title)), faces.el, h('div', { class: 'captain-sheets' }, sheets.map(s => s.el)), h('div', { class: 'captain-go' }, begin.el));

    function choose(id, aloud) {
      chosen = id;
      for (const s of sheets) s.el.classList.toggle('is-on', s.id === id);
      begin.set({ label: t('story.begin', { captain: fmt.name(id) }) });
      if (!aloud) return;
      const { strength, skill, effect } = words(id);
      announce([t('story.strength'), strength, t('story.signature'), skill, effect].join(' · '));
    }
    choose(chosen, false);
    return {
      update() {},
      focusTarget: () => radio(chosen),
      onKey(code, event) {
        if (!['Enter', 'NumpadEnter'].includes(code) || !(event.target instanceof Element) || !event.target.closest('[role="radio"]')) return false;
        begin.el.focus();
        moved(); // the rest of a double press must not start the game
        return true;
      },
      destroy() {},
    };
  },
};
