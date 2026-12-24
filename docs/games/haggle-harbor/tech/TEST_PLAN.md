# TEST_PLAN: Haggle Harbor

> Chủ: TL. Phần của dev. Cổng PASS/FAIL và test độc lập: `qa/QUALITY_GATES.md`, `qa/TEST_STRATEGY.md`. Chạy mọi lệnh từ gốc repo, Node 24, không cần `npm install`.

## 1. Ai viết test nào

| Nơi | Chủ | Nội dung |
|---|---|---|
| `scripts/haggle-harbor/dev/sN.test.mjs` | Luồng N | Test đơn vị của luồng |
| `scripts/haggle-harbor/dev/s3-trade-bot.mjs`, `s8-balance.mjs` | Luồng 3, 8 | Đo cân bằng, in bảng |
| Mọi file khác trong `scripts/haggle-harbor/` | QA | Cổng G0–G7 |

```
node --test scripts/haggle-harbor/dev/sN.test.mjs      một luồng
node --test "scripts/haggle-harbor/dev/*.test.mjs"     mọi test của dev
npm run test:haggle                                    chỉ unit của QA, không cần trình duyệt (có sau khi luồng 1 đăng ký)
```

Cần mở game trong trình duyệt: lệnh ở `DEV_STREAMS` mục 2.1, dùng máy chủ tĩnh `scripts/haggle-harbor/lib/cdp.mjs` của QA, không cài thêm gói.

Mỗi `sN.test.mjs` phải có: bảng `data/` khớp số trong tài liệu BA; mọi vector của tài liệu thuộc luồng; mỗi `check` có ca được nhận và ca bị từ chối cho từng lý do; `apply` không sửa đầu vào khi đi qua `dispatch`; sự kiện phát ra qua `eventProblems` không lỗi; 200 bước ngẫu nhiên giữ `checkInvariants` rỗng.

## 2. Kiểm hợp đồng

Khối dưới đây kiểm mọi thứ dev dựa vào: import toàn bộ module khi không có DOM, quyền sở hữu, hành động, sự kiện, chữ, API cấm, dung lượng. Chạy được ở mọi thời điểm của dự án. Khối đọc cả thư mục nên không cần sửa khi luồng xong việc.

```
sed -n '/^```js contract/,/^```$/p' docs/games/haggle-harbor/tech/TEST_PLAN.md | sed '1d;$d' | node --input-type=module -
```

```js contract
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
const G = 'public/playable/haggle-harbor/', D = 'docs/games/haggle-harbor/';
const text = p => readFileSync(p, 'utf8');
let bad = 0;
const check = (name, problems, info = '') => { bad += problems.length; console.log(problems.length ? 'FAIL' : 'ok  ', name, info, problems.length ? problems.slice(0, 20) : ''); };
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

for (const k of ['window', 'document', 'localStorage', 'AudioContext']) {
  if (k in globalThis) delete globalThis[k];
}
const files = readdirSync(G, { recursive: true, withFileTypes: true }).filter(e => e.isFile())
  .map(e => (e.parentPath + '/' + e.name).replaceAll('\\', '/').replace(/\/+/g, '/').slice(G.length));
const js = files.filter(f => f.endsWith('.js')), mod = {}, failed = [];
for (const f of js) { try { mod[f] = await import(pathToFileURL(G + f)); } catch (e) { failed.push(`${f}: ${e.message}`); } }
check('import without a DOM', failed, `${js.length} modules, ${js.filter(f => mod[f]?.STUB).length} still stubs`);
const C = mod['core/catalog.js'];

const block = tag => text(D + 'tech/DEV_STREAMS.md').split('```' + tag)[1].split('```')[0].trim().split(/\r?\n/);
const owners = new Map();
const twice = [];
for (const row of block('ownership')) { const [s, p] = row.split(': '); if (owners.has(p)) twice.push(`${p}: ${owners.get(p)}, ${s}`); owners.set(p, s); }
check('one owner per file', twice, `${owners.size} files`);
check('every game file has an owner', files.filter(f => !owners.has(G + f)));
check('every owned game file exists', [...owners.keys()].filter(p => p.startsWith(G) && !existsSync(p)));
const cover = block('coverage').flatMap(r => r.split(': ')[1].split(' '));
const slugs = readdirSync(D + 'features');
check('17 features, 12 screens, 4 overlays once each', same(cover, [...slugs, ...C.SCREEN_IDS, ...C.OVERLAY_IDS]) ? [] : ['coverage differs'], `${slugs.length} features`);

const handlers = mod['core/game.js'].handlers();
check('every action has one handler', same(Object.keys(handlers), Object.keys(C.ACTIONS)) ? [] : ['handler table differs'], `${Object.keys(C.ACTIONS).length} actions`);
check('handlers sit in the declared module', Object.entries(C.ACTIONS).filter(([a, r]) => !mod[r.module + '.js']?.actions?.[a]).map(([a]) => a));
check('screens and overlays registered', same(Object.keys(mod['screens/index.js'].SCREENS), C.SCREEN_IDS) && same(Object.keys(mod['screens/index.js'].OVERLAYS), C.OVERLAY_IDS) ? [] : ['registry differs']);

const keys = new Map(), text7 = [];
for (const [name, table] of Object.entries(mod['i18n/index.js'].TEXT)) {
  for (const [k, row] of Object.entries(table)) {
    if (keys.has(k)) text7.push(`duplicate ${k}`);
    keys.set(k, row);
    const slots = s => (s.match(/\{\w+\}/g) ?? []).sort().join();
    row.forEach((s, i) => { if (!s || slots(s) !== slots(row[0])) text7.push(`${k} ${C.LANGS[i]}`); });
    if (row.length !== (mod[`i18n/${name}.js`].STUB ? 2 : 7)) text7.push(`${k}: ${row.length} languages`);
  }
}
check('text keys', text7, `${keys.size} keys`);
check('at most 345 keys', keys.size <= 345 ? [] : [String(keys.size)]);
check('every reject reason has a text', Object.values(C.REASONS).filter(r => !keys.has(r.text)).map(r => r.text));
const slotsOf = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]);
check('reject data fills every slot of its text', Object.entries(C.REASONS).filter(([, r]) => keys.has(r.text) && !same(new Set(slotsOf(keys.get(r.text)[0])), new Set(r.data.flatMap(d => C.REASON_SLOTS[d]?.slot ?? [])))).map(([k]) => k));
const types = text(G + 'core/types.js'), schema = text(D + 'tech/DATA_SCHEMA.md').split('## 7. Ai ghi, ai đọc')[1] ?? '';
const fields = { flags: [...types.match(/@property \{\{(metRaider.*?)\}\} flags/)[1].matchAll(/(\w+):/g)].map(m => m[1]), Settings: [...types.match(/@typedef \{\{(sound.*?)\}\} Settings/)[1].matchAll(/(\w+):/g)].map(m => m[1]) };
for (const n of ['State', 'Voyage', 'Encounter']) fields[n] = [...types.split(new RegExp(`@typedef \\{object\\} ${n}\\b`))[1].split('*/')[0].matchAll(/@property \{.*\} (\w+)/g)].map(m => m[1]);
const gaps = [];
for (const [n, want] of Object.entries(fields)) {
  const rows = [...(schema.split(`### ${n}\n`)[1] ?? '').split('\n#')[0].matchAll(/^\| (`.*?) \| (.+?) \| (.+?) \|$/gm)];
  const listed = rows.flatMap(r => [...r[1].matchAll(/`(\w+)`/g)].map(m => m[1]));
  if (!want.length || !same(want, listed)) gaps.push(`${n}: ${[...want.filter(f => !listed.includes(f)), ...listed.filter(f => !want.includes(f))]}`);
}
check('every state field, flag and setting names its writer and reader', gaps, `${Object.values(fields).flat().length} fields`);
const shell = [...(text(D + 'tech/ARCHITECTURE.md').split('### 8.1')[1] ?? '').split('### 8.2')[0].matchAll(/^\| `(\w+)` \| .+ \| .+ \|$/gm)].map(m => m[1]);
check('every shell event names its sender and listener', same(shell, Object.keys(C.UI_EVENTS)) ? [] : [shell.join()]);
const glossary = text(D + 'GLOSSARY.md');
const ids = ['PORT', 'ROUTE', 'SERVICE', 'CATEGORY', 'GOOD', 'SHIP', 'STAT', 'UPGRADE', 'CAPTAIN', 'NPC', 'FACTION', 'ENEMY', 'TIER', 'PHASE', 'CHOICE', 'STANCE', 'SKILL', 'CHAPTER', 'QUEST', 'CONTRACT', 'TERM', 'SCREEN', 'OVERLAY', 'SFX'].flatMap(n => C[n + '_IDS']);
check('IDs exist in GLOSSARY', ids.filter(i => !glossary.includes('`' + i + '`')), `${ids.length} IDs`);

const pure = js.filter(f => /^(sys|data|i18n)\//.test(f) || /^core\/(state|game|rng|round|actions|events|ids)\.js$/.test(f));
const banned = /Math\.(random|pow)|\bDate\b|\bperformance\b|\b(window|document|localStorage)\b|toLocaleString|\bIntl\b/;
const code = f => text(G + f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/'[^'\n]*'|"[^"\n]*"/g, "''");
check('no banned API in rules', pure.filter(f => banned.test(code(f))), `${pure.length} modules`);
check('no network, no modal dialogs', js.filter(f => /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|alert|confirm|prompt)\s*\(/.test(code(f))));
const bytes = files.reduce((n, f) => n + statSync(G + f).size, 0);
check('at most 750 KB raw', bytes <= 750 * 1024 ? [] : [String(bytes)], `${(bytes / 1024).toFixed(1)} KB`);
const plan = [...text(D + 'tech/ARCHITECTURE.md').split('## 10. Ngân sách')[1].split('## 11.')[0].matchAll(/^\| (\d+|Dự phòng của TL) \| (\d+) \|/gm)].map(m => [m[1], Number(m[2])]);
const packed = pick => files.filter(pick).reduce((n, f) => n + gzipSync(readFileSync(G + f), { level: 6 }).length, 0) / 1024;
const all = packed(() => true), fx = packed(f => f.startsWith('fx/'));
check('at most 300 KB gzipped', all <= 300 ? [] : [all.toFixed(1)], `${all.toFixed(1)} KB`);
check('fx/ at most 30 KB gzipped', fx <= 30 ? [] : [fx.toFixed(1)], `${fx.toFixed(1)} KB`);
check('gzipped shares add up to 300 KB', plan.length === 11 && plan.reduce((n, [, kb]) => n + kb, 0) === 300 ? [] : [JSON.stringify(plan)]);
const used = Object.fromEntries(plan.slice(0, 10).map(([s]) => [s, packed(f => owners.get(G + f) === `S${s}`)]));
check('every stream within its gzipped share', plan.slice(0, 10).filter(([s, kb]) => used[s] > kb).map(([s, kb]) => `S${s}: ${used[s].toFixed(1)} of ${kb} KB`), plan.slice(0, 10).map(([s, kb]) => `S${s} ${used[s].toFixed(0)}/${kb}`).join(', '));
console.log(bad ? `${bad} problems` : 'all contract checks passed');
process.exitCode = bad ? 1 : 0;
```

## 3. Trả lời yêu cầu TR của QA

| ID | Trả lời | Ở đâu |
|---|---|---|
| TR-01 | Nhận. Âm thanh chuyển sang `fx/audio.js`; mọi module, kể cả `screens/`, import không tác dụng phụ | mục 2 |
| TR-02 | Nhận | `core/game.js` `dispatch` |
| TR-03 | Nhận | `core/state.js`: `createCampaign`, `checkInvariants`; `sys/save.js`: `serialize`, `deserialize`, `migrate` |
| TR-04 | Nhận | `core/rng.js`. Ngoại lệ duy nhất: `newSeed()` ở `core/store.js` tạo seed của chiến dịch mới |
| TR-05 | Nhận, có thêm `startBattle(battle, stanceId)` vì trận chưa chạy tick nào trước khi chọn thế, và `replayBattle(config, log)` | `sys/battle.js` |
| TR-06 | Nhận: `quoteBuy`, `quoteSell`, `maxBuy`, `tripQuote`, `riskOf`, `encounterQuote`, `legalActions` | `sys/`, `core/game.js` |
| TR-07 | Nhận | `core/debug.js` |
| TR-08 | Nhận phương án **không ghi**: debug dùng `memoryBackend`. Khoá `debug.*` cùng tiền tố sẽ bị trang tải lên tài khoản | `core/storage.js` |
| TR-09 | Nhận `seed`, `pseudo`, `fx=0`; bỏ qua khi thiếu `debug=1` | `parseFlags` |
| TR-10 | Nhận. `data-screen`, `data-overlay` ở gốc của màn và lớp phủ, `data-phase` ở `<html>`, `data-action` do `button()` đặt | `ui/widgets.js` |
| TR-11 | Nhận: `createStorage(getBackend)`; `getBackend` được gọi trong `try` | `core/storage.js` |
| TR-12 | Nhận | `core/catalog.js` |
| TR-13 | Nhận; thứ tự phép tính ở ARCHITECTURE mục 11, C-15 | `core/round.js` |
| TR-14 | Nhận, làm ở giai đoạn B của luồng 1 | `package.json`, `ci.yml` |
| TR-15 | Nhận: `renderSound(context, destination, id, steps, when)` chạy trên `AudioContext` và `OfflineAudioContext`; `__hh.tapAudio()` trả `AnalyserNode` gắn sau gain và bộ nén, hoặc `null` trước lần chạm đầu | `fx/audio.js`, `core/debug.js` |

## 4. Kết quả kiểm hợp đồng khi giao

Lệnh ở mục 2, Node 24.13.1, 2026-12-23, khi chín luồng đã bỏ hết bản tạm: 22/22 mục đạt. 90 module import được khi không có DOM, 120 file có đúng một chủ, 21 hành động, 326 khoá chữ, 123 ID có trong GLOSSARY, 246,3 KB nén trên trần 300, 632,2 KB chưa nén trên trần 750.

- Thử ngược trên một bản sao: thêm `Math.random` vào luật, thêm lệnh DOM lúc import, thêm file không chủ, cho một file hai chủ, xoá một khoá chữ, thêm một trường trạng thái không ai ghi, bỏ `tierId` khỏi một lý do, thêm một sự kiện vỏ không ai nghe. Cả tám lỗi đều bị bắt, mã thoát 1. Hai mục dung lượng theo luồng cũng đã thử bằng một file phình to và một dòng ngân sách sai: đều bị bắt.
- Vector: `fnv1a32` = 3069504677, `rand01` = 0,7511909443419427, `statInt(110, 0,15)` = 126, `statInt(170, 0,15)` = 195.
- Bản lưu đầy mọi bảng với số lớn nhất: 9.627 byte.

- Kiểu: QA chạy `tsc` `strict` + `checkJs` ở G1 trên 90 module, 0 lỗi (`qa/reports/G1.md`).

**Chưa kiểm ở đây:** trong trình duyệt (G2 của QA); các con số luật (mỗi luồng tự kiểm).
