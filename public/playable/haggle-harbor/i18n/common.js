// 29 keys. Stream 1. Each row follows LANGS: en, vi, zh, fr, th, ja, ko.
// English is the source and Vietnamese is approved; both are copied from the docs, so do not reword them here.
// The other five are translated from English by AI and not yet read by native speakers.
// index.html repeats loading, load_error and retry, because this file may be what failed to load.

/** @type {import('../core/i18n.js').TextModule} */
export default {
  'common.continue': ['Continue', 'Tiếp tục', '继续', 'Continuer', 'ต่อไป', 'つづける', '계속하기'],
  'common.close': ['Close', 'Đóng', '关闭', 'Fermer', 'ปิด', '閉じる', '닫기'],
  'common.skip': ['Skip', 'Bỏ qua', '跳过', 'Passer', 'ข้าม', 'スキップ', '건너뛰기'],
  'common.retry': ['Try again', 'Thử lại', '重试', 'Réessayer', 'ลองอีกครั้ง', 'もう一度', '다시 시도'],
  'common.set_sail': ['Set Sail', 'Ra Khơi', '出航', 'Voguer', 'ออกเรือ', '出航', '출항'],
  'common.back_to_port': ['Back to port', 'Về bến', '返回港口', 'Retour au port', 'กลับท่าเรือ', '港へ戻る', '항구로 돌아가기'],
  'common.confirm_again': ['Press again', 'Bấm lần nữa', '再按一次', 'Appuyez encore', 'กดอีกครั้ง', 'もう一度押す', '한 번 더 누르기'],
  'common.max': ['Max', 'Tối đa', '最多', 'Max', 'สูงสุด', '最大', '최대'],
  'common.half': ['Half', 'Nửa', '一半', 'Moitié', 'ครึ่งหนึ่ง', '半分', '절반'],
  'common.less': ['Less', 'Bớt', '减少', 'Moins', 'ลด', '減らす', '줄이기'],
  'common.more': ['More', 'Thêm', '增加', 'Plus', 'เพิ่ม', '増やす', '늘리기'],
  'common.quantity': ['Quantity', 'Số lượng', '数量', 'Quantité', 'จำนวน', '数量', '수량'],
  'common.day': ['Day {n}', 'Ngày {n}', '第{n}天', 'Jour {n}', 'วันที่ {n}', '{n}日目', '{n}일째'],
  'common.days_one': ['{n} day', '{n} ngày', '{n}天', '{n} jour', '{n} วัน', '{n}日', '{n}일'],
  'common.days_other': ['{n} days', '{n} ngày', '{n}天', '{n} jours', '{n} วัน', '{n}日', '{n}일'],
  'common.wind_next': ['{phase} in {days}', '{phase} sau {days}', '{days}后：{phase}', '{phase} dans {days}', '{phase}ในอีก {days}', '{phase}まであと{days}', '{days} 후 {phase}'],
  'common.hold': ['Hold {used}/{max}', 'Khoang {used}/{max}', '货舱 {used}/{max}', 'Cale {used}/{max}', 'ระวาง {used}/{max}', '船倉 {used}/{max}', '화물칸 {used}/{max}'],
  'common.locked': ['Locked', 'Chưa mở', '未开放', 'Verrouillé', 'ยังไม่เปิด', '未開放', '잠김'],
  'common.need_coins': ['Short by {n} Tide Coins', 'Thiếu {n} Đồng Triều', '还差{n}枚潮币', 'Manque : {n} Sapèques de Marée', 'ขาดอีก {n} เหรียญคลื่น', '潮銭があと{n}枚必要', '물결전 {n}닢 부족'],
  'common.need_trust': ['Requires {tier}', 'Cần {tier}', '需要：{tier}', 'Requis : {tier}', 'ต้องเป็น {tier}', '必要：{tier}', '필요: {tier}'],
  'common.low': ['Low', 'Thấp', '低', 'Faible', 'ต่ำ', '低い', '낮음'],
  'common.medium': ['Medium', 'Vừa', '中', 'Moyen', 'ปานกลาง', '中くらい', '보통'],
  'common.high': ['High', 'Cao', '高', 'Élevé', 'สูง', '高い', '높음'],
  'common.best_worth': ['Best Net Worth: {n}', 'Kỷ lục Gia Sản: {n}', '最高净资产：{n}', 'Record de fortune nette : {n}', 'ทรัพย์สินสุทธิสูงสุด: {n}', '最高純資産：{n}', '최고 순자산: {n}'],
  'common.debt': ['Owe {n} · due day {day}', 'Nợ {n} · hạn ngày {day}', '欠{n} · 第{day}天到期', 'Dette {n} · échéance jour {day}', 'หนี้ {n} · ครบกำหนดวันที่ {day}', '借り{n} · 期限{day}日目', '빚 {n} · {day}일째까지'],
  'common.loading': ['Opening the ledger…', 'Đang mở sổ…', '正在翻开账本…', 'Ouverture du registre…', 'กำลังเปิดสมุดบัญชี…', '帳簿を開いています…', '장부를 펼치는 중…'],
  'common.load_error': ['The game could not load. Check your connection and try again.', 'Không tải được game. Hãy kiểm tra mạng rồi thử lại.', '游戏无法加载。请检查网络后重试。', 'Le jeu n’a pas pu se charger. Vérifiez votre connexion et réessayez.', 'โหลดเกมไม่ได้ ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง', 'ゲームを読み込めませんでした。接続を確認して、もう一度お試しください。', '게임을 불러오지 못했습니다. 연결을 확인하고 다시 시도하세요.'],
  'common.save_failed': ['This browser is blocking saves. You can keep playing, but closing the tab loses progress.', 'Trình duyệt không cho lưu. Bạn vẫn chơi được, nhưng đóng thẻ sẽ mất tiến độ.', '浏览器禁止存档。你可以继续玩，但关闭标签页会丢失进度。', 'Ce navigateur bloque les sauvegardes. Vous pouvez jouer, mais fermer l’onglet efface la progression.', 'เบราว์เซอร์นี้ไม่ให้บันทึก เล่นต่อได้ แต่ถ้าปิดแท็บความคืบหน้าจะหายไป', 'このブラウザではセーブできません。続けて遊べますが、タブを閉じると進行が失われます。', '이 브라우저가 저장을 막고 있습니다. 계속할 수 있지만 탭을 닫으면 진행 상황이 사라집니다.'],
  'common.action_failed': ['That did not go through. Try again.', 'Chưa làm được. Hãy thử lại.', '没有成功，请再试一次。', 'Action impossible. Réessayez.', 'ทำไม่สำเร็จ ลองอีกครั้ง', 'うまくいきませんでした。もう一度お試しください。', '처리되지 않았습니다. 다시 시도하세요.'],
};
