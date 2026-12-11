import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import '@/site/styles/wiki-search.css';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { WikiIcon } from '@/components/wiki/WikiIcon';
import { WikiSidebar } from '@/components/wiki/WikiSidebar';
import { siteLang, type ChromeLocale, type Locale } from '@/site/i18n/ui';
import { LiveWidget } from '@/components/pp/LiveWidget';
import { AttrSections, AttrStats, Attrs, attrRefs } from '@/components/Attrs';
import { Blocks, headingIds, type RenderCtx } from '@/components/Blocks';
import { CardGrid } from '@/components/Card';
import { HubGrid } from '@/components/HubGrid';
import { Pager } from '@/components/Pager';
import { cardRefs, inlineText, type Block } from '@/lib/blocks';
import { buildHubFilters, buildHubItems, listUrl } from '@/lib/hub-items';
import { fieldLabel, typeLabel } from '@/lib/labels';
import { DEFAULT_LANG, HUB_PAGE_SIZE, WIKIS, hreflang, mediaUrl, pagedPath, refPath, wikiPath } from '@/lib/paths';
import { ui } from '@/lib/ui';
import { breadcrumbJsonLd, itemListJsonLd, ogLocale, wikiAlternates } from '@/lib/wiki-seo';
import {
	getBacklinks, getCards, getEntity, getListAll, getListPage, getNav, getRelated, getTerms, getTypeText, getWiki,
	getWikiHead, resolvePath, type Card, type Entity, type ListPage, type WikiMeta,
} from '@/lib/wiki';

type Props = PageProps<'/[lang]/[wiki]/[[...path]]'>;

// Incremental static regeneration: a page renders on its first visit and stays cached for up to a week. The data only
// changes when it is seeded, and the seed purges the cache (app/api/revalidate), as does every new deployment.
export const revalidate = 604800;

export function generateStaticParams() {
	return [];
}

/**
 * The page's data. `rel` is the wiki-relative path without its /page/<n> suffix; `list` is the page of the hub's
 * list, or of a category's members, being shown. An explicit /page/1/ redirects (308) to the list's own URL, and a
 * page past the last one is not found.
 */
async function load(params: Props['params']) {
	const { lang, wiki, path = [] } = await params;
	const meta = await getWiki(wiki);
	if (!meta || !meta.langs.includes(lang)) return null;
	const full = path.map(decodeURIComponent).join('/');
	const route = resolvePath(meta, full ? full.split('/') : []);
	const { page } = route;
	const rel = page > 1 || route.redirect ? full.replace(/\/page\/[1-9][0-9]*$/, '') : full;
	const terms = await getTerms(wiki, lang);
	if (route.kind === 'hub') {
		if (route.redirect) permanentRedirect(wikiPath(lang, wiki, rel));
		const [hub, list] = await Promise.all([getTypeText(wiki, route.type, lang), getListPage(wiki, `${route.type}/`, lang, page)]);
		return hub && list && { lang, meta, terms, rel, page, type: route.type, hub, list, entity: null };
	}
	for (const type of route.types) {
		const entity = await getEntity(wiki, type, route.slug, lang);
		if (!entity) continue;
		if (route.redirect) permanentRedirect(wikiPath(lang, wiki, rel));
		const list = meta.types[type]?.lists ? await getListPage(wiki, `${type}/${entity.slug}`, lang, page) : null;
		if (page > 1 && !list) return null;
		return { lang, meta, terms, rel, page, type, hub: null, list, entity };
	}
	return null;
}
type Data = NonNullable<Awaited<ReturnType<typeof load>>>;

const WIKI_IMAGE: Record<string, string> = { 'petit-planet': '/media/petit-planet/ui/hero_planet.webp' };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const data = await load(params);
	if (!data) return {};
	const { lang, meta, rel, page } = data;
	const t = ui(lang);
	const text = data.entity?.text ?? data.hub!.text;
	const textLang = data.entity?.lang ?? data.hub!.lang;
	// Later pages of a list are their own canonical pages, told apart by their title and description.
	const pageOf = t.pageOf.replace('{n}', String(page)).replace('{total}', String(data.list?.pages ?? page));
	const title = page > 1 ? `${text.title} – ${t.page.replace('{n}', String(page))}` : text.title;
	const description = page > 1 ? (text.description ? `${pageOf}: ${text.description}` : pageOf) : text.description ?? undefined;
	const alternates = wikiAlternates(meta, rel, lang, data.entity?.langs ?? data.hub!.langs, page);
	// Pages without their own picture (hubs, guides, live pages) share a wiki-wide one: Petit Planet's hero art, as
	// on the old site, otherwise the wiki home's picture.
	const image = mediaUrl(data.entity?.image ?? WIKI_IMAGE[meta.id] ?? (await getEntity(meta.id, 'page', 'home', 'en'))?.image ?? null);
	return {
		title,
		description,
		alternates,
		// A page shown in English under another language's URL must not be indexed as that language.
		robots: textLang === lang ? undefined : { index: false, follow: true },
		openGraph: {
			title, description, url: alternates.canonical, locale: ogLocale(lang),
			images: image ? [image] : undefined, siteName: meta.name, type: 'article',
		},
		twitter: { card: image ? 'summary_large_image' : 'summary' },
	};
}

export default async function Page({ params }: Props) {
	const data = await load(params);
	if (!data) notFound();
	const { meta, lang, rel, terms, page } = data;
	const langs = meta.langs.filter(l => (data.entity?.langs ?? data.hub!.langs).includes(l)) as ChromeLocale[];
	// The language picker keeps the page number: every language's list has the same members, so the same pages.
	const path = pagedPath(`/${meta.id}/${rel ? `${rel}/` : ''}`, page);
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
	const exact = page === 1 && (type === 'page' || (!!data.hub && !meta.types[type]?.lists && section === type));
	const otherId = WIKIS.find(w => w !== meta.id);
	const [nav, home, other] = await Promise.all([
		getNav(meta.id, lang),
		getEntity(meta.id, 'page', 'home', 'en'),
		otherId ? getWikiHead(otherId) : null,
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

type Crumb = { name: string; path: string };

/**
 * The sections above a type, outermost first: a category's listed type, a sub-type's parent hub (vehicles/compare
 * → vehicles), then the type itself.
 */
function typeTrail(meta: WikiMeta, type: string): string[] {
	const schema = meta.types[type];
	if (!schema || type === 'page') return [];
	if (schema.lists) return typeTrail(meta, schema.lists.type);
	const parents = Object.values(meta.types)
		.filter(t => t.path && !t.lists && t.type !== type && schema.path.startsWith(`${t.path}/`))
		.sort((a, b) => a.path.length - b.path.length)
		.map(t => t.type);
	return [...parents, type];
}

const typeCrumbs = (data: Data, types: string[]): Crumb[] =>
	types.map(type => ({ name: typeLabel(data.terms, type), path: refPath(data.meta, data.lang, `${type}/`) }));

/** The language-fallback notice, with a link to the English original of this page. */
function Fallback({ data }: { data: Data }) {
	const t = ui(data.lang);
	return (
		<p className="fallback" lang={hreflang(data.lang)}>
			{t.english} <a href={pagedPath(wikiPath(DEFAULT_LANG, data.meta.id, data.rel), data.page)}>{t.englishPage}</a>
		</p>
	);
}

/** Structured data as a <script> tag, with '<' escaped so a name can never close it (app/guides/json-ld.md). */
function JsonLd({ data }: { data: object }) {
	return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

/**
 * One page of a searchable, filterable list of cards of `type` (a hub, or the members of a category). `list` is
 * the list's key ("type/" or "category-type/slug") and `base` the URL of its first page.
 */
async function Listing({ data, type, list, page, base }: { data: Data; type: string; list: string; page: ListPage; base: string }) {
	const { meta, lang, terms } = data;
	const t = ui(lang);
	const [items, { filters, groups }] = await Promise.all([
		buildHubItems(meta, lang, terms, type, page.cards),
		buildHubFilters(meta, lang, terms, type, page.facets),
	]);
	const from = (page.page - 1) * HUB_PAGE_SIZE + 1;
	return (
		<>
			{items.length ? <JsonLd data={itemListJsonLd(items.map(i => ({ name: i.name, path: i.href })), from)} /> : null}
			<HubGrid
				items={items} filters={filters} groups={groups} cont={page.cont} from={from} total={page.total}
				listUrl={listUrl(meta, lang, list)} lang={lang} text={t}
				pager={page.pages > 1 ? <Pager base={base} page={page.page} pages={page.pages} lang={lang} text={t} /> : null}
			/>
		</>
	);
}

async function Hub({ data }: { data: Data }) {
	const { meta, lang, type, page } = data;
	const hub = data.hub!;
	const list = data.list!;
	const base = refPath(meta, lang, `${type}/`);
	const name = hub.text.h1 ?? hub.text.name;
	// Category types that list this type are shown as compact links above the list, with the intro, on the first page
	// only.
	const categoryTypes = page === 1 ? Object.values(meta.types).filter(t => t.lists?.type === type).map(t => t.type) : [];
	const [categories, introCards] = await Promise.all([
		Promise.all(categoryTypes.map(t => getListAll(meta.id, `${t}/`, lang))),
		page === 1 ? getCards(meta.id, lang, cardRefs(hub.text.intro)) : [],
	]);
	const ctx = ctxFor(data, introCards);
	// The trail shows the sections above this hub; from page 2 on, the hub itself too.
	// (The structured trail always ends in this page itself, so it lists the sections above the hub only.)
	const trail = typeTrail(meta, type);
	const parents = typeCrumbs(data, trail.slice(0, -1));
	const crumbs = page > 1 ? typeCrumbs(data, trail) : parents;
	const fallback = hub.lang !== lang;
	return (
		<article lang={fallback ? hreflang(hub.lang) : undefined}>
			<JsonLd data={breadcrumbJsonLd([{ name: meta.name, path: wikiPath(lang, meta.id, '') }, ...parents, { name, path: pagedPath(base, page) }])} />
			<Crumbs data={data} items={crumbs} />
			{fallback ? <Fallback data={data} /> : null}
			<p className="wiki-eyebrow">{meta.name}</p>
			<h1>{name}</h1>
			{page === 1 ? <div className="prose"><Blocks blocks={hub.text.intro} ctx={ctx} /></div> : null}
			{categories.map((c, i) => <CategoryLinks key={categoryTypes[i]} data={data} type={categoryTypes[i]} cards={c} />)}
			<Listing data={data} type={type} list={`${type}/`} page={list} base={base} />
		</article>
	);
}

async function EntityPage({ data, entity }: { data: Data; entity: Entity }) {
	const { meta, lang, terms, page } = data;
	const t = ui(lang);
	const schema = meta.types[entity.type] ?? { type: entity.type, path: '', fields: [] };
	const isPage = entity.type === 'page';
	const isHome = isPage && entity.slug === 'home';
	const base = refPath(meta, lang, `${entity.type}/${entity.slug}`);
	const crumbs = typeCrumbs(data, typeTrail(meta, entity.type));
	const name = entity.text.fields.h1 ?? entity.text.name;
	const fallback = entity.lang !== lang;
	const listing = data.list && schema.lists
		? <Listing data={data} type={schema.lists.type} list={`${entity.type}/${entity.slug}`} page={data.list} base={base} />
		: null;
	const breadcrumb = isHome ? null : <JsonLd data={breadcrumbJsonLd([{ name: meta.name, path: wikiPath(lang, meta.id, '') }, ...crumbs, { name, path: pagedPath(base, page) }])} />;

	// Later pages of a category: the members only.
	if (page > 1) {
		return (
			<article className={isHome ? 'wiki-home' : 'wiki-article'} lang={fallback ? hreflang(entity.lang) : undefined}>
				{breadcrumb}
				<Crumbs data={data} items={[...crumbs, { name: entity.text.name, path: base }]} />
				{fallback ? <Fallback data={data} /> : null}
				<h1>{name}</h1>
				{listing}
			</article>
		);
	}

	const featured = isHome ? (meta.home.featured ?? []).filter(type => meta.types[type]) : [];
	// Featured sections whose cards the home body already shows get a compact link instead of a second set of cards.
	const inBody = new Set(isHome ? cardRefs(entity.text.body).map(ref => ref.split('/')[0]) : []);
	const [backlinks, related, featuredHubs] = await Promise.all([
		isPage || schema.lists ? [] : getBacklinks(meta.id, entity.type, entity.slug, lang),
		isPage || schema.lists ? [] : getRelated(meta.id, entity.type, entity.slug, lang),
		// The wiki home's teasers: each featured hub's name, size and first 8 cards (none when linked only).
		Promise.all(featured.map(type => Promise.all([getTypeText(meta.id, type, lang), getListPage(meta.id, `${type}/`, lang, 1, inBody.has(type) ? 0 : 8)]))),
	]);
	const linked = featuredHubs.flatMap(([text, list], i) => (text && list && inBody.has(featured[i]) ? [{ type: featured[i], name: text.text.name, total: list.total }] : []));
	const ctx = ctxFor(data, await getCards(meta.id, lang, [...attrRefs(schema.fields, entity.attrs), ...cardRefs(entity.text.body)]));
	const image = mediaUrl(entity.image);
	// A live block (Petit Planet codes, Greenmarket, Glenn's Goods) goes at attrs.widget_at in the body.
	const widget = typeof entity.attrs.widget === 'string' ? entity.attrs.widget : null;
	const widgetAt = Math.min(Number(entity.attrs.widget_at ?? entity.text.body.length), entity.text.body.length);
	const target = `${entity.type}/${entity.slug}`;
	const ids = headingIds(entity.text.body);
	return (
		<article className={isHome ? 'wiki-home' : 'wiki-article'} lang={fallback ? hreflang(entity.lang) : undefined}>
			{breadcrumb}
			{isHome ? null : <Crumbs data={data} items={crumbs} />}
			{fallback ? <Fallback data={data} /> : null}
			<header className={isHome ? 'entity-head wiki-hero' : 'entity-head'}>
				{isHome && image ? (
					/* eslint-disable-next-line @next/next/no-img-element -- pre-sized wiki artwork */
					<img className="wiki-hero-art" src={meta.id === 'petit-planet' ? mediaUrl(WIKI_IMAGE[meta.id])! : image} alt="" fetchPriority="high" />
				) : null}
				{image && !isPage && !schema.lists ? (
					<div className="entity-side">
						{/* eslint-disable-next-line @next/next/no-img-element -- media is served pre-sized from R2 */}
						<img className="entity-img" src={image} alt={entity.text.name} />
						<AttrStats type={entity.type} attrs={entity.attrs} fields={entity.text.fields} ctx={ctx} />
					</div>
				) : null}
				<div className="entity-intro">
					<p className="wiki-eyebrow">{isHome ? meta.name : typeLabel(terms, entity.type)}</p>
					<h1>{isHome && name === 'Wiki' ? meta.name : name}</h1>
					{entity.text.summary || (isHome && entity.text.description) ? <p className="summary">{entity.text.summary || entity.text.description}</p> : null}
					{isHome ? <button type="button" className="wiki-hero-search" data-wiki-palette-open aria-haspopup="dialog"><WikiIcon type="search" /><span>{t.searchWiki}</span><kbd data-shortcut>⌘K</kbd></button> : null}
					<Attrs type={entity.type} attrs={entity.attrs} fields={entity.text.fields} ctx={ctx} />
					{image && !isPage && !schema.lists ? null : <AttrStats type={entity.type} attrs={entity.attrs} fields={entity.text.fields} ctx={ctx} />}
				</div>
			</header>
			{isHome ? (
				<nav className="wiki-shortcuts" aria-label={t.sections}>
					{featuredHubs.slice(0, 6).map(([text, list], i) => text && list ? (
						<Link prefetch={false} key={featured[i]} href={refPath(meta, lang, `${featured[i]}/`)}>
							<span className="wiki-shortcut-icon"><WikiIcon type={featured[i]} /></span>
							<span className="wiki-shortcut-name">{typeLabel(terms, featured[i])}<small>{list.total.toLocaleString(lang)}</small></span>
							<span className="wiki-shortcut-arrow" aria-hidden="true">↗</span>
						</Link>
					) : null)}
				</nav>
			) : null}
			<AttrSections type={entity.type} attrs={entity.attrs} fields={entity.text.fields} ctx={ctx} />
			{isHome ? null : <Contents blocks={entity.text.body} ids={ids} title={t.contents} />}
			{widget ? (
				<>
					<div className="prose"><Blocks blocks={entity.text.body.slice(0, widgetAt)} ctx={ctx} ids={ids} /></div>
					<LiveWidget widget={widget} slug={entity.slug} lang={lang as Locale} />
					<div className="prose"><Blocks blocks={entity.text.body.slice(widgetAt)} ctx={ctx} ids={ids} /></div>
				</>
			) : <div className="prose"><Blocks blocks={entity.text.body} ctx={ctx} ids={ids} /></div>}
			{listing}
			{linked.length ? (
				<nav className="cat-links home-sections" aria-labelledby="home-sections">
					<h2 id="home-sections">{t.sections}</h2>
					<ul className="chips">
						{linked.map(l => <li key={l.type}><Link prefetch={false} className="chip" href={refPath(meta, lang, `${l.type}/`)}>{l.name} <small>{l.total}</small></Link></li>)}
					</ul>
				</nav>
			) : null}
			{featuredHubs.map(([text, list], i) => text && list && !inBody.has(featured[i]) && (
				<section key={featured[i]} className="more">
					<h2><Link prefetch={false} href={refPath(meta, lang, `${featured[i]}/`)}>{text.text.name}</Link></h2>
					<CardGrid cards={list.cards} ctx={ctx} />
					<Link prefetch={false} className="all" href={refPath(meta, lang, `${featured[i]}/`)}>{t.all} ({list.total}) ›</Link>
				</section>
			))}
			{backlinks.map(g => {
				// The rest of a long group is the source hub, filtered to this entity when the hub filters on that field.
				const hash = meta.types[g.type]?.filters?.includes(g.field) ? `#${g.field}=${encodeURIComponent(target)}` : '';
				return (
					<section key={`${g.type}.${g.field}`} className="more">
						<h2>{typeLabel(terms, g.type)} · {fieldLabel(terms, g.type, g.field.split('.')[0])}</h2>
						<CardGrid cards={g.cards} ctx={ctx} />
						{g.total > g.cards.length ? <Link prefetch={false} className="all" href={refPath(meta, lang, `${g.type}/`) + hash}>{t.all} ({g.total}) ›</Link> : null}
					</section>
				);
			})}
			{related.length ? (
				<section className="more">
					<h2>{t.more.replace('{x}', typeLabel(terms, entity.type))}</h2>
					<CardGrid cards={related} ctx={ctx} />
					<Link prefetch={false} className="all" href={refPath(meta, lang, `${entity.type}/`)}>{t.all} ›</Link>
				</section>
			) : null}
		</article>
	);
}

/** Category types with more members than this fold their links away (vehicle classes, manufacturers). */
const CATEGORY_OPEN = 20;

/** Links to the categories of one category type, above the list of the type they sort (vehicles by class…). */
function CategoryLinks({ data, type, cards }: { data: Data; type: string; cards: Card[] }) {
	const { meta, lang, terms } = data;
	if (!cards.length) return null;
	const name = typeLabel(terms, type);
	const chips = (
		<ul className="chips">
			{cards.map(c => {
				const image = mediaUrl(c.image);
				return (
					<li key={c.slug}>
						<Link prefetch={false} className={meta.types[type]?.icons ? 'chip chip--icon' : 'chip'} href={refPath(meta, lang, `${type}/${c.slug}`)}>
							{/* eslint-disable-next-line @next/next/no-img-element -- media is served pre-sized from R2 */}
							{image ? <img src={image} alt="" loading="lazy" /> : null}
							{c.name}
						</Link>
					</li>
				);
			})}
		</ul>
	);
	return (
		<nav className="cat-links" aria-label={name}>
			{cards.length > CATEGORY_OPEN
				? <details><summary>{name} <small>({cards.length})</small></summary>{chips}</details>
				: <><h2>{name}</h2>{chips}</>}
		</nav>
	);
}

/** Articles with fewer h2 sections than this have no contents list. */
const CONTENTS_MIN = 4;

/** A long article's contents: links to its h2 sections, by the anchors the body is rendered with (headingIds). */
function Contents({ blocks, ids, title }: { blocks: Block[]; ids: Map<Block, string>; title: string }) {
	const heads = blocks.filter((b): b is Extract<Block, { t: 'h2' | 'h3' | 'h4' }> => b.t === 'h2');
	if (heads.length < CONTENTS_MIN) return null;
	return (
		<nav className="toc" aria-label={title}>
			<details open>
				<summary>{title}</summary>
				<ol>{heads.map((h, i) => <li key={i}><a href={`#${ids.get(h)}`}>{inlineText(h.c)}</a></li>)}</ol>
			</details>
		</nav>
	);
}

function Crumbs({ data, items }: { data: Data; items: Crumb[] }) {
	// Section names are in the page's language even when the article falls back to English.
	const fallback = (data.entity?.lang ?? data.hub?.lang) !== data.lang;
	return (
		<nav className="crumbs" aria-label="Breadcrumb" lang={fallback ? hreflang(data.lang) : undefined}>
			<Link prefetch={false} href={wikiPath(data.lang, data.meta.id, '')}>{data.meta.name}</Link>
			{items.map(c => <span key={c.path}> / <Link prefetch={false} href={c.path}>{c.name}</Link></span>)}
		</nav>
	);
}
