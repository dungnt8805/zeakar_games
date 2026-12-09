/**
 * Petit Planet item dictionary (src/data/petit-planet/market.json, built by scripts/import-petit-planet-market.py),
 * used by the worker and at build time. Browser code gets the per-language slice from `marketForLang`.
 */
import MARKET from '../data/petit-planet/market.json';
import type { Locale } from '../i18n/ui';

type Names = Partial<Record<Locale, string>>;
export interface ResolvedReward { item: string; qty: number; name: string; icon: string }
export interface MarketSlice {
	crops: { id: string; name: string }[];
	items: { id: string; name: string; tab: string; kind: string }[];
}

const pick = (names: Names, lang: Locale) => names[lang] ?? names.en ?? '';
const REWARDS = MARKET.rewards as Record<string, { icon: string; names: Names }>;
const ITEMS = new Map<string, { names: Names; tab: string; kind: string }>(MARKET.items.map(i => [i.id, i]));
const CROPS = new Map<string, Names>(MARKET.crops.map(c => [c.id, c.names]));

export const CROP_IDS = new Set(CROPS.keys());
export const ITEM_IDS = new Set(ITEMS.keys());
export const itemIcon = (id: string) => `/media/petit-planet/planets/i/${id}.webp`;

/** Reward keys are image paths from the codes pages ("pp/<hash>", "ui/<name>") or market items ("i/<id>"). */
export function isRewardKey(key: string) {
	return key in REWARDS || (key.startsWith('i/') && (ITEMS.has(key.slice(2)) || CROPS.has(key.slice(2))));
}

export function resolveReward(key: string, qty: number, lang: Locale): ResolvedReward {
	if (key in REWARDS) return { item: key, qty, name: pick(REWARDS[key].names, lang), icon: REWARDS[key].icon };
	const id = key.startsWith('i/') ? key.slice(2) : key;
	const names = ITEMS.get(id)?.names ?? CROPS.get(id);
	return { item: key, qty, name: names ? pick(names, lang) : key, icon: itemIcon(id) };
}

/** Every reward the admin can pick, English names. */
export function rewardOptions() {
	return [
		...Object.entries(REWARDS).map(([key, r]) => ({ key, name: r.names.en ?? key, icon: r.icon })),
		...MARKET.crops.map(c => ({ key: `i/${c.id}`, name: c.names.en ?? c.id, icon: itemIcon(c.id) })),
		...MARKET.items.map(i => ({ key: `i/${i.id}`, name: i.names.en ?? i.id, icon: itemIcon(i.id) })),
	];
}

export function marketForLang(lang: Locale): MarketSlice {
	return {
		crops: MARKET.crops.map(c => ({ id: c.id, name: pick(c.names, lang) })),
		items: MARKET.items.map(i => ({ id: i.id, name: pick(i.names, lang), tab: i.tab, kind: i.kind })),
	};
}
