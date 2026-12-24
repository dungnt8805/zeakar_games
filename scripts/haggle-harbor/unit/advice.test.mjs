// Owned by QA. G4-07: the two pieces of the game's own advice that hurt a first-time player in round 4. Real screens in lib/page.mjs, no browser.
// The same promise over whole campaigns: sim/advice.mjs. Expected values: round 5 rules, features/naval-combat, lib/model.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as M from '../lib/model.mjs';
import { fmt, mount, t } from '../lib/page.mjs';
import { atSea } from '../lib/rig.mjs';

// ---------- the map ----------
const pearls = { contractId: 'lotus_float|2|1', templateId: 'contract_procure', fromPortId: 'lotus_float', toPortId: 'lotus_float', goodId: 'pearls', qty: 3, slots: 3, sealed: false, rewardCoin: 400, trustDelta: 6, due: 26 };
/** The case of the player: day 18 at lantern_wharf, the story calls to blue_kiln, three Pearls are promised to lotus_float by day 26. */
const promised = over => M.makeState({ quest: 'q_ch1_03', day: 18, coins: 500, contracts: [pearls], ...over });
const lines = map => map.root.querySelectorAll('.info .warn').map(e => e.textContent);
test('the documents say that blue_kiln spoils the contract of the player', () => {
	const s = promised(); assert.deepEqual([M.earliest(s, 'blue_kiln'), M.earliest(s, 'lotus_float') <= 26, M.spoiled(s, 'blue_kiln').length, M.spoiled(s, 'lotus_float').length], [22, true, 1, 0]);
});
test('the map warns before a trip that makes a contract impossible, although it falls due after the landing', async () => {
	const map = await mount('sea_map', promised(), { portId: 'blue_kiln' });
	if (map.root.dataset.port !== 'blue_kiln') map.root.querySelector('button[data-port="blue_kiln"]').click();
	assert.equal(map.root.dataset.port, 'blue_kiln'); assert.ok(lines(map).some(l => l.startsWith('Too late') && l.includes(fmt.name('pearls')) && l.includes(fmt.name('lotus_float'))), `the map says ${JSON.stringify(lines(map))}`);
});
test('the map does not point at a port that costs a contract', async () => {
	const picked = async s => (await mount('sea_map', s)).root.dataset.port ?? null;
	assert.equal(await picked(promised({ contracts: [] })), 'blue_kiln', 'without a contract the story port is preselected');
	assert.equal(await picked(promised({ contracts: [{ ...pearls, due: 60 }] })), 'blue_kiln', 'a contract with time left changes nothing');
	assert.equal(await picked(promised({ cargo: { pearls: { qty: 3, cost: 300 } } })), 'lotus_float', 'the Pearls are on board: the map leads to them');
	const to = await picked(promised()), { now, then } = M.outlook(promised()); assert.ok(M.preselect(promised(), null, 'blue_kiln').includes(to), `the Pearls must be bought first: the map points at ${to}`); assert.ok(now === 1 && then[to] === 1 && then.blue_kiln === 0, 'the documents: Pearls can still be bought and brought on that way');
});

// ---------- the first heavy shot ----------
/** Fights until the lesson opens. The player holds the range and presses nothing else. */
async function lesson(captainId, moved = false, wait = 0) {
	const s = atSea(M.makeState({ quest: 'q_ch2_01', captainId, shipId: 'whale_barge', upgrades: { upg_hull: 3 }, day: 1 }), 'lotus_float', 'battle', { enemyId: 'black_wave_cutter', choiceId: 'enc_fight' });
	const map = await mount('battle', s), { root, frame } = map, find = q => root.querySelector(q), stance = id => find(`.choice[data-value="${id}"]`);
	const log = () => map.sent.find(a => a.type === 'battle.end')?.log ?? null, charging = () => Boolean(find('.bt-intent .is-charging')), open = () => Boolean(find('[data-action="battle-hint"]'));
	stance('stance_range').click();
	// The stance is changed again and again when asked, so that the lesson opens while the other stances are locked.
	for (let n = 0; n < 900 && !open() && !log(); n++) { if (moved && n >= wait && (n - wait) % 21 === 20) stance(stance('stance_range').getAttribute('aria-checked') === 'true' ? 'stance_close' : 'stance_range').click(); frame(100); }
	assert.ok(open(), `${captainId}: no heavy shot was explained`); assert.ok(charging());
	return { ...map, find, stance, log, charging, open };
}
const off = el => el.getAttribute('aria-disabled') === 'true';
test('first heavy shot: Golden Shot, which breaks it, can be used and breaks it', async () => {
	const b = await lesson('captain_khoi'), golden = b.find('[data-action="skill_golden_shot"]');
	assert.equal(golden.dataset.left, '0', 'Golden Shot is not loaded yet: this fight does not test the lesson');
	assert.match(t('story.skill.skill_golden_shot'), /Breaks a heavy shot/); b.frame(0); assert.ok(!off(golden), 'Golden Shot is locked while the text asks for something against the heavy shot');
	golden.click(); assert.ok(!b.open(), 'the lesson still waits'); for (let n = 0; n < 3; n++) b.frame(100);
	assert.ok(!b.charging(), 'the heavy shot is still coming'); assert.ok(b.find('.bt-intent .is-exposed'), 'the enemy is not exposed');
});
test('first heavy shot: the other skills and Jettison wait, the clock stands, the hint button always goes on', async () => {
	for (const captainId of M.CAPTAINS) {
		const b = await lesson(captainId), clock = b.find('.bt-hud .num').textContent;
		for (const id of ['skill_volley', 'skill_quick_patch', M.OWN_SKILL[captainId], 'jettison'].filter(x => x !== 'skill_golden_shot')) { b.find(`[data-action="${id}"]`).click(); assert.ok(b.open(), `${captainId}: ${id} ends the lesson`); }
		for (let n = 0; n < 30; n++) b.frame(100); assert.equal(b.find('.bt-hud .num').textContent, clock, 'the fight goes on behind the lesson');
		b.find('[data-action="battle-hint"]').click(); assert.ok(!b.open(), `${captainId}: the hint button does nothing`); for (let n = 0; n < 11; n++) b.frame(100); assert.notEqual(b.find('.bt-hud .num').textContent, clock, 'the fight stands still');
	}
});
test('first heavy shot: a stance that looks locked does nothing (S9-m3)', async () => {
	const b = await lesson('captain_mai', true); b.frame(0);
	const locked = b.root.querySelectorAll('.choice').filter(off);
	for (const el of locked) { el.click(); assert.ok(b.open(), `${el.dataset.value} looks locked and ends the lesson`); }
	b.find('[data-action="battle-hint"]').click(); assert.ok(!b.open());
});
test('first heavy shot: Withdraw, which the text asks for, can be chosen even when the stance was changed a moment before (G4-j10)', async () => {
	for (const captainId of M.CAPTAINS) {
		const b = await lesson(captainId, true), away = b.stance('stance_withdraw'); b.frame(0); assert.ok(b.open(), `${captainId}: the lesson is gone`);
		assert.ok(!off(away), `${captainId}: Withdraw is locked while the lesson asks for it`); away.click(); b.frame(100); assert.equal(away.getAttribute('aria-checked'), 'true', `${captainId}: Withdraw does nothing`); assert.ok(!b.open());
	}
});
test('first heavy shot: whenever the lesson comes, doing what it says still softens that shot (G4-j10)', async () => {
	for (const captainId of M.CAPTAINS) for (let wait = 0; wait < 21; wait += 3) {
		const lost = {}; for (const how of ['stance_withdraw', 'battle-hint']) {
			const b = await lesson(captainId, true, wait), hull = () => Number(b.find('[role="meter"]').getAttribute('aria-valuenow')), before = hull(); assert.ok(before > 0);
			if (how === 'battle-hint') b.find('[data-action="battle-hint"]').click(); else { assert.ok(!off(b.stance(how)), `${captainId} ${wait}: Withdraw is locked`); b.stance(how).click(); }
			for (let n = 0; n < 60 && b.charging(); n++) b.frame(100); for (let n = 0; n < 3; n++) b.frame(100); lost[how] = before - hull();
		}
		assert.ok(lost.stance_withdraw > 0 && lost.stance_withdraw < 0.7 * lost['battle-hint'], `${captainId} ${wait}: ${JSON.stringify(lost)}`);
	}
});
