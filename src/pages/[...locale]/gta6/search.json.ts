import type { APIRoute } from 'astro';
import { type ChromeLocale } from '../../../i18n/ui';
import { GTA6_LOCALES, g6Pages } from '../../../lib/gta6';

/** Title index for the wiki search boxes: [{ p: path, t: title }]. */
export function getStaticPaths() {
  return GTA6_LOCALES.map(lang => ({ params: { locale: lang === 'en' ? undefined : lang }, props: { lang } }));
}

export const GET: APIRoute = ({ props }) => {
  const lang = (props as { lang: ChromeLocale }).lang;
  const english = g6Pages('en');
  const own = g6Pages(lang);
  const hits = Object.keys(english).filter(Boolean).map(p => ({ p, t: (own[p] ?? english[p]).h1 }));
  return new Response(JSON.stringify(hits), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
