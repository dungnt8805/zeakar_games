import Link from 'next/link';
import { fieldValueText } from './Attrs';
import { mediaUrl, refPath } from '@/lib/paths';
import type { Card as CardData } from '@/lib/wiki';
import type { RenderCtx } from './Blocks';

export function Card({ card, ctx }: { card: CardData; ctx: RenderCtx }) {
	const schema = ctx.meta.types[card.type];
	const facts = (schema?.card ?? [])
		.map(key => schema.fields.find(f => f.key === key)!)
		.filter(f => !f.hidden)
		.map(f => fieldValueText(f, card.type, card.attrs[f.key], ctx, f.key, card.attrs))
		.filter(Boolean);
	const image = mediaUrl(card.image);
	return (
		// Category types whose pictures are white pictograms (schema.icons) get a dark tile (wiki.css .card--icon).
		<Link prefetch={false} className={schema?.icons ? 'card card--icon' : 'card'} href={refPath(ctx.meta, ctx.lang, `${card.type}/${card.slug}`)}>
			{/* eslint-disable-next-line @next/next/no-img-element -- media is served pre-sized from R2 */}
			{image ? <img src={image} alt="" loading="lazy" /> : <span className="card-noimg" />}
			<span className="card-body">
				<span className="card-name">{card.name}</span>
				{facts.length ? <span className="card-facts">{facts.join(' · ')}</span> : null}
			</span>
		</Link>
	);
}

export function CardGrid({ cards, ctx }: { cards: CardData[]; ctx: RenderCtx }) {
	if (!cards.length) return null;
	return <div className="cards">{cards.map(c => <Card key={`${c.type}/${c.slug}`} card={c} ctx={ctx} />)}</div>;
}
