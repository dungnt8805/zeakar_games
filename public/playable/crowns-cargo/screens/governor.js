// The governor: the tasks of both stories, harbour work, the licence for the Atlantic, the board with jobs, and what this port thinks of us.
// Three views in one sheet: story (somebody has business with us), main (the room), job (one offer, with everything that one should know first).
import { WORK } from '../data/world.js';
import { BAY } from '../data/asia.js';
import { ROGUES } from '../data/places.js';
import { JOBS } from '../data/jobs.js';
import { QUESTS } from '../data/quests.js';
import { accept, business, claim, mayWork, nextStep, work } from '../sys/quests.js';
import { acceptJob, buyLicence, closeJob, jobPlan, jobWarnings, missing, offers, points, readyJobs } from '../sys/actions.js';
import { mightFor } from '../sys/battle.js';
import { door } from '../sys/doors.js';
import { owned } from '../sys/market.js';
import { odds } from '../sys/odds.js';
import { jobExtra, standing } from '../sys/places.js';
import { friendHere } from '../sys/folk.js';
import { atlanticPlan, chapter2, usualDays } from '../sys/ports.js';
import { guns } from '../sys/ship.js';
import { acceptStory, payStory, reportStory, storyHere, storyStep, stillNow } from '../sys/saga.js';
import { battleSetup } from '../sys/voyage.js';
import { hash } from '../core/rng.js';
import { aboardLine, bayAct, bayPart, emptyBeach, hostName, hostWords } from './folk.js';
import { stepText } from './step.js';
import { hush, ic, oddsText, paragraphs, repaint } from './kit.js';
import { callerRow, greeting, storyTask, storyView, thanks, visitor } from './talk.js';

const JOB_ICON = { letter: 'letter', passenger: 'passenger', bounty: 'bounty' };
/** Names of a job for its texts. */
export function jobWords(app, job) {
	const { t } = app, r = ROGUES[job.who], port = p => t(`port.${p}`);
	return { port: port(job.to), n: job.n, good: job.good && app.low(job.good, job.n), name: job.kind === 'bounty' ? t(job.who) : job.kind === 'passenger' ? t(`who.${job.who}`) : '', ship: r && t(r.ship.nameKey), a: r && port(r.route[0]), b: r && port(r.route[1]) };
}
const jobIcon = job => ic(job.kind === 'deliver' ? job.good : JOB_ICON[job.kind]);
/** The chance to beat a wanted pirate with our ships as they are today. */
function bountyOdds(s, who) {
	const { ship, hard } = ROGUES[who], might = mightFor(s.ships.map(x => ({ sprite: x.type, guns: guns(x) })), [ship], hard);
	return odds(battleSetup(s, { seed: 1, enemies: [{ ...ship, might }] }));
}

export function governor(sheet, app, ctl) {
	const { t, num } = app, s = app.state, second = chapter2(s), board = door(s, 'board').open, face = app.governor(s.at), days = usualDays(s);
	const list = board ? offers(s) : [];
	if (board) app.commit(); // an offer that was seen once stands on the board for good
	sheet.classList.toggle('roomy', second);
	const waits = () => business(s) || (storyHere(s) && storyHere(s).stage !== 'choose');
	let view = waits() ? 'story' : 'main', picked = null, said = '', debt = null;

	const button = (act, label, { cls = '', key = act, off = false, data = '' } = {}) => `<button class="btn ${cls}" data-do="act" data-act="${act}" data-k="${key}" ${data} ${off ? 'disabled' : ''}>${label}</button>`;
	const head = (img, name, role, back) => `<header>${img ? `<img class="face" src="${img}" alt="">` : ic('governor')}<div><h2>${name}</h2><p>${role}</p></div>${back ? button('main', t('back'), { key: 'close' }) : `<button class="btn" data-do="close" data-k="close">${t('close')}</button>`}</header>`;
	const task = (icon, title, text, more = '', cls = '') => `<div class="task ${cls}">${icon}<div><h3>${title}</h3><p>${text}</p>${more}</div></div>`;
	const reward = n => `<p class="num">${t('gov.reward')}${t('mark.colon')}<b>${num(n)}</b> ${t('coins').toLowerCase()}</p>`;
	const slip = () => (said ? `<p class="slip win" role="status">${said}</p>` : '');

	// ---- somebody has business with us
	function first() {
		const now = business(s), q = s.quest, rule = QUESTS[q.id];
		return `${head(face, t(`gov.${s.at}`), t(`gov.${s.at}.role`))}<div class="words" data-scroll><p class="speech">${t(`task.${q.id}.${now}`)}</p>${task(ic({ cargo: 'wine', letters: 'letter', magpie: 'bounty' }[q.id]), t(`task.${q.id}`), t(`task.${q.id}.do`), reward(rule.coins))}</div>
			<footer>${now === 'report' ? button('claim', `${ic('coin')}${t('gov.take', { n: num(rule.coins) })}`, { cls: 'red big', key: 'main' }) : button('accept', t('gov.accept'), { cls: 'red big', key: 'main' })}</footer>`;
	}
	const secondStory = () => storyView(app, { head, task, button, reward }, { debt, said: slip() });

	// ---- the room
	function regard() {
		const now = standing(points(s)), percent = Math.round(now.discount * 100);
		return `<section class="regard"><h3>${t('standing')}${t('mark.colon')}${t(`standing.${now.level}`)} <span class="pips" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${i < now.level ? 'on' : ''}"></i>`).join('')}</span></h3><p>${percent ? t('standing.off', { percent }) : t('standing.none')}${now.next ? `${t('mark.gap')}${t(now.next === 1 ? 'standing.next1' : 'standing.next', { n: now.next })}` : ''}</p></section>`;
	}
	function licence() {
		const p = atlanticPlan(s);
		if (p.licence && p.ship) return '';
		const line = (ok, text) => `<li class="${ok ? 'ok' : ''}"><i aria-hidden="true">${ok ? '✓' : '·'}</i><span><span class="sr">${t(ok ? 'licence.have' : 'licence.miss')} </span>${text}</span></li>`, here = s.at === p.port;
		return `<section class="paper ${here && p.can ? 'now' : ''}"><h3>${ic('licence')}${t('licence.need')}</h3>${here && !p.licence ? `<p>${t('licence.offer', { coins: num(p.cost) })}</p>` : ''}<ul>${line(true, t('licence.chapter'))}${line(p.licence, t(p.licence ? 'licence.got' : here ? 'licence.here' : 'licence.where', { port: t(`port.${p.port}`), who: t(`gov.${p.port}`), coins: num(p.cost) }))}${line(p.ship, t(p.ship ? 'licence.ship' : 'licence.noShip'))}</ul>
			${here && !p.licence ? `<p class="soft">${p.can ? t('licence.left', { n: num(s.coins - p.cost) }) : t('licence.short', { n: num(p.cost - s.coins) })}</p>${button('licence', t('licence.take', { coins: num(p.cost) }), { cls: p.can ? 'red' : '', key: waits() ? 'licence' : 'main', off: !p.can })}` : ''}</section>`;
	}
	/** The job that "Next" means: a story may need one for certain ports. */
	let wanted = null;
	const row = (job, taken, ready) => {
		const w = jobWords(app, job), bad = ['alone', 'full', 'lapsed', ...(jobPlan(s).ok ? ['late'] : [])], sad = !taken && jobWarnings(s, job).some(x => bad.includes(x.key));
		return `<li><button class="offer" data-do="act" data-act="see" data-id="${job.id}" data-k="see-${job.id}">${job.kind === 'bounty' ? `<img class="face" src="${app.face(`${ROGUES[job.who].face}-medal`)}" alt="">` : jobIcon(job)}<span><b>${job.id === wanted ? `<i class="pennant" role="img" aria-label="${t('map.flag')}"></i> ` : ''}${t(`job.${job.kind}`, w)}</b><small>${taken && job.kind === 'deliver' ? t('job.aboard', { n: Math.min(owned(s, job.good), job.n), of: job.n, good: w.good }) : t(`job.${job.kind}.do`, w)}</small></span>
			<span class="num pay"><b>${num(job.pay)}</b><small class="${sad ? 'bad' : ''}">${t(sad ? 'job.toolate' : 'job.by', { date: app.date(job.last) })}</small></span></button>${ready ? button('hand', t('job.hand', { n: job.n, good: w.good }), { cls: 'red', key: `hand-${job.id}`, data: `data-id="${job.id}"` }) : ''}${!taken && easy(job) ? button('quick', t('job.quick', { date: app.date(job.last) }), { cls: 'quick', key: `quick-${job.id}`, data: `data-id="${job.id}" aria-label="${t('job.quick', { date: app.date(job.last) })}${t('mark.colon')}${t(`job.${job.kind}`, w)}"` }) : ''}</li>`;
	};
	/** A letter or a passenger without any warning may be accepted from the board: all that a reader has to know stands there. */
	const easy = job => ['letter', 'passenger'].includes(job.kind) && jobPlan(s).ok && !jobWarnings(s, job).length;
	function room() {
		wanted = nextStep(s).id ?? null;
		const q = s.quest, rule = QUESTS[q.id], poor = mayWork(s), ready = readyJobs(s).map(j => j.id);
		const after = s.story2?.id === 'done' && app.has(`gov.after.${s.at}`), words = hostWords(app) ?? greeting(app) ?? t(after ? `gov.after.${s.at}` : `gov.idle.${s.at}`);
		const firstTask = rule && q.stage === 'active' ? task(ic({ cargo: 'wine', letters: 'letter', magpie: 'bounty' }[q.id]), t(`task.${q.id}`), t(`task.${q.id}.do`), reward(rule.coins)) : '';
		const caller = callerRow(app, () => stepText(app, storyStep(s)));
		const plan = jobPlan(s), taken = s.jobs.length ? `<h3>${t('job.taken', { n: s.jobs.length, of: JOBS.taken })}</h3><ul class="board">${s.jobs.map(j => row(j, true, ready.includes(j.id))).join('')}</ul><p class="${plan.ok ? 'soft' : 'bad'}">${plan.ok ? t('job.plan.ok') : t('job.plan.late')}</p>` : '';
		const offered = board ? `<h3>${t('job.title', { port: t(`port.${s.at}`) })}</h3>${list.length ? `<ul class="board">${list.map(j => row(j, false)).join('')}</ul>` : `<p>${t('job.none')}</p>`}<p class="soft">${list.length ? t('job.fixed') : ''}${list.some(easy) ? `${t('mark.gap')}${t('job.quickText', { port: t(`port.${s.at}`), n: JOBS.broken })}` : ''}</p>` : `<p class="soft">${t('job.closed')}</p>`;
		const alone = s.at === BAY && !friendHere(s), labour = poor ? task(ic('hold'), t('gov.work'), t(alone ? 'bay.work' : 'gov.workText', { n: WORK.purse }), button('work', t('gov.workDo', { n: num(WORK.purse - s.coins) }), { cls: 'red', key: 'main' })) : '';
		const story = storyTask(app, task);
		const title = head(face, hostName(app), t(`gov.${s.at}.role`)), leave = s.jobs.filter(j => ready.includes(j.id)).map(j => row(j, true, true)).join(''), empty = emptyBeach(app, head, `${slip()}${leave ? `<ul class="board">${leave}</ul>` : ''}${labour}`); // goods for a job and work wait for nobody
		if (empty) return empty;
		if (!second) return `${title}<div class="words" data-scroll>${slip()}<p class="speech">${words}</p>${firstTask}${labour}<p class="soft later">${t('job.closed')}</p></div>`;
		return `${title}<div class="room" data-scroll>${said ? slip() : ''}<div class="host">${caller}${labour}${aboardLine(app)}<p class="speech">${words}</p>${visitor(app)}${bayPart(app, button)}${regard()}${licence()}${story}</div><div class="work">${ready.length ? taken + offered : offered + taken}</div></div>`;
	}

	// ---- one job
	function detail() {
		const job = picked, w = jobWords(app, job), r = ROGUES[job.who], taken = s.jobs.some(j => j.id === job.id), warn = taken ? [] : jobWarnings(s, job), keys = warn.map(x => x.key), stop = keys.includes('full') || keys.includes('lapsed'), sure = keys.includes('late') || keys.includes('alone');
		const why = job.kind === 'bounty' ? t(`${job.who}.wanted`) : job.kind === 'letter' ? t(`letter.${job.who}`) : job.kind === 'deliver' ? t(`job.deliver.${1 + hash(job.id) % 3}`, w) : '';
		const span = n => app.count('days', n), extra = jobExtra(job.pay, s.officers), fact = (name, value, small = '') => `<div><dt>${name}</dt><dd class="num">${value}</dd>${small ? `<dd class="small">${small}</dd>` : ''}</div>`;
		const cost = taken ? 0 : missing(s, job), have = job.good ? Math.min(job.n, owned(s, job.good)) : 0;
		const warning = x => t(x.key === 'tight' && !x.vars.n ? 'job.warn.tight0' : `job.warn.${x.key}`, { ...x.vars, ...(x.vars.n !== undefined && { n: num(x.vars.n), days: span(x.vars.n) }) });
		return `${head(face, t(`gov.${s.at}`), t(`gov.${s.at}.role`), true)}<div class="room one" data-scroll><div class="host">${r ? `<div class="wanted"><img src="${app.face(`${r.face}-medal`)}" alt=""><b>${w.name}</b><span>${w.ship}</span></div>` : `<div class="parcel">${jobIcon(job)}</div>`}</div>
			<div class="work"><h3>${t(`job.${job.kind}`, w)}</h3>
			${warn.map(x => `<p class="alarm ${['late', 'alone', 'full', 'lapsed'].includes(x.key) ? 'grave' : ''}">${warning(x)}</p>`).join('')}
			${why ? `<p class="speech small">${why}</p>` : ''}${r ? `<p>${t(`${job.who}.who`)}${t('mark.gap')}${t(`${job.who}.how`)}</p>` : ''}<p><b>${t(`job.${job.kind}.do`, w)}</b></p>
			<dl class="facts2">${fact(t('job.fact.pay'), `${num(job.pay)}`, `${job.kind === 'deliver' ? t('job.each', { each: num(job.each), usual: num(job.usual) }) : ''}${extra ? `${t('mark.gap')}${t('job.extra', { n: num(extra) })}` : ''}`)}
			${fact(t('job.fact.last'), app.date(job.last), t('job.in', { days: span(Math.max(0, job.last - s.day)) }))}
			${job.kind === 'bounty' ? fact(t('job.fact.odds'), oddsText(app, bountyOdds(s, job.who)), t('job.fact.oddsText')) : fact(t('job.fact.way'), s.at === job.to ? t('job.fact.here') : span(days(s.at, job.to)), t('job.fact.wayText'))}
			${job.kind === 'deliver' && !taken ? fact(t('job.fact.goods'), have >= job.n ? t('job.fact.have') : t('job.fact.cost', { n: num(cost) }), have && have < job.n ? t('job.aboard', { n: have, of: job.n, good: w.good }) : '') : ''}</dl>
			${job.kind === 'letter' ? `<p class="plus">${t('job.letter.plus', w)}</p>` : job.kind === 'passenger' ? `<p class="plus">${t('job.passenger.plus')}</p>` : ''}
			<p class="soft">${t(`job.risk.${job.kind}`, w)}${t('mark.gap')}${t('job.broken', { port: t(`port.${job.from}`), n: JOBS.broken })}${taken ? '' : `${t('mark.gap')}${t('job.until', { date: app.date(job.until) })}${t('mark.end')}`}</p></div></div>
			${taken ? '' : `<footer>${button('main', t('job.leave'), { key: 'leave' })}${button('take', sure ? t('job.sure') : t('job.accept'), { cls: sure || stop ? 'big' : 'red big', key: 'take', off: stop })}</footer>`}`;
	}

	const paint = () => repaint(sheet, view === 'job' ? detail() : view === 'story' && waits() ? (business(s) ? first() : secondStory()) : room());
	/** Another view, or something was done: nothing new may be pressed by the same tap. */
	const turn = (to, words = '') => { view = to; said = words; hush(); sheet.querySelector('[data-scroll]')?.scrollTo(0, 0); paint(); if (words || to !== 'main') sheet.querySelector('[data-scroll]').scrollTop = 0; };
	paint();
	return ({ act, id, key, n }) => {
		if (act === 'main' || act === 'story') { app.audio.play('press'); picked = null; debt = null; return turn(act); }
		if (act === 'debt' || act === 'undebt') { app.audio.play('page'); debt = act === 'debt' ? key : null; return turn('story'); }
		if (act === 'part') { const still = stillNow(s), paid = payStory(s, Number(n)); if (!paid) return; app.audio.play(still ? 'page' : 'coin'); ctl.done(); return turn('story', thanks(app, paid)); }
		if (['water', 'name', 'back'].includes(act)) { const says = bayAct(app, act, id); if (!says) return; ctl.done(); return turn('main', says); }
		if (act === 'see') { app.audio.play('page'); picked = [...list, ...s.jobs].find(j => j.id === id); return picked && turn('job'); }
		if (act === 'card') { app.audio.play('page'); return app.go('tale'); }
		if (act === 'claim') {
			const got = claim(s);
			if (!got) return;
			app.audio.play('coin'); app.commit();
			if (s.quest.id === 'done') app.last.ended = true;
			return app.go('story', { id: got.id, then: () => (s.quest.id === 'done' ? app.go('end') : app.go('port', { open: business(s) ? 'governor' : undefined })) });
		}
		if (act === 'accept') { if (!accept(s)) return; app.audio.play('page'); app.last = {}; ctl.done(); return ctl.close(); }
		if (act === 'take2') { if (!acceptStory(s)) return; app.audio.play('page'); ctl.done(); return ctl.close(); }
		if (act === 'report') { const had = s.coins; if (!reportStory(s, key)) return; app.audio.play(s.coins > had ? 'coin' : 'page'); app.commit(); return app.go('tale'); }
		if (act === 'work') { const w = work(s); if (!w) return; app.audio.play('coin'); ctl.done(); if (board) list.splice(0, list.length, ...offers(s)); app.commit(); return turn('main', [t('gov.worked', { n: num(w.coins) }), ...w.broken.map(j => t('job.failed', { port: t(`port.${j.from}`) })), w.late ? t('loan.becameLate', { n: num(s.loan.raise) }) : ''].join(t('mark.gap'))); }
		if (act === 'licence') { if (!buyLicence(s)) return; app.audio.play('coin'); ctl.done(); return turn('main', t('licence.done')); }
		if (act === 'quick') { picked = list.find(j => j.id === id); if (!picked || !easy(picked)) return; }
		if (act === 'take' || act === 'quick') {
			const job = picked, sure = jobWarnings(s, job).some(x => x.key === 'late' || x.key === 'alone');
			if (!acceptJob(s, job.id, sure)) return;
			list.splice(0, list.length, ...offers(s)); picked = null;
			app.audio.play('page'); ctl.done(); return turn('main', t('job.took', { date: app.date(job.last) }));
		}
		if (act === 'hand') {
			const done = closeJob(s, id);
			if (!done) return;
			const extra = done.pay - done.job.pay;
			app.audio.play('coin'); ctl.done();
			return turn('main', `${s.at === BAY && !friendHere(s) ? `${t('bay.left')}${t('mark.gap')}` : ''}${t(extra ? 'job.keptExtra' : 'job.kept', { n: num(done.job.pay), extra: num(extra) })}${t('mark.gap')}${t('standing.plus', { port: t(`port.${done.job.from}`) })}`);
		}
	};
}
