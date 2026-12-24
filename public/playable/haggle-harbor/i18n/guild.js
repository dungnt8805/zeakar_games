// 25 keys. Stream 6. Each row follows LANGS: en, vi, zh, fr, th, ja, ko.
// English is the source and Vietnamese is approved; both are copied from the docs, so do not reword them here.

/** @type {import('../core/i18n.js').TextModule} */
export default {
  'guild.contracts': ['Contracts', 'Khế ước', '契约', 'Contrats', 'สัญญา', '契約', '계약'],
  'guild.active': ['Hand over here', 'Nộp ở bến này', '在此交付', 'À remettre ici', 'ส่งมอบที่นี่', 'ここで納める', '여기서 넘기기'],
  'guild.accept': ['Accept', 'Nhận', '接受', 'Accepter', 'รับงาน', '引き受ける', '수락'],
  'guild.hand_over': ['Hand over', 'Nộp hàng', '交货', 'Remettre', 'ส่งมอบ', '納める', '넘기기'],
  'guild.hand_over_n': ['Hand over {qty}', 'Nộp {qty}', '交出{qty}件', 'Remettre {qty}', 'ส่งมอบ {qty}', '{qty}個納める', '{qty}개 넘기기'],
  'guild.wrong_port': ['Hand over at {port}', 'Nộp hàng ở {port}', '交货地点：{port}', 'À remettre à : {port}', 'ส่งมอบที่ {port}', '納め先：{port}', '넘길 곳: {port}'],
  'guild.report': ['Report back', 'Báo việc xong', '汇报', 'Rendre compte', 'รายงานผล', '報告する', '보고하기'],
  'guild.cargo_to': ['{good} ×{qty} → {port}', '{qty} {good} → {port}', '{good} ×{qty} → {port}', '{good} ×{qty} → {port}', '{good} {qty} → {port}', '{good} {qty}個 → {port}', '{good} {qty}개 → {port}'],
  'guild.supplied': ['Goods supplied. Handed over on arrival.', 'Có sẵn hàng. Tới bến là tự giao.', '货物已备好，到港即自动交付。', 'Fret fourni, remis à l’arrivée.', 'มีสินค้าให้ ถึงท่าส่งมอบอัตโนมัติ', '荷は支給。着けば自動で納めます。', '화물 제공. 도착하면 자동 전달.'],
  'guild.you_buy': ['You buy the goods and hand them over here', 'Bạn tự mua hàng rồi nộp ở đây', '货物需自行购买，再到这里交付。', 'À vous d’acheter, puis de livrer ici.', 'ซื้อสินค้าเอง แล้วนำมาส่งที่นี่', '荷は自分で買い、ここに納めます。', '직접 사서 여기에 넘기세요.'],
  'guild.due': ['Due day {day} · {days} left', 'Hạn ngày {day} · còn {days}', '第{day}天到期 · 还剩{days}', 'Échéance jour {day} · reste {days}', 'กำหนดวันที่ {day} · เหลือ {days}', '期限{day}日目 · 残り{days}', '{day}일째까지 · {days} 남음'],
  'guild.reward': ['Reward {coins} · Trust +{trust}', 'Thưởng {coins} · Chữ Tín +{trust}', '报酬 {coins} · 信誉 +{trust}', 'Prime {coins} · Confiance +{trust}', 'รางวัล {coins} · ความไว้ใจ +{trust}', '報酬 {coins} · 信用 +{trust}', '보상 {coins} · 신용 +{trust}'],
  'guild.slots_full': ['Finish a contract first', 'Giao bớt khế ước rồi nhận tiếp', '请先完成一份契约', 'Terminez d’abord un contrat', 'ทำสัญญาเดิมให้เสร็จก่อน', '先に契約を1つ果たしてください', '먼저 계약 하나를 마치세요'],
  'guild.need_space': ['Needs {n} more hold space', 'Cần thêm {n} chỗ trong khoang', '货舱还需{n}格空位', 'Il manque {n} places en cale', 'ต้องมีที่ว่างในระวางอีก {n}', '船倉の空きがあと{n}必要', '화물칸이 {n}칸 더 필요'],
  'guild.missing': ['{n} still needed', 'Còn thiếu {n}', '还差{n}件', 'Il en manque {n}', 'ยังขาดอีก {n}', 'あと{n}個必要', '{n}개 부족'],
  'guild.none': ['No new contracts today', 'Hôm nay chưa có khế ước mới', '今天没有新契约', 'Aucun nouveau contrat', 'วันนี้ไม่มีสัญญาใหม่', '今日は新しい契約がありません', '오늘은 새 계약이 없습니다'],
  'guild.kept': ['Promise kept at {port}! Trust +{trust}', 'Giữ lời với {port}! Chữ Tín +{trust}', '在{port}信守承诺！信誉 +{trust}', 'Promesse tenue ! {port} · Confiance +{trust}', 'รักษาสัญญาที่ {port} แล้ว! ความไว้ใจ +{trust}', '{port}との約束を果たした！ 信用 +{trust}', '약속을 지켰습니다! {port} · 신용 +{trust}'],
  'guild.missed': ['Promise missed at {port}. Trust −{trust}', 'Lỡ hẹn với {port}. Chữ Tín −{trust}', '在{port}失约。信誉 −{trust}', 'Promesse manquée : {port}. Confiance −{trust}', 'ผิดสัญญาที่ {port} ความไว้ใจ −{trust}', '{port}との約束を破った。信用 −{trust}', '약속을 어겼습니다. {port} · 신용 −{trust}'],
  'guild.listen': ['Hear a rumour', 'Nghe tin đồn', '打听传闻', 'Écouter une rumeur', 'ฟังข่าวลือ', '噂を聞く', '소문 듣기'],
  'guild.no_news': ['No fresh rumours today', 'Hôm nay hết tin mới', '今天没有新传闻', 'Plus de rumeurs aujourd’hui', 'วันนี้ไม่มีข่าวลือใหม่', '今日はもう新しい噂がありません', '오늘은 새 소문이 없습니다'],
  'guild.pay_debt': ['Pay debt · {n}', 'Trả nợ · {n}', '还债 · {n}', 'Payer la dette · {n}', 'ชำระหนี้ · {n}', '借りを返す · {n}', '빚 갚기 · {n}'],
  'guild.rumor.high': ['{port} is paying {price} for {good}.', '{port} đang mua {good} với giá {price}.', '{port}正以{price}收购{good}。', '{port} achète à {price} : {good}.', '{port} รับซื้อ {good} ที่ราคา {price}', '{port}では{good}を{price}で買い取っています。', '{port}에서 {price}에 사들이는 물건: {good}.'],
  'guild.rumor.low': ['{good} is cheap at {port}: only {price}.', '{good} ở {port} đang rẻ, chỉ {price}.', '{good}在{port}很便宜，只要{price}。', 'Bas prix, {port} : {good}, {price} seulement.', '{good} ที่ {port} ราคาถูก แค่ {price}', '{port}では{good}が安く、たったの{price}です。', '{port}에서 싸게 파는 물건: {good}, 단 {price}.'],
  'guild.rumor.fair': ['{port} holds its Great Fair in {days}. They want {category}.', '{port} họp Phiên Chợ Lớn sau {days}. Họ cần {category}.', '{port}将在{days}后举办大集市，想要{category}。', '{port} : Grande foire dans {days}. On y cherche : {category}.', '{port} จะมีตลาดนัดใหญ่ในอีก {days} ต้องการ {category}', '{port}の大市まであと{days}。求められているのは{category}です。', '{port}, {days} 후 큰 장날입니다. 찾는 물건: {category}.'],
  'guild.rumor.contract': ['The Guild Hall at {port} pays {price} for {good} ×{qty}.', 'Hội Quán {port} trả {price} cho {qty} {good}.', '{port}会馆共付{price}，收{good} {qty}件。', 'Guilde, {port} : {price} pour {good} ×{qty}.', 'สมาคมที่ {port} จ่าย {price} สำหรับ {good} {qty}', '{port}の会館が{good} {qty}個に{price}を出すそうです。', '{port} 회관의 {good} {qty}개 보수: {price}.'],
};
