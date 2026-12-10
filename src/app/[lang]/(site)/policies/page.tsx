import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PrivacyDirectory } from '@/components/policies/PrivacyDirectory';
import { UI_TRANSLATIONS, isSiteLocale } from '@/site/i18n/ui';
import { siteMetadata } from '@/site/seo';

// /policies/ and /<lang>/policies/ (pages/policies.astro, pages/<lang>/policies.astro).
export const dynamic = 'force-static';

export async function generateMetadata({ params }: PageProps<'/[lang]/policies'>): Promise<Metadata> {
	const { lang } = await params;
	if (!isSiteLocale(lang)) return {};
	const t = UI_TRANSLATIONS[lang].policy;
	return siteMetadata({ lang, path: '/policies/', title: `${t.title} | Milaan Games`, description: `${t.description} ${t.note}` });
}

export default async function Page({ params }: PageProps<'/[lang]/policies'>) {
	const { lang } = await params;
	if (!isSiteLocale(lang)) notFound();
	return <PrivacyDirectory lang={lang} />;
}
