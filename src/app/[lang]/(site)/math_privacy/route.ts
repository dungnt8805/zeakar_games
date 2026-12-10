import { legacyPolicyRoute } from '@/components/policies/legacy-route';

// /math_privacy/: the preserved legacy policy page (pages/math_privacy.astro), English only.
export const dynamic = 'force-static';
export const GET = legacyPolicyRoute('math_privacy');
