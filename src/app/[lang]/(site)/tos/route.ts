import { legacyPolicyRoute } from '@/components/policies/legacy-route';

// /tos/: the preserved legacy policy page (pages/tos.astro), English only.
export const dynamic = 'force-static';
export const GET = legacyPolicyRoute('tos');
