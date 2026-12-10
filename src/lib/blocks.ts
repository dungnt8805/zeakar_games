// Article content as stored in entity_texts.body / type_texts.intro. See docs/DATA.md "Blocks".

export type Inline =
	| string
	| { ref: string; c: Inline[] }
	| { href: string; c: Inline[] }
	| { b: Inline[] }
	| { i: Inline[] };

export type Block =
	| { t: 'h2' | 'h3' | 'h4'; c: Inline[]; id?: string }
	| { t: 'p' | 'quote'; c: Inline[] }
	| { t: 'note'; c: Inline[]; tone?: 'tip' | 'warn' }
	| { t: 'ul' | 'ol' | 'steps'; items: Inline[][] }
	| { t: 'table'; head?: Inline[][]; rows: Inline[][][] }
	| { t: 'img'; src: string; alt: string; caption?: Inline[] }
	| { t: 'cards'; refs: string[]; title?: Inline[] }
	| { t: 'video'; youtube: string; title?: string };

/** Every "type/slug" a list of blocks shows as a card. */
export function cardRefs(blocks: Block[]): string[] {
	return blocks.flatMap(b => (b.t === 'cards' ? b.refs : []));
}

export function inlineText(c: Inline[]): string {
	return c.map(n => (typeof n === 'string' ? n : 'b' in n ? inlineText(n.b) : 'i' in n ? inlineText(n.i) : inlineText(n.c))).join('');
}
