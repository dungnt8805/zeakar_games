// The cards of every story: what we find out, the choices that come before a task, and the last page. Which card waits stands in the story itself, so a reload brings it back.
// Texts of the stories are looked up with word() = app.t; tales.test.mjs checks that they exist.
import { CHARTS, FACES } from '../art/sheets.js';
import { book, cardHere, cardWaits, chooseStory, readCard, stillNow, taskAfter } from '../sys/saga.js';
import { hush, ic, paragraphs, presses } from './kit.js';
import { askText, pickText, taskText } from './talk.js';

export function tale(root, app) {
	const { t: word } = app, s = app.state, card = cardHere(s);
	if (!card) return app.go('port');
	if (card === 'end') return lastPage(root, app);
	const { e, tale: { beats, cards, icons, text }, story } = book(s), { face, person, place } = cards[card], told = beats[card] && story.chosen[card];
	const beat = Object.keys(beats).find(id => beats[id].ask === card); // a card with a choice belongs to a beat
	const line = part => word(part ? `${text.card}.${card}.${part}` : e.textKey(story, 'card', card));
	root.innerHTML = `<div class="view tale card2" data-story="${card}">${place ? `<div class="scenery" style="${app.scenery(place)}"></div>` : `<div class="chartback" style="background-image:url(${app.art(CHARTS.atlantic)})"></div>`}<div class="shade"></div>
		<img class="captain ${person}" src="${app.face(FACES[face] ? face : face.split('-')[0])}" alt="${word(`${person}.alt`)}"><section class="panel page"></section></div>`;
	const page = root.querySelector('.page'), title = line('title');
	/** @param {string} html @param {string} foot */
	const paint = (html, foot) => { page.innerHTML = `<h1>${title}</h1><div data-scroll tabindex="-1">${html}</div>${foot}`; page.querySelector(':scope > .btn')?.focus({ preventScroll: true }); };
	const onward = label => `<button class="btn red big" data-do="on">${label}</button>`;
	paint(`${told ? `<p class="aside">${pickText(app, card, told, 'done')}</p>` : ''}${paragraphs(line())}`, beat ? `<button class="btn red big" data-do="ask">${line('ask')}</button>` : `${taskAfter(s, card) ? `<p class="soft newtask"><b>${taskText(app)}${word('mark.end')}</b>${word('mark.gap')}<span>${taskText(app, 'do')}</span></p>` : ''}${onward(line('go'))}`); // outside of what scrolls: nobody may miss it
	app.audio.play('page');
	presses(root, {
		ask() {
			app.audio.play('press'); hush();
			const option = key => { const alone = `${text.pick}.${key}.one`; return `<button class="btn option" data-do="pick" data-key="${key}" data-k="pick-${key}">${ic(icons[key])}<span><b>${pickText(app, beat, key)}</b><small>${pickText(app, beat, key, 'does')}${s.ships.length < 2 && app.has(alone) ? `${word('mark.gap')}${word(alone)}` : ''}</small></span></button>`; };
			paint(`<p>${askText(app, beat)}</p><div class="options">${Object.keys(beats[beat].choice.options).map(option).join('')}</div>`, `<button class="btn" data-do="later">${word('story2.later')}</button>`);
		},
		pick({ key }) {
			if (!chooseStory(s, key)) return;
			app.commit(); app.audio.play('page'); hush();
			paint(`<p>${pickText(app, beat, key, 'done')}</p><p class="soft">${taskText(app, 'do')}</p>`, onward(word('go.on')));
		},
		later() { app.audio.play('press'); app.go('port'); },
		on() {
			app.audio.play('press');
			if (cardWaits(s)) { readCard(s); app.commit(); }
			app.go(cardHere(s) ? 'tale' : 'port');
		},
	});
}

/** Marco's chart as he leaves it: white where nobody wrote, a sign where somebody did. */
function whiteChart(app, { tale: { white, text }, story }) {
	const word = app.t, base = `${text.end.split('.')[0]}.white`;
	const places = white.map((w, i) => ({ ...w, n: i + 1, choice: w.by && story.chosen[w.by], key: `${base}.${w.id}${w.by ? `.${story.chosen[w.by]}` : ''}` }));
	const spot = w => `<i class="${w.drawn?.includes(w.choice) ? 'drawn' : 'blank'} ${w.tiny ? 'tiny' : ''}" style="left:${w.at[0] / 12.8}%;top:${w.at[1] / 7.6}%"><b>${w.n}</b></i>`;
	return `<div class="whites"><div class="last-chart" role="img" aria-label="${word('tale.places')}" style="background-image:url(${app.art(CHARTS.world)})">${places.map(spot).join('')}</div><div><h2>${word('tale.places')}</h2><ol>${places.map(w => `<li>${word(w.key)}</li>`).join('')}</ol></div></div>`;
}

function lastPage(root, app) {
	const { t: word, num, state: s } = app, b = book(s), { tale: { text, white, more = [] }, story } = b, figure = (icon, name, value) => `<div>${ic(icon)}<dt>${word(`end.${name}`)}</dt><dd class="num">${num(value)}</dd></div>`, line = (key, vars) => word(`${text.end}.${key}`, vars);
	// Lines that belong to no choice; a number of 0 is not worth a line.
	const others = more.filter(key => story[key] !== 0).map(key => line(key, { n: story[key] })), names = app.has(`${text.end}.names`) ? line('names') : '', says = line('text', { names });
	root.innerHTML = `<div class="view tale ending card2${white ? ' wide' : ''}" data-story="end"><div class="chartback east" style="background-image:url(${app.art(CHARTS.atlantic)})"></div><div class="shade"></div>
		<section class="panel page"><div data-scroll><p class="soft">${line('kicker')}</p><h1>${line('title')}</h1>${paragraphs(says)}${white ? whiteChart(app, b) : ''}<ul class="traces">${[...Object.values(story.chosen).map(key => line(key)), ...others].map(x => `<li>${x}</li>`).join('')}</ul>
		<dl class="figures">${figure('date', 'days', s.day)}${figure('coin', 'coins', s.coins)}${figure('round', 'won', s.won)}${figure('sail', 'trips', s.trips)}</dl><p class="soft">${word('deeds.goesOn')}</p></div>
		<button class="btn red big" data-do="on">${word('end.go')}</button></section></div>`;
	app.audio.play(stillNow(s) ? 'page' : 'win');
	presses(root, { on: () => { app.audio.play('press'); readCard(s); app.commit(); app.go('port'); } });
	root.querySelector('button').focus({ preventScroll: true });
}
