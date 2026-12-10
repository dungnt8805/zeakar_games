import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import '@/site/styles/wiki-search.css';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { WikiSidebar } from '@/components/wiki/WikiSidebar';
import { siteLang, type ChromeLocale, type Locale } from '@/site/i18n/ui';
import { LiveWidget } from '@/components/pp/LiveWidget';
import { AttrSections, AttrStats, Attrs, attrRefs, fieldValueText } from '@/components/Attrs';
import { Blocks, type RenderCtx } from '@/components/Blocks';
import { CardGrid } from '@/components/Card';
import { HubGrid, type HubFilter, type HubItem } from '@/components/HubGrid';
import { cardRefs } from '@/lib/blocks';
import { fieldLabel, termLabel, typeLabel } from '@/lib/labels';
import { DEFAULT_LANG, HTML_LANG, LANGS, WIKIS, mediaUrl, refPath, wikiPath } from '@/lib/paths';
import { LANGUAGE_NAMES, ui } from '@/lib/ui';
import {
	getBacklinks, getCards, getEntity, getHub, getListed, getNav, getRelated, getTerms, getWiki, resolvePath,
	type Card, type Entity, type WikiMeta,
} from '@/lib/wiki';

type Props = PageProps<'/[lang]/[wiki]/[[...path]]'>;

// Incremental static regeneration: a page renders on its first visit and stays cached for up to a week. The data only
// changes when it is seeded, and the seed purges the cache (app/api/revalidate), as does every new deployment.
export const revalidate = 604800;

export function generateStaticParams() {
	return [];
}

async function load(params: Props['params']) {
	const { lang, wiki, path = [] } = await params;
	const meta = await getWiki(wiki);
	if (!meta || !meta.langs.includes(lang)) return null;
	const rel = path.map(decodeURIComponent).join('/');
	const route = resolvePath(meta, rel ? rel.split('/') : []);
	const terms = await getTerms(wiki, lang);
	if (route.kind === 'hub') {
		const hub = await getHub(wiki, route.type, lang);
		return hub && { lang, meta, terms, rel, type: route.type, hub, entity: null };
	}
	for (const type of route.types) {
		const entity = await getEntity(wiki, type, route.slug, lang);
		if (entity) return { lang, meta, terms, rel, type, hub: null, entity };
	}
	return null;
}
type Data = NonNullable<Awaited<ReturnType<typeof load>>>;

/** Canonical URL and hreflang alternates for a wiki-relative path, limited to languages that have the text. */
function alternates(meta: WikiMeta, rel: string, lang: string, langs: string[]) {
	const languages: Record<string, string> = {};
	for (const l of meta.langs) if (langs.includes(l)) languages[HTML_LANG[l] ?? l] = wikiPath(l, meta.id, rel);
	languages['x-default'] = wikiPath(DEFAULT_LANG, meta.id, rel);
	return { canonical: wikiPath(lang, meta.id, rel), languages };
}

const WIKI_IMAGE: Record<string, string> = { 'petit-planet': '/media/petit-planet/ui/hero_planet.webp' };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const data = await load(params);
	if (!data) return {};
	const { lang, meta, rel } = data;
	const text = data.entity?.text ?? data.hub!.text;
	const textLang = data.entity?.lang ?? data.hub!.lang;
	// Pages without their own picture (hubs, guides, live pages) share a wiki-wide one: Petit Planet's hero art, as
	// on the old site, otherwise the wiki home's picture.
	const image = mediaUrl(data.entity?.image ?? WIKI_IMAGE[meta.id] ?? (await getEntity(meta.id, 'page', 'home', 'en'))?.image ?? null);
	return {
		title: text.title,
		description: text.description ?? undefined,
		alternates: alternates(meta, rel, lang, data.entity?.langs ?? data.hub!.langs),
		// A page shown in English under another language's URL must not be indexed as that language.
		robots: textLang === lang ? undefined : { index: false, follow: true },
		openGraph: { title: text.title, description: text.description ?? undefined, images: image ? [image] : undefined, siteName: meta.name, type: 'article' },
		twitter: { card: image ? 'summary_large_image' : 'summary' },
	};
}

export default async function Page({ params }: Props) {
	const data = await load(params);
	if (!data) notFound();
	const { meta, lang, rel, terms } = data;
	const langs = meta.langs.filter(l => (data.entity?.langs ?? data.hub!.langs).includes(l)) as ChromeLocale[];
	const path = `/${meta.id}/${rel ? `${rel}/` : ''}`;
	// Top-level sections: types with their own hub; sub-types (vehicles/compare) and categories belong to one of them.
	// The home page's featured sections lead, in their order; the rest follow by name.
	const featured = meta.home.featured ?? [];
	const rank = (type: string) => (featured.includes(type) ? featured.indexOf(type) : featured.length);
	const sections = Object.values(meta.types)
		.filter(t => t.path && !t.path.includes('/') && !t.lists)
		.sort((a, b) => rank(a.type) - rank(b.type) || typeLabel(terms, a.type).localeCompare(typeLabel(terms, b.type), lang));
	const type = data.hub ? data.type : data.entity!.type;
	const section = type === 'page'
		? (data.entity!.slug === 'home' ? 'home' : `page/${data.entity!.slug}`)
		: (meta.types[type]?.lists?.type ?? sections.find(s => type === s.type || meta.types[type]?.path.startsWith(`${s.path}/`))?.type ?? type);
	const exact = type === 'page' || (!!data.hub && !meta.types[type]?.lists && section === type);
	const otherId = WIKIS.find(w => w !== meta.id);
	const [nav, home, other] = await Promise.all([
		getNav(meta.id, lang),
		getEntity(meta.id, 'page', 'home', 'en'),
		otherId ? getWiki(otherId) : null,
	]);
	const otherLang = other?.langs.includes(lang) ? lang : DEFAULT_LANG;
	return (
		<>
			<SiteHeader lang={lang as ChromeLocale} path={path} locales={langs} wiki={{ name: meta.name, href: wikiPath(lang, meta.id, ''), sections: ui(lang).sections, search: ui(lang).searchWiki }} />
			<div className="wiki" data-wiki={meta.id} data-cards={meta.home.cards ?? 'cutout'}>
				<div className="wiki-shell">
					<WikiSidebar
						meta={meta} lang={lang} terms={terms} active={section} exact={exact} sections={sections}
						counts={nav.counts} pages={nav.pages.filter(p => p.slug !== 'home')}
						image={WIKI_IMAGE[meta.id] ?? home?.image ?? null}
						other={other ? { name: other.name, href: wikiPath(otherLang, other.id, '') } : null}
						studioHref={siteLang(lang as ChromeLocale) === 'en' ? '/' : `/${siteLang(lang as ChromeLocale)}/`}
					/>
					<main className="wiki-main" id="main-content" tabIndex={-1}>
						{data.hub ? <Hub data={data} /> : <EntityPage data={data} entity={data.entity!} />}
					</main>
				</div>
			</div>
			<SiteFooter lang={lang as ChromeLocale} path={path} />
		</>
	);
}

const ctxFor = (data: Data, cards: Card[]): RenderCtx => ({
	meta: data.meta, lang: data.lang, terms: data.terms, cards: new Map(cards.map(c => [`${c.type}/${c.slug}`, c])),
});

/** Searchable, filterable list of cards of one type (a hub, or the members of a category). */
async function Listing({ data, type, cards }: { data: Data; type: string; cards: Card[] }) {
	const { meta, lang, terms } = data;
	const schema = meta.types[type];
	const cardFields = schema.fields.filter(f => schema.card?.includes(f.key) && !f.hidden);
	const ctx = ctxFor(data, await getCards(meta.id, lang, cards.flatMap(c => attrRefs(cardFields, c.attrs))));
	const items = sortCards(cards, schema.sort).map((c): HubItem => ({
		href: refPath(meta, lang, `${type}/${c.slug}`),
		name: c.name,
		image: mediaUrl(c.image),
		facts: cardFields.map(f => fieldValueText(f, type, c.attrs[f.key], ctx, f.key, c.attrs)).filter(Boolean).join(' · '),
		values: Object.fromEntries((schema.filters ?? []).map(k => [k, [c.attrs[k] as string | string[]].flat().filter(Boolean).map(String)])),
		group: schema.group ? String([c.attrs[schema.group]].flat()[0] ?? '') || null : null,
	}));
	const label = (key: string, value: string) => {
		const field = schema.fields.find(f => f.key === key);
		return field?.kind === 'ref' || field?.kind === 'refs' ? ctx.cards.get(value)?.name ?? value : termLabel(terms, key, value);
	};
	const filters: HubFilter[] = (schema.filters ?? [])
		.map(key => ({
			key,
			label: fieldLabel(terms, type, key),
			options: [...new Set(items.flatMap(i => i.values[key] ?? []))].map(value => ({ value, label: label(key, value) })).sort((a, b) => a.label.localeCompare(b.label, lang)),
		}))
		.filter(f => f.options.length > 1);
	const groups = schema.group
		? [...new Set(items.map(i => i.group).filter(Boolean) as string[])].map(value => ({ value, label: termLabel(terms, schema.group!, value) }))
		: null;
	return <HubGrid items={items} filters={filters} groups={groups} text={ui(lang)} />;
}

async function Hub({ data }: { data: Data }) {
	const { meta, lang, terms, type } = data;
	const hub = data.hub!;
	// Category types that list this type are shown as tiles above the list.
	const categoryTypes = Object.values(meta.types).filter(t => t.lists?.type === type).map(t => t.type);
	const categories = await Promise.all(categoryTypes.map(t => getHub(meta.id, t, lang)));
	const ctx = ctxFor(data, await getCards(meta.id, lang, cardRefs(hub.text.intro)));
	return (
		<article>
			<Crumbs meta={meta} lang={lang} terms={terms} trail={[]} />
			{hub.lang !== lang ? <p className="fallback">{ui(lang).english}</p> : null}
			<h1>{hub.text.h1 ?? hub.text.name}</h1>
			<div className="prose"><Blocks blocks={hub.text.intro} ctx={ctx} /></div>
			{categories.map((c, i) => c && <CardGrid key={categoryTypes[i]} cards={sortCards(c.cards, meta.types[categoryTypes[i]].sort)} ctx={ctx} />)}
			<Listing data={data} type={type} cards={hub.cards} />
			<Langs meta={meta} rel={data.rel} lang={lang} langs={hub.langs} />
		</article>
	);
}

async function EntityPage({ data, entity }: { data: Data; entity: Entity }) {
	const { meta, lang, terms } = data;
	const t = ui(lang);
	const schema = meta.types[entity.type] ?? { type: entity.type, path: '', fields: [] };
	const isPage = entity.type === 'page';
	const isHome = isPage && entity.slug === 'home';
	const featured = isHome ? (meta.home.featured ?? []).filter(type => meta.types[type]) : [];
	const groupKey = schema.group ?? schema.filters?.[0] ?? null;
	const [backlinks, related, featuredHubs, listed] = await Promise.all([
		isPage || schema.lists ? [] : getBacklinks(meta.id, entity.type, entity.slug, lang),
		isPage || schema.lists ? [] : getRelated(meta.id, entity.type, entity.slug, groupKey, groupKey ? entity.attrs[groupKey] : undefined, lang),
		Promise.all(featured.map(type => getHub(meta.id, type, lang))),
		schema.lists ? getListed(meta.id, schema.lists.type, schema.lists.field, `${entity.type}/${entity.slug}`, lang) : null,
	]);
	const ctx = ctxFor(data, await getCards(meta.id, lang, [...attrRefs(schema.fields, entity.attrs), ...cardRefs(entity.text.body)]));
	const image = mediaUrl(entity.image);
	const trail = isPage ? [] : schema.lists ? [schema.lists.type] : [entity.type];
	// A live block (Petit Planet codes, Greenmarket, Glenn's Goods) goes at attrs.widget_at in the body.
	const widget = typeof entity.attrs.widget === 'string' ? entity.attrs.widget : null;
	const widgetAt = Math.min(Number(entity.attrs.widget_at ?? entity.text.body.length), entity.text.body.length);
	return (
		<article>
			{isHome ? null : <Crumbs meta={meta} lang={lang} terms={terms} trail={trail} />}
			{entity.lang !== lang ? <p className="fallback">{t.english}</p> : null}
			<header className="entity-head">
				{image && !isPage && !schema.lists ? (
					<div className="entity-side">
						{/* eslint-disable-next-line @next/next/no-img-element -- media is served pre-sized from R2 */}
						<img className="entity-img" src={image} alt={entity.text.name} />
						<AttrStats type={entity.type} attrs={entity.attrs} fields={entity.text.fields} ctx={ctx} />
					</div>
				) : null}
				<div className="entity-intro">
					<h1>{entity.text.fields.h1 ?? entity.text.name}</h1>
					{entity.text.summary ? <p className="summary">{entity.text.summary}</p> : null}
					<Attrs type={entity.type} attrs={entity.attrs} fields={entity.text.fields} ctx={ctx} />
					{image && !isPage && !schema.lists ? null : <AttrStats type={entity.type} attrs={entity.attrs} fields={entity.text.fields} ctx={ctx} />}
				</div>
			</header>
			<AttrSections type={entity.type} attrs={entity.attrs} fields={entity.text.fields} ctx={ctx} />
			{widget ? (
				<>
					<div className="prose"><Blocks blocks={entity.text.body.slice(0, widgetAt)} ctx={ctx} /></div>
					<LiveWidget widget={widget} slug={entity.slug} lang={lang as Locale} />
					<div className="prose"><Blocks blocks={entity.text.body.slice(widgetAt)} ctx={ctx} /></div>
				</>
			) : <div className="prose"><Blocks blocks={entity.text.body} ctx={ctx} /></div>}
			{listed ? <Listing data={data} type={schema.lists!.type} cards={listed} /> : null}
			{featuredHubs.map((hub, i) => hub && (
				<section key={featured[i]} className="more">
					<h2><Link href={refPath(meta, lang, `${featured[i]}/`)}>{hub.text.name}</Link></h2>
					<CardGrid cards={sortCards(hub.cards, meta.types[featured[i]].sort).slice(0, 8)} ctx={ctx} />
					<Link className="all" href={refPath(meta, lang, `${featured[i]}/`)}>{t.all} ({hub.cards.length}) ›</Link>
				</section>
			))}
			{backlinks.map(g => (
				<section key={`${g.type}.${g.field}`} className="more">
					<h2>{typeLabel(terms, g.type)} · {fieldLabel(terms, g.type, g.field.split('.')[0])}</h2>
					<CardGrid cards={g.cards} ctx={ctx} />
				</section>
			))}
			{related.length ? (
				<section className="more">
					<h2>{t.more.replace('{x}', typeLabel(terms, entity.type))}</h2>
					<CardGrid cards={related} ctx={ctx} />
					<Link className="all" href={refPath(meta, lang, `${entity.type}/`)}>{t.all} ›</Link>
				</section>
			) : null}
			<Langs meta={meta} rel={data.rel} lang={lang} langs={entity.langs} />
		</article>
	);
}

function sortCards<T extends { name: string; sort: number; attrs: Record<string, unknown> }>(cards: T[], sort = 'name'): T[] {
	if (sort === 'sort') return cards;
	if (sort === 'name') return [...cards].sort((a, b) => a.name.localeCompare(b.name));
	return [...cards].sort((a, b) => Number(b.attrs[sort] ?? 0) - Number(a.attrs[sort] ?? 0));
}

function Crumbs({ meta, lang, terms, trail }: { meta: WikiMeta; lang: string; terms: Record<string, string>; trail: string[] }) {
	return (
		<nav className="crumbs" aria-label="Breadcrumb">
			<Link href={wikiPath(lang, meta.id, '')}>{meta.name}</Link>
			{trail.map(type => <span key={type}> / <Link href={refPath(meta, lang, `${type}/`)}>{typeLabel(terms, type)}</Link></span>)}
		</nav>
	);
}

function Langs({ meta, rel, lang, langs }: { meta: WikiMeta; rel: string; lang: string; langs: string[] }) {
	return (
		<nav className="langs" aria-label={ui(lang).language}>
			{meta.langs.filter(l => LANGS.includes(l) && langs.includes(l)).map(l => (
				l === lang ? <strong key={l}>{LANGUAGE_NAMES[l]}</strong> : <Link key={l} href={wikiPath(l, meta.id, rel)} hrefLang={l}>{LANGUAGE_NAMES[l]}</Link>
			))}
		</nav>
	);
}
