// Shared controls (UI_COMPONENTS section 3). Stream 1. Imports without a DOM; every function needs one when called.
// main.js calls initWidgets(ctx) once, so screens never pass texts such as Max or Press again.
import { REASONS, REASON_SLOTS } from '../core/actions.js';
import { draw } from '../art/draw.js';
import { audio } from '../fx/audio.js';
import { fx } from '../fx/fx.js';

/** Set once by initWidgets. @type {import('../core/types.js').Ctx} */
let texts;
let live = null, armed = null, ids = 0;

/** @param {import('../core/types.js').Ctx} ctx */
export function initWidgets(ctx) { texts = ctx; }
export const newId = () => `hh-${++ids}`;

/** Element from a tag, properties (class, data-*, aria-*, on*) and children. Text is never parsed as HTML.
 * null, undefined and false children or properties are left out; aria-* keeps false. Arrays of children are flattened.
 * @param {string} tag @param {object} [props] @param {...(Node | string | boolean | null | undefined | any[])} children @returns {HTMLElement} */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || (v === false && !k.startsWith('aria-'))) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k in el && !k.includes('-')) el[k] = v;
    else el.setAttribute(k, v === true && !k.startsWith('aria-') ? '' : String(v));
  }
  el.append(...children.flat(3).filter(c => c !== null && c !== undefined && c !== false));
  return el;
}

/** Wraps trusted SVG text from art/draw.js. @param {string} svgText @param {{label?: string, px?: number}} [options] no label = aria-hidden @returns {HTMLElement} */
export function svg(svgText, { label, px } = {}) {
  const el = h('span', label ? { class: 'pic', role: 'img', 'aria-label': label } : { class: 'pic', 'aria-hidden': true });
  el.innerHTML = svgText;
  if (px) el.style.width = el.style.height = `${px}px`;
  return el;
}
/** icon: an ico_* ID, or SVG text from any draw function. */
const pictures = (icon, px) => (icon ? [svg(icon.startsWith('<svg') ? icon : draw.icon(icon, px), px === 24 ? {} : { px })] : []);

/** Scrolls el into view inside the game only; scrollIntoView would also move the page around the iframe. @param {HTMLElement} el */
export function reveal(el) {
  for (let box = el.parentElement; box && box.id !== 'game'; box = box.parentElement) {
    if (box.scrollHeight <= box.clientHeight || !/auto|scroll/.test(getComputedStyle(box).overflowY)) continue;
    const a = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (a.top < b.top) box.scrollTop -= b.top - a.top;
    else if (a.bottom > b.bottom) box.scrollTop += Math.min(a.bottom - b.bottom, a.top - b.top);
  }
}

/** Reads a text once in a polite live region. @param {string} text */
export function announce(text) {
  if (!live?.isConnected) { live = h('div', { class: 'sr', role: 'status' }); document.body.append(live); }
  live.textContent = '';
  const region = live;
  setTimeout(() => { region.textContent = text; }, 30);
}

/** Text of a reject: REASONS gives the key, REASON_SLOTS the slots. @param {import('../core/types.js').Ctx} ctx @param {import('../core/types.js').Reject | null} [blocked] @returns {string} */
export function reasonText(ctx, blocked) {
  if (!blocked) return '';
  const vars = {};
  for (const [field, value] of Object.entries(blocked.data ?? {})) {
    const row = REASON_SLOTS[field];
    if (row) vars[row.slot] = row.name ? ctx.fmt.name(value) : ctx.fmt.num(value);
  }
  return ctx.t((REASONS[blocked.reason] ?? REASONS.invalid).text, vars);
}

const tap = steps => { audio.play('sfx_tap', steps); };
/** M12 with sfx_deny; the reason is read out again. */
function deny(el, reason) {
  audio.play('sfx_deny', [{ gain: 0.7 }]);
  fx.motion(el, 'M12');
  announce(reason);
}

/** For the double-press guard in ui/frame.js. The last press of the pointer and of the keys. by: pointer or key; at: the last accepted one; changed: the content has been replaced since; dropped: the guard took it. */
export const presses = [0, 1].map(() => ({ by: /** @type {number | string | null} */ (null), at: -Infinity, changed: false, dropped: false }));
/**
 * Tells the double-press guard that what lies under the pointer has just been replaced. Screen and overlay changes call it by themselves;
 * a screen calls it when its own list or tray moves. The second half of a double press is then dropped.
 */
export const moved = () => { for (const p of presses) p.changed = true; };

/** Takes a two-step button back to its first step. Escape calls it first. @returns {boolean} true when one was waiting */
export function disarm() {
  if (!armed) return false;
  const back = armed;
  armed = null;
  document.removeEventListener('pointerdown', back.outside, true);
  back.reset();
  return true;
}

/**
 * Button. A reject keeps it focusable with aria-disabled and shows one reason line (UI_COMPONENTS section 2).
 * Widgets are the only place that plays the sound of a press: sfx_tap, or M12 with sfx_deny when blocked, in which case onPress is not called.
 * Keyboard shortcuts press the same button, so they go through here too.
 * @param {{label: string, action: string, onPress: () => void, kind?: 'primary' | 'plain' | 'text' | 'icon', icon?: string, blocked?: import('../core/types.js').Reject | null, confirm?: string, tut?: string, quiet?: boolean, back?: boolean, sub?: string, hint?: string}} props
 *   quiet = no sfx_tap, because the rule event or the screen plays its own sound; back = the lower tap of closing and going back
 *   action fills data-action; confirm = text of the second step of a two-step button
 *   sub = small second line; hint = key shown once the player has used the keyboard
 * @returns {{el: HTMLElement, set: (next: object) => void}} el is the <button> itself, so el.focus() works; the reason line is inside it
 */
export function button(props) {
  let now = { kind: 'plain', ...props };
  const label = h('span', { class: 'btn-label' }), line = h('span', { class: 'btn-line', id: newId() }), hint = h('kbd', { 'aria-hidden': true });
  const iconBox = h('span', { class: 'btn-icon', 'aria-hidden': true }), el = h('button', { type: 'button' }, iconBox, h('span', { class: 'btn-text' }, label, line), hint);
  let shownIcon = /** @type {string | null | undefined} */ (null);
  const paint = () => {
    const { t } = texts, second = armed?.el === el, reason = reasonText(texts, now.blocked), text = second ? t('common.confirm_again') : now.label;
    const small = second ? now.confirm ?? '' : reason || now.sub || '', icon = now.kind === 'icon';
    el.className = `btn btn--${now.kind}${second ? ' is-armed' : ''}`;
    el.dataset.action = now.action;
    if (now.tut) el.dataset.tut = now.tut;
    if (icon) el.setAttribute('aria-label', text);
    label.textContent = icon ? '' : text;
    line.textContent = small;
    line.className = `btn-line${reason || second ? ' is-reason' : ''}`;
    line.hidden = !small;
    if (small) el.setAttribute('aria-describedby', line.id); else el.removeAttribute('aria-describedby');
    if (now.blocked) el.setAttribute('aria-disabled', 'true'); else el.removeAttribute('aria-disabled');
    if (shownIcon !== (now.icon ?? '')) { shownIcon = now.icon ?? ''; iconBox.replaceChildren(...pictures(now.icon, 24)); iconBox.hidden = !now.icon; }
    hint.textContent = now.hint ?? '';
    hint.hidden = !now.hint;
  };
  el.addEventListener('click', () => {
    if (now.blocked) { deny(el, reasonText(texts, now.blocked)); return; }
    if (now.confirm && armed?.el !== el) {
      disarm();
      armed = { el, reset: paint, outside: event => { if (!el.contains(event.target)) disarm(); } };
      document.addEventListener('pointerdown', armed.outside, true);
      paint();
      tap();
      announce(`${label.textContent}. ${now.confirm}`);
      moved(); // the same button now means something else: the rest of a double press must not confirm it
      return;
    }
    disarm();
    if (!now.quiet) tap(now.back ? [{ rate: 0.8 }] : undefined);
    now.onPress();
  });
  // Holding Enter would otherwise press the button dozens of times a second.
  el.addEventListener('keydown', event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); });
  el.addEventListener('blur', () => { if (armed?.el === el) disarm(); });
  paint();
  return {
    el,
    set(next) {
      now = { ...now, ...next };
      if (now.blocked && armed?.el === el) disarm();
      paint();
    },
  };
}

/** Roving focus shared by segment and tabs. role: radio or tab. */
function choices(props, group, role) {
  let now = { ...props }, made = [];
  const el = h('div', { class: group === 'tablist' ? 'tabs' : 'segment', role: group, 'aria-label': props.label });
  const pick = (id, focus) => {
    const item = now.items.find(i => i.id === id), node = made.find(m => m.id === id).el;
    if (focus) node.focus({ preventScroll: true });
    if (item.blocked) { deny(node, reasonText(texts, item.blocked)); return; }
    if (id === now.value) return;
    now.value = id;
    paint();
    if (!now.quiet) tap();
    now.onChange(id);
  };
  const build = () => {
    made = now.items.map(({ id }) => {
      const label = h('span', { class: 'btn-label' }), line = h('span', { class: 'btn-line is-reason' }), iconBox = h('span', { class: 'btn-icon', 'aria-hidden': true });
      return { id, label, line, iconBox, icon: null, el: h('button', { type: 'button', role, class: 'choice', 'data-value': id, onclick: () => pick(id, true) }, iconBox, h('span', { class: 'btn-text' }, label, line)) };
    });
    el.replaceChildren(...made.map(m => m.el));
  };
  const paint = () => {
    if (made.length !== now.items.length || made.some((m, i) => m.id !== now.items[i].id)) build();
    const stop = now.items.some(i => i.id === now.value) ? now.value : now.items[0]?.id;
    made.forEach((m, i) => {
      const item = now.items[i], on = item.id === now.value;
      m.label.textContent = item.label;
      m.line.textContent = reasonText(texts, item.blocked);
      m.line.hidden = !item.blocked;
      m.el.setAttribute(role === 'tab' ? 'aria-selected' : 'aria-checked', String(on));
      m.el.tabIndex = item.id === stop ? 0 : -1;
      if (item.blocked) m.el.setAttribute('aria-disabled', 'true'); else m.el.removeAttribute('aria-disabled');
      if (m.icon !== (item.icon ?? '')) { m.icon = item.icon ?? ''; m.iconBox.replaceChildren(...pictures(item.icon, 24)); m.iconBox.hidden = !item.icon; }
    });
  };
  el.addEventListener('keydown', event => {
    const at = made.findIndex(m => m.el === document.activeElement), n = made.length;
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: n - 1 }[event.key];
    if (to === undefined || at < 0) return;
    event.preventDefault();
    pick(made[(to + n) % n].id, true);
  });
  paint();
  return { el, set(next) { now = { ...now, ...next }; paint(); } };
}

/** role=radiogroup. quiet = the screen plays its own sound. @param {{label: string, items: {id: string, label: string, icon?: string, blocked?: object | null}[], value: string, onChange: (id: string) => void, quiet?: boolean}} props */
export const segment = props => choices(props, 'radiogroup', 'radio');

/** role=tablist. @param {{items: {id: string, label: string}[], value: string, onChange: (id: string) => void, label?: string}} props */
export const tabs = props => choices(props, 'tablist', 'tab');

/** Step n of a held button: when it fires after the one before (ms) and how much it adds (GAME_FEEL M18). */
const holdStep = heldMs => (heldMs < 400 ? [400, 1] : heldMs < 1200 ? [120, 1] : heldMs < 2500 ? [60, 1] : [100, 5]);

/** role=spinbutton with -, +, Half, Max. onEnter: Enter on the number, usually focuses the action button.
 * @param {{value: number, max: number, onChange: (n: number) => void, blocked?: object | null, tut?: string, onEnter?: () => void}} props max comes from the rules; 0 locks the group */
export function stepper(props) {
  const { t } = texts;
  let now = { ...props }, typed = '', timer = /** @type {ReturnType<typeof setTimeout> | undefined} */ (undefined);
  const off = () => now.max < 1 || Boolean(now.blocked);
  const low = () => (now.max < 1 ? 0 : 1), fit = n => Math.min(now.max, Math.max(low(), n));
  const number = h('div', { class: 'stepper-value', role: 'spinbutton', tabIndex: 0, 'aria-label': t('common.quantity') });
  const reason = h('p', { class: 'reason', id: newId() });
  const change = n => {
    const to = fit(n);
    if (to === now.value) return false;
    now.value = to;
    paint();
    now.onChange(to);
    return true;
  };
  const press = n => {
    if (off()) { deny(el, reason.textContent); return false; }
    tap([{ rate: 1.25, gain: 0.5 }]);
    return change(n);
  };
  const stop = () => { clearTimeout(timer); };
  const holder = (sign, name, text) => {
    const node = h('button', { type: 'button', class: 'btn stepper-end', 'data-action': `qty-${name}`, 'aria-label': text }, h('span', { 'aria-hidden': true }, sign < 0 ? '\u2212' : '+'));
    let held = false;
    node.addEventListener('pointerdown', event => {
      if (event.button) return;
      let ms = 0;
      held = false;
      stop();
      const next = () => {
        const [wait, by] = holdStep(ms);
        timer = setTimeout(() => {
          ms += wait;
          held = true;
          if (node.isConnected && !document.hidden && press(now.value + sign * by)) next(); else stop();
        }, wait);
      };
      next();
    });
    for (const type of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) node.addEventListener(type, stop);
    node.addEventListener('contextmenu', event => event.preventDefault());
    // The first step belongs to the click, so that keyboard and assistive presses work the same way.
    node.addEventListener('click', () => { stop(); if (!held) press(now.value + sign); held = false; });
    return node;
  };
  const jump = (name, target) => h('button', { type: 'button', class: 'btn stepper-jump', 'data-action': `qty-${name}`, onclick: () => press(target()) }, t(`common.${name}`));
  const half = jump('half', () => Math.ceil(now.max / 2)), max = jump('max', () => now.max);
  const less = holder(-1, 'less', t('common.less')), more = holder(1, 'more', t('common.more'));
  const el = h('div', { class: 'stepper', role: 'group', 'aria-label': t('common.quantity'), 'data-tut': props.tut }, h('div', { class: 'stepper-row' }, less, number, more, half, max), reason);
  number.addEventListener('blur', () => { typed = ''; });
  number.addEventListener('keydown', event => {
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(event.code)?.[1];
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key];
    if (event.key === 'Enter' && now.onEnter) { event.preventDefault(); now.onEnter(); return; }
    let to = null;
    if (by) to = now.value + by;
    else if (event.key === 'Home') to = 1;
    else if (event.key === 'End') to = now.max;
    else if (digit || event.key === 'Backspace') typed = digit ? (typed + digit).slice(-7) : (typed || String(now.value)).slice(0, -1);
    else return;
    event.preventDefault();
    if (off()) { deny(el, reason.textContent); return; }
    if (to === null) to = Number(typed); else typed = '';
    if (Number(typed) > now.max) typed = String(now.max);
    change(to);
  });
  const paint = () => {
    const { value } = now, locked = off();
    number.textContent = texts.fmt.full(value);
    for (const [k, v] of Object.entries({ now: value, min: low(), max: now.max })) number.setAttribute(`aria-value${k}`, String(v));
    reason.textContent = reasonText(texts, now.blocked);
    reason.hidden = !now.blocked;
    for (const node of [less, number, more, half, max]) {
      const dead = locked || (node === less && value <= low()) || (node === more && value >= now.max);
      if (dead) node.setAttribute('aria-disabled', 'true'); else node.removeAttribute('aria-disabled');
      if (now.blocked) node.setAttribute('aria-describedby', reason.id); else node.removeAttribute('aria-describedby');
    }
  };
  now.value = fit(now.value);
  paint();
  return {
    el,
    set(next) {
      if ('value' in next && next.value !== now.value) typed = '';
      now = { ...now, ...next };
      now.value = fit(now.value);
      paint();
    },
  };
}

/** role=switch, full row. @param {{label: string, value: boolean, onChange: (on: boolean) => void, action: string}} props */
export function toggle(props) {
  let now = { ...props };
  const label = h('span'), el = h('button', { type: 'button', role: 'switch', class: 'toggle', 'data-action': props.action, onclick: () => { now.value = !now.value; paint(); tap(); now.onChange(now.value); } },
    label, h('span', { class: 'toggle-track', 'aria-hidden': true }, h('span', { class: 'toggle-knob' })));
  const paint = () => { label.textContent = now.label; el.setAttribute('aria-checked', String(now.value)); };
  paint();
  return { el, set(next) { now = { ...now, ...next }; paint(); } };
}

/** role=meter. bad = red with the crack icon. @param {{label: string, value: number, max: number, text: string, bad?: boolean}} props */
export function meter(props) {
  let now = { ...props };
  const fill = h('span', { class: 'meter-fill' }), text = h('span', { class: 'meter-text', 'aria-hidden': true }), crack = svg(draw.icon('ico_crack', 16), { px: 16 });
  const el = h('div', { class: 'meter', role: 'meter', 'aria-valuemin': 0 }, h('span', { class: 'meter-bar' }, fill), crack, text);
  const paint = () => {
    el.classList.toggle('is-bad', Boolean(now.bad));
    crack.hidden = !now.bad;
    el.setAttribute('aria-label', now.label);
    el.setAttribute('aria-valuemax', String(now.max));
    el.setAttribute('aria-valuenow', String(now.value));
    el.setAttribute('aria-valuetext', now.text);
    text.textContent = now.text;
    fill.style.transform = `scaleX(${now.max > 0 ? Math.min(1, Math.max(0, now.value / now.max)) : 0})`;
  };
  paint();
  return { el, set(next) { now = { ...now, ...next }; paint(); } };
}

/** article with h3. icon: ico_* ID or SVG text. @param {{title: string, icon?: string, lines?: string[], buttons?: HTMLElement[]}} props */
export function card(props) {
  let now = { ...props };
  const title = h('h3', { id: newId() }), iconBox = h('span', { class: 'card-icon' }), lines = h('div', { class: 'card-lines' }), row = h('div', { class: 'card-buttons' });
  const el = h('article', { class: 'card', 'aria-labelledby': title.id }, h('div', { class: 'card-head' }, iconBox, title), lines, row);
  const paint = next => {
    now = { ...now, ...next };
    const { lines: said = [], buttons = [] } = now;
    if ('title' in next) title.textContent = now.title;
    if ('icon' in next) iconBox.replaceChildren(...pictures(now.icon, 32));
    iconBox.hidden = !now.icon;
    if ('lines' in next) lines.replaceChildren(...said.map(line => h('p', null, line)));
    lines.hidden = !said.length;
    // Buttons keep their focus as long as the caller passes the same elements.
    if ('buttons' in next && (row.children.length !== buttons.length || buttons.some((b, i) => b !== row.children[i]))) row.replaceChildren(...buttons);
    row.hidden = !buttons.length;
  };
  paint(props);
  return { el, set: paint };
}
