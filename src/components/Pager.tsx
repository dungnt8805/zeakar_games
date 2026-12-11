import Link from 'next/link';
import { hreflang, pagedPath } from '@/lib/paths';
import type { Ui } from '@/lib/ui';

/** The page numbers shown around `page`: first, last, page±1; a one-page gap shows that page, longer gaps an ellipsis (0). */
function pageWindow(page: number, pages: number): number[] {
	if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
	const keep = [...new Set([1, page - 1, page, page + 1, pages])].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b);
	const out: number[] = [];
	for (const n of keep) {
		const last = out[out.length - 1];
		if (last !== undefined && n - last === 2) out.push(last + 1);
		else if (last !== undefined && n - last > 2) out.push(0);
		out.push(n);
	}
	return out;
}

/** Crawlable links between the pages of a hub or category list (page 1 at `base`, page n at base/page/n/). Server-only markup; wiki.css .pager. */
export function Pager({ base, page, pages, lang, text }: { base: string; page: number; pages: number; lang: string; text: Pick<Ui, 'pagination' | 'prev' | 'next' | 'page' | 'pageOf'> }) {
	if (pages <= 1) return null;
	const locale = hreflang(lang);
	const num = (n: number) => n.toLocaleString(locale);
	const prev = (
		<>
			<span aria-hidden="true">‹ </span>
			{text.prev}
		</>
	);
	const next = (
		<>
			{text.next}
			<span aria-hidden="true"> ›</span>
		</>
	);
	return (
		<nav className="pager" aria-label={text.pagination}>
			<ul>
				<li className="pager-end">
					{page > 1 ? (
						<Link prefetch={false} className="pager-step" rel="prev" href={pagedPath(base, page - 1)}>
							{prev}
						</Link>
					) : (
						<span className="pager-step" aria-disabled="true">
							{prev}
						</span>
					)}
				</li>
				{pageWindow(page, pages).map((n, i) =>
					n === 0 ? (
						<li key={`gap${i}`} className="pager-gap" aria-hidden="true">
							…
						</li>
					) : (
						<li key={n} className="pager-page">
							<Link prefetch={false} className="pager-num" href={pagedPath(base, n)} aria-label={text.page.replace('{n}', num(n))} aria-current={n === page ? 'page' : undefined}>
								{num(n)}
							</Link>
						</li>
					),
				)}
				<li className="pager-status" aria-hidden="true">
					{text.pageOf.replace('{n}', num(page)).replace('{total}', num(pages))}
				</li>
				<li className="pager-end">
					{page < pages ? (
						<Link prefetch={false} className="pager-step" rel="next" href={pagedPath(base, page + 1)}>
							{next}
						</Link>
					) : (
						<span className="pager-step" aria-disabled="true">
							{next}
						</span>
					)}
				</li>
			</ul>
		</nav>
	);
}
