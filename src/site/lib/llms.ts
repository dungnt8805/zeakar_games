import { ARCADE_CATEGORIES, ARCADE_GAMES } from '../data/arcade';
import { getGames } from '../data/games';
import ARCADE_TEXT from '../i18n/arcade-games.json';
import MESSAGES from '../i18n/messages.json';
import { LANGUAGE_NAMES, LOCALES, localizedArcadePath, localizedGamePath, localizedPath } from '../i18n/ui';
import GTA6 from '../../../data/gta6/wiki.json';
import GTA6_PAGES from '../../../data/gta6/texts/en/page.json';
import GTA6_TYPES from '../../../data/gta6/texts/en/_types.json';
import PP from '../../../data/petit-planet/wiki.json';
import PP_PAGES from '../../../data/petit-planet/texts/en/page.json';
import PP_TYPES from '../../../data/petit-planet/texts/en/_types.json';
import ANANTA from '../../../data/ananta/wiki.json';
import ANANTA_PAGES from '../../../data/ananta/texts/en/page.json';
import ANANTA_TYPES from '../../../data/ananta/texts/en/_types.json';
import NA from '../../../data/nexus-anima/wiki.json';
import NA_PAGES from '../../../data/nexus-anima/texts/en/page.json';
import NA_TYPES from '../../../data/nexus-anima/texts/en/_types.json';

// llms.txt (https://llmstxt.org): a Markdown map of the site for language models, built from the same data as the pages.
const en = MESSAGES.en;
const arcadeText = ARCADE_TEXT.en as Record<string, { intro: string; howTo: string[]; features: string[] }>;
const arcadeMessages = en.arcade.games as Record<string, { desc: string; tag: string }>;

function header(site: URL) {
	const url = (path: string) => new URL(path, site).href;
	return [
		'# Milaan Games (Lamian Games)',
		'',
		`> ${en.studio.description} The site hosts ${ARCADE_GAMES.length} free browser games that run on phones and desktops with no download or sign-up, plus pages for the studio's mobile apps on Google Play.`,
		'',
		`- Every page exists in ${LOCALES.length} languages: ${LOCALES.map(lang => `${LANGUAGE_NAMES[lang]} (${lang === 'en' ? '/' : `/${lang}/`})`).join(', ')}. The links below are the English versions; add the language prefix for the others, e.g. ${url(localizedArcadePath('vi', 'sudoku'))}.`,
		'- Browser games save scores and progress only in the player\'s own browser (localStorage); there are no accounts.',
		`- Full text of every game page: ${url('/llms-full.txt')}. All URLs: ${url('/sitemap.xml')}.`,
	];
}

type WikiText = Record<string, { name: string; description?: string }>;
const WIKIS = [
	{ wiki: GTA6, pages: GTA6_PAGES as WikiText, types: GTA6_TYPES as WikiText },
	{ wiki: PP, pages: PP_PAGES as WikiText, types: PP_TYPES as WikiText },
	{ wiki: ANANTA, pages: ANANTA_PAGES as WikiText, types: ANANTA_TYPES as WikiText },
	{ wiki: NA, pages: NA_PAGES as WikiText, types: NA_TYPES as WikiText },
];

/** Each wiki's home and section hubs (the first type of each path; category types share their hub's path), in English. */
function wikiLines(site: URL) {
	const url = (path: string) => new URL(path, site).href;
	const lines: string[] = [];
	for (const { wiki, pages, types } of WIKIS) {
		const langs = wiki.langs.map(lang => (lang === 'en' ? '/' : `/${lang}/`)).join(', ');
		lines.push('', `## ${wiki.name}`, '', `In ${wiki.langs.length} languages (${langs}); the links below are the English versions.`, '');
		lines.push(`- [${wiki.name}](${url(`/${wiki.id}/`)}): ${pages.home.description}`);
		const hubs = new Set<string>();
		for (const [type, { path }] of Object.entries(wiki.types as Record<string, { path: string }>)) {
			if (!path || hubs.has(path) || !types[type]?.description) continue;
			hubs.add(path);
			lines.push(`- [${types[type].name}](${url(`/${wiki.id}/${path}/`)}): ${types[type].description}`);
		}
	}
	return lines;
}

const byCategory = () => ARCADE_CATEGORIES.map(category => ({
	category,
	label: en.arcade.categories[category],
	games: ARCADE_GAMES.filter(game => game.category === category),
}));

export function llmsIndex(site: URL) {
	const url = (path: string) => new URL(path, site).href;
	const lines = [
		...header(site),
		'',
		'## Site',
		'',
		`- [Home](${url(localizedPath('en'))}): studio overview and featured mobile games`,
		`- [Free web games](${url(localizedArcadePath('en'))}): ${en.arcade.description}`,
		`- [Privacy policies](${url(localizedPath('en', '/policies/'))}): privacy policy for each app and for the website`,
	];
	lines.push(...wikiLines(site));
	for (const { label, games } of byCategory()) {
		lines.push('', `## ${label}`, '');
		for (const game of games) lines.push(`- [${game.title}](${url(localizedArcadePath('en', game.id))}): ${arcadeMessages[game.id].desc}`);
	}
	lines.push('', '## Mobile apps', '');
	for (const game of getGames('en')) lines.push(`- [${game.title}](${url(localizedGamePath('en', game.id))}): ${game.description}`);
	lines.push('', '## Optional', '', `- [Full game guides](${url('/llms-full.txt')}): how to play and features for every game`, `- [Sitemap](${url('/sitemap.xml')}): every page in every language, every wiki article included`);
	return `${lines.join('\n')}\n`;
}

export function llmsFull(site: URL) {
	const url = (path: string) => new URL(path, site).href;
	const lines = header(site);
	for (const { label, games } of byCategory()) {
		lines.push('', `## ${label}`);
		for (const game of games) {
			const text = arcadeText[game.id];
			lines.push(
				'',
				`### ${game.title}`,
				'',
				`URL: ${url(localizedArcadePath('en', game.id))}`,
				`Genre: ${arcadeMessages[game.id].tag}`,
				'',
				text.intro,
				'',
				'How to play:',
				...text.howTo.map((step, index) => `${index + 1}. ${step}`),
				'',
				'Features:',
				...text.features.map(feature => `- ${feature}`),
			);
		}
	}
	lines.push('', '## Mobile apps');
	for (const game of getGames('en')) {
		lines.push(
			'',
			`### ${game.title}`,
			'',
			`URL: ${url(localizedGamePath('en', game.id))}`,
			`Google Play: ${game.googlePlayUrl}`,
			...(/\/id\d+/.test(game.appStoreUrl) ? [`App Store: ${game.appStoreUrl}`] : []),
			`Genre: ${game.categoryLabel}`,
			`Privacy policy: ${game.privacyUrl}`,
			'',
			game.tagline,
			'',
			game.longDescription,
			'',
			'Features:',
			...game.features.map(feature => `- ${feature}`),
		);
	}
	return `${lines.join('\n')}\n`;
}
