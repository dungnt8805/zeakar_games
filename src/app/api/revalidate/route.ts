import { revalidatePath } from 'next/cache';

// Drops every cached wiki page (edge and ISR) after new data is seeded: `node scripts/seed-d1.ts --remote` calls it
// with the REVALIDATE_TOKEN secret (wrangler secret put REVALIDATE_TOKEN).
export async function POST(request: Request) {
	const token = process.env.REVALIDATE_TOKEN;
	if (!token || request.headers.get('authorization') !== `Bearer ${token}`) return new Response('Unauthorized', { status: 401 });
	revalidatePath('/', 'layout');
	return Response.json({ revalidated: true });
}
