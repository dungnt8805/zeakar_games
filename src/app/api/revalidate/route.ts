import { revalidatePath } from 'next/cache';

// Drops every cached wiki page (ISR) after new data is seeded: `npm run db:seed -- --revalidate` calls it
// with the REVALIDATE_TOKEN secret (an environment variable of the server).
export async function POST(request: Request) {
	const token = process.env.REVALIDATE_TOKEN;
	if (!token || request.headers.get('authorization') !== `Bearer ${token}`) return new Response('Unauthorized', { status: 401 });
	revalidatePath('/', 'layout');
	return Response.json({ revalidated: true });
}
