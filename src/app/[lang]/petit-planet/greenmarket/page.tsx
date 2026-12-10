import { liveRoute } from '@/components/pp/live-route';

// Live data (see components/pp/live-route.ts): re-rendered at most every 10 minutes instead of weekly.
export const revalidate = 600;

export function generateStaticParams() {
	return [];
}

const route = liveRoute('greenmarket');
export const generateMetadata = route.generateMetadata;
export default route.Page;
