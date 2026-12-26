// The first story of Inês Duarte. Rules in sys/quests.js, texts in i18n/en.js.

export const QUESTS = {
	cargo: { from: 'lisbon', to: 'london', good: 'wine', count: 10, coins: 60, next: 'letters' },
	letters: { from: 'london', to: 'seville', coins: 100, next: 'magpie' },
	magpie: { from: 'seville', to: 'seville', coins: 600, next: 'done' },
};
const ROOK = { id: 'magpie', nameKey: 'foe.magpie', sprite: 'brig', level: 3 }, JACKDAW = { id: 'escort', nameKey: 'foe.jackdaw', sprite: 'sloop', level: 2 };
/** The enemies of the next try. */
export const huntFoes = ({ alone, tries }) => { const foes = alone ? MAGPIE.alone : MAGPIE.both, might = MAGPIE.tired[Math.min(tries - MAGPIE.worn, MAGPIE.tired.length - 1)]; return tries >= MAGPIE.worn ? foes.map(e => ({ ...e, might })) : foes; };
/** Tansley never flees (level 3). His consort is there until she is sunk or boarded; a try that does not reach her changes nothing. */
export const MAGPIE = {
	both: [ROOK, JACKDAW], alone: [ROOK],
	worn: 2, tired: [0.85, 0.7, 0.6, 0.5], // after so many failed tries she is weaker: she was hit too. Before that nothing changes
	help: 3, // after so many the guard ship of Seville comes along, and there is a way without a battle
	good: 0.8, // from these odds on we advise the hunt: two upgrades of guns or hull, and none when he has lost his consort
	keep: 90, // coins that should stay for cargo after an upgrade
};
