import { localizedArcadePath, siteLang, type ChromeLocale } from '@/site/i18n/ui';

const LABELS: Record<ChromeLocale, string[]> = {
  en: ['Analytics', 'Allow usage measurement with Google Analytics to help improve our website? Games work with either choice.', 'Allow analytics', 'Decline', 'Privacy policy'],
  vi: ['Thống kê truy cập', 'Cho phép Google Analytics đo lượt truy cập và tương tác để cải thiện website? Bạn vẫn chơi được game với cả hai lựa chọn.', 'Cho phép thống kê', 'Từ chối', 'Chính sách riêng tư'],
  zh: ['访问统计', '允许 Google Analytics 衡量网站访问和互动以帮助改进网站吗？无论如何选择，游戏均可正常使用。', '允许统计', '拒绝', '隐私政策'],
  fr: ['Statistiques', 'Autoriser Google Analytics à mesurer les visites et interactions pour améliorer ce site ? Les jeux fonctionnent dans les deux cas.', 'Autoriser', 'Refuser', 'Confidentialité'],
  th: ['สถิติการเข้าชม', 'อนุญาตให้ Google Analytics วัดการเข้าชมและการโต้ตอบเพื่อปรับปรุงเว็บไซต์หรือไม่? เล่นเกมได้ไม่ว่าจะเลือกแบบใด', 'อนุญาต', 'ปฏิเสธ', 'นโยบายความเป็นส่วนตัว'],
  ja: ['アクセス解析', 'サイト改善のため Google Analytics による訪問と操作の計測を許可しますか？どちらを選んでもゲームは利用できます。', '許可する', '拒否する', 'プライバシーポリシー'],
  ko: ['방문 통계', '사이트 개선을 위해 Google Analytics의 방문 및 상호작용 측정을 허용하시겠습니까? 어느 쪽을 선택해도 게임을 이용할 수 있습니다.', '허용', '거부', '개인정보처리방침'],
  de: ['Statistik', 'Dürfen wir Besuche und Interaktionen mit Google Analytics messen, um die Website zu verbessern? Die Spiele funktionieren in beiden Fällen.', 'Statistik erlauben', 'Ablehnen', 'Datenschutz'],
  es: ['Estadísticas', '¿Permites que Google Analytics mida las visitas y la interacción para mejorar el sitio? Los juegos funcionan elijas lo que elijas.', 'Permitir estadísticas', 'Rechazar', 'Privacidad'],
  'es-mx': ['Estadísticas', '¿Permites que Google Analytics mida las visitas y la interacción para mejorar el sitio? Los juegos funcionan con cualquier opción.', 'Permitir estadísticas', 'Rechazar', 'Privacidad'],
  'pt-br': ['Estatísticas', 'Permitir que o Google Analytics meça visitas e interações para melhorar o site? Os jogos funcionam com qualquer escolha.', 'Permitir estatísticas', 'Recusar', 'Privacidade'],
  it: ['Statistiche', 'Consenti a Google Analytics di misurare visite e interazioni per migliorare il sito? I giochi funzionano in entrambi i casi.', 'Consenti statistiche', 'Rifiuta', 'Privacy'],
  pl: ['Statystyki', 'Czy pozwalasz Google Analytics mierzyć odwiedziny i interakcje, aby ulepszać stronę? Gry działają niezależnie od wyboru.', 'Zezwól na statystyki', 'Odrzuć', 'Prywatność'],
  ru: ['Статистика', 'Разрешить Google Analytics измерять посещения и взаимодействия, чтобы улучшать сайт? Игры работают при любом выборе.', 'Разрешить статистику', 'Отклонить', 'Конфиденциальность'],
  'zh-hant': ['訪客統計', '允許 Google Analytics 測量網站造訪與互動以協助改善網站嗎？無論如何選擇，遊戲都能正常使用。', '允許統計', '拒絕', '隱私權政策'],
};

/** Consent banner for Google Analytics (Analytics.astro). Behaviour: site/client/analytics.ts. */
export function Analytics({ lang }: { lang: ChromeLocale }) {
	const labels = LABELS[lang];
	return (
		<div id="site-analytics" data-measurement-id="G-VGWV9V79S8">
			<button id="analytics-settings" className="analytics-settings" type="button" aria-controls="analytics-choice" aria-expanded="false" hidden>{labels[0]}</button>
			<section id="analytics-choice" className="analytics-choice" aria-label={labels[0]} hidden>
				<p>{labels[1]}</p>
				<div>
					<button type="button" data-analytics-choice="granted">{labels[2]}</button>
					<button type="button" data-analytics-choice="denied">{labels[3]}</button>
					<a href={localizedArcadePath(siteLang(lang), 'privacy')}>{labels[4]}</a>
				</div>
			</section>
		</div>
	);
}
