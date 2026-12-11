import { handleApi } from '@/server/api';
import { getEnv } from '@/server/env';

// The player and Petit Planet API (src/server/api.ts).
function handle(request: Request) {
	return handleApi(request, getEnv());
}

export const dynamic = 'force-dynamic';
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
