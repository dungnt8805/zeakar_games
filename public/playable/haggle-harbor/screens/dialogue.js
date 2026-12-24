// overlay_dialogue. Stream 10. Layout: design/SCREEN_SPECS.md section 13.
import { draw } from '../art/draw.js';
import { sceneLines } from '../sys/quests.js';
import { moved } from '../ui/frame.js';
import { button, h, newId, svg } from '../ui/widgets.js';

/** A new conversation takes no press for this long, so that its first line is seen. */
const WAIT_MS = 400, PRESS_KEYS = ['Enter', 'NumpadEnter', 'Space'];

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'overlay_dialogue', dock: false,
  mount(root, ctx, params) {
    const { t, fmt, router } = ctx, { questId, scene } = /** @type {{questId: string, scene: string}} */ (params), lines = sceneLines(questId, scene);
    const close = () => router.close('overlay_dialogue'), born = performance.now();
    let at = -1, speaker = '';

    const face = h('div', { class: 'talk-face' }), name = h('h2', { class: 'talk-name' }), count = h('span', { class: 'talk-count' });
    // Every line of the scene lies in the same cell, unseen, so the longest one sets the height and the buttons never move.
    const said = h('p', { id: newId(), class: 'talk-line', 'aria-live': 'polite', 'aria-atomic': 'true' });
    const text = h('div', { class: 'talk-text' }, lines.map(line => h('p', { class: 'talk-size', 'aria-hidden': 'true' }, t(line.key))), said);
    const skip = button({ label: t('common.skip'), action: 'dialogue-skip', kind: 'text', back: true, onPress: close });
    const go = button({ label: t('common.continue'), action: 'dialogue-continue', kind: 'primary', onPress: () => next() });
    const sheet = h('div', { class: 'sheet talk' }, face, name, count, text, h('div', { class: 'talk-foot' }, skip.el, go.el));
    const press = () => { go.el.focus({ preventScroll: true }); go.el.click(); };
    // A press on the button bubbles up to here as well and must not count twice. Elsewhere the mouse would drop the focus.
    sheet.addEventListener('click', event => { if (!(/** @type {Element} */ (event.target).closest('button'))) press(); });
    // A press counts from where it began: one begun too early, or before this conversation, stays dead to its end, however long it is held.
    let pointerOk = false, keyOk = false;
    const early = event => event.timeStamp - born < WAIT_MS;
    const drop = event => { event.preventDefault(); event.stopImmediatePropagation(); };
    root.addEventListener('pointerdown', event => { pointerOk = !early(event); }, true);
    // Without this the mouse would take the focus from Continue.
    root.addEventListener('mousedown', event => { if (!pointerOk) drop(event); }, true);
    // detail 0: from a key or a screen reader.
    root.addEventListener('click', event => { if (event.isTrusted && (event.detail ? !pointerOk : early(event))) drop(event); }, true);
    root.addEventListener('keyup', event => { if (event.code === 'Space' && !keyOk) drop(event); }, true);
    root.append(sheet);
    root.setAttribute('aria-describedby', said.id);

    function next() {
      if (++at >= lines.length) { close(); return; }
      const line = lines[at], last = at === lines.length - 1;
      if (line.speaker !== speaker) {
        speaker = line.speaker;
        face.replaceChildren(svg(draw.face(speaker)));
        name.textContent = fmt.name(speaker);
        sheet.classList.toggle('is-ledger', speaker === 'ledger');
      }
      said.replaceChildren(h('span', { class: 'talk-in' }, t(line.key)));
      count.textContent = `${fmt.num(at + 1)}/${fmt.num(lines.length)}`;
      if (last && document.activeElement === skip.el) go.el.focus({ preventScroll: true });
      skip.el.hidden = last;
      moved(); // a double press turns one page
    }
    if (lines.length) next(); else queueMicrotask(close);

    return {
      update() {},
      focusTarget: () => go.el,
      onEscape: () => performance.now() - born < WAIT_MS,
      onKey(code, event) {
        if (!event.repeat) keyOk = !early(event);
        if (!keyOk && (PRESS_KEYS.includes(code) || (early(event) && !/^F\d/.test(code)))) return true;
        const inside = root.contains(document.activeElement);
        if (code === 'Tab') {
          (document.activeElement === go.el && !skip.el.hidden ? skip.el : go.el).focus({ preventScroll: true });
          return true;
        }
        if (inside || event.repeat || !PRESS_KEYS.includes(code)) return false;
        press();
        return true;
      },
      destroy() {},
    };
  },
};
