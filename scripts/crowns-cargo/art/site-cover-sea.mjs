// The harbour and the ship of the cover for the site's list (site-cover.mjs puts the name in front).   node site-cover-sea.mjs wide W H ss out.png
import { norm } from './engine.mjs'; import { lisbon } from './harbour.mjs'; import { ship } from './ships.mjs'; import { paint, eveningSky } from './portkit.mjs';
export function build() {
	const S = lisbon(), W = { wind: [.9, .06, .42], brace: .42 };
	S.add(ship('galleon', { ...W, seed: 18 }), { yaw: -.62, pos: [13, 0, -38], scale: 1 });
	S.add(ship('caravel', { ...W, seed: 5 }), { yaw: -.25, pos: [-73, 0, 0], scale: .66 });
	return S;
}
export const VIEWS = { wide: { pos: [6, 9, -128], target: [6, 14.1, 0], fov: 41, shift: [0, -.35] } };
paint('site-cover-sea.mjs', { build, VIEWS, ANCHORS: {}, SUN: norm([-.80, .42, -.52]), sunCol: [1.66, 1.18, .70], skyCol: [.50, .52, .70], ground: [.48, .38, .30], deep: [.06, .27, .38], haze: [1.04, .84, .56], hazeK: .0034, gamma: 1.13, gain: 1.10, sat: 1.18, rough: 1.2,
	sky: d => eveningSky(d, { sun: norm([-.35, .14, .9]), cover: .60, seed: 47.2, scale: .8, top: [.10, .42, .66], mid: [.58, .80, .80], low: [1.14, .82, .46], rise: 2.5, lit: [1.12, .95, .72], shadeC: [.72, .58, .60], glow: [1.14, .86, .50] }) });
