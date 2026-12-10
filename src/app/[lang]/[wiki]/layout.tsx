import { notFound } from 'next/navigation';
import { getWiki } from '@/lib/wiki';

// Each wiki page renders the site header and footer itself (they need the page's own path and languages).
export default async function WikiLayout({ children, params }: LayoutProps<'/[lang]/[wiki]'>) {
	const { lang, wiki } = await params;
	const meta = await getWiki(wiki);
	if (!meta || !meta.langs.includes(lang)) notFound();
	return children;
}
