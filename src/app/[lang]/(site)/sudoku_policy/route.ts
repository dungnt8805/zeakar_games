import { legacyPolicyRoute } from '@/components/policies/legacy-route';

// /sudoku_policy/: the preserved legacy policy page (pages/sudoku_policy.astro), English only.
export const dynamic = 'force-static';
export const GET = legacyPolicyRoute('sudoku_policy');
