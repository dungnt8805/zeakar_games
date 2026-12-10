import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PolicyPage, type PolicyId } from '@/components/policies/PolicyPage';
import { getGames } from '@/site/data/games';
import PRIVACY from '@/site/data/privacy-translations.json';
import { UI_TRANSLATIONS, isSiteLocale } from '@/site/i18n/ui';
import { metaDescription } from '@/site/lib/seo';
import { siteMetadata } from '@/site/seo';

// /policies/<game>/ and /<lang>/policies/<game>/ (pages/policies/[game].astro, pages/[locale]/policies/[game].astro).
export const dynamic = 'force-static';

export function generateStaticParams() {
	return Object.keys(PRIVACY).map(game => ({ game }));
}

const isPolicy = (id: string): id is PolicyId => Object.hasOwn(PRIVACY, id);

export async function generateMetadata({ params }: PageProps<'/[lang]/policies/[game]'>): Promise<Metadata> {
	const { lang, game: id } = await params;
	if (!isSiteLocale(lang) || !isPolicy(id)) return {};
	const t = UI_TRANSLATIONS[lang].policy;
	const game = getGames(lang).find(game => game.id === id)!;
	return siteMetadata({
		lang,
		path: `/policies/${id}/`,
		title: `${game.title} | ${t.title}`,
		description: metaDescription(`${game.title} — ${t.legal}. ${t.note} ${t.translationNote}`),
		type: 'article',
	});
}

export default async function Page({ params }: PageProps<'/[lang]/policies/[game]'>) {
	const { lang, game } = await params;
	if (!isSiteLocale(lang) || !isPolicy(game)) notFound();
	return <PolicyPage lang={lang} gameId={game} />;
}
