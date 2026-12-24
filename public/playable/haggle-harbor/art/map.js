// Shapes: map. Stream 4. Code: design/ASSET_LIST.md section 7. Private to art/.
import { K, P, C, ink, svg } from './base.js';
import { PHASE, w1 } from './ports.js';
// ---- hải đồ 480x360 ----
export const NODES={blue_kiln:[90,84],agar_bay:[394,82],lantern_wharf:[240,182],lotus_float:[92,286],salt_dune:[390,286]};
export const ROUTES={lantern_wharf__lotus_float:'M240 182Q190 254 92 286',lantern_wharf__salt_dune:'M240 182Q290 254 390 286',lantern_wharf__blue_kiln:'M240 182Q196 104 90 84',lantern_wharf__agar_bay:'M240 182Q286 102 394 82',lotus_float__salt_dune:'M92 286Q240 334 390 286',lotus_float__blue_kiln:'M92 286Q36 184 90 84',salt_dune__agar_bay:'M390 286Q448 184 394 82'};
export const ISLE={ // đảo quanh gốc 0,0
blue_kiln:[["M-34 12 Q-38 -4 -20 -8 Q-4 -18 14 -10 Q36 -8 34 10 Q16 22 -8 18 Q-26 22 -34 12Z",P.la],["M-14 8 L-12 -8 Q-7 -14 -7 -24 L7 -24 Q7 -14 12 -8 L14 8Z",P.vo],["M-12 -8 Q0 -4 12 -8 L13 0 Q0 4 -13 0Z",P.lam],["M14 8v-8q7 -8 14 0v8z",P.lam]],
agar_bay:[["M-36 10 Q-34 -2 -18 -2 L18 -2 Q36 -2 34 12 Q12 22 -10 18 Q-30 20 -36 10Z",P.la],["M-28 8 Q-30 -26 -18 -26 Q-6 -24 -6 8Z",P.may],["M6 8 Q4 -34 18 -34 Q30 -30 30 8Z",P.may],["M-34 -4 Q-10 -12 8 -4 Q24 0 36 -8 Q24 8 6 4 Q-14 0 -34 -4Z",P.vo,0]],
lantern_wharf:[["M-40 12 Q-40 -4 -20 -6 Q4 -14 24 -6 Q42 0 38 14 Q14 24 -12 20 Q-34 22 -40 12Z",P.la],["M0 -36 Q-14 -14 -34 -4 M0 -36 Q14 -14 34 -4",0],["M-9 12 L-5 -24 L5 -24 L9 12Z",P.vo],["M-7 -8h14l1 9h-16z",P.son],["M-6 -34h12v10h-12z",P.den],["M-11 -33 L0 -44 L11 -33Z",P.lam],[C(-17,-14,4)+C(17,-14,4)+C(-29,-6,4)+C(29,-6,4),P.son]],
lotus_float:[["M-38 8 Q-20 -6 0 4 Q-14 18 -38 8Z",P.la],["M-6 14 Q14 2 36 12 Q16 24 -6 14Z",P.la],["M-28 6v-14h26v14z",P.que],["M-35 -6 Q-25 -14 -15 -22 Q-5 -14 5 -6Z",P.coi],["M18 10 Q0 -2 4 -14 Q12 -12 14 -6 Q14 -18 20 -24 Q26 -18 26 -6 Q30 -12 36 -14 Q38 -2 18 10Z",P.sen]],
salt_dune:[["M-38 12 Q-34 -4 -10 -2 Q20 -8 38 8 Q30 20 0 18 Q-26 22 -38 12Z",P.coi],["M-28 10 L-13 -22 L3 10Z",P.vo],["M-4 12 L10 -14 L24 12Z",P.vo],["M-13 -22 L3 10 L-6 10Z M10 -14 L24 12 L16 12Z",P.ngoc,0],[C(29,6,4),P.vo]]};
const at=(id,s)=>`<g transform="translate(${NODES[id]}) scale(1.15)">${s}</g>`;
export const map=p=>{const c=PHASE[p],a={phase_south_wind:0,phase_north_wind:180,phase_storm:0}[p];
 let scale='';for(let y=-110;y<480;y+=30)for(let x=(y/30&1)*22-120;x<600;x+=44)scale+=w1(x,y,20,5);
 const gust=p==='phase_storm'?`<path d="M240 40a14 14 0 1 1 -14 14M240 46a8 8 0 1 0 8 8M176 330a10 10 0 1 1 -10 10M22 178a10 10 0 1 1 -10 10M462 150a10 10 0 1 1 -10 10" fill="none" stroke="${P.vo}" stroke-width="4"/>`:
 `<g transform="rotate(${a} 240 180)" fill="none" stroke="${P.vo}" stroke-width="3.5">${[[166,236],[314,236],[24,214],[456,300],[180,90]].map(([x,y])=>`<path d="M${x} ${y}q-10 -18 0 -34t0 -32m-7 9l7 -10l8 8"/>`).join('')}</g>`;
 return svg('480 360',`<path d="M-400 -400h1280v1160h-1280z" fill="${c.sea}"/><path d="${scale}" fill="${c.deep}"/>${gust}<g fill="none" stroke="${p==='phase_storm'?P.vo:K}" stroke-width="3" stroke-dasharray="7 7">${Object.entries(ROUTES).map(([k,d])=>`<path data-route="${k}" d="${d}"/>`).join('')}</g><path d="M382 200l5 -14l6 9l6 -15l5 13l7 -6l1 13z" fill="${P.son}" stroke="${K}" stroke-width="2"/>${Object.keys(ISLE).map(k=>at(k,ink(ISLE[k],2.2,2))).join('')}<g transform="translate(240 268)">${ink([["M0 -22Q8 -8 0 0Q-8 -8 0 -22Z",P.son],["M22 0Q8 8 0 0Q8 -8 22 0Z M0 22Q-8 8 0 0Q8 8 0 22Z M-22 0Q-8 -8 0 0Q-8 8 -22 0Z",P.vo]],2,1.5)}</g>`,'overflow="visible"')};
export const mark=id=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-44 -47 88 76"><g stroke-linejoin="round" stroke-linecap="round">${ink(ISLE[id],3.4,2)}</g></svg>`;
