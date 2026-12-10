import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Analytics } from '@/components/site/Analytics';
import { ClientInit } from '@/components/site/ClientInit';
import { THEME_SCRIPT } from '@/site/client/theme-script';
import { EXTRA_LOCALES, HTML_LANG, LOCALES, chromeText, type ChromeLocale } from '@/site/i18n/ui';
import { SITE } from '@/site/seo';
import '@/site/styles/global.css';
import '@/site/styles/header.css';
import '@/site/styles/player-account.css';
import '@/site/styles/analytics.css';
import '@/site/styles/ad-slot.css';
import '@/site/styles/wiki.css';

// Every page of the site (Layout.astro): the <html> shell, theme before first paint, fonts, skip link, analytics.
// Titles, descriptions, canonical and hreflang come from each page's generateMetadata (site/seo.ts).

export const metadata: Metadata = { metadataBase: new URL(SITE) };

const LANGS: readonly string[] = [...LOCALES, ...EXTRA_LOCALES];

export function generateStaticParams() {
	return LANGS.map(lang => ({ lang }));
}

export default async function RootLayout({ children, params }: LayoutProps<'/[lang]'>) {
	const { lang } = await params;
	if (!LANGS.includes(lang)) notFound();
	const locale = lang as ChromeLocale;
	return (
		<html lang={HTML_LANG[locale]} className="scroll-smooth" suppressHydrationWarning>
			<head>
				<meta name="theme-color" content="#0a0c14" />
				<script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
				<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
				<link rel="preconnect" href="https://fonts.googleapis.com" />
				<link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
				{/* eslint-disable-next-line @next/next/no-page-custom-font -- App Router root layout: loads on every page */}
				<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet" />
			</head>
			<body className="min-h-screen antialiased font-sans overflow-x-hidden">
				<a className="skip-link" href="#main-content">{chromeText(locale).page.skip}</a>
				{children}
				<Analytics lang={locale} />
				<ClientInit />
			</body>
		</html>
	);
}
