// overlay_almanac. Stream 2. Layout: design/SCREEN_SPECS.md section 15.
import { draw } from '../art/draw.js';
import { PHASE_IDS } from '../core/ids.js';
import { PHASES } from '../data/calendar.js';
import { almanac, cycleDay } from '../sys/calendar.js';
import { shownDay } from '../ui/frame.js';
import { button, h, svg } from '../ui/widgets.js';

const NOTES = { phase_south_wind: 'shell.north_fast', phase_north_wind: 'shell.south_fast', phase_storm: 'shell.storm_note' };

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'overlay_almanac', dock: false,
  mount(root, ctx) {
    const { t, fmt, router } = ctx;
    const title = h('h2'), ring = h('div', { class: 'ring', 'aria-hidden': true }), cards = h('div', { class: 'phases' });
    const shut = button({ label: t('common.close'), action: 'close', kind: 'icon', icon: 'ico_close', back: true, onPress: () => router.close('overlay_almanac') });
    root.append(h('div', { class: 'sheet' }, h('div', { class: 'sheet-top' }, title, shut.el), ring, cards));

    const phaseCard = ({ phaseId, inDays, fairs }) => {
      const name = fmt.name(phaseId);
      return h('article', { class: `phase${inDays ? '' : ' is-now'}` }, svg(draw.icon(`ico_${phaseId}`, 40), { px: 40 }), h('div', null,
        h('h3', null, inDays ? t('common.wind_next', { phase: name, days: fmt.days(inDays) }) : [name, ' ', h('span', { class: 'now' }, t('shell.now'))]),
        h('p', null, t(NOTES[phaseId])),
        fairs.map(f => h('p', { class: 'fair' }, svg(draw.icon('ico_great_fair')), h('span', null, t('shell.fair', { port: fmt.name(f.portId), category: fmt.name(f.catId) }))))));
    };
    return {
      update(state) {
        if (!state) return;
        const date = shownDay(), today = cycleDay(date); // at sea the wind strip runs ahead of state.day
        let day = 0;
        title.textContent = `${fmt.name('overlay_almanac')} · ${t('common.day', { n: fmt.num(date) })}`;
        ring.replaceChildren(...PHASE_IDS.map(id => {
          const days = PHASES[id].days, part = h('span', null, Array.from({ length: days }, () => { const at = day++; return h('i', { class: at < today ? 'is-past' : at === today ? 'is-today' : '' }); }));
          part.style.flexGrow = String(days);
          return part;
        }));
        cards.replaceChildren(...almanac({ ...state, day: date }).map(phaseCard));
      },
      focusTarget: () => shut.el,
      destroy() {},
    };
  },
};
