// Owned by QA. A page without a browser: just enough DOM to mount one real screen in Node and read what it says.
// It has no layout, no styles and no pictures. Anything about size, place or looks belongs to e2e/.
import { load } from './paths.mjs';

const kebab = s => s.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);
const nothing = () => {};
/** Swallows every call and every property of a canvas context. */
const pen = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 10 : k === 'data' ? new Uint8ClampedArray(4) : pen()), set: () => true, apply: () => pen() });

const compiled = new Map();
/** Tags, classes, [name] and [name=value], descendants and commas: what the game uses. */
function compile(q) {
	if (!compiled.has(q)) compiled.set(q, q.split(',').map(one => {
		const parts = one.trim().split(/\s+(?![^[]*\])/), last = parts.pop() ?? '';
		return { tag: /^[a-zA-Z]+/.exec(last)?.[0].toUpperCase(), classes: [...last.replace(/\[[^\]]*\]/g, '').matchAll(/\.([\w-]+)/g)].map(m => m[1]), attrs: [...last.matchAll(/\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]/g)].map(m => [m[1], m[2]]), above: parts.join(' ') };
	}));
	return compiled.get(q);
}

class Node {
	constructor(tag) {
		Object.assign(this, { tagName: tag.toUpperCase(), attrs: {}, kids: [], parentElement: null, heard: [], html: '', hidden: false, tabIndex: -1, clientWidth: 360, clientHeight: 240, offsetWidth: 100, scrollTop: 0 });
		this.style = { setProperty: nothing, removeProperty: nothing };
		this.dataset = new Proxy({}, {
			get: (_, k) => this.attrs[`data-${kebab(String(k))}`], set: (_, k, v) => { this.attrs[`data-${kebab(k)}`] = String(v); return true; },
			deleteProperty: (_, k) => { delete this.attrs[`data-${kebab(k)}`]; return true; }, has: (_, k) => `data-${kebab(String(k))}` in this.attrs,
		});
		const words = () => (this.attrs.class ?? '').split(/\s+/).filter(Boolean), put = list => { this.attrs.class = [...new Set(list)].join(' '); };
		this.classList = { add: (...c) => put([...words(), ...c]), remove: (...c) => put(words().filter(w => !c.includes(w))), contains: c => words().includes(c), toggle: (c, on = !words().includes(c)) => { put(on ? [...words(), c] : words().filter(w => w !== c)); return on; } };
	}
	get className() { return this.attrs.class ?? ''; } set className(v) { this.attrs.class = v; }
	get id() { return this.attrs.id ?? ''; } set id(v) { this.attrs.id = v; }
	get children() { this.grow(); return this.kids.filter(k => k instanceof Node); }
	get childElementCount() { return this.children.length; } get firstElementChild() { return this.children[0] ?? null; } get lastElementChild() { return this.children.at(-1) ?? null; }
	get isConnected() { return true; }
	get textContent() { return this.kids.map(k => (k instanceof Node ? k.textContent : k)).join(''); } set textContent(v) { this.replaceChildren(String(v)); }
	get innerHTML() { return this.html; } set innerHTML(v) { this.kids = []; this.html = v; }
	/** Markup of a picture becomes a flat list of elements, and only when somebody looks inside. */
	grow() {
		if (!this.html) return;
		const found = [...this.html.matchAll(/<([a-zA-Z]+)([^>]*)>/g)]; this.html = '';
		for (const [, tag, rest] of found) { const el = new Node(tag); for (const [, k, v] of rest.matchAll(/([\w:-]+)="([^"]*)"/g)) el.attrs[k] = v; this.append(el); }
	}
	getAttribute(k) { return this.attrs[k] ?? null; } setAttribute(k, v) { this.attrs[k] = String(v); } removeAttribute(k) { delete this.attrs[k]; } hasAttribute(k) { return k in this.attrs; }
	append(...list) { this.add(this.kids.length, list); } prepend(...list) { this.add(0, list); }
	add(at, list) { this.grow(); for (const k of list) if (k instanceof Node) { k.remove(); k.parentElement = this; } this.kids.splice(at, 0, ...list); }
	appendChild(k) { this.append(k); return k; }
	insertBefore(k, next) { if (k === next) return k; k.remove(); this.add(next ? this.kids.indexOf(next) : this.kids.length, [k]); return k; }
	replaceChildren(...list) { this.html = ''; for (const k of this.kids) if (k instanceof Node) k.parentElement = null; this.kids = []; this.append(...list); }
	beside(step, list) { const p = this.parentElement; if (p) p.add(p.kids.indexOf(this) + step, list); }
	after(...list) { this.beside(1, list); } before(...list) { this.beside(0, list); }
	remove() { const p = this.parentElement; if (p) { p.kids.splice(p.kids.indexOf(this), 1); this.parentElement = null; } }
	contains(el) { for (let e = el; e; e = e.parentElement) if (e === this) return true; return false; }
	matches(q) {
		return compile(q).some(({ tag, classes, attrs, above }) => (!tag || tag === this.tagName) && attrs.every(([k, v]) => (v === undefined ? k in this.attrs : this.attrs[k] === v))
			&& classes.every(c => ` ${this.attrs.class ?? ''} `.includes(` ${c} `)) && (!above || Boolean(this.parentElement?.closest(above))));
	}
	closest(q) { return this.line().find(e => e.matches(q)) ?? null; }
	/** This element and everything above it. */
	line() { return [this, ...(this.parentElement?.line() ?? [])]; }
	*walk() { this.grow(); for (const k of this.kids) if (k instanceof Node) { yield k; yield* k.walk(); } }
	querySelectorAll(q) { return [...this.walk()].filter(k => k.matches(q)); }
	querySelector(q) { for (const k of this.walk()) if (k.matches(q)) return k; return null; }
	addEventListener(type, fn, options) { this.heard.push({ type, fn, capture: options === true || Boolean(options?.capture) }); }
	removeEventListener(type, fn) { this.heard = this.heard.filter(x => x.type !== type || x.fn !== fn); }
	/** Capture from the root down, then bubble up, as a page does. */
	send(type, over = {}) {
		const path = this.line();
		let stopped = false;
		const event = { type, target: this, timeStamp: performance.now() + 1e6, detail: 1, clientX: 0, clientY: 0, repeat: false, preventDefault: nothing, stopPropagation: () => { stopped = true; }, stopImmediatePropagation: () => { stopped = true; }, ...over };
		for (const [list, capture] of [[[...path].reverse(), true], [path, false]]) for (const el of list) { if (stopped) return; for (const x of [...el.heard]) if (x.type === type && x.capture === capture) x.fn(event); }
	}
	click() { this.send('pointerdown'); this.send('click'); }
	focus() { globalThis.document.activeElement = this; } blur() { this.send('blur'); }
	animate() { return { finish: nothing, cancel: nothing, finished: Promise.resolve(), addEventListener: nothing }; }
	getContext() { return pen(); }
	getBoundingClientRect() { return { x: 0, y: 0, top: 0, left: 0, right: 100, bottom: 44, width: 100, height: 44 }; } getClientRects() { return [this.getBoundingClientRect()]; }
	getPointAtLength(n) { return { x: 100 + n, y: 100 }; } getTotalLength() { return 100; }
}

const body = new Node('body');
Object.assign(globalThis, {
	document: Object.assign(new Node('html'), { body, hidden: false, activeElement: body, createElement: tag => new Node(tag), createElementNS: (_, tag) => new Node(tag), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] }),
	window: globalThis, HTMLElement: Node, SVGElement: Node, getComputedStyle: () => ({ getPropertyValue: () => '', visibility: 'visible', overflowY: 'visible' }), matchMedia: () => ({ matches: false, addEventListener: nothing }), devicePixelRatio: 1,
	requestAnimationFrame: () => 0, cancelAnimationFrame: nothing, ResizeObserver: class { observe() {} disconnect() {} }, Image: class { naturalWidth = 0; },
});

const { TEXT } = await load('i18n/index.js'), { createI18n } = await load('core/i18n.js'), { fx } = await load('fx/fx.js'), { initWidgets } = await load('ui/widgets.js');
export const { t, fmt } = createI18n('en', Object.values(TEXT));
fx.init(() => ({ haptics: false, reducedMotion: true, sound: false }), { off: true });

/** Mounts a real screen. state = what the store holds; frame(ms) runs its loop by hand; sent = every action it dispatched. */
export async function mount(file, state, params = {}) {
	const { screen } = await load(`screens/${file}.js`), root = new Node('section'), sent = [], loops = [];
	const ctx = {
		t, fmt, store: { getState: () => state, dispatch: action => { sent.push(action); return { ok: true, state, events: [] }; } }, router: { go: nothing, open: nothing, overlay: () => null, current: () => screen.id },
		notices: { toast: nothing, banner: nothing }, bus: { on: () => nothing, emit: nothing }, loop: { start: fn => { loops.push(fn); return nothing; } }, settings: { get: () => ({}) },
	};
	initWidgets(/** @type {any} */ (ctx));
	const view = screen.mount(root, ctx, params);
	view.update?.(state, []);
	return { root, view, sent, frame: ms => loops.forEach(fn => fn(ms)), destroy: () => view.destroy?.() };
}
