// The app's own chrome text; all wiki content and labels come from the database (terms).
type Ui = { home: string; all: string; search: string; any: string; results: string; more: string; english: string; language: string; noResults: string };

const UI: Record<string, Ui> = {
	en: { home: 'Home', all: 'All', search: 'Search', any: 'Any', results: '{n} results', more: 'More {x}', english: 'This page is not translated yet, so it is shown in English.', language: 'Language', noResults: 'Nothing matches these filters.' },
	de: { home: 'Start', all: 'Alle', search: 'Suchen', any: 'Alle', results: '{n} Ergebnisse', more: 'Mehr: {x}', english: 'Diese Seite ist noch nicht übersetzt und wird auf Englisch angezeigt.', language: 'Sprache', noResults: 'Keine Treffer für diese Filter.' },
	es: { home: 'Inicio', all: 'Todo', search: 'Buscar', any: 'Cualquiera', results: '{n} resultados', more: 'Más: {x}', english: 'Esta página aún no está traducida, así que se muestra en inglés.', language: 'Idioma', noResults: 'Nada coincide con estos filtros.' },
	'es-mx': { home: 'Inicio', all: 'Todo', search: 'Buscar', any: 'Cualquiera', results: '{n} resultados', more: 'Más: {x}', english: 'Esta página todavía no está traducida, así que se muestra en inglés.', language: 'Idioma', noResults: 'Nada coincide con estos filtros.' },
	fr: { home: 'Accueil', all: 'Tout', search: 'Rechercher', any: 'Tous', results: '{n} résultats', more: 'Plus : {x}', english: 'Cette page n’est pas encore traduite, elle s’affiche donc en anglais.', language: 'Langue', noResults: 'Aucun résultat pour ces filtres.' },
	it: { home: 'Home', all: 'Tutti', search: 'Cerca', any: 'Qualsiasi', results: '{n} risultati', more: 'Altro: {x}', english: 'Questa pagina non è ancora tradotta, quindi è mostrata in inglese.', language: 'Lingua', noResults: 'Nessun risultato con questi filtri.' },
	ja: { home: 'ホーム', all: 'すべて', search: '検索', any: 'すべて', results: '{n}件', more: 'その他の{x}', english: 'このページはまだ翻訳されていないため、英語で表示しています。', language: '言語', noResults: '条件に一致する項目はありません。' },
	ko: { home: '홈', all: '전체', search: '검색', any: '전체', results: '{n}개', more: '다른 {x}', english: '이 페이지는 아직 번역되지 않아 영어로 표시됩니다.', language: '언어', noResults: '조건에 맞는 항목이 없습니다.' },
	pl: { home: 'Start', all: 'Wszystko', search: 'Szukaj', any: 'Dowolne', results: 'Wyniki: {n}', more: 'Więcej: {x}', english: 'Ta strona nie jest jeszcze przetłumaczona, więc wyświetla się po angielsku.', language: 'Język', noResults: 'Brak wyników dla tych filtrów.' },
	'pt-br': { home: 'Início', all: 'Tudo', search: 'Pesquisar', any: 'Qualquer', results: '{n} resultados', more: 'Mais: {x}', english: 'Esta página ainda não foi traduzida, por isso aparece em inglês.', language: 'Idioma', noResults: 'Nada corresponde a esses filtros.' },
	ru: { home: 'Главная', all: 'Все', search: 'Поиск', any: 'Любой', results: 'Найдено: {n}', more: 'Ещё: {x}', english: 'Эта страница ещё не переведена, поэтому показана на английском.', language: 'Язык', noResults: 'По этим фильтрам ничего не найдено.' },
	th: { home: 'หน้าแรก', all: 'ทั้งหมด', search: 'ค้นหา', any: 'ทั้งหมด', results: '{n} รายการ', more: '{x} เพิ่มเติม', english: 'หน้านี้ยังไม่ได้แปล จึงแสดงเป็นภาษาอังกฤษ', language: 'ภาษา', noResults: 'ไม่มีรายการที่ตรงกับตัวกรองนี้' },
	vi: { home: 'Trang chủ', all: 'Tất cả', search: 'Tìm kiếm', any: 'Tất cả', results: '{n} kết quả', more: 'Thêm {x}', english: 'Trang này chưa được dịch nên đang hiển thị bằng tiếng Anh.', language: 'Ngôn ngữ', noResults: 'Không có mục nào khớp với bộ lọc.' },
	zh: { home: '首页', all: '全部', search: '搜索', any: '全部', results: '{n} 个结果', more: '更多{x}', english: '本页尚未翻译，暂以英文显示。', language: '语言', noResults: '没有符合筛选条件的条目。' },
	'zh-hant': { home: '首頁', all: '全部', search: '搜尋', any: '全部', results: '{n} 個結果', more: '更多{x}', english: '本頁尚未翻譯，暫以英文顯示。', language: '語言', noResults: '沒有符合篩選條件的項目。' },
};

export function ui(lang: string): Ui {
	return UI[lang] ?? UI.en;
}

export const LANGUAGE_NAMES: Record<string, string> = {
	en: 'English', de: 'Deutsch', es: 'Español', 'es-mx': 'Español (México)', fr: 'Français', it: 'Italiano', ja: '日本語', ko: '한국어',
	pl: 'Polski', 'pt-br': 'Português (Brasil)', ru: 'Русский', th: 'ไทย', vi: 'Tiếng Việt', zh: '简体中文', 'zh-hant': '繁體中文',
};
