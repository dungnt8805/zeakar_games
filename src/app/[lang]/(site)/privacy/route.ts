import { legacyPolicyRoute } from '@/components/policies/legacy-route';

// /privacy/: the preserved legacy policy page (pages/privacy.astro), English only.
export const dynamic = 'force-static';
export const GET = legacyPolicyRoute('privacy');
