// The only art module other streams import. Pure strings, no DOM. Stream 4. API: design/ASSET_LIST.md section 9.
import { ink, halo, has, placeholder, safe, svg } from './base.js';
import { SHIPS, ENEMIES, FLAG } from './ships.js';
import { FACES } from './faces.js';
import { GOODS, BADGES } from './goods.js';
import { PHASE, PORTS, port } from './ports.js';
import { ISLE, NODES, map, mark } from './map.js';
import { ICONS, LOGO, cover, icon, trust } from './icons.js';

export { placeholder };

const fleet={...SHIPS,...ENEMIES,black_wave_flagship:FLAG};
const phaseOf=p=>has(PHASE,p)?p:'phase_south_wind';

/** Every function returns SVG text and never throws; an unknown ID gives the labelled placeholder. */
export const draw={
/** @param {string} id good @returns {string} */
good:safe(GOODS,48,48,id=>svg('48 48',ink(GOODS[id],2.4,1.6))),
/** @param {string} id faction @returns {string} */
badge:safe(BADGES,48,48,id=>svg('48 48',ink(BADGES[id],2.4,1.6))),
/** @param {string} id ship or enemy @param {boolean} [dark] shell outline for storms @returns {string} */
ship:safe(fleet,160,120,(id,dark)=>svg(id==='black_wave_flagship'?'240 180':'160 120',(dark?halo(fleet[id],9):'')+ink(fleet[id],3.2,2.6))),
/** @param {string} id captain, NPC or 'ledger' @returns {string} */
face:safe(FACES,96,96,id=>svg('96 96',`<path d="M0 0h96v96H0z" fill="${FACES[id].bg}"/>`+ink(FACES[id].p,3,2))),
/** @param {string} id port @param {string} phaseId @returns {string} */
port:safe(PORTS,360,220,(id,p)=>port(id,phaseOf(p))),
/** @param {string} id port @returns {string} */
mark:safe(ISLE,88,76,mark),
/** @param {string} p @returns {string} */
map:p=>map(phaseOf(p)),
/** @param {string} id ico_* @param {number} [s] @returns {string} */
icon:(id,s=24)=>has(ICONS,id)?icon(id,s):placeholder(id,24).replace('<svg ',`<svg width="${s}" height="${s}" `),
/** @param {number} n 1..4 @returns {string} */
trust:n=>trust(Math.max(1,Math.min(4,n|0))),
cover,logo:()=>svg('160 120',ink(LOGO,3.2,2.6))};

/** Scene parts for canvas scenes: colours per phase, port positions on the 480x360 map.
 * @type {{phase: Record<string, {sky: string, band: string, disc: string, sea: string, deep: string}>, nodes: Record<string, [number, number]>}} */
export const scenery = { phase: PHASE, nodes: /** @type {any} */ (NODES) };
