import type { ChromeLocale } from './ui';

// The header's own strings (group menus and their one-line descriptions); link labels come from chromeText().nav.
export type HeaderText = {
	games: string;
	wikis: string;
	menu: string;
	featuredDesc: string;
	catalogDesc: string;
	arcadeDesc: string;
	ppDesc: string;
	gtaDesc: string;
};

const TEXT: Record<ChromeLocale, HeaderText> = {
	en: { games: 'Games', wikis: 'Wikis', menu: 'Menu', featuredDesc: 'Our best-loved mobile games', catalogDesc: 'Every game on Google Play', arcadeDesc: 'Free browser games, no install', ppDesc: 'Fish, bugs, recipes, furniture', gtaDesc: 'Missions, map, cars, weapons' },
	vi: { games: 'Trò chơi', wikis: 'Wiki', menu: 'Menu', featuredDesc: 'Những game được yêu thích nhất', catalogDesc: 'Tất cả game trên Google Play', arcadeDesc: 'Game trình duyệt miễn phí, không cần cài', ppDesc: 'Cá, côn trùng, công thức, nội thất', gtaDesc: 'Nhiệm vụ, bản đồ, xe, vũ khí' },
	zh: { games: '游戏', wikis: 'Wiki', menu: '菜单', featuredDesc: '最受欢迎的手机游戏', catalogDesc: 'Google Play 上的全部游戏', arcadeDesc: '免费网页游戏，无需安装', ppDesc: '鱼类、昆虫、食谱、家具', gtaDesc: '任务、地图、载具、武器' },
	fr: { games: 'Jeux', wikis: 'Wikis', menu: 'Menu', featuredDesc: 'Nos jeux mobiles préférés', catalogDesc: 'Tous nos jeux sur Google Play', arcadeDesc: 'Jeux gratuits dans le navigateur', ppDesc: 'Poissons, insectes, recettes, meubles', gtaDesc: 'Missions, carte, véhicules, armes' },
	th: { games: 'เกม', wikis: 'วิกิ', menu: 'เมนู', featuredDesc: 'เกมมือถือยอดนิยมของเรา', catalogDesc: 'เกมทั้งหมดบน Google Play', arcadeDesc: 'เกมเล่นฟรีบนเบราว์เซอร์ ไม่ต้องติดตั้ง', ppDesc: 'ปลา แมลง สูตรอาหาร เฟอร์นิเจอร์', gtaDesc: 'ภารกิจ แผนที่ ยานพาหนะ อาวุธ' },
	ja: { games: 'ゲーム', wikis: 'Wiki', menu: 'メニュー', featuredDesc: '人気のモバイルゲーム', catalogDesc: 'Google Play の全ゲーム', arcadeDesc: 'インストール不要の無料ブラウザゲーム', ppDesc: '魚・虫・レシピ・家具', gtaDesc: 'ミッション・マップ・車両・武器' },
	ko: { games: '게임', wikis: '위키', menu: '메뉴', featuredDesc: '인기 모바일 게임', catalogDesc: 'Google Play의 모든 게임', arcadeDesc: '설치 없는 무료 브라우저 게임', ppDesc: '물고기, 곤충, 레시피, 가구', gtaDesc: '미션, 지도, 차량, 무기' },
	de: { games: 'Spiele', wikis: 'Wikis', menu: 'Menü', featuredDesc: 'Unsere beliebtesten Mobile-Spiele', catalogDesc: 'Alle Spiele bei Google Play', arcadeDesc: 'Kostenlose Browserspiele ohne Installation', ppDesc: 'Fische, Insekten, Rezepte, Möbel', gtaDesc: 'Missionen, Karte, Fahrzeuge, Waffen' },
	es: { games: 'Juegos', wikis: 'Wikis', menu: 'Menú', featuredDesc: 'Nuestros juegos móviles favoritos', catalogDesc: 'Todos los juegos en Google Play', arcadeDesc: 'Juegos gratis en el navegador, sin instalar', ppDesc: 'Peces, bichos, recetas, muebles', gtaDesc: 'Misiones, mapa, vehículos, armas' },
	'es-mx': { games: 'Juegos', wikis: 'Wikis', menu: 'Menú', featuredDesc: 'Nuestros juegos móviles favoritos', catalogDesc: 'Todos los juegos en Google Play', arcadeDesc: 'Juegos gratis en el navegador, sin instalar', ppDesc: 'Peces, bichos, recetas, muebles', gtaDesc: 'Misiones, mapa, vehículos, armas' },
	'pt-br': { games: 'Jogos', wikis: 'Wikis', menu: 'Menu', featuredDesc: 'Nossos jogos mobile favoritos', catalogDesc: 'Todos os jogos no Google Play', arcadeDesc: 'Jogos grátis no navegador, sem instalar', ppDesc: 'Peixes, insetos, receitas, móveis', gtaDesc: 'Missões, mapa, veículos, armas' },
	it: { games: 'Giochi', wikis: 'Wiki', menu: 'Menu', featuredDesc: 'I nostri giochi mobile preferiti', catalogDesc: 'Tutti i giochi su Google Play', arcadeDesc: 'Giochi gratis nel browser, senza installare', ppDesc: 'Pesci, insetti, ricette, mobili', gtaDesc: 'Missioni, mappa, veicoli, armi' },
	pl: { games: 'Gry', wikis: 'Wiki', menu: 'Menu', featuredDesc: 'Nasze ulubione gry mobilne', catalogDesc: 'Wszystkie gry w Google Play', arcadeDesc: 'Darmowe gry w przeglądarce bez instalacji', ppDesc: 'Ryby, owady, przepisy, meble', gtaDesc: 'Misje, mapa, pojazdy, broń' },
	ru: { games: 'Игры', wikis: 'Вики', menu: 'Меню', featuredDesc: 'Наши любимые мобильные игры', catalogDesc: 'Все игры в Google Play', arcadeDesc: 'Бесплатные браузерные игры без установки', ppDesc: 'Рыбы, насекомые, рецепты, мебель', gtaDesc: 'Миссии, карта, транспорт, оружие' },
	'zh-hant': { games: '遊戲', wikis: 'Wiki', menu: '選單', featuredDesc: '最受歡迎的手機遊戲', catalogDesc: 'Google Play 上的全部遊戲', arcadeDesc: '免費網頁遊戲，無需安裝', ppDesc: '魚類、昆蟲、食譜、家具', gtaDesc: '任務、地圖、載具、武器' },
};

export const headerText = (lang: ChromeLocale): HeaderText => TEXT[lang] ?? TEXT.en;
