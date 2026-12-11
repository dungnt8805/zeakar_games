import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Block, Inline } from '@/lib/blocks';
import { inlineText } from '@/lib/blocks';
import { mediaUrl, refPath } from '@/lib/paths';
import { ui } from '@/lib/ui';
import type { Card, WikiMeta } from '@/lib/wiki';
import { CardGrid } from './Card';

export type RenderCtx = { meta: WikiMeta; lang: string; terms: Record<string, string>; cards: Map<string, Card> };

export function Inlines({ c, ctx }: { c: Inline[]; ctx: RenderCtx }): ReactNode {
	return c.map((n, i) => {
		if (typeof n === 'string') return n;
		if ('ref' in n) return <Link prefetch={false} key={i} href={refPath(ctx.meta, ctx.lang, n.ref)}><Inlines c={n.c} ctx={ctx} /></Link>;
		if ('href' in n) return <a key={i} href={n.href} rel="noopener nofollow" target="_blank"><Inlines c={n.c} ctx={ctx} /></a>;
		if ('b' in n) return <strong key={i}><Inlines c={n.b} ctx={ctx} /></strong>;
		return <em key={i}><Inlines c={n.i} ctx={ctx} /></em>;
	});
}

// Letters keep their accents and combining marks (Vietnamese "tiếng", Thai vowels, Russian "й"); runs of anything
// else become one '-'.
const anchor = (c: Inline[]) => inlineText(c).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section';

/** The anchor of every heading in a body: its own id, or one made from its text; a repeat gets -2, -3… */
export function headingIds(blocks: Block[]): Map<Block, string> {
	const ids = new Map<Block, string>();
	const seen = new Map<string, number>();
	for (const b of blocks) {
		if (b.t !== 'h2' && b.t !== 'h3' && b.t !== 'h4') continue;
		const base = b.id ?? anchor(b.c);
		const n = (seen.get(base) ?? 0) + 1;
		seen.set(base, n);
		ids.set(b, n > 1 ? `${base}-${n}` : base);
	}
	return ids;
}

/** A cards block with more cards than this shows the first ones and folds the rest away. */
const CARDS_OPEN = 12;

/** `ids`: the body's heading anchors (headingIds) when the body is rendered in parts. */
export function Blocks({ blocks, ctx, ids = headingIds(blocks) }: { blocks: Block[]; ctx: RenderCtx; ids?: Map<Block, string> }) {
	return blocks.map((b, i) => {
		switch (b.t) {
			case 'h2': case 'h3': case 'h4': {
				const H = b.t;
				return <H key={i} id={ids.get(b)}><Inlines c={b.c} ctx={ctx} /></H>;
			}
			case 'p': return <p key={i}><Inlines c={b.c} ctx={ctx} /></p>;
			case 'quote': return <blockquote key={i}><Inlines c={b.c} ctx={ctx} /></blockquote>;
			case 'note': return <aside key={i} className={`note note-${b.tone ?? 'info'}`}><Inlines c={b.c} ctx={ctx} /></aside>;
			case 'ul': return <ul key={i}>{b.items.map((it, j) => <li key={j}><Inlines c={it} ctx={ctx} /></li>)}</ul>;
			case 'ol': return <ol key={i}>{b.items.map((it, j) => <li key={j}><Inlines c={it} ctx={ctx} /></li>)}</ol>;
			case 'steps': return <ol key={i} className="steps">{b.items.map((it, j) => <li key={j}><Inlines c={it} ctx={ctx} /></li>)}</ol>;
			case 'table': return (
				<div key={i} className="table-wrap">
					<table>
						{b.head?.length ? <thead><tr>{b.head.map((h, j) => <th key={j}><Inlines c={h} ctx={ctx} /></th>)}</tr></thead> : null}
						<tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((cell, k) => <td key={k}><Inlines c={cell} ctx={ctx} /></td>)}</tr>)}</tbody>
					</table>
				</div>
			);
			case 'img': return (
				<figure key={i}>
					{/* eslint-disable-next-line @next/next/no-img-element -- media is served pre-sized from R2 */}
					<img src={mediaUrl(b.src)!} alt={b.alt} loading="lazy" />
					{b.caption ? <figcaption><Inlines c={b.caption} ctx={ctx} /></figcaption> : null}
				</figure>
			);
			case 'cards': {
				const cards = b.refs.flatMap(r => ctx.cards.get(r) ?? []);
				return (
					<section key={i}>
						{b.title ? <h3><Inlines c={b.title} ctx={ctx} /></h3> : null}
						<CardGrid cards={cards.length > CARDS_OPEN ? cards.slice(0, CARDS_OPEN) : cards} ctx={ctx} />
						{cards.length > CARDS_OPEN ? (
							<details className="cards-more">
								<summary>{ui(ctx.lang).all} ({cards.length})</summary>
								<CardGrid cards={cards.slice(CARDS_OPEN)} ctx={ctx} />
							</details>
						) : null}
					</section>
				);
			}
			case 'video': return (
				<div key={i} className="video">
					<iframe src={`https://www.youtube-nocookie.com/embed/${b.youtube}`} title={b.title ?? 'YouTube'} loading="lazy" allowFullScreen />
				</div>
			);
		}
	});
}
