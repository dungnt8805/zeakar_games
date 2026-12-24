// Owned by QA. G4-06: how much of everything the game holds, against GLOSSARY section 15, PLAN section 2 and GDD section 8. Run: node --test scripts/haggle-harbor/unit/counts.test.mjs
// The expected numbers are read from the documents, so a changed document fails here as well as changed data.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doc, load, read, GAME } from '../lib/paths.mjs';

const ids = await load('core/ids.js'), { TEXT } = await load('i18n/index.js'), { SCREENS, OVERLAYS } = await load('screens/index.js'), { SFX } = await load('fx/audio.js');
const { draw } = await load('art/draw.js'), { SKILL_IDS } = ids;
const [ports, routes, goods, ships, captains, enemies, calendar, skills, quests, trust] = await Promise.all(['ports', 'routes', 'goods', 'ships', 'captains', 'enemies', 'calendar', 'skills', 'quests', 'trust'].map(f => load(`data/${f}.js`)));
const text = Object.assign({}, ...Object.values(TEXT)), names = kind => Object.keys(text).filter(k => k.startsWith(`name.${kind}`)).map(k => k.slice(5));

const section = (file, head) => { const all = doc(file), from = all.indexOf(`\n${head}`); assert.ok(from >= 0, `${file} has no "${head}"`); const next = all.indexOf('\n## ', from + 4); return all.slice(from, next < 0 ? undefined : next); };
/** Rows "| name | number ... |" of a section. */
const counts = part => Object.fromEntries([...part.matchAll(/^\|\s*([^|]+?)\s*\|\s*(\d+)([^|]*)\|/gm)].map(([, name, n, more]) => [name, { n: Number(n), more: more.trim() }]));
const glossary = counts(section('GLOSSARY.md', '## 15.')), plan = counts(section('PLAN.md', '## 2.')), limits = section('PLAN.md', '## 2.');
const keys = Object.keys, unique = list => new Set(list).size === list.length;

/** Row of the document -> every place in the game that lists the thing. Each list must have the same members, and as many as the row says. */
const lists = {
	'Bến cảng': [ids.PORT_IDS, keys(ports.PORTS)],
	'Tuyến đường biển': [ids.ROUTE_IDS, keys(routes.ROUTES), keys(enemies.ROUTE_RISK)],
	'Dịch vụ tại bến': [ids.SERVICE_IDS],
	'Hàng hoá': [ids.GOOD_IDS, keys(goods.GOODS), ids.PORT_IDS.flatMap(p => ports.PORTS[p].makes)],
	'Nhóm hàng': [ids.CATEGORY_IDS, [...new Set(ids.GOOD_IDS.map(g => Object.values(goods.GOODS[g]).find(v => String(v).startsWith('cat_'))))]],
	'Thuyền': [ids.SHIP_IDS, keys(ships.SHIPS)],
	'Chỉ số thuyền': [ids.STAT_IDS, keys(ships.UPGRADES).map(u => ships.UPGRADES[u].stat)],
	'Nhánh nâng cấp': [ids.UPGRADE_IDS, keys(ships.UPGRADES)],
	'Thuyền trưởng': [ids.CAPTAIN_IDS, keys(captains.CAPTAINS)],
	'Nhân vật phụ chủ chốt': [ids.NPC_IDS, [...new Set(ids.QUEST_IDS.flatMap(q => Object.values(quests.QUESTS[q].scenes).flat().map(l => l.speaker)))].filter(s => s !== 'ledger')],
	'Phe phái': [ids.FACTION_IDS, [...new Set([...keys(ports.PORTS).map(p => ports.PORTS[p].factionId), ...keys(enemies.ENEMIES).map(e => enemies.ENEMIES[e].factionId)])]],
	'Loại địch': [ids.ENEMY_IDS, keys(enemies.ENEMIES)],
	'Tiền tệ': [ids.TERM_IDS.filter(t => /coin/.test(t)), names('').filter(n => /coin/.test(n))],
	'Bậc Chữ Tín': [ids.TIER_IDS, keys(trust.TIERS), names('trust_')],
	'Pha mùa gió': [ids.PHASE_IDS, keys(calendar.PHASES), keys(enemies.PHASE_RISK)],
	'Lựa chọn chạm trán': [ids.CHOICE_IDS],
	'Thế trận': [ids.STANCE_IDS, keys(skills.STANCES)],
	'Chiêu thức': [ids.SKILL_IDS, keys(skills.SKILLS)],
	'Chương': [ids.CHAPTER_IDS, [...new Set(ids.QUEST_IDS.map(q => quests.QUESTS[q].chapterId))]],
	'Nhiệm vụ cốt truyện': [ids.QUEST_IDS, keys(quests.QUESTS)],
	'Mẫu khế ước': [ids.CONTRACT_IDS, keys(trust.CONTRACT_TRUST)],
	'Màn hình': [ids.SCREEN_IDS, keys(SCREENS)],
	'Lớp phủ': [ids.OVERLAY_IDS, keys(OVERLAYS)],
	'Token giao diện': [[...new Set([...section('GLOSSARY.md', '## 14.').matchAll(/`(--[a-z0-9-]+)`/g)].map(m => m[1]))], [...(read(`${GAME}/css/base.css`).match(/:root\s*\{[\s\S]*?\}/)?.[0] ?? '').matchAll(/(--[a-z0-9-]+)\s*:/g)].map(m => m[1])],
	'Kết cục chạm trán và trận': [ids.OUTCOMES],
	'Kết thúc chiến dịch': [ids.ENDINGS],
	'Hiệu ứng âm thanh': [ids.SFX_IDS, keys(SFX), [...new Set(section('GLOSSARY.md', '## 16.').match(/\bsfx_[a-z_]+\b/g))]],
};

test('G4-06 GLOSSARY section 15 and PLAN section 2 say the same', () => {
	assert.ok(keys(glossary).length >= 27, `only ${keys(glossary).length} rows read from GLOSSARY section 15`);
	assert.deepEqual(plan, glossary);
	assert.deepEqual(keys(glossary).sort(), keys(lists).sort(), 'every row has a check and every check has a row');
});
for (const [name, places] of Object.entries(lists)) test(`G4-06 ${name}: ${glossary[name]?.n}`, () => {
	for (const [i, list] of places.entries()) {
		assert.ok(unique(list), `list ${i} names something twice: ${list}`);
		assert.equal(list.length, glossary[name].n, `list ${i}: ${list}`);
		assert.deepEqual([...list].sort(), [...places[0]].sort(), `list ${i} differs from the first`);
	}
});
test('G4-06 GDD section 8 repeats the same numbers', () => {
	const gdd = section('GDD.md', '## 8.'), rows = { 'tuyến': 'Tuyến đường biển', 'mẫu khế ước': 'Mẫu khế ước', 'chương': 'Chương', 'nhiệm vụ': 'Nhiệm vụ cốt truyện', 'kết thúc': 'Kết thúc chiến dịch', 'màn hình': 'Màn hình', 'lớp phủ': 'Lớp phủ' };
	for (const [word, row] of Object.entries(rows)) {
		const found = [...gdd.matchAll(new RegExp(`(\\d+) ${word}`, 'g'))].map(m => Number(m[1]));
		assert.ok(found.length, `GDD section 8 no longer counts "${word}"`);
		for (const n of found) assert.equal(n, glossary[row].n, `GDD: ${n} ${word}`);
	}
});
test('G4-06 what the notes in PLAN section 2 promise', () => {
	const { PORTS } = ports, { QUESTS } = quests, { GOODS } = goods;
	const opens = when => ids.PORT_IDS.filter(p => (PORTS[p].opens ? PORTS[p].opens.questId.slice(2, 5) : 'start') === when);
	assert.deepEqual([opens('start').length, opens('ch1').length, opens('ch2').length], [3, 1, 1], 'ports open at the start, in chapter 1, in chapter 2');
	for (const p of ids.PORT_IDS) assert.equal(PORTS[p].makes.length, 2, `${p} makes two goods`);
	const perCategory = ids.CATEGORY_IDS.map(c => ids.GOOD_IDS.filter(g => Object.values(GOODS[g]).includes(c)).length);
	assert.deepEqual([...perCategory].sort(), [3, 3, 4], 'goods per category');
	const levels = ids.UPGRADE_IDS.map(u => ships.UPGRADES[u].price.length - 1);
	assert.deepEqual(levels, [3, 3, 3, 3]);
	assert.equal(glossary['Nhánh nâng cấp'].more, '(× 3 cấp)');
	assert.equal(ids.ENEMY_IDS.filter(e => e === ids.BOSS_ID).length, 1, 'one boss');
	const own = ids.CAPTAIN_IDS.map(c => captains.CAPTAINS[c].skillId);
	assert.ok(unique(own) && own.every(s => SKILL_IDS.includes(s)), `each captain has a skill of his own: ${own}`);
	assert.equal(SKILL_IDS.filter(s => !own.includes(s)).length, 2, 'two shared skills');
	for (const c of ids.CHAPTER_IDS) assert.equal(ids.QUEST_IDS.filter(q => QUESTS[q].chapterId === c).length, 3, `quests of ${c}`);
	assert.deepEqual([...ids.OUTCOMES].sort(), [...plan['Kết cục chạm trán và trận'] && limits.match(/Kết cục chạm trán và trận[^\n]*/)[0].matchAll(/`([a-z]+)`/g)].map(m => m[1]).sort());
});
test('G4-06 every counted thing has a name and a drawing', () => {
	const named = [...ids.PORT_IDS, ...ids.SERVICE_IDS, ...ids.CATEGORY_IDS, ...ids.GOOD_IDS, ...ids.SHIP_IDS, ...ids.UPGRADE_IDS, ...ids.CAPTAIN_IDS, ...ids.NPC_IDS, ...ids.FACTION_IDS, ...ids.ENEMY_IDS, ...ids.TIER_IDS, ...ids.PHASE_IDS, ...ids.CHOICE_IDS, ...ids.STANCE_IDS, ...ids.SKILL_IDS, ...ids.CONTRACT_IDS];
	assert.deepEqual(named.filter(id => !Array.isArray(text[`name.${id}`])), [], 'no name.<id>');
	// An unknown ID draws a box with the ID on it, so a drawing must differ from that.
	const drawn = { good: ids.GOOD_IDS, badge: ids.FACTION_IDS, ship: [...ids.SHIP_IDS, ...ids.ENEMY_IDS], face: [...ids.CAPTAIN_IDS, ...ids.NPC_IDS, 'ledger'], port: ids.PORT_IDS, mark: ids.PORT_IDS, icon: ids.ICON_IDS };
	for (const [kind, list] of Object.entries(drawn)) {
		const blank = draw[kind]('no_such_id', 'phase_south_wind');
		assert.deepEqual(list.filter(id => draw[kind](id, kind === 'icon' ? 24 : 'phase_south_wind') === blank.replace('no_such_id', id)), [], `${kind}: placeholder instead of a drawing`);
		assert.ok(unique(list.map(id => draw[kind](id, kind === 'icon' ? 24 : 'phase_south_wind'))), `${kind}: two things share one drawing`);
	}
});
test('G4-06 text stays inside the limits of PLAN section 2', () => {
	const limit = (pattern, label) => { const m = limits.match(pattern); assert.ok(m, `PLAN section 2 no longer gives ${label}`); return Number(m[1]); };
	const story = keys(TEXT.story), all = keys(text).length, languages = limit(/ra (\d+) ngôn ngữ/, 'the number of languages');
	assert.equal(all, Object.values(TEXT).reduce((n, m) => n + keys(m).length, 0), 'a key is written in two modules');
	assert.ok(all <= limit(/không quá \*\*(\d+)\*\* khoá/, 'the number of keys'), `${all} keys`);
	assert.ok(story.length <= limit(/khoá nội dung của BA-2 là (\d+)/, 'the content keys'), `${story.length} story keys`);
	assert.ok(ids.RUMOR_IDS.length <= limit(/tối đa (\d+) mẫu câu/, 'the rumors'));
	assert.deepEqual(keys(text).filter(k => k.includes('.rumor.')).map(k => k.split('.').at(-1)).sort(), [...ids.RUMOR_IDS].sort());
	assert.ok(story.filter(k => k.startsWith('story.tut.')).length <= limit(/Hướng dẫn: tối đa (\d+) bước/, 'the tutorial steps'));
	assert.equal(ids.LANGS.length, languages);
	assert.deepEqual(keys(text).filter(k => text[k].length !== languages), [], 'texts without all languages');
	const max = limit(/mỗi câu tối đa (\d+) ký tự/, 'the length of a line'), spoken = ids.QUEST_IDS.flatMap(q => Object.values(quests.QUESTS[q].scenes).flat().map(l => l.key));
	assert.ok(unique(spoken), 'a line is spoken twice');
	assert.deepEqual(spoken.filter(k => !text[k] || text[k][0].length > max), [], `English lines over ${max} characters or missing`);
	assert.deepEqual(story.filter(k => /^story\.q_ch\d_\d\d\.[lp]\d+$/.test(k) && !spoken.includes(k)), [], 'lines nobody speaks');
});
