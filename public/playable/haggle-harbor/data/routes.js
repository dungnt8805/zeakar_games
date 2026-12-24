// Sea routes. Stream 5. Numbers: ECONOMY_TABLES section 5.
import { ROUTE_IDS } from '../core/ids.js';

/** Per route ID: DIST, REF_DAYS = days against the wind with a new reed_skiff. */
const NUMBERS = { lantern_wharf__lotus_float: [18, 3], lantern_wharf__salt_dune: [18, 3], lantern_wharf__blue_kiln: [28, 4], lantern_wharf__agar_bay: [32, 5], lotus_float__salt_dune: [24, 4], lotus_float__blue_kiln: [36, 5], salt_dune__agar_bay: [36, 5] };

/** @type {Readonly<Record<string, {ports: [string, string], dist: number, refDays: number}>>} ports in route ID order */
export const ROUTES = Object.freeze(Object.fromEntries(ROUTE_IDS.map(id => {
  const [dist, refDays] = NUMBERS[id], ports = /** @type {[string, string]} */ (id.split('__'));
  return [id, Object.freeze({ ports, dist, refDays })];
})));
