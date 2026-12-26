// Which games see the small moments, and when? Follows "Next" with the real rules. node scripts/crowns-cargo/tests/moments.mjs [seeds]
import { campaign } from './campaign.mjs';
import { tell } from '../../../public/playable/crowns-cargo/sys/story.js';
import * as saga from '../../../public/playable/crowns-cargo/sys/saga.js';

const TALES = { ines: 'estrela', thomas: 'hale', annika: 'dewit', marco: 'bellini' }, n = Number(process.argv[2]) || 30;
void tell; void saga;
for (const [captain, id] of Object.entries(TALES)) {
	const { default: tale } = await import(`../../../public/playable/crowns-cargo/data/tale.${id}.js`);
	for (const rich of [true, false]) {
		const games = Array.from({ length: n }, (_, i) => campaign(7000 + i * 37, captain, { rich })), all = games.filter(s => !s.log.stuck), waits = {};
		for (const during of new Set(tale.moments.map(m => m.during))) { const at = `${captain === 'ines' ? '2:' : ''}${during}`, w = all.map(s => { const k = s.log.beats.findIndex(b => b[0] === at); return k < 0 ? 0 : s.log.beats[k][1] - (s.log.beats[k - 1]?.[1] ?? 0); }).sort((a, b) => a - b); waits[during] = w.join(' '); }
		const seen = tale.moments.map(m => `${m.id} ${all.filter(s => s.log.read?.[m.id]).length}/${all.length} on voyage ${all.map(s => s.log.read?.[m.id] ?? '-').join(' ')}`);
		console.log(`== ${captain}, ${rich ? 'buys ships' : 'one ocean ship'}: ${all.length}/${n} to the end\n   voyages in the beat: ${JSON.stringify(waits)}\n   ${seen.join('\n   ')}`);
	}
}
