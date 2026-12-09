/** Sitemap parts: /sitemap.xml indexes one urlset per part, each kept under the 50,000-URL limit. */
import { GAMES } from '../data/games';
import { ARCADE_GAMES } from '../data/arcade';
import PRIVACY from '../data/privacy-translations.json';
import { LOCALES, localizedArcadePath, localizedGamePath, localizedPath } from '../i18n/ui';
import { ppPages, ppPath } from './petit-planet';
import { GTA6_LOCALES, g6Pages, g6Path } from './gta6';

// Wiki pages missing from a locale's mirror render the English text with noindex, so they stay out.
export const SITEMAPS: Record<string, () => string[]> = {
  site: () => LOCALES.flatMap(lang => [
    localizedPath(lang),
    localizedArcadePath(lang),
    ...ARCADE_GAMES.map(game => localizedArcadePath(lang, game.id)),
    localizedPath(lang, '/play/privacy/'),
    localizedPath(lang, '/policies/'),
    ...Object.keys(PRIVACY).map(id => localizedPath(lang, `/policies/${id}/`)),
    ...GAMES.map(game => localizedGamePath(lang, game.id)),
  ]),
  'petit-planet': () => LOCALES.flatMap(lang => Object.keys(ppPages(lang)).map(path => ppPath(lang, path))),
  gta6: () => GTA6_LOCALES.flatMap(lang => Object.keys(g6Pages(lang)).map(path => g6Path(lang, path))),
};

export const xmlResponse = (lines: string[]) =>
  new Response(['<?xml version="1.0" encoding="UTF-8"?>', ...lines].join('\n'), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
