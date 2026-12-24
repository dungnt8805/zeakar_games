// 12 keys. Stream 8. Each row follows LANGS: en, vi, zh, fr, th, ja, ko.
// English is the source; zh, fr, th, ja, ko are AI translations not yet read by native speakers.
/** @type {import('../core/i18n.js').TextModule} */
export default {
  'encounter.sighted': ['{enemy} blocks the way', '{enemy} chặn đường', '{enemy}拦住去路', 'Route barrée : {enemy}', '{enemy} ขวางทาง', '{enemy}が行く手をふさぐ', '길을 막은 배: {enemy}'],
  'encounter.strength': ['Threat: {level}', 'Sức địch: {level}', '威胁：{level}', 'Danger : {level}', 'อันตราย: {level}', '脅威：{level}', '위협: {level}'],
  'encounter.chance': ['{n}% chance', 'Cơ hội {n}%', '成功率{n}%', '{n} % de chance', 'โอกาส {n}%', '成功率{n}%', '성공률 {n}%'],
  'encounter.toll': ['Costs {n}', 'Tốn {n}', '花费{n}', 'Coût : {n}', 'เสีย {n}', '費用{n}', '비용 {n}'],
  'encounter.toll_cargo': ['Costs {n} + {qty} cargo', 'Tốn {n} + {qty} hàng', '花费{n} + {qty}件货', 'Coût : {n} + {qty} de cargaison', 'เสีย {n} + สินค้า {qty}', '費用{n} + 荷{qty}個', '비용 {n} + 짐 {qty}개'],
  'encounter.settle': ['Settle by trade', 'Dàn xếp kiểu nhà buôn', '以商言和', 'Régler en marchands', 'ตกลงแบบพ่อค้า', '商いで話をつける', '장사로 풀기'],
  'encounter.turn_back': ['Turn back to {port}', 'Quay về {port}', '返回{port}', 'Demi-tour : {port}', 'กลับไป {port}', '{port}へ引き返す', '되돌아가기: {port}'],
  'encounter.drop': ['Drop {qty}', 'Thả {qty}', '抛掉{qty}件', 'Jeter {qty}', 'ทิ้ง {qty}', '{qty}個捨てる', '{qty}개 버리기'],
  'encounter.nothing_to_drop': ['Nothing you can drop', 'Không có hàng thả được', '没有可抛的货', 'Rien à jeter', 'ไม่มีสินค้าที่ทิ้งได้', '捨てられる荷がありません', '버릴 수 있는 짐이 없음'],
  'encounter.passed': ['Safely away', 'Đã qua an toàn', '安全通过', 'Passage sans encombre', 'ผ่านไปได้ปลอดภัย', '無事に通過', '무사히 통과'],
  'encounter.failed': ['Too slow. Battle stations!', 'Không kịp thoát. Giao chiến!', '没躲开，准备战斗！', 'Trop lent. À vos postes !', 'หนีไม่ทัน เตรียมรบ!', '逃げきれない。戦闘用意！', '너무 늦었다. 전투 준비!'],
  'encounter.no_drop': ['No need to drop cargo here', 'Không cần thả hàng lúc này', '这里不用抛货', 'Inutile de jeter du fret ici', 'ตรงนี้ไม่ต้องทิ้งสินค้า', 'ここで荷を捨てる必要はありません', '여기서는 짐을 버릴 필요 없음'],
};
