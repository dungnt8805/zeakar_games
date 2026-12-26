// The title picture: early light on the open sea, the ships of the four captains in company, seen over the quarterdeck rail. The lower half is kept
// plain, because the four captains (their own pictures) stand in front of it; the sky is kept quiet for the name.   node title.mjs wide|tall W H ss out.png
import { Scene, hex, mix, noise, fbm, norm, TAU } from './engine.mjs';
import { ship } from './ships.mjs'; import { kit3, paint, eveningSky } from './portkit.mjs'; import { rng } from './engine.mjs';
export function title() {
	const S = new Scene(), R = rng(5), K = kit3(S, R, { hill: () => 0, roofs: ['#b9623c'], walls: ['#f7ecd6'], flag: '#b5341f' }), { farHills, box, boat3 } = K;
	farHills(x => 3 + 62 * fbm(x * .0035 + 4, 1, 4) * (x < -60 ? 1 : Math.max(0, 1 - (x + 60) / 420)), 1500, S.mat({ c: hex('#8a8f9a'), hatch: 0 }));
	const W = { wind: [.9, .06, .42], brace: .42 };
	S.add(ship('caravel', { ...W, seed: 5 }), { yaw: -.20, pos: [-31, 0, 34], scale: 1.0 }); S.add(ship('brigantine', { ...W, seed: 9 }), { yaw: -.16, pos: [15, 0, 78], scale: 1.0 });
	S.add(ship('flute', { ...W, seed: 12 }), { yaw: -.22, pos: [58, 0, 44], scale: .92 }); S.add(ship('swift', { ...W, seed: 15 }), { yaw: -.10, pos: [-12, 0, 190], scale: 1.1 });
	S.add(ship('galleon', { ...W, seed: 18 }), { yaw: -.12, pos: [112, 0, 260], scale: 1.0 });
	// the rail: a moulded cap on turned posts, two heavier posts with lanterns' iron, a coiled line
	const oak = c => S.mat({ c: hex(c), gloss: .25, tex(u, v, o, X, Y, Z) { const n = .74 + noise(X * 1.4 + 3, Y * 26 + Z * 20) * .46; o.r *= n; o.g *= n; o.b *= n; o.ink = noise(X * 2.2, Y * 34 + Z * 30) > .82 ? .35 : 0; } }), cap = oak('#a8713f'), dark = oak('#6d4226'), red = oak('#93301f'), gold = S.mat({ c: [.90, .66, .27], gloss: .7 });
	const Z = -106, T = 13.9; box(-14, T - .20, Z - .30, 14, T, Z + .30, cap); box(-14, T - .32, Z - .20, 14, T - .20, Z + .20, dark); box(-14, T - 1.94, Z - .26, 14, T - 1.72, Z + .26, cap); box(-14, T - 9, Z - .10, 14, T - 1.94, Z + .10, red); box(-14, T - 2.16, Z - .16, 14, T - 2.04, Z - .1, gold);
	for (let x = -13.6; x < 14; x += .62) { S.g++; S.lathe(x, T - 1.74, Z, [[.15, 0], [.15, .16], [.08, .24], [.17, .52], [.13, .80], [.07, 1.06], [.12, 1.18], [.15, 1.26], [.15, 1.44]], dark, 12); }
	for (const x of [-9.3, -3.1, 3.1, 9.3]) { box(x - .26, T - 4.4, Z - .36, x + .26, T + .16, Z + .36, cap); box(x - .16, T - 1.5, Z - .40, x + .16, T - .5, Z - .36, gold); }
	return S;
}
export const VIEWS = { wide: { pos: [2, 16, -122], target: [2, 17.4, 0], fov: 34 }, tall: { pos: [0, 16, -122], target: [-7, 19, 0], fov: 50 } };
paint('title.mjs', { build: title, VIEWS, ANCHORS: {}, SUN: norm([-.78, .46, -.42]), sunCol: [1.66, 1.22, .78], skyCol: [.46, .54, .74], ground: [.42, .38, .36], deep: [.09, .28, .36], haze: [.99, .84, .62], hazeK: .0010, gamma: 1.12, gain: 1.08, sat: 1.12, rough: 1.3,
	sky: d => eveningSky([d[0], d[1] * 1.25, d[2]], { sun: norm([-.55, .10, .83]), cover: .95, seed: 47.2, scale: .7, top: [.24, .44, .60], mid: [.72, .76, .72], low: [1.0, .80, .52], rise: 2.6, lit: [1.06, .94, .76], shadeC: [.60, .60, .68], glow: [1.05, .86, .58] }) });
