// 15 keys. Stream 5. Each row follows LANGS: en, vi, zh, fr, th, ja, ko.
// English is the source and Vietnamese is approved; both are copied from the docs, so do not reword them here.
// The other five are translated from English by AI and not yet read by native speakers.

/** @type {import('../core/i18n.js').TextModule} */
export default {
  'voyage.pick': ['Choose where to sail', 'Chọn bến muốn đến', '选择目的港口', 'Choisissez votre destination', 'เลือกท่าเรือที่จะไป', '行き先を選んでください', '어디로 갈지 고르세요'],
  'voyage.here': ['You are here', 'Đang ở đây', '你在这里', 'Vous êtes ici', 'คุณอยู่ที่นี่', '現在地', '현재 위치'],
  'voyage.trip': ['Arrive day {day} · upkeep {cost}', 'Đến ngày {day} · phí {cost}', '第{day}天到达 · 航行费{cost}', 'Arrivée jour {day} · frais {cost}', 'ถึงวันที่ {day} · ค่าเดินเรือ {cost}', '{day}日目に到着 · 航海費{cost}', '{day}일째 도착 · 항해비 {cost}'],
  'voyage.tailwind': ['Tailwind', 'Thuận gió', '顺风', 'Vent arrière', 'ลมส่งท้าย', '追い風', '순풍'],
  'voyage.headwind': ['Headwind', 'Ngược gió', '逆风', 'Vent debout', 'ลมต้าน', '向かい風', '역풍'],
  'voyage.crosswind': ['Crosswind', 'Gió ngang', '侧风', 'Vent de travers', 'ลมขวาง', '横風', '옆바람'],
  'voyage.risk': ['Risk: {level}', 'Rủi ro: {level}', '风险：{level}', 'Risque : {level}', 'ความเสี่ยง: {level}', '危険度：{level}', '위험도: {level}'],
  'voyage.wind_turns': ['Wind turns on the way: {phase}', 'Gió đổi dọc đường: {phase}', '途中风向转变：{phase}', 'Le vent tourne en route : {phase}', 'ลมเปลี่ยนระหว่างทาง: {phase}', '途中で風が変わる：{phase}', '도중에 바람이 바뀜: {phase}'],
  'voyage.late': ['Too late: {good} for {port}. Trust at {from} −{trust}', 'Trễ hẹn: {good} tới {port}. Chữ Tín ở {from} −{trust}', '来不及：{good}送往{port}。{from}信誉 −{trust}', 'Trop tard : {good} → {port}. Confiance, {from} : −{trust}', 'ไปไม่ทัน: {good} → {port} ความไว้ใจที่ {from} −{trust}', '間に合いません：{good} → {port}。{from}の信用 −{trust}', '늦게 도착: {good} → {port}. {from} 신용 −{trust}'],
  'voyage.reward': ['Contract reward here: +{coins}', 'Thưởng khế ước ở đây: +{coins}', '此地契约报酬：+{coins}', 'Prime de contrat ici : +{coins}', 'รางวัลสัญญาที่นี่: +{coins}', 'ここでの契約報酬：+{coins}', '이곳 계약 보상: +{coins}'],
  'voyage.cargo': ['Estimated trip profit, upkeep paid: {n}', 'Ước lãi cả chuyến, đã trừ phí: {n}', '预计整趟利润，已扣航行费：{n}', 'Gain estimé du voyage, frais déduits : {n}', 'กำไรโดยประมาณทั้งเที่ยว หักค่าเดินเรือแล้ว: {n}', '航海の見込み利益、航海費を引いて：{n}', '이번 항해 예상 이익, 항해비 차감 후: {n}'],
  'voyage.via': ['No direct route. Go via {port}.', 'Không có tuyến thẳng. Qua {port}.', '没有直达航线。请经由{port}。', 'Pas de route directe. Passez par {port}.', 'ไม่มีเส้นทางตรง ให้ไปทาง {port}', '直行航路はありません。{port}経由で行けます。', '직항로가 없습니다. {port} 경유.'],
  'voyage.depart': ['Cast off · {days}', 'Nhổ neo · {days}', '起航 · {days}', 'Partir · {days}', 'ถอนสมอ · {days}', '船を出す · {days}', '닻 올리기 · {days}'],
  'voyage.no_upkeep': ['Not enough for upkeep. Sell some cargo first.', 'Không đủ phí đi biển. Bán bớt hàng trước đã.', '航行费不够。先卖掉一些货物。', 'Pas assez pour les frais. Vendez d’abord des marchandises.', 'เงินไม่พอค่าเดินเรือ ขายของบางส่วนก่อน', '航海費が足りません。先に積み荷を売ってください。', '항해비가 부족합니다. 화물을 먼저 파세요.'],
  'voyage.heading': ['Sailing to {port}', 'Đang tới {port}', '正驶向{port}', 'Cap sur {port}', 'กำลังแล่นไป {port}', '{port}へ航行中', '{port}(으)로 항해 중'],
};
