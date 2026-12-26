// Start of the game: texts, saves, settings, the one screen on stage, and the course of a voyage.
import * as sheets from './art/sheets.js';
import { audio } from './fx/audio.js';
import { createText } from './core/i18n.js';
import { dress, LANGS, langOf, OWN, TITLE, VOYAGE, wordsOf } from './core/lang.js';
import { createStorage, memory } from './core/storage.js';
import { newGame } from './sys/game.js';
import { createSaves } from './sys/saves.js';
import { createFame } from './sys/deeds.js';
import { playBattle } from './sys/odds.js';
import { captainOf, cardWaits, FACE_OF } from './sys/saga.js';
import { linWaits } from './sys/folk.js';
import { openUp, setOut } from './sys/open.js';
import { battleSetup, castOff, decide, harbour, land, meet } from './sys/voyage.js';
import { HUNT } from './data/world.js';
import { flagName, fleet, hush, ic, presses, shape, swallow } from './screens/kit.js';
import { settings, title } from './screens/title.js';

/** The title comes with the page; everything else when somebody sets sail (screens/game.js), the music with the first press. */
const SCREENS = { title };
let game = null, music = null;
/** Cards that are shown only once. */
const ONCE = ['result', 'story', 'tale', 'lin', 'end'];
const query = new URLSearchParams(location.search), debug = query.get('debug') === '1';
const storage = createStorage(debug ? (box => () => box)(memory()) : () => localStorage);
const saves = createSaves(storage), fame = createFame(storage, saves), root = document.getElementById('game'), stage = document.createElement('div');
const slow = matchMedia('(prefers-reduced-motion: reduce)');
const readPrefs = () => { try { const p = JSON.parse(storage.read('settings') ?? '{}'); return { sound: p?.sound !== false, music: p?.music >= 0 && p.music <= 1 ? Number(p.music) : 0.7, calm: typeof p?.calm === 'boolean' ? p.calm : null }; } catch { return { sound: true, music: 0.7, calm: null }; } };

/** Where the signs stand on the painting: from art/sheets.js, otherwise the places of the first Lisbon picture. [left %, top %, pole px] */
const SIGNS = { governor: [34.6, 38, 16], money: [45.2, 49.5, 30], market: [57, 64.2, 22], warehouse: [58.6, 49, 18], tavern: [70.4, 55.4, 18], shipyard: [81.6, 56, 18] };
const art = name => new URL(`./art/${name}`, import.meta.url).href;
const pictures = sheets.PORTS ?? {}, faces = sheets.FACES ?? {};

let leave = null, overlay = null, loading = false;
const ready = new Set();
const lang = langOf(location.search), [table] = await Promise.all([wordsOf(lang, TITLE), dress(lang)]).catch(error => { console.error(error); window.failed(); throw error; }), text = createText(table, LANGS[lang].locale);
const app = {
	...text,
	/** {flag} in any text is the ship that leads us now. */
	t(key, vars) { const own = `${key}~${app.place === 'title' ? '' : app.state?.captain}`, said = text.t(text.has(own) ? own : key, vars); return said.includes('{flag}') ? said.replaceAll('{flag}', app.state ? flagName(app) : text.t('ship.name')) : said; },
	audio, art, fame, state: null, broken: false, amount: 5, prefs: readPrefs(), place: '',
	/** What happened since the last departure, for the captain's words. Not saved. */
	last: {},
	/** What Escape closes on this screen: a function that returns true when something was closed. Each screen sets its own. @type {(() => boolean) | null} */
	esc: null,
	calm: () => app.prefs.calm ?? slow.matches,
	face: name => art(faces[name] ?? 'ines.webp'),
	ines: mood => art(faces[`ines-${mood}`] ?? 'ines.webp'),
	/** the captain of this voyage */
	/** The name of a good after a number: 1 clock, 2 clocks. */
	low: (good, n) => app.t(`${n === 1 && app.has(`one.${good}`) ? 'one' : 'low'}.${good}`),
	captain: mood => { const face = FACE_OF[app.state ? captainOf(app.state) : 'ines']; return art(faces[`${face}-${mood}`] ?? faces[face]); },
	rookFace: () => art(faces['rook-medal'] ?? faces.rook),
	rook: () => (faces.rook ? art(faces.rook) : null),
	governor: at => { const face = faces[`governor-${at === 'capetown' ? 'tablebay' : at}`]; return face ? art(face) : null; },
	/** the wide and the tall painting of a port as CSS variables */
	scenery: at => { const p = pictures[at] ?? pictures.lisbon; return `--wide:url(${art(p.wide)});--tall:url(${art(p.tall)})`; },
	signs: (at, id) => pictures[at]?.signs?.[id] ?? SIGNS[id],

	/** Loads what a voyage of this captain needs, then goes on. Presses in the meantime change nothing. */
	async prepare(captain, then) {
		if (game && ready.has(captain ?? 'ines')) return then();
		if (loading) return;
		loading = true; root.dataset.wait = '1';
		try {
			game ??= await import('./screens/game.js');
			const [words] = await Promise.all([wordsOf(lang, [...VOYAGE, ...OWN[captain ?? 'ines']]), game.styles(), fleet()]);
			Object.assign(table, words); Object.assign(SCREENS, game.SCREENS); ready.add(captain ?? 'ines');
		} catch (error) { console.error(error); window.started = false; return window.failed(); } // see index.html
		finally { loading = false; delete root.dataset.wait; }
		then();
	},
	/** Puts one screen on stage. */
	go(name, params = {}) {
		if (name === 'port' && app.state?.ended && !app.state.endSeen && !cardWaits(app.state)) name = 'end'; // chapter 1 is over, for every captain
		if (name === 'port' && app.state && cardWaits(app.state)) name = 'tale'; // a card that nobody has read yet
		if (name === 'port' && app.state && linWaits(app.state)) name = 'lin'; // his terms come before the port
		overlay?.close(); overlay = null;
		const once = ONCE.includes(name) || (name === 'port' && app.last.towed);
		hush(once ? 1000 : undefined, once);
		leave?.(); leave = app.esc = null;
		const box = document.createElement('div');
		box.className = `screen s-${name}`;
		stage.replaceChildren(box);
		app.place = name; root.dataset.screen = name;
		leave = SCREENS[name](box, app, params) ?? null;
	},
	settings() { app.audio.play('press'); hush(); overlay = settings(root, app); },
	setPref(name, value) { app.prefs[name] = value; storage.write('settings', JSON.stringify(app.prefs)); applyPrefs(); },
	/** Saves the voyage. Called after every change in port, and at sea when a meeting begins or is decided. */
	commit() {
		openUp(app.state); // changes nothing for a voyage without `captain`
		fame.watch(app.state);
		if (saves.write(app.state) || app.warned) return;
		app.warned = true; toast(app.t('save.failed'));
	},
	/** The captains for the title: the voyage of each, or that it cannot be read. */
	voyages: () => saves.all().map(v => ({ captain: v.captain, state: app.state?.captain === v.captain ? app.state : v.state, broken: saves.broken(v.captain) })),
	erase() { saves.remove(app.state.captain ?? 'ines'); app.state = saves.read(saves.last()); app.go('title'); toast(app.t('set.deleted')); },
	begin(seed = debug && query.has('seed') ? Number(query.get('seed')) : crypto.getRandomValues(new Uint32Array(1))[0], captain = 'ines') {
		app.prepare(captain, () => { app.state = setOut(newGame(seed, captain)); app.last = {}; app.broken = false; app.commit(); app.resume(); });
	},
	resume(voyage = app.state) {
		if (!game || !ready.has(voyage.captain ?? 'ines')) return app.prepare(voyage.captain, () => app.resume(voyage));
		if (voyage !== app.state) { app.state = voyage; app.last = {}; app.commit(); } // the title goes on with this captain next time
		else if (!voyage.deeds) app.commit(); // a voyage from before the deeds: they begin with what it can prove
		const s = app.state;
		if (!s.intro) return app.go('story', { id: 'intro', then: () => { s.intro = true; app.commit(); app.go('port'); } });
		if (s.sea) return app.atSea();
		if (s.ended && !s.endSeen) return app.go('end');
		app.go('port');
	},

	/** Casts off. Until a meeting the voyage is only a plan: the state changes when the ship makes fast. */
	sail(to) {
		const s = structuredClone(app.state), v = castOff(s, to);
		app.last = {};
		preload(v.hunt ? HUNT.end : to);
		if (!v.meeting) return app.go('voyage', { s, v, then: () => { const l = land(s, v); app.arrive(s, l); } });
		prepareBattle().catch(() => {}); // fight() asks again
		app.go('voyage', { s, v, until: v.meeting.at, then: () => { meet(s, v); app.state = s; app.commit(); app.atSea(); } });
	},
	/** From the meeting to the next port. All of it stands in state.sea and is saved at every step. */
	atSea() {
		const s = app.state, v = s.sea, m = v.meeting, then = () => { app.commit(); app.atSea(); };
		if (v.stage === 'meet' || v.stage === 'caught') { prepareBattle().then(b => b.preloadBattle?.(battleSetup(s, m))).catch(() => {}); new Image().src = medal(); return app.go('meeting', { s, v, then }); }
		if (v.stage === 'battle') return fight(battleSetup(s, m), (result, unseen) => { decide(s, 'end', result); v.unseen = unseen; then(); });
		if (v.card && !v.seen) return app.go('result', { s, v, then: () => { v.seen = true; then(); } });
		const home = () => { const card = v.card; app.last = { towed: card?.outcome === 'lost', won: card?.outcome === 'won' }; app.arrive(s, harbour(s)); };
		if (v.card?.outcome === 'lost' || v.back) return home();
		app.go('voyage', { s, v: { ...v, home: HUNT.home }, from: v.hunt ? 0 : m.at, home: v.hunt, word: v.word === 'shown' ? (m.kind === 'story' ? game.storyLetPass(app) : app.t(v.hunt ? 'result.magpieGuard' : 'result2.show')) : ['away', 'paid'].includes(v.word) ? app.t(`meet.${v.word}`) : undefined, then: home });
	},
	arrive(s, landed) { app.state = s; Object.assign(app.last, { news: landed.news, landed, purse: s.coins }); app.commit(); app.go('port'); },
};

/** Fetches the painting of the next port while we sail. */
function preload(at) { const p = pictures[at]; if (p) new Image().src = art(shape().slim ? p.tall : p.wide); }

/** The captain's face in a battle; it is fetched with the meeting, before the battle opens. */
const medal = () => app.face(`${FACE_OF[captainOf(app.state)]}-medal`);
let battleReady = null;
/** Battle code and pictures come during the voyage. */
const prepareBattle = () => (battleReady ??= import('./screens/battle.js').catch(error => { battleReady = null; throw error; }));
let tries = 0;
async function fight(setup, onEnd) {
	hush(); leave?.(); leave = app.esc = null; // Escape is Pause there: screens/battle.js
	const box = document.createElement('div'), t = app.t, onMuted = off => app.setPref('sound', !off);
	box.className = 'screen s-battle';
	box.innerHTML = `<div class="view meeting"><div class="water" style="background-image:url(${art('sea.webp')})"></div><section class="panel meet wait"><h2>${t('fight.ready')}</h2><p class="turning">${t('fight.loading')}</p></section></div>`;
	stage.replaceChildren(box);
	app.place = 'battle'; root.dataset.screen = 'battle';
	let done = false;
	const finish = (r, unseen = false) => { if (!done) { done = true; onEnd(r, unseen); } };
	try {
		const { openBattle } = tries ? await import(`./screens/battle.js?again=${tries}`) : await prepareBattle();
		if (stage.firstChild !== box) return;
		box.innerHTML = '';
		openBattle(box, { setup: { ...setup, onMuted, face: medal() }, t, audio, music, reducedMotion: app.calm(), onEnd: finish });
	} catch (error) {
		console.error(error);
		if (stage.firstChild !== box) return;
		// No way to show the battle now. The player decides: try again, or let the same rules fight it unseen.
		box.querySelector('.meet').innerHTML = `<h2>${t('fight.failed')}</h2><p>${t('fight.failedText')}</p><div class="options"><button class="btn red option" data-do="again">${ic('round')}<span><b>${t('try.again')}</b><small>${t('fight.againText')}</small></span></button><button class="btn option" data-do="unseen">${ic('date')}<span><b>${t('fight.unseen')}</b><small>${t('fight.unseenText')}</small></span></button></div>`;
		hush();
		presses(box, { again: () => { tries++; fight(setup, onEnd); }, unseen: () => finish(playBattle(setup), true) });
	}
}

function applyPrefs() { root.classList.toggle('calm', app.calm()); audio.setMuted(!app.prefs.sound); music?.setMuted(!app.prefs.sound); music?.setLevel(app.prefs.music); } // sound = everything one can hear
let toastTimer = 0;
function toast(text) {
	const box = document.getElementById('toast');
	box.textContent = text; box.hidden = false;
	clearTimeout(toastTimer); toastTimer = setTimeout(() => { box.hidden = true; }, 5000);
}

if (window.lost) throw new Error('A style sheet is missing.'); // see index.html
root.replaceChildren(stage);
stage.id = 'stage';
slow.addEventListener('change', applyPrefs);
// A second tap that was meant for the last screen must not press anything on the new one.
root.addEventListener('click', e => { if (e.isTrusted && swallow()) { e.stopPropagation(); e.preventDefault(); } }, { capture: true });
addEventListener('pointerdown', () => audio.unlock(), { capture: true });
addEventListener('keydown', () => audio.unlock(), { capture: true });
/**
 * Escape closes the uppermost thing of ours: the settings, then what the screen has open. Here, on window and in the capture phase, because the page
 * around the game listens on this document and leaves its full frame: it gets the key only when nothing of ours was open. A key held down closes one thing.
 */
let closed = false;
addEventListener('keydown', e => {
	if (e.key !== 'Escape') return;
	if (!e.repeat) { closed = !!overlay?.open; if (closed) overlay.close(); else closed = !!app.esc?.(); }
	if (closed) { e.stopImmediatePropagation(); e.preventDefault(); }
}, { capture: true });
applyPrefs();
for (const { captain } of saves.all()) app.broken = saves.aside(captain) || app.broken;
app.state = saves.read(saves.last());
app.go('title');
/** The music comes with the first press: no browser plays it earlier. The game goes on without it if it does not arrive. */
async function band() {
	removeEventListener('pointerdown', band, true); removeEventListener('keydown', band, true);
	try {
		const [tunes, { listen }] = await Promise.all([import('./fx/music.js'), import('./fx/listen.js')]);
		music = tunes.music; applyPrefs(); listen(root, () => app.state); music.unlock();
	} catch (error) { console.warn(error); }
}
addEventListener('pointerdown', band, true); addEventListener('keydown', band, true);
window.started = true; // see index.html

if (debug) {
	for (const { captain } of saves.all()) await new Promise(done => app.prepare(captain, done)); // tests jump to any screen of any captain
	// window.cc: state, seed and a jump to a battle. The normal save is not touched.
	window.cc = {
		app, get state() { return app.state; },
		set(change) { Object.assign(app.state, change); app.commit(); app.go('port'); },
		battle(enemies = [{ id: 'a', nameKey: 'foe.plum', sprite: 'sloop', level: 1 }], seed = 1) {
			app.state ??= newGame(seed);
			fight({ ...battleSetup(app.state, { seed, enemies }) }, r => { console.log(r); app.go('title'); });
		},
	};
	if (query.has('battle')) window.cc.battle(query.get('battle') === 'magpie' ? [{ id: 'magpie', nameKey: 'foe.magpie', sprite: 'brig', level: 3 }, { id: 'escort', nameKey: 'foe.jackdaw', sprite: 'sloop', level: 2 }] : undefined, Number(query.get('seed')) || 1);
}
