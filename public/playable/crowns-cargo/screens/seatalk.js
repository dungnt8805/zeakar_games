// What the log says when somebody aboard has a story of their own: the second chapter, the officers, a passenger.
import { roll } from '../core/rng.js';
import { logLine } from '../sys/folk.js';
import { beforeLine, trueLines } from './sealog.js';

/** @returns {string | null} a line for this voyage, or null for the usual ones. The same voyage always has the same line. */
export function ownLine({ t }, s, v) {
	const story = s.story2, at = story?.stage === 'active' ? story.id : null, lines = [], pick = key => roll(`${s.seed}|own|${s.trips}|${key}`);
	const guest = s.jobs.find(j => j.kind === 'passenger');
	if (guest) lines.push(`guest.${guest.who}`);
	if (v.meeting?.kind === 'kalfas') return t('log2.kalfas');
	const before = beforeLine(s, v), tale = s.saga ? trueLines(s, v) : [];
	if (before) return t(before);
	if (at === 'passenger' || at === 'wake') lines.push('log2.branca.1', 'log2.branca.2', 'log2.branca.3');
	if (at === 'moves') lines.push('log2.letters');
	if (story?.chosen.moves === 'aboard') lines.push('log2.bell');
	if (guest) return t(lines[0]);
	lines.push(...tale, ...tale); // the story speaks more often than the officers
	lines.push(...s.officers.map(id => `officer.${id}.log`));
	if (!lines.length || pick('any') >= 0.7) return null;
	const key = s.folk ? logLine(s, lines, pick('which')) : lines[Math.floor(pick('which') * lines.length)];
	return key && t(key);
}
