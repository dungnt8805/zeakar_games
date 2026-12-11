import { liveRoute } from '@/components/pp/live-route';

// Live data (see components/pp/live-route.ts) from Postgres: rendered per request, so the build needs no database.
export const dynamic = 'force-dynamic';

const route = liveRoute('greenmarket');
export const generateMetadata = route.generateMetadata;
export default route.Page;
