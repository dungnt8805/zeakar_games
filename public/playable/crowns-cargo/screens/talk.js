// What a story puts into other screens: the person who has business with us, a debt in parts, the list of drawings, and the words of a meeting at sea.
// Texts of the stories are looked up with word() = app.t; tales.test.mjs checks that they exist.
import * as sheets from '../art/sheets.js';
import { afterToday, friendTold } from '../sys/folk.js';
import { book, cardHere, quay, storyHere, storyStep, storyStop, told } from '../sys/saga.js';
import { KINDS } from '../sys/story.js';
import { ic, paragraphs } from './kit.js';
import { stepText } from './step.js';
import { QUESTS } from '../data/quests.js';

const { FACES } = sheets;
/** People whose picture is not called like their name: [name in the texts, small picture]. */
const PEOPLE = { 'merchant-veracruz': ['luisa', 'merchant-veracruz-medal'], 'rook-grave': ['rook', 'rook-medal'], 'esperanca-grave': ['esperanca', 'esperanca-grave'] };
/** Who a face belongs to. guest = not the official of this port. */
/** The friend at Table Bay has told us her name: from then on nobody here calls her Kate. */
export function person(app, face, at = app.state.at) {
	if (!face || face.startsWith('governor-')) return { guest: false, img: app.governor(at), name: at === 'capetown' && friendTold(app.state) ? 'gov.capetown.friend' : `gov.${at}`, role: `gov.${at}.role` };
	const name = face.split('-')[0], [who, medal] = PEOPLE[face] ?? [name, `${name}-medal`], small = [medal, face, `${name}-medal`].find(x => FACES[x]);
	return { guest: true, img: small ? app.face(small) : null, name: who, role: `${who}.role` };
}
/** A round face, or a sign where the picture is not there. */
const medal = p => (p.img ? `<img class="face" src="${p.img}" alt="">` : ic('governor'));

const vars = (app, numbers) => Object.fromEntries(Object.entries(numbers).map(([k, v]) => [k, app.num(v)]));
/** A text of the story that is being told. part: '', do, offer, report */
export function taskText(app, part = '', id = null) { const b = book(app.state), beat = id ?? b.story.id; return app.t(b.e.textKey(b.story, 'task', beat, part), vars(app, b.e.taskVars(beat))); }
const pick = (app, key) => `${book(app.state).tale.text.pick}.${key}`;
export const pickText = (app, id, key, part = '') => app.t(`${pick(app, key)}${part && `.${part}`}`, vars(app, book(app.state).e.pickVars(id, key)));
/** The question that comes with the choice of a beat. */
export const askText = (app, id) => app.t(pick(app, id), vars(app, book(app.state).e.taskVars(id)));

// ---- a debt
/** The debt that an option brings with it, or null. */
export function debtOf(app, id, key) {
	const { tale } = book(app.state), next = tale.beats[id].choice.options[key].next, beat = tale.beats[next];
	return beat?.task.kind === 'pay' ? { sum: beat.task.count, at: beat.to, face: beat.face } : null;
}
/** Everything about a debt before it is taken on, like the paper of the moneylender. */
export function debtPaper(app, debt) {
	const { t: word, num, state: s } = app, left = s.coins - debt.sum, row = (name, value, cls = '') => `<div class="${cls}"><dt>${word(`debt.${name}`)}</dt><dd class="num">${value}</dd></div>`;
	return `<section class="paper contract debt"><h3>${ic('loan')}${word('debt.title')}</h3><dl>${row('sum', num(debt.sum), 'sum')}${row('parts', word('debt.partsText'))}${row('where', word('debt.whereText', { port: word(`port.${debt.at}`), who: word(person(app, debt.face, debt.at).name) }))}${row('fee', word('debt.none'))}${row('last', word('debt.none'))}${row('purse', num(s.coins))}</dl>
		<p>${left < 0 ? word('debt.short', { n: num(-left) }) : word('debt.enough', { n: num(left) })}</p></section>`;
}
/** What is said after a part has been paid. */
export function thanks(app, paid) { const { t: word, num } = app, { tale, story } = book(app.state); return word('debt.thanks', { n: num(paid), left: num(tale.beats[story.id].task.count - story.sold) }); }
/** Paying in parts. */
function payments(app) {
	const { t: word, num, state: s } = app, { story, tale } = book(s), all = tale.beats[story.id].task.count, left = all - story.sold, some = [50, 200, 500].filter(n => n < left && n <= s.coins).slice(-2);
	const pay = (n, label, cls = '') => `<button class="btn ${cls}" data-do="act" data-act="part" data-n="${n}" data-k="part-${n}">${label}</button>`;
	const buttons = [...some.map(n => pay(n, word('debt.pay', { n: num(n) }))), s.coins >= left ? pay(left, word('debt.all', { n: num(left) }), 'red') : s.coins > 0 ? pay(s.coins, word('debt.pay', { n: num(s.coins) }), 'red') : ''];
	return `<section class="paper contract debt due"><h3>${ic('loan')}${word('debt.left', { n: num(left) })}</h3><div class="gauge tally" style="--v:${Math.round(story.sold / all * 100)}"><i></i><span class="num">${word('debt.paid', { n: num(story.sold), of: num(all) })}</span></div>
		<p>${word('debt.free')} ${s.coins ? `${word('debt.purse')}${word('mark.colon')}<b class="num">${num(s.coins)}</b>` : word('debt.empty')}</p><div class="pays2">${buttons.join('')}</div></section>`;
}

// ---- the drawings
/** Marco's sheets for the beat that asks for them, spoiled ones marked. total = with the sum that is paid for them. */
export function drawings(app, id, total = false) {
	const { t: word, num } = app, { e, tale, story } = book(app.state), beat = tale.beats[id], ports = beat?.blot?.ports;
	if (!ports) return '';
	const row = p => { const x = story.sheets?.[p], state = x === undefined ? 'todo' : x ? 'bad' : 'good'; return `<li class="${state}"><i class="leaf" aria-hidden="true"></i><span><b>${word(`port.${p}`)}</b><small>${word(`sheet.${state}`)}</small></span></li>`; };
	const bad = ports.filter(p => story.sheets?.[p]).length, sum = total ? e.rewardOf(story) : 0;
	return `<section class="sheets"><h3>${word('sheet.title')}</h3><ul>${ports.map(row).join('')}</ul>${total ? `<p class="num">${bad ? word('sheet.sum', { coins: num(beat.coins), n: num(bad), cost: num(beat.blot.cost), total: num(sum) }) : word('sheet.clean', { total: num(sum) })}</p>` : ''}</section>`;
}

// ---- the governor's sheet. Presses: story, main, take2, report (with data-key), debt, part; see act()
const TASK_ICON = { carry: 'passenger', battle: 'round', sell: 'coin', load: 'hold', bring: 'hold', pay: 'loan', store: 'hold', guns: 'round', prize: 'round' };
/**
 * Somebody has business with us. debt = the option whose debt is being read, or null.
 * tools = { head, task, button, reward } of screens/governor.js
 */
export function storyView(app, { head, task, button, reward }, { debt = null, said = '' } = {}) {
	const { t, num, state: s } = app, word = t, now = storyHere(s), { e, tale, story } = book(s), id = story.id, beat = tale.beats[id], who = person(app, now.face), coins = now.stage === 'pay' ? 0 : e.rewardOf(story), asks = now.stage === 'report' && beat.choice?.at === 'report';
	const title = head(who.img, t(who.name), t(who.role)), board = button('main', t('gov.board'), { key: 'board' });
	if (debt) return `${title}<div class="words" data-scroll><h3>${pickText(app, id, debt)}</h3><p>${pickText(app, id, debt, 'does')}</p>${debtPaper(app, debtOf(app, id, debt))}</div>
			<footer>${button('undebt', t('story2.later'), { key: 'board' })}${button('report', word('debt.sign', { n: num(debtOf(app, id, debt).sum) }), { cls: 'red big', key: 'main', data: `data-key="${debt}"` })}</footer>`;
	if (now.stage === 'pay') return `${title}<div class="words" data-scroll>${said}<h3>${taskText(app)}</h3><p>${taskText(app, 'do')}</p>${payments(app)}</div><footer>${board}</footer>`;
	const option = key => { const stop = storyStop(s, key), owes = debtOf(app, id, key); return `<button class="btn option" data-do="act" data-act="${owes ? 'debt' : 'report'}" data-key="${key}" data-k="pick-${key}" ${stop ? 'disabled' : ''}><span><b>${pickText(app, id, key)}</b><small>${pickText(app, id, key, 'does')}${stop ? `${word('mark.open')}${t('room.full')}${t('mark.close')}` : ''}</small></span></button>`; };
	const n = Object.keys(beat.choice?.options ?? {}).length;
	return `${title}
			<div class="words" data-scroll><div class="speech long">${paragraphs(taskText(app, now.stage === 'offer' ? 'offer' : 'report'))}</div>${now.stage === 'offer' ? task(ic(TASK_ICON[beat.task.kind] ?? 'rumour'), taskText(app), taskText(app, 'do'), beat.coins ? reward(beat.coins) : '') : coins ? task(ic('coin'), taskText(app), t('gov.pays', { n: num(coins) })) : ''}${now.stage === 'report' ? drawings(app, id, true) : ''}
			${asks ? `<p class="ask">${askText(app, id)}</p><div class="options ${n > 2 ? 'three' : 'two-up'}">${Object.keys(beat.choice.options).map(option).join('')}</div>` : ''}</div>
			<footer>${board}${now.stage === 'offer' ? button('take2', t('gov.accept'), { cls: 'red big', key: 'main' }) : asks ? '' : button('report', coins ? `${ic('coin')}${t('gov.take', { n: num(coins) })}` : t('go.on'), { cls: 'red big', key: 'main' })}</footer>`;
}
/** The row in the governor's room that says that somebody waits. @param {() => string} stepWords the next step of the story in words */
export function callerRow(app, stepWords) {
	const s = app.state, wait = storyHere(s);
	if (!wait) return '';
	return `<button class="caller${book(s).tale.id === 'estrela' ? '' : ' long'}" data-do="act" data-act="${wait.stage === 'choose' ? 'card' : 'story'}" data-k="main">${medal(person(app, wait.face))}<span><b>${stepWords()}</b></span><i class="pennant" aria-hidden="true"></i></button>`;
}
/** The task of the story while we are at it, with how far it has come. */
/** The step of the story that we are at, for the ledger: a task with its words, or where somebody waits for us. @returns {{title: string, text: string} | null} */
export function storyEntry(app) {
	const { t, state: s } = app, q = s.quest, first = QUESTS[q.id]?.coins ? q.id : null;
	if (first && q.stage !== 'offer') return { title: t(`task.${first}`), text: t(`task.${first}.do`) };
	if (first) { const port = QUESTS[first].from; return { title: t(port === s.at ? 'next.offer' : 'next.governorAt', { port: t(`port.${port}`) }), text: '' }; }
	const b = told(s); if (!b || !b.tale.beats[b.story.id]) return null;
	if (b.story.stage === 'active' || b.story.stage === 'report') return { title: taskText(app), text: taskText(app, 'do') };
	const step = storyStep(s); return step && { title: stepText(app, step), text: '' };
}
export function storyTask(app, task) {
	const { t: word, num, state: s } = app, b = told(s);
	if (!b || b.story.stage !== 'active' || storyHere(s)) return '';
	const { story, tale } = b, beat = tale.beats[story.id], kind = KINDS[beat.task.kind], here = quay(s);
	const of = kind.need?.(beat.task, here) ?? beat.task.count, line = (key, n) => `<p class="num">${word(key, { n: num(Math.min(n, of)), of: num(of) })}</p>`;
	const far = app.has(`${tale.text.task}.${story.id}.count`) ? `<p class="num">${word(`${tale.text.task}.${story.id}.count`, { n: story.sold, of: beat.task.count })}</p>`
		: tale.id === 'estrela' ? '' : ['sell', 'jobs', 'quiet', 'pay'].includes(beat.task.kind) ? line('tale.count', story.sold) : ['bring', 'load'].includes(beat.task.kind) ? line('tale.need', kind.have(beat.task, here)) : beat.task.kind === 'guns' ? line('tale.guns', here.guns) : beat.task.kind === 'store' && s.at === beat.to ? line('tale.stored', here.stored) : '';
	return `${task(ic('rumour'), taskText(app), taskText(app, 'do'), far, 'story')}${drawings(app, story.id)}`;
}
/** When the story is over, people who mattered still have something to say. AFTER = the ones who are not the host of the port: they stand beside the host. */
const AFTER = { 'after.salvador.annika': 'esperanca', 'after.venice.marco': 'agnese' };
function afterKey(app) { const s = app.state, b = book(s), usual = `after.${s.at}.${b?.tale.captain}`, key = Object.values(b?.story.chosen ?? {}).map(c => `${usual}.${c}`).find(app.has) ?? usual; return s.saga && b.story.id === 'done' && app.has(key) && !cardHere(s) && afterToday(s) ? key : null; }
export function visitor(app) { const key = afterKey(app), who = AFTER[key]; return who ? `<div class="visitor">${medal(person(app, who))}<div><h3>${app.t(who)}</h3><p>${app.t(key)}</p></div></div>` : ''; }
/** How an official greets this captain; null = the usual words of the port. Every other visit, so that the port keeps a voice of its own, and not while the story still has something to say here. */
export function greeting(app) { const s = app.state, b = book(s), later = afterKey(app); if (later && !AFTER[later]) return app.t(later); const usual = `hello.${s.at}.${b?.tale.captain}`, key = Object.values(b?.story.chosen ?? {}).map(c => `${usual}.${c}`).find(app.has) ?? usual; return !storyHere(s) && app.has(key) && s.trips % 2 === 0 ? app.t(key) : null; }

// ---- at sea
const at = (app, part, more) => { const { tale, story, e } = book(app.state); return app.t(`${tale.text.meet}.${story.id}.${part}`, { ...vars(app, e.taskVars(story.id)), ...more }); };
export const storyHail = (app, s) => at(app, book(s).story.met ? 'again' : 'hail');
/** What came of the battle: won, lost or away. */
export const storyResult = (app, card, lost) => at(app, card.done ? 'won' : lost ? 'lost' : 'away');
export const storyLetPass = app => at(app, 'shown');
/** The button for the way without a battle. */
export const storyWay = (app, m, option) => { const act = m.options.find(x => x === 'show' || x === 'toll'); return act ? option(act, act === 'toll' ? 'coin' : book(app.state).tale.beats[book(app.state).story.id].task.foe.way.icon ?? 'sail', at(app, 'way'), at(app, 'wayText', { toll: app.num(m.toll ?? 0) })) : ''; };
/** A line in the port when a fight has spoiled a drawing on the way. */
export function spoiledText(app) {
	const { t: word, num, state: s } = app, b = book(s);
	if (!app.last.landed?.spoiled || !b.tale.more?.includes('blots')) return '';
	const blot = Object.values(b.tale.beats).find(x => x.blot?.ports.includes(s.at))?.blot;
	if (b.tale.beats[b.story.id]?.task.kind === 'quiet' || !blot) return word('bellini.blot.quiet');
	return `${word(`bellini.blot.${1 + (b.story.blots - 1) % 6}`)}${word('mark.gap')}${word('bellini.blot.cost', { n: num(blot.ports.filter(p => b.story.sheets[p]).length), cost: num(blot.cost) })}`;
}
